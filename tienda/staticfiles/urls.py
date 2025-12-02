from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CategoryViewSet, ProductViewSet, CartAPIView, home, product_detail, cart_view

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='category')
router.register(r'products', ProductViewSet, basename='product')

urlpatterns = [
    path('api/', include(router.urls)),
    path('api/cart/', CartAPIView.as_view(), name='api-cart'),
    # Vistas de templates
    path('', home, name='home'),
    path('product/<int:product_id>/', product_detail, name='product-detail'),
    path('cart/', cart_view, name='cart'),
]
