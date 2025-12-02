import PropTypes from 'prop-types';
import { Link, useOutletContext } from 'react-router-dom';

const ProductCard = ({ product, onAddToCart }) => {
  const { prefetchProduct, prefetchCategory } = useOutletContext();

  const hasLowStock = product.stock <= 5;

  return (
    <article className="card product-card">
      <div className="product-card-image-wrapper">
        {product.image ? (
          <img
            src={product.image}
            alt={product.name}
            className="product-card-image"
          />
        ) : (
          <div className="product-card-image-placeholder">🍰</div>
        )}
        {hasLowStock && (
          <span className="product-card-badge">
            {product.stock === 0 ? 'Agotado' : '¡Últimas unidades!'}
          </span>
        )}
      </div>
      <div className="product-card-body">
        <p className="product-category">
          <Link
            to={`/categorias/${product.category}`}
            onMouseEnter={() => prefetchCategory(product.category)}
          >
            {product.category_name}
          </Link>
        </p>
        <Link
          to={`/producto/${product.id}`}
          onMouseEnter={() => prefetchProduct(product.id)}
          className="product-name"
        >
          {product.name}
        </Link>
        <p className="product-price">
          <span className="old-price">
            S/. {(Number(product.price) * 1.15).toFixed(2)}
          </span>
          <span className="new-price">S/. {Number(product.price).toFixed(2)}</span>
        </p>
        <p className="promo-badge">Promo especial: 15% de descuento</p>
        <div className="product-meta">
          <span>Stock: {product.stock}</span>
        </div>
        <button
          className="btn btn-primary"
          disabled={product.stock <= 0}
          onClick={() => onAddToCart(product)}
        >
          Agregar al carrito
        </button>
      </div>
    </article>
  );
};

ProductCard.propTypes = {
  product: PropTypes.shape({
    id: PropTypes.number.isRequired,
    name: PropTypes.string.isRequired,
    price: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    stock: PropTypes.number.isRequired,
    category: PropTypes.number.isRequired,
    category_name: PropTypes.string,
    image: PropTypes.string,
    description: PropTypes.string,
  }).isRequired,
  onAddToCart: PropTypes.func.isRequired,
};

export default ProductCard;
