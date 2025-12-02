import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { fetchProducts, fetchCategories } from '../services/api.js';
import ProductCard from '../components/ProductCard.jsx';
import { useCartMutations } from '../hooks/useCartMutations.js';

const HomePage = () => {
  const { showToast } = useOutletContext();
  const productsQuery = useQuery({ queryKey: ['products'], queryFn: fetchProducts });
  const categoriesQuery = useQuery({ queryKey: ['categories'], queryFn: fetchCategories });
  const { addToCart } = useCartMutations();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  const handleAddToCart = (product) => {
    addToCart.mutate({ productId: product.id, quantity: 1, product });
    if (showToast) {
      showToast('¡Producto añadido al carrito!');
    }
  };

  const content = useMemo(() => {
    if (productsQuery.isLoading) {
      return <p>Cargando productos...</p>;
    }
    if (productsQuery.isError) {
      return <p>Error al cargar productos: {productsQuery.error.message}</p>;
    }
    const rawProducts = Array.isArray(productsQuery.data)
      ? productsQuery.data
      : productsQuery.data?.results ?? [];

    if (!rawProducts.length) {
      return <p>No hay productos disponibles.</p>;
    }

    const normalizedSearch = searchTerm.trim().toLowerCase();
    let filteredProducts = normalizedSearch
      ? rawProducts.filter((product) =>
          product.name.toLowerCase().includes(normalizedSearch),
        )
      : rawProducts;

    if (selectedCategory !== 'all') {
      filteredProducts = filteredProducts.filter(
        (product) => product.category === selectedCategory,
      );
    }

    if (!filteredProducts.length) {
      return <p>No hay productos que coincidan con la búsqueda.</p>;
    }
    return (
      <div className="grid">
        {filteredProducts.map((product) => (
          <ProductCard key={product.id} product={product} onAddToCart={handleAddToCart} />
        ))}
      </div>
    );
  }, [
    productsQuery.data,
    productsQuery.error,
    productsQuery.isError,
    productsQuery.isLoading,
    searchTerm,
    selectedCategory,
  ]);

  return (
    <section>
      <div className="hero">
        <div className="hero-content">
          <h1 className="hero-title">Pastelería Deliciosa</h1>
          <p className="hero-subtitle">
            Los mejores postres y panes artesanales de la ciudad. Disfruta de tortas, cupcakes y
            más, siempre frescos.
          </p>
          <div className="hero-actions">
            <a href="#products" className="btn btn-primary">
              Ver productos
            </a>
          </div>
        </div>
      </div>

      <header className="section-header">
        <h2>Productos</h2>
        <div className="search-bar">
          <input
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Buscar productos por nombre..."
          />
        </div>
      </header>

      <div className="category-tabs">
        <button
          type="button"
          className={`category-tab ${selectedCategory === 'all' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('all')}
        >
          Todos
        </button>
        {categoriesQuery.data?.map((category) => (
          <button
            key={category.id}
            type="button"
            className={`category-tab ${selectedCategory === category.id ? 'active' : ''}`}
            onClick={() => setSelectedCategory(category.id)}
          >
            {category.name}
          </button>
        ))}
      </div>

      <div id="products">{content}</div>
    </section>
  );
};

export default HomePage;
