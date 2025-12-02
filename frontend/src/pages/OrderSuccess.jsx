import { Link, useSearchParams } from 'react-router-dom';

const OrderSuccessPage = () => {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get('order_id');

  return (
    <section className="order-success">
      <div className="success-card">
        <div className="success-icon">✓</div>
        <h2>¡Pedido Realizado con Éxito!</h2>
        <p>Gracias por tu compra. Tu pedido ha sido procesado correctamente.</p>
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

export default OrderSuccessPage;

