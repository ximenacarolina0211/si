from rest_framework import viewsets, status
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer
from django.shortcuts import get_object_or_404, render

class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    lookup_field = 'id'

# Carrito
class CartAPIView(APIView):
    def get(self, request):
        cart = request.session.get('cart', {})
        products = []
        total = 0
        for pid, qty in cart.items():
            try:
                p = Product.objects.get(pk=pid)
                item = {
                    'id': p.id,
                    'name': p.name,
                    'price': float(p.price),
                    'quantity': qty,
                    'subtotal': float(p.price) * qty,
                }
                total += item['subtotal']
                products.append(item)
            except Product.DoesNotExist:
                continue
        return Response({'items': products, 'total': total})

    def post(self, request):

        pid = str(request.data.get('product_id'))
        qty = int(request.data.get('quantity', 1))
        if not pid:
            return Response({'detail':'product_id required'}, status=status.HTTP_400_BAD_REQUEST)
        # validar existencia
        product = get_object_or_404(Product, pk=pid)
        cart = request.session.get('cart', {})
        cart[pid] = cart.get(pid, 0) + qty
        request.session['cart'] = cart
        request.session.modified = True
        return Response({'detail':'added','cart':cart}, status=status.HTTP_200_OK)

    def delete(self, request):

        pid = str(request.data.get('product_id'))
        if not pid:
            request.session['cart'] = {}
            return Response({'detail':'cart cleared'})
        cart = request.session.get('cart', {})
        cart.pop(pid, None)
        request.session['cart'] = cart
        request.session.modified = True
        return Response({'detail':'removed','cart':cart})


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
