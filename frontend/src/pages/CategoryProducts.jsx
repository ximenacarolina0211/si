import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCategory, fetchProducts } from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import { useCartMutations } from '../hooks/useCartMutations.js';

const CategoryProductsPage = () => {
  const { categoryId } = useParams();
  const { addToCart } = useCartMutations();

  const categoryQuery = useQuery({
    queryKey: ['category', categoryId],
    queryFn: () => fetchCategory(categoryId),
    enabled: Boolean(categoryId),
  });

  const productsQuery = useQuery({
    queryKey: ['products', { categoryId }],
    queryFn: () => fetchProducts({ category: categoryId }),
    enabled: Boolean(categoryId),
  });

  const handleAddToCart = (product) => {
    addToCart.mutate({ productId: product.id, quantity: 1, product });
  };

  const headerTitle = categoryQuery.data?.name ?? 'Productos por categoría';

  const content = useMemo(() => {
    if (productsQuery.isLoading || categoryQuery.isLoading) {
      return <p>Cargando productos...</p>;
    }
    if (productsQuery.isError) {
      return <p>Error al cargar productos: {productsQuery.error.message}</p>;
    }
    if (categoryQuery.isError) {
      return <p>Error al cargar la categoría: {categoryQuery.error.message}</p>;
    }
    const rawProducts = Array.isArray(productsQuery.data)
      ? productsQuery.data
      : productsQuery.data?.results ?? [];

    if (!rawProducts.length) {
      return <p>No hay productos disponibles en esta categoría.</p>;
    }
    return (
      <div className="grid">
        {rawProducts.map((product) => (
          <ProductCard key={product.id} product={product} onAddToCart={handleAddToCart} />
        ))}
      </div>
    );
  }, [categoryQuery.error, categoryQuery.isError, categoryQuery.isLoading, productsQuery.data, productsQuery.error, productsQuery.isError, productsQuery.isLoading]);

  return (
    <section>
      <header className="section-header">
        <h2>{headerTitle}</h2>
      </header>
      {content}
    </section>
  );
};

export default CategoryProductsPage;
