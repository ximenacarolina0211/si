import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchCart, createPaymentPreference } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';

const CheckoutPage = () => {
  const cartQuery = useQuery({ queryKey: ['cart'], queryFn: fetchCart });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    customer_name: user?.username || '',
    customer_email: user?.email || '',
    customer_phone: '',
    shipping_address: '',
    notes: '',
  });

  const paymentMutation = useMutation({
    mutationFn: createPaymentPreference,
    onSuccess: (data) => {
      // Si está en modo desarrollo sin Mercado Pago configurado
      if (data.mode === 'development') {
        queryClient.invalidateQueries({ queryKey: ['cart'] });
        queryClient.invalidateQueries({ queryKey: ['orders'] });
        navigate(`/orden-exitosa?order_id=${data.order_id}`);
        return;
      }
      
      // Redirigir a Mercado Pago para pago REAL (similar a PagoEfectivo)
      // El usuario será llevado a Mercado Pago donde puede pagar con:
      // - Tarjeta de crédito/débito
      // - Efectivo (en agentes, farmacias, etc.)
      // - Transferencia bancaria
      // - Y otros métodos disponibles
      const paymentUrl = data.payment_url || data.init_point || data.sandbox_init_point;
      if (paymentUrl) {
        // Redirigir inmediatamente a la página de pago de Mercado Pago
        window.location.href = paymentUrl;
      } else {
        setError('No se pudo obtener el link de pago de Mercado Pago');
        setIsProcessing(false);
      }
    },
    onError: (err) => {
      const errorMessage = err.response?.data?.detail || err.message || 'Error al crear la preferencia de pago';
      setError(errorMessage);
      setIsProcessing(false);
    },
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    setError('');

    try {
      const shippingAmount = cartQuery.data.total >= 50 ? 0 : 5;
      paymentMutation.mutate({
        ...formData,
        shipping_cost: shippingAmount,
      });
    } catch (err) {
      setError('Error inesperado al procesar el pedido');
      setIsProcessing(false);
    }
  };

  if (cartQuery.isLoading) {
    return <div>Cargando...</div>;
  }

  if (cartQuery.isError) {
    return <div>Error al cargar el carrito</div>;
  }

  if (!cartQuery.data?.items?.length) {
    return (
      <div className="empty-state">
        <p>Tu carrito está vacío.</p>
        <button onClick={() => navigate('/')} className="btn btn-primary">
          Ver productos
        </button>
      </div>
    );
  }

  const shippingAmount = cartQuery.data.total >= 50 ? 0 : 5;
  const total = cartQuery.data.total + shippingAmount;

  return (
    <section className="checkout-page">
      <header className="section-header">
        <h2>Checkout</h2>
      </header>
      <div className="checkout-layout">
        <div className="checkout-main">
          <form onSubmit={handleSubmit} className="checkout-form">
            <div className="checkout-section">
              <h3>Información de Contacto</h3>
              <div className="form-group">
                <label htmlFor="customer_name">Nombre completo *</label>
                <input
                  type="text"
                  id="customer_name"
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="customer_email">Email</label>
                <input
                  type="email"
                  id="customer_email"
                  value={formData.customer_email}
                  onChange={(e) => setFormData({ ...formData, customer_email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="customer_phone">Teléfono</label>
                <input
                  type="tel"
                  id="customer_phone"
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label htmlFor="shipping_address">Dirección de envío</label>
                <textarea
                  id="shipping_address"
                  value={formData.shipping_address}
                  onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })}
                  rows="3"
                />
              </div>
              <div className="form-group">
                <label htmlFor="notes">Notas adicionales</label>
                <textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows="2"
                />
              </div>
            </div>

            <div className="checkout-section">
              <h3>Método de Pago</h3>
              <div style={{ 
                padding: '1.25rem', 
                background: 'linear-gradient(135deg, #e3f2fd 0%, #f1f5f9 100%)', 
                borderRadius: '0.75rem',
                border: '2px solid #2196f3',
                marginBottom: '1.5rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '1.5rem' }}>💳</span>
                  <strong style={{ color: '#1976d2', fontSize: '1rem' }}>Pago Seguro con Mercado Pago</strong>
                </div>
                <p style={{ margin: 0, color: '#424242', fontSize: '0.9rem', lineHeight: '1.6' }}>
                  Al hacer clic en "Pagar con Mercado Pago", serás redirigido a la plataforma de Mercado Pago donde podrás elegir tu método de pago preferido:
                </p>
                <ul style={{ margin: '0.75rem 0 0 1.25rem', padding: 0, color: '#424242', fontSize: '0.9rem', lineHeight: '1.8' }}>
                  <li>💳 Tarjeta de crédito o débito</li>
                  <li>💵 Pago en efectivo (agentes, farmacias, bancos)</li>
                  <li>🏦 Transferencia bancaria</li>
                  <li>📱 Otros métodos disponibles</li>
                </ul>
                <p style={{ margin: '0.75rem 0 0', color: '#1976d2', fontSize: '0.85rem', fontWeight: '500' }}>
                  ✓ Pago 100% seguro y protegido
                </p>
              </div>
            </div>

            {error && <div className="error-message">{error}</div>}

            <button
              type="submit"
              disabled={isProcessing || paymentMutation.isPending}
              className="btn btn-primary btn-large"
            >
              {isProcessing || paymentMutation.isPending
                ? 'Procesando...'
                : `Pagar con Mercado Pago - S/. ${total.toFixed(2)}`}
            </button>
          </form>
        </div>
        <aside className="checkout-summary card">
          <h3>Resumen del Pedido</h3>
          <div className="summary-item">
            <span>Subtotal:</span>
            <span>S/. {cartQuery.data.total.toFixed(2)}</span>
          </div>
          <div className="summary-item">
            <span>Envío:</span>
            <span>{shippingAmount === 0 ? 'Gratis' : `S/. ${shippingAmount.toFixed(2)}`}</span>
          </div>
          <div className="summary-item summary-total">
            <span>Total:</span>
            <span>S/. {total.toFixed(2)}</span>
          </div>
          <div className="checkout-items">
            {cartQuery.data.items.map((item) => (
              <div key={item.id} className="checkout-item">
                <span>{item.name} x {item.quantity}</span>
                <span>S/. {item.subtotal.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
};

export default CheckoutPage;
