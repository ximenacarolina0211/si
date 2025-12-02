import os
import django

# Configurar Django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'tienda.settings')
django.setup()

from store.models import Product

# Mapeo de productos a imágenes
product_images = {
    'Torta Selva Negra': 'Torta Selva Negra.png',
    'Torta Tres Leches': 'Torta Tres Leches.png', 
    'Torta Red Velvet': 'Torta Red Velvet.png',
    'Torta Frutal': 'Torta Frutal.png',
    'Cupcake Vainilla': 'Cupcake Vainilla.png',
    'Cupcake Chocolate': 'Cupcake Chocolate.png',
    'Cheesecake': 'Cheesecake.png',
    'Brownie': 'Brownie.png',
    'Galleta de Mantequilla': 'Galleta de Mantequilla.png',
    'Galleta con Chispas': 'Galleta con Chispas.png',
    'Macarons (unidad)': 'Macarons (unidad).png',
    'Biscotti': 'Biscotti.png',
    'Croissant': 'Croissant.png',
    'Pain au Chocolat': 'Pain au Chocolat.png',
    'Pan de Leche': 'Pan de Leche.png',
    'Brioche': 'Brioche.png',
    'Cafe Americano': 'Cafe Americano.png',
    'Chocolate Caliente': 'Chocolate Caliente.png',
    'Te Variedades': 'Te Variedades.png',
    'Merengada': 'Merengada.png'
}

# Actualizar cada producto con su imagen
for product_name, image_name in product_images.items():
    try:
        product = Product.objects.get(name=product_name)
        product.image = f'products/{image_name}'
        product.save()
        print(f'✓ Actualizado: {product_name} -> {image_name}')
    except Product.DoesNotExist:
        print(f'✗ No encontrado: {product_name}')
    except Exception as e:
        print(f'✗ Error con {product_name}: {e}')

print('\n¡Actualización completada!')
