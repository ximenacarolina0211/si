import { useQuery } from '@tanstack/react-query';
import { Link, useOutletContext } from 'react-router-dom';
import { fetchCategories } from '../services/api.js';

const CategoriesPage = () => {
  const { prefetchCategory, prefetchProduct } = useOutletContext();
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });

  if (categoriesQuery.isLoading) {
    return <p>Cargando categorías...</p>;
  }

  if (categoriesQuery.isError) {
    return <p>Error al cargar categorías: {categoriesQuery.error.message}</p>;
  }

  if (!categoriesQuery.data?.length) {
    return <p>No hay categorías registradas.</p>;
  }

  return (
    <section>
      <header className="section-header">
        <h2>Categorías</h2>
        <p>Pasa el mouse sobre una categoría para pre-cargar su vista.</p>
      </header>
      <div className="grid categories-grid">
        {categoriesQuery.data.map((category) => (
          <article key={category.id} className="card">
            <header className="card-header">
              <Link
                to={`/categorias/${category.id}`}
                onMouseEnter={() => prefetchCategory(category.id)}
                className="category-name"
              >
                {category.name}
              </Link>
            </header>
            {category.products?.length ? (
              <ul className="product-list">
                {category.products.map((product) => (
                  <li key={product.id}>
                    <Link
                      to={`/producto/${product.id}`}
                      onMouseEnter={() => prefetchProduct(product.id)}
                    >
                      {product.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No hay productos en esta categoría.</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
};

export default CategoriesPage;
