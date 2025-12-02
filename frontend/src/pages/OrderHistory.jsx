import { useQuery } from '@tanstack/react-query';
import { fetchOrderHistory } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { Link } from 'react-router-dom';

const OrderHistoryPage = () => {
  const { isAuthenticated } = useAuth();
  const { data: orders, isLoading, isError } = useQuery({
    queryKey: ['orders'],
    queryFn: fetchOrderHistory,
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <section>
        <header className="section-header">
          <h2>Historial de Compras</h2>
        </header>
        <div className="empty-state">
          <p>Debes iniciar sesión para ver tu historial de compras.</p>
          <Link to="/login" className="btn btn-primary">
            Iniciar Sesión
          </Link>
        </div>
      </section>
    );
  }

  if (isLoading) {
    return (
      <section>
        <header className="section-header">
          <h2>Historial de Compras</h2>
        </header>
        <p>Cargando historial...</p>
      </section>
    );
  }

  if (isError) {
    return (
      <section>
        <header className="section-header">
          <h2>Historial de Compras</h2>
        </header>
        <p>Error al cargar el historial de compras.</p>
      </section>
    );
  }

  if (!orders || orders.length === 0) {
    return (
      <section>
        <header className="section-header">
          <h2>Historial de Compras</h2>
        </header>
        <div className="empty-state">
          <p>No tienes compras realizadas aún.</p>
          <Link to="/" className="btn btn-primary">
            Ver productos
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <header className="section-header">
        <h2>Historial de Compras</h2>
      </header>
      <div className="orders-list">
        {orders.map((order) => (
          <article key={order.id} className="card order-card">
            <header className="order-header">
              <div>
                <h3>Pedido #{order.id}</h3>
                <p className="muted">
                  {new Date(order.created_at).toLocaleDateString('es-PE', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
              <div className="order-total">
                <strong>S/. {Number(order.total).toFixed(2)}</strong>
              </div>
            </header>
            <div className="order-details">
              <div className="order-info">
                <p>
                  <strong>Cliente:</strong> {order.customer_name}
                </p>
                {order.customer_email && (
                  <p>
                    <strong>Email:</strong> {order.customer_email}
                  </p>
                )}
                {order.customer_phone && (
                  <p>
                    <strong>Teléfono:</strong> {order.customer_phone}
                  </p>
                )}
                {order.shipping_address && (
                  <p>
                    <strong>Dirección:</strong> {order.shipping_address}
                  </p>
                )}
              </div>
              <div className="order-items">
                <h4>Productos:</h4>
                <ul>
                  {order.items.map((item, idx) => (
                    <li key={idx}>
                      {item.product_name} x {item.quantity} - S/. {Number(item.subtotal).toFixed(2)}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="order-summary">
                <p>
                  Subtotal: S/. {Number(order.subtotal).toFixed(2)}
                </p>
                {order.shipping_cost > 0 && (
                  <p>Envío: S/. {Number(order.shipping_cost).toFixed(2)}</p>
                )}
                <p className="order-total-line">
                  <strong>Total: S/. {Number(order.total).toFixed(2)}</strong>
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default OrderHistoryPage;

