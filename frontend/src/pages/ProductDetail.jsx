import { useMemo } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchProduct, fetchProducts } from '../services/api.js';
import { useCartMutations } from '../hooks/useCartMutations.js';

const ProductDetailPage = () => {
  const { productId } = useParams();
  const { prefetchCategory, showToast } = useOutletContext();
  const { addToCart } = useCartMutations();

  const productQuery = useQuery({
    queryKey: ['product', productId],
    queryFn: () => fetchProduct(productId),
    enabled: Boolean(productId),
  });

  const relatedQuery = useQuery({
    queryKey: ['products', { categoryId: productQuery.data?.category, relatedTo: productId }],
    queryFn: () => fetchProducts({ category: productQuery.data.category }),
    enabled: Boolean(productQuery.data?.category),
  });

  const content = useMemo(() => {
    if (productQuery.isLoading) {
      return <p>Cargando producto...</p>;
    }
    if (productQuery.isError) {
      return <p>Error al cargar el producto: {productQuery.error.message}</p>;
    }
    if (!productQuery.data) {
      return <p>No encontramos este producto.</p>;
    }

    const product = productQuery.data;
    const handleAddToCart = () => {
      addToCart.mutate({ productId: product.id, quantity: 1, product });
      if (showToast) {
        showToast('¡Producto añadido al carrito!');
      }
    };

    return (
      <article className="card detail-card">
        <header>
          <h2>{product.name}</h2>
          <p>
            Categoría:{' '}
            <Link
              to={`/categorias/${product.category}`}
              onMouseEnter={() => prefetchCategory(product.category)}
            >
              {product.category_name}
            </Link>
          </p>
        </header>
        {product.image && (
          <img src={product.image} alt={product.name} className="detail-image" />
        )}
        <p className="detail-description">{product.description || 'Sin descripción.'}</p>
        <p className="product-price">S/. {Number(product.price).toFixed(2)}</p>
        <p>Stock disponible: {product.stock}</p>
        <button
          className="btn btn-primary"
          onClick={handleAddToCart}
          disabled={product.stock <= 0}
        >
          Añadir al carrito
        </button>
        {relatedQuery.data && relatedQuery.data.length > 1 && (
          <section className="related-products">
            <h3>Productos relacionados</h3>
            <div className="related-grid">
              {relatedQuery.data
                .filter((item) => item.id !== product.id)
                .slice(0, 3)
                .map((item) => (
                  <Link
                    key={item.id}
                    to={`/producto/${item.id}`}
                    onMouseEnter={() => prefetchCategory(item.category)}
                    className="related-card"
                  >
                    {item.image && (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="related-image"
                      />
                    )}
                    <span className="related-name">{item.name}</span>
                    <span className="related-price">
                      S/. {Number(item.price).toFixed(2)}
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        )}
      </article>
    );
  }, [
    addToCart,
    prefetchCategory,
    productQuery.data,
    productQuery.error,
    productQuery.isError,
    productQuery.isLoading,
    relatedQuery.data,
  ]);

  return (
    <section>
      <header className="section-header">
        <h2>Detalle del producto</h2>
      </header>
      {content}
    </section>
  );
};

export default ProductDetailPage;
