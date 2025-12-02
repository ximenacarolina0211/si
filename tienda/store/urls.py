from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CategoryViewSet,
    ProductViewSet,
    CartAPIView,
    CheckoutAPIView,
    RegisterAPIView,
    LoginAPIView,
    UserInfoAPIView,
    OrderHistoryAPIView,
    CreatePaymentPreferenceAPIView,
    MercadoPagoWebhookAPIView,
    CreateStripePaymentIntentAPIView,
    StripeWebhookAPIView,
    GoogleAuthAPIView,
    home,
    product_detail,
    cart_view,
)

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'products', ProductViewSet, basename='product')

urlpatterns = [
    path('api/', include(router.urls)),
    path('api/cart/', CartAPIView.as_view(), name='api-cart'),
    path('api/checkout/', CheckoutAPIView.as_view(), name='api-checkout'),
    path('api/auth/register/', RegisterAPIView.as_view(), name='api-register'),
    path('api/auth/login/', LoginAPIView.as_view(), name='api-login'),
    path('api/auth/google/', GoogleAuthAPIView.as_view(), name='api-google-auth'),
    path('api/auth/user/', UserInfoAPIView.as_view(), name='api-user-info'),
    path('api/orders/', OrderHistoryAPIView.as_view(), name='api-order-history'),
    path('api/payments/create-preference/', CreatePaymentPreferenceAPIView.as_view(), name='api-create-preference'),
    path('api/payments/webhook/', MercadoPagoWebhookAPIView.as_view(), name='api-mp-webhook'),
    path('api/payments/stripe/create-intent/', CreateStripePaymentIntentAPIView.as_view(), name='api-stripe-create-intent'),
    path('api/payments/stripe/webhook/', StripeWebhookAPIView.as_view(), name='api-stripe-webhook'),
    # Vistas de templates
    path('', home, name='home'),
    path('product/<int:product_id>/', product_detail, name='product-detail'),
    path('cart/', cart_view, name='cart'),
]
