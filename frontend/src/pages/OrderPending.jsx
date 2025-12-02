import { Link, useSearchParams } from 'react-router-dom';

const OrderPendingPage = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id');

  return (
    <section className="order-success">
      <div className="success-card">
        <div className="success-icon" style={{ background: '#fbbf24' }}>⏳</div>
        <h2>Pago Pendiente</h2>
        <p>Tu pedido está siendo procesado. Te notificaremos cuando se confirme el pago.</p>
        {orderId && (
          <p style={{ fontSize: '0.9rem', color: '#64748b', marginTop: '0.5rem' }}>
            Número de pedido: #{orderId}
          </p>
        )}
        <div className="success-actions">
          <Link to="/" className="btn btn-primary">
            Volver al Inicio
          </Link>
          <Link to="/historial" className="btn btn-secondary">
            Ver Historial de Compras
          </Link>
        </div>
      </div>
    </section>
  );
};

export default OrderPendingPage;

