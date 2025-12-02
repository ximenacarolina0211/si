from decimal import Decimal
import os

from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db import transaction
from django.shortcuts import get_object_or_404, render
from django.conf import settings
from rest_framework import viewsets, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.authtoken.models import Token
from rest_framework.permissions import IsAuthenticated
import mercadopago
import stripe
from google.oauth2 import id_token
from google.auth.transport import requests

from .models import Category, Product, Order, OrderItem
from .serializers import (
    CategorySerializer,
    ProductSerializer,
    OrderSerializer,
    CheckoutSerializer,
)

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = ProductSerializer
    lookup_field = 'id'

    def get_queryset(self):
        queryset = Product.objects.all()
        category_id = self.request.query_params.get('category')
        if category_id:
            queryset = queryset.filter(category_id=category_id)
        return queryset

# Carrito
class CartAPIView(APIView):
    permission_classes = [IsAuthenticated]
    MAX_PER_ITEM = 10

    def _get_cart(self, request):
        return request.session.get('cart', {})

    def _persist_cart(self, request, cart):
        request.session['cart'] = cart
        request.session.modified = True

    def _validate_quantity(self, quantity):
        if quantity is None:
            raise ValidationError({'detail': 'quantity is required'})
        if quantity < 1:
            raise ValidationError({'detail': 'quantity must be at least 1'})
        if quantity > self.MAX_PER_ITEM:
            raise ValidationError({'detail': f'quantity per product cannot exceed {self.MAX_PER_ITEM}'})

    def _ensure_stock(self, product, requested_quantity):
        if requested_quantity > product.stock:
            raise ValidationError({'detail': f'Only {product.stock} units available for {product.name}'})

    def _build_cart_response(self, cart):
        items = []
        total = 0
        for pid, qty in cart.items():
            try:
                product = Product.objects.get(pk=pid)
            except Product.DoesNotExist:
                continue

            subtotal = float(product.price) * qty
            total += subtotal
            items.append(
                {
                    'id': product.id,
                    'name': product.name,
                    'price': float(product.price),
                    'quantity': qty,
                    'subtotal': subtotal,
                    'image': product.image.url if product.image else None,
                    'stock': product.stock,
                    'category': product.category_id,
                    'category_name': product.category.name,
                }
            )
        return {'items': items, 'total': total}

    def get(self, request):
        cart = self._get_cart(request)
        return Response(self._build_cart_response(cart))

    def post(self, request):
        pid = request.data.get('product_id')
        quantity = request.data.get('quantity', 1)
        if not pid:
            return Response({'detail': 'product_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            quantity = int(quantity)
        except (TypeError, ValueError):
            return Response({'detail': 'quantity must be an integer'}, status=status.HTTP_400_BAD_REQUEST)

        self._validate_quantity(quantity)
        product = get_object_or_404(Product, pk=pid)

        cart = self._get_cart(request)
        current_qty = cart.get(str(product.id), 0)
        new_qty = current_qty + quantity
        self._ensure_stock(product, new_qty)
        self._validate_quantity(new_qty)

        cart[str(product.id)] = new_qty
        self._persist_cart(request, cart)
        return Response(self._build_cart_response(cart), status=status.HTTP_200_OK)

    def patch(self, request):
        pid = request.data.get('product_id')
        quantity = request.data.get('quantity')
        if not pid:
            return Response({'detail': 'product_id is required'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            quantity = int(quantity)
        except (TypeError, ValueError):
            return Response({'detail': 'quantity must be an integer'}, status=status.HTTP_400_BAD_REQUEST)

        product = get_object_or_404(Product, pk=pid)
        cart = self._get_cart(request)
        key = str(product.id)

        if quantity <= 0:
            cart.pop(key, None)
            self._persist_cart(request, cart)
            return Response(self._build_cart_response(cart))

        self._validate_quantity(quantity)
        self._ensure_stock(product, quantity)

        cart[key] = quantity
        self._persist_cart(request, cart)
        return Response(self._build_cart_response(cart))

    def delete(self, request):
        pid = request.data.get('product_id')
        cart = self._get_cart(request)

        if not pid:
            request.session['cart'] = {}
            return Response({'detail': 'cart cleared'})

        cart.pop(str(pid), None)
        self._persist_cart(request, cart)
        return Response(self._build_cart_response(cart))


class CheckoutAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        cart = request.session.get('cart', {})
        if not cart:
            return Response({'detail': 'El carrito está vacío'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        checkout_data = serializer.validated_data

        product_ids = [int(pid) for pid in cart.keys()]

        with transaction.atomic():
            products = (
                Product.objects.select_for_update()
                .filter(id__in=product_ids)
                .order_by('id')
            )

            if products.count() != len(product_ids):
                missing_ids = set(product_ids) - set(p.id for p in products)
                raise ValidationError({'detail': f'Productos no encontrados: {sorted(missing_ids)}'})

            order_items_payload = []
            subtotal = Decimal('0.00')

            for product in products:
                quantity = cart.get(str(product.id), 0)
                if quantity < 1:
                    continue
                if quantity > product.stock:
                    raise ValidationError({'detail': f'Solo hay {product.stock} unidades disponibles de {product.name}'})

                line_subtotal = product.price * quantity
                subtotal += line_subtotal

                order_items_payload.append(
                    {
                        'product': product,
                        'product_name': product.name,
                        'price': product.price,
                        'quantity': quantity,
                        'subtotal': line_subtotal,
                    }
                )

            if not order_items_payload:
                raise ValidationError({'detail': 'No se encontraron productos válidos en el carrito'})

            shipping_cost = checkout_data.get('shipping_cost') or Decimal('0.00')
            total = subtotal + shipping_cost

            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                customer_name=checkout_data['customer_name'],
                customer_email=checkout_data.get('customer_email', ''),
                customer_phone=checkout_data.get('customer_phone', ''),
                shipping_address=checkout_data.get('shipping_address', ''),
                notes=checkout_data.get('notes', ''),
                subtotal=subtotal,
                shipping_cost=shipping_cost,
                total=total,
            )

            for item in order_items_payload:
                OrderItem.objects.create(order=order, **item)
                product = item['product']
                product.stock -= item['quantity']
                product.save(update_fields=['stock'])

        request.session['cart'] = {}
        request.session.modified = True

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


# Autenticación
class RegisterAPIView(APIView):
    def post(self, request):
        username = request.data.get('username')
        email = request.data.get('email', '')
        password = request.data.get('password')
        password2 = request.data.get('password2')

        if not username or not password:
            return Response(
                {'detail': 'username y password son requeridos'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if len(password) < 8:
            return Response(
                {'detail': 'La contraseña debe tener al menos 8 caracteres'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if password != password2:
            return Response(
                {'detail': 'Las contraseñas no coinciden'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(username=username).exists():
            return Response(
                {'detail': 'El usuario ya existe'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if email and User.objects.filter(email=email).exists():
            return Response(
                {'detail': 'Este email ya está registrado'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            user = User.objects.create_user(
                username=username,
                email=email if email else '',
                password=password
            )

            token, created = Token.objects.get_or_create(user=user)

            return Response({
                'token': token.key,
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email or '',
                }
            }, status=status.HTTP_201_CREATED)
        except Exception as e:
            return Response(
                {'detail': f'Error al crear usuario: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class LoginAPIView(APIView):
    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')

        if not username or not password:
            return Response(
                {'detail': 'username y password son requeridos'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = authenticate(username=username, password=password)

        if not user:
            return Response(
                {'detail': 'Credenciales inválidas'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        token, created = Token.objects.get_or_create(user=user)

        return Response({
            'token': token.key,
            'user': {
                'id': user.id,
                'username': user.username,
                'email': user.email,
            }
        })


class UserInfoAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            'id': request.user.id,
            'username': request.user.username,
            'email': request.user.email,
        })


class GoogleAuthAPIView(APIView):
    def post(self, request):
        token = request.data.get('token')
        
        if not token:
            return Response(
                {'detail': 'Token de Google es requerido'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Verificar el token de Google
            # Usar el CLIENT_ID de Google OAuth
            google_client_id = getattr(settings, 'GOOGLE_OAUTH2_CLIENT_ID', None)
            
            if not google_client_id:
                return Response(
                    {'detail': 'Google OAuth no está configurado en el servidor'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            # Verificar el token con Google
            idinfo = id_token.verify_oauth2_token(
                token, 
                requests.Request(), 
                google_client_id
            )

            # Obtener información del usuario de Google
            google_email = idinfo.get('email')
            google_name = idinfo.get('name', '')
            google_sub = idinfo.get('sub')  # ID único de Google
            
            if not google_email:
                return Response(
                    {'detail': 'No se pudo obtener el email de Google'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Buscar o crear usuario
            user = None
            
            # Intentar buscar por email primero
            if google_email:
                try:
                    user = User.objects.get(email=google_email)
                except User.DoesNotExist:
                    pass

            # Si no existe, crear nuevo usuario
            if not user:
                # Generar username único basado en el email o nombre
                base_username = google_email.split('@')[0] if google_email else google_sub[:30]
                username = base_username
                counter = 1
                
                # Asegurar que el username sea único
                while User.objects.filter(username=username).exists():
                    username = f"{base_username}{counter}"
                    counter += 1
                
                # Crear usuario
                user = User.objects.create_user(
                    username=username,
                    email=google_email,
                    first_name=google_name.split()[0] if google_name else '',
                    last_name=' '.join(google_name.split()[1:]) if len(google_name.split()) > 1 else '',
                )
                # Marcar el email como verificado (si tienes un campo para esto)
                user.is_active = True
                user.save()

            # Crear o obtener token de autenticación
            token_obj, created = Token.objects.get_or_create(user=user)

            return Response({
                'token': token_obj.key,
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                }
            }, status=status.HTTP_200_OK)

        except ValueError as e:
            # Token inválido
            return Response(
                {'detail': f'Token de Google inválido: {str(e)}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            return Response(
                {'detail': f'Error al autenticar con Google: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class OrderHistoryAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = Order.objects.filter(user=request.user).order_by('-created_at')
        serializer = OrderSerializer(orders, many=True)
        return Response(serializer.data)


# Mercado Pago
class CreatePaymentPreferenceAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        cart = request.session.get('cart', {})
        if not cart:
            return Response({'detail': 'El carrito está vacío'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        checkout_data = serializer.validated_data

        product_ids = [int(pid) for pid in cart.keys()]
        products = Product.objects.filter(id__in=product_ids)

        if products.count() != len(product_ids):
            missing_ids = set(product_ids) - set(p.id for p in products)
            raise ValidationError({'detail': f'Productos no encontrados: {sorted(missing_ids)}'})

        # Calcular totales
        order_items_payload = []
        subtotal = Decimal('0.00')

        for product in products:
            quantity = cart.get(str(product.id), 0)
            if quantity < 1:
                continue
            if quantity > product.stock:
                raise ValidationError({'detail': f'Solo hay {product.stock} unidades disponibles de {product.name}'})

            line_subtotal = product.price * quantity
            subtotal += line_subtotal

            order_items_payload.append({
                'product': product,
                'product_name': product.name,
                'price': product.price,
                'quantity': quantity,
                'subtotal': line_subtotal,
            })

        if not order_items_payload:
            raise ValidationError({'detail': 'No se encontraron productos válidos en el carrito'})

        shipping_cost = checkout_data.get('shipping_cost') or Decimal('0.00')
        total = subtotal + shipping_cost

        # Crear pedido primero (sin procesar stock aún)
        with transaction.atomic():
            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                customer_name=checkout_data['customer_name'],
                customer_email=checkout_data.get('customer_email', ''),
                customer_phone=checkout_data.get('customer_phone', ''),
                shipping_address=checkout_data.get('shipping_address', ''),
                notes=checkout_data.get('notes', ''),
                subtotal=subtotal,
                shipping_cost=shipping_cost,
                total=total,
                payment_status='pending',
            )

            for item in order_items_payload:
                OrderItem.objects.create(order=order, **item)

        # Crear preferencia de pago en Mercado Pago
        access_token = getattr(settings, 'MERCADOPAGO_ACCESS_TOKEN', '')
        if not access_token:
            # En modo desarrollo, permitir crear el pedido sin Mercado Pago
            # El usuario puede completar el pedido sin pago real
            # Limpiar carrito
            request.session['cart'] = {}
            request.session.modified = True
            return Response({
                'order_id': order.id,
                'mode': 'development',
                'message': 'Pedido creado en modo desarrollo. Configura MERCADOPAGO_ACCESS_TOKEN para habilitar pagos reales.'
            }, status=status.HTTP_201_CREATED)

        mp = mercadopago.SDK(access_token)

        # Construir items para Mercado Pago
        items = []
        for item in order_items_payload:
            items.append({
                "title": item['product_name'],
                "quantity": item['quantity'],
                "unit_price": float(item['price']),
            })

        if shipping_cost > 0:
            items.append({
                "title": "Costo de envío",
                "quantity": 1,
                "unit_price": float(shipping_cost),
            })

        # Obtener la URL base correcta para producción
        host = request.get_host()
        is_production = getattr(settings, 'MERCADOPAGO_PRODUCTION_MODE', True)
        base_url_config = getattr(settings, 'MERCADOPAGO_BASE_URL', '')
        
        if base_url_config:
            # Usar URL configurada manualmente (para producción)
            base_url = base_url_config.rstrip('/')
        elif 'localhost' in host or '127.0.0.1' in host:
            # Desarrollo local - usar frontend
            base_url = "http://localhost:5173"
        else:
            # Producción - usar HTTPS
            scheme = 'https' if is_production else ('https' if request.is_secure() else 'http')
            base_url = f"{scheme}://{host}"

        # Construir URLs de retorno (Mercado Pago requiere URLs absolutas válidas)
        # Asegurarse de que las URLs no tengan espacios ni caracteres especiales
        success_url = f"{base_url}/orden-exitosa?order_id={order.id}".strip()
        failure_url = f"{base_url}/checkout?error=payment_failed".strip()
        pending_url = f"{base_url}/orden-pendiente?order_id={order.id}".strip()

        # Validar que las URLs sean válidas
        import re
        url_pattern = re.compile(r'^https?://[^\s/$.?#].[^\s]*$')
        if not all([url_pattern.match(url) for url in [success_url, failure_url, pending_url]]):
            raise ValidationError({'detail': 'URLs de retorno inválidas'})

        # Construir preferencia de pago para Mercado Pago
        # NOTA: No usar auto_return por ahora, ya que Mercado Pago requiere validación estricta de URLs
        preference_data = {
            "items": items,
            "back_urls": {
                "success": success_url,
                "failure": failure_url,
                "pending": pending_url,
            },
            "external_reference": str(order.id),
            "payment_methods": {
                "excluded_payment_types": [],
                "excluded_payment_methods": [],
                "installments": 12,
            },
            "statement_descriptor": "PASTELERIA DELICIOSA",
        }

        # Agregar notification_url solo si no es localhost (Mercado Pago no puede acceder a localhost)
        if 'localhost' not in base_url and '127.0.0.1' not in base_url:
            preference_data["notification_url"] = f"{base_url}/api/payments/webhook/"

        try:
            # Crear preferencia en Mercado Pago
            preference_response = mp.preference().create(preference_data)
            
            # Verificar si hay errores en la respuesta
            if "error" in preference_response:
                error_msg = preference_response.get("message", "Error desconocido de Mercado Pago")
                # Si hay más detalles del error, incluirlos
                if "cause" in preference_response:
                    error_causes = preference_response["cause"]
                    if isinstance(error_causes, list) and len(error_causes) > 0:
                        cause_desc = error_causes[0].get("description", "")
                        if cause_desc:
                            error_msg += f" - {cause_desc}"
                raise Exception(error_msg)
            
            if "response" not in preference_response:
                raise Exception("Respuesta inválida de Mercado Pago")
            
            response_data = preference_response["response"]
            
            if "id" not in response_data:
                error_msg = response_data.get("message", "No se pudo crear la preferencia")
                raise Exception(error_msg)
            
            preference_id = response_data["id"]
            # Priorizar init_point (producción/real) sobre sandbox_init_point (pruebas)
            # init_point es para pagos REALES, sandbox_init_point es solo para pruebas
            init_point = response_data.get("init_point")
            sandbox_init_point = response_data.get("sandbox_init_point")
            
            # Si no hay init_point pero hay sandbox, usar sandbox (modo prueba)
            if not init_point and sandbox_init_point:
                init_point = sandbox_init_point
                is_sandbox = True
            else:
                is_sandbox = False
            
            if not init_point:
                raise Exception("No se obtuvo el init_point de Mercado Pago")
            
            # Advertencia si estamos en modo producción pero usando sandbox
            if is_sandbox and is_production:
                import logging
                logger = logging.getLogger(__name__)
                logger.warning("⚠️ ATENCIÓN: Estás usando credenciales de PRUEBA (sandbox) en modo PRODUCCIÓN. Para pagos reales, necesitas credenciales de producción.")
            
            # Actualizar orden con preference_id
            order.mercado_pago_preference_id = preference_id
            order.save(update_fields=['mercado_pago_preference_id'])
            
            # Limpiar carrito
            request.session['cart'] = {}
            request.session.modified = True

            return Response({
                'preference_id': preference_id,
                'init_point': response_data.get("init_point"),  # URL para pagos REALES
                'sandbox_init_point': response_data.get("sandbox_init_point"),  # URL para pruebas
                'payment_url': init_point,  # URL a usar (real o sandbox según disponibilidad)
                'order_id': order.id,
                'is_production': is_production,
                'is_sandbox': is_sandbox,
            }, status=status.HTTP_201_CREATED)

        except Exception as e:
            # Si falla la creación de la preferencia, eliminar el pedido
            order.delete()
            error_detail = str(e)
            # Si hay más información en la respuesta, incluirla
            if 'preference_response' in locals() and isinstance(preference_response, dict):
                if "message" in preference_response:
                    error_detail = preference_response["message"]
                elif "error" in preference_response:
                    error_detail = str(preference_response["error"])
            return Response(
                {'detail': f'Error al crear preferencia de pago: {error_detail}. Verifica que MERCADOPAGO_ACCESS_TOKEN esté configurado correctamente.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class MercadoPagoWebhookAPIView(APIView):
    def post(self, request):
        # Mercado Pago envía notificaciones cuando cambia el estado de un pago
        data = request.data
        
        if data.get('type') == 'payment':
            payment_id = data.get('data', {}).get('id')
            if not payment_id:
                return Response({'detail': 'Payment ID no encontrado'}, status=status.HTTP_400_BAD_REQUEST)

            access_token = getattr(settings, 'MERCADOPAGO_ACCESS_TOKEN', '')
            if not access_token:
                return Response({'detail': 'Mercado Pago no configurado'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            mp = mercadopago.SDK(access_token)
            
            try:
                payment_info = mp.payment().get(payment_id)
                payment_data = payment_info["response"]
                
                external_reference = payment_data.get("external_reference")
                if not external_reference:
                    return Response({'detail': 'External reference no encontrado'}, status=status.HTTP_400_BAD_REQUEST)

                order = get_object_or_404(Order, id=int(external_reference))
                
                # Actualizar estado del pedido
                status_map = {
                    'approved': 'approved',
                    'rejected': 'rejected',
                    'cancelled': 'cancelled',
                    'refunded': 'cancelled',
                }
                
                payment_status = payment_data.get("status")
                order.payment_status = status_map.get(payment_status, 'pending')
                order.mercado_pago_payment_id = payment_id
                order.save(update_fields=['payment_status', 'mercado_pago_payment_id'])

                # Si el pago fue aprobado, procesar stock
                if payment_status == 'approved' and order.payment_status == 'approved':
                    with transaction.atomic():
                        for item in order.items.all():
                            product = item.product
                            product.stock -= item.quantity
                            product.save(update_fields=['stock'])
                        # Limpiar carrito
                        request.session['cart'] = {}
                        request.session.modified = True

                return Response({'status': 'ok'})
                
            except Exception as e:
                return Response(
                    {'detail': f'Error al procesar webhook: {str(e)}'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

        return Response({'status': 'ok'})


# Stripe
class CreateStripePaymentIntentAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        cart = request.session.get('cart', {})
        if not cart:
            return Response({'detail': 'El carrito está vacío'}, status=status.HTTP_400_BAD_REQUEST)

        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        checkout_data = serializer.validated_data

        product_ids = [int(pid) for pid in cart.keys()]
        products = Product.objects.filter(id__in=product_ids)

        if products.count() != len(product_ids):
            missing_ids = set(product_ids) - set(p.id for p in products)
            raise ValidationError({'detail': f'Productos no encontrados: {sorted(missing_ids)}'})

        # Calcular totales
        order_items_payload = []
        subtotal = Decimal('0.00')

        for product in products:
            quantity = cart.get(str(product.id), 0)
            if quantity < 1:
                continue
            if quantity > product.stock:
                raise ValidationError({'detail': f'Solo hay {product.stock} unidades disponibles de {product.name}'})

            line_subtotal = product.price * quantity
            subtotal += line_subtotal

            order_items_payload.append({
                'product': product,
                'product_name': product.name,
                'price': product.price,
                'quantity': quantity,
                'subtotal': line_subtotal,
            })

        if not order_items_payload:
            raise ValidationError({'detail': 'No se encontraron productos válidos en el carrito'})

        shipping_cost = checkout_data.get('shipping_cost') or Decimal('0.00')
        total = subtotal + shipping_cost

        # Crear pedido primero
        with transaction.atomic():
            order = Order.objects.create(
                user=request.user if request.user.is_authenticated else None,
                customer_name=checkout_data['customer_name'],
                customer_email=checkout_data.get('customer_email', ''),
                customer_phone=checkout_data.get('customer_phone', ''),
                shipping_address=checkout_data.get('shipping_address', ''),
                notes=checkout_data.get('notes', ''),
                subtotal=subtotal,
                shipping_cost=shipping_cost,
                total=total,
                payment_status='pending',
                payment_provider='stripe',
            )

            for item in order_items_payload:
                OrderItem.objects.create(order=order, **item)

        # Configurar Stripe
        stripe_secret_key = getattr(settings, 'STRIPE_SECRET_KEY', '')
        if not stripe_secret_key:
            return Response(
                {'detail': 'Stripe no está configurado en el servidor'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        stripe.api_key = stripe_secret_key

        try:
            # Crear Payment Intent en Stripe
            payment_intent = stripe.PaymentIntent.create(
                amount=int(total * 100),  # Stripe usa centavos
                currency='pen',  # Soles peruanos
                metadata={
                    'order_id': str(order.id),
                    'customer_name': checkout_data['customer_name'],
                },
                automatic_payment_methods={
                    'enabled': True,
                    'allow_redirects': 'never',
                },
                payment_method_types=['card', 'google_pay', 'apple_pay'],
            )

            # Actualizar orden con payment intent
            order.stripe_payment_intent_id = payment_intent.id
            order.save(update_fields=['stripe_payment_intent_id'])

            return Response({
                'client_secret': payment_intent.client_secret,
                'order_id': order.id,
                'publishable_key': getattr(settings, 'STRIPE_PUBLISHABLE_KEY', ''),
            }, status=status.HTTP_201_CREATED)

        except stripe.error.StripeError as e:
            order.delete()
            return Response(
                {'detail': f'Error al crear payment intent: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        except Exception as e:
            order.delete()
            return Response(
                {'detail': f'Error inesperado: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class StripeWebhookAPIView(APIView):
    def post(self, request):
        payload = request.body
        sig_header = request.META.get('HTTP_STRIPE_SIGNATURE')
        webhook_secret = getattr(settings, 'STRIPE_WEBHOOK_SECRET', '')

        if not webhook_secret:
            return Response({'detail': 'Webhook secret no configurado'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        try:
            event = stripe.Webhook.construct_event(
                payload, sig_header, webhook_secret
            )
        except ValueError:
            return Response({'detail': 'Invalid payload'}, status=status.HTTP_400_BAD_REQUEST)
        except stripe.error.SignatureVerificationError:
            return Response({'detail': 'Invalid signature'}, status=status.HTTP_400_BAD_REQUEST)

        # Manejar eventos de Stripe
        if event['type'] == 'payment_intent.succeeded':
            payment_intent = event['data']['object']
            order_id = payment_intent['metadata'].get('order_id')
            
            if order_id:
                try:
                    order = Order.objects.get(id=int(order_id))
                    order.payment_status = 'approved'
                    order.stripe_payment_intent_id = payment_intent['id']
                    
                    # Detectar método de pago
                    if payment_intent.get('payment_method'):
                        pm = stripe.PaymentMethod.retrieve(payment_intent['payment_method'])
                        if pm.type == 'card':
                            if pm.card.wallet:
                                if pm.card.wallet.type == 'google_pay':
                                    order.stripe_payment_method = 'google_pay'
                                elif pm.card.wallet.type == 'apple_pay':
                                    order.stripe_payment_method = 'apple_pay'
                            else:
                                order.stripe_payment_method = 'card'
                    
                    order.save(update_fields=['payment_status', 'stripe_payment_intent_id', 'stripe_payment_method'])

                    # Procesar stock
                    with transaction.atomic():
                        for item in order.items.all():
                            product = item.product
                            product.stock -= item.quantity
                            product.save(update_fields=['stock'])

                    # Limpiar carrito
                    request.session['cart'] = {}
                    request.session.modified = True

                except Order.DoesNotExist:
                    pass

        elif event['type'] == 'payment_intent.payment_failed':
            payment_intent = event['data']['object']
            order_id = payment_intent['metadata'].get('order_id')
            
            if order_id:
                try:
                    order = Order.objects.get(id=int(order_id))
                    order.payment_status = 'rejected'
                    order.save(update_fields=['payment_status'])
                except Order.DoesNotExist:
                    pass

        return Response({'status': 'success'})


# Vistas para templates HTML
def home(request):
    """Vista principal que muestra todos los productos"""
    return render(request, 'store/home.html')

def product_detail(request, product_id):
    """Vista de detalle de un producto específico"""
    return render(request, 'store/detail.html', {'product_id': product_id})

def cart_view(request):
    """Vista del carrito de compras"""
    return render(request, 'store/cart.html')
