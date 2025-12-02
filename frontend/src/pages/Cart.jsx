import { useMemo } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchCart } from '../services/api.js';
import { useCartMutations } from '../hooks/useCartMutations.js';

const CartPage = () => {
  const cartQuery = useQuery({ queryKey: ['cart'], queryFn: fetchCart });
  const { updateCartItem, removeFromCart, clearCart } = useCartMutations();
  const { prefetchProduct, prefetchCategory } = useOutletContext();
  const navigate = useNavigate();

  const handleIncrease = (item) => {
    const nextQuantity = Math.min(item.quantity + 1, item.stock);
    if (nextQuantity !== item.quantity) {
      updateCartItem.mutate({ productId: item.id, quantity: nextQuantity });
    }
  };

  const handleDecrease = (item) => {
    const nextQuantity = item.quantity - 1;
    updateCartItem.mutate({ productId: item.id, quantity: nextQuantity });
  };

  const handleRemove = (itemId) => {
    removeFromCart.mutate({ productId: itemId });
  };

  const handleClearCart = () => {
    clearCart.mutate();
  };

  const content = useMemo(() => {
    if (cartQuery.isLoading) {
      return <p>Cargando carrito...</p>;
    }
    if (cartQuery.isError) {
      return <p>Error al cargar el carrito: {cartQuery.error.message}</p>;
    }
    if (!cartQuery.data?.items?.length) {
      return (
        <div className="empty-state">
          <p>Tu carrito está vacío.</p>
          <Link to="/" className="btn btn-primary">
            Ver productos
          </Link>
        </div>
      );
    }

    const productsTotal = cartQuery.data.total ?? 0;
    const FREE_SHIPPING_THRESHOLD = 50;
    const SHIPPING_COST = 5;
    const qualifiesForFreeShipping = productsTotal >= FREE_SHIPPING_THRESHOLD;
    const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - productsTotal);
    const shippingAmount = qualifiesForFreeShipping ? 0 : SHIPPING_COST;
    const grandTotal = productsTotal + shippingAmount;

    return (
      <div className="cart-layout">
        <div className="cart-items">
          {cartQuery.data.items.map((item) => (
            <article key={item.id} className="card cart-item">
              <header>
                <Link
                  to={`/producto/${item.id}`}
                  onMouseEnter={() => prefetchProduct(item.id)}
                  className="product-name"
                >
                  {item.name}
                </Link>
                <span className="muted">
                  <Link
                    to={`/categorias/${item.category}`}
                    onMouseEnter={() => prefetchCategory(item.category)}
                  >
                    {item.category_name}
                  </Link>
                </span>
              </header>
              <div className="cart-item-body">
                <p>S/. {Number(item.price).toFixed(2)}</p>
                <div className="quantity-control">
                  <button
                    className="btn"
                    onClick={() => handleDecrease(item)}
                    disabled={item.quantity <= 1 || updateCartItem.isPending}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    className="btn"
                    onClick={() => handleIncrease(item)}
                    disabled={item.quantity >= item.stock || updateCartItem.isPending}
                  >
                    +
                  </button>
                </div>
                <p>
                  Subtotal: S/.{' '}
                  {item.subtotal.toFixed
                    ? item.subtotal.toFixed(2)
                    : Number(item.subtotal).toFixed(2)}
                </p>
              </div>
              <footer>
                <small>Stock disponible: {item.stock}</small>
                <button className="btn btn-danger" onClick={() => handleRemove(item.id)}>
                  Quitar
                </button>
              </footer>
            </article>
          ))}
        </div>
        <aside className="card cart-summary">
          <h3>Resumen</h3>
          <p>Subtotal productos: S/. {productsTotal.toFixed(2)}</p>
          <p>
            Envío:{' '}
            {qualifiesForFreeShipping ? (
              <span>Gratis</span>
            ) : (
              <>S/. {SHIPPING_COST.toFixed(2)}</>
            )}
          </p>
          <p className="cart-total">Total: S/. {grandTotal.toFixed(2)}</p>
          <p className="shipping-message">
            {qualifiesForFreeShipping
              ? '¡Felicitaciones! Tienes envío gratis.'
              : `Agrega S/. ${remainingForFreeShipping.toFixed(2)} más para envío gratis.`}
          </p>
          <button
            className="btn btn-danger"
            onClick={handleClearCart}
            disabled={clearCart.isPending}
          >
            Vaciar carrito
          </button>
          <button
            className="btn btn-primary btn-large"
            onClick={() => navigate('/checkout')}
            style={{ marginTop: '1rem', width: '100%' }}
          >
            Proceder al Pago
          </button>
        </aside>
      </div>
    );
  }, [cartQuery.data, cartQuery.error, cartQuery.isError, cartQuery.isLoading, clearCart.isPending, prefetchCategory, prefetchProduct, removeFromCart, updateCartItem.isPending]);

  return (
    <section>
      <header className="section-header">
        <h2>Tu carrito</h2>
      </header>
      {content}
    </section>
  );
};

export default CartPage;
