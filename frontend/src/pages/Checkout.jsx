import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchCart, createPaymentPreference, createStripePaymentIntent } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import StripePayment from '../components/StripePayment.jsx';

const CheckoutPage = () => {
  const cartQuery = useQuery({ queryKey: ['cart'], queryFn: fetchCart });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('mercado_pago'); // 'mercado_pago' o 'stripe'
  const [stripeData, setStripeData] = useState(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [formData, setFormData] = useState({
    customer_name: user?.username || '',
    customer_email: user?.email || '',
    customer_phone: '',
    shipping_address: '',
    notes: '',
  });

  const mercadoPagoMutation = useMutation({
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

  const stripeMutation = useMutation({
    mutationFn: createStripePaymentIntent,
    onSuccess: (data) => {
      setStripeData({
        clientSecret: data.client_secret,
        publishableKey: data.publishable_key,
        orderId: data.order_id,
      });
      setIsProcessing(false);
    },
    onError: (err) => {
      const errorMessage = err.response?.data?.detail || err.message || 'Error al crear el payment intent';
      setError(errorMessage);
      setIsProcessing(false);
    },
  });

  const handlePaymentMethodChange = (method) => {
    setPaymentMethod(method);
    setStripeData(null);
    setError('');
  };

  const handleStripeSuccess = () => {
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    navigate(`/orden-exitosa?order_id=${stripeData.orderId}`);
  };

  const handleStripeError = (err) => {
    setError(err.message || 'Error al procesar el pago con Stripe');
  };

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setError('La geolocalización no está disponible en tu navegador');
      return;
    }

    setIsGettingLocation(true);
    setError('');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          
          // Usar Nominatim (OpenStreetMap) para obtener la dirección
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1&accept-language=es`
          );
          
          if (!response.ok) {
            throw new Error('Error al obtener la dirección');
          }

          const data = await response.json();
          
          if (data && data.address) {
            const address = data.address;
            const addressParts = [];
            
            if (address.road) addressParts.push(address.road);
            if (address.house_number) addressParts.push(address.house_number);
            if (address.suburb || address.neighbourhood) addressParts.push(address.suburb || address.neighbourhood);
            if (address.city || address.town || address.village) addressParts.push(address.city || address.town || address.village);
            if (address.state) addressParts.push(address.state);
            if (address.postcode) addressParts.push(address.postcode);
            
            const fullAddress = addressParts.join(', ') || data.display_name;
            
            setFormData({
              ...formData,
              shipping_address: fullAddress,
            });
          } else {
            setFormData({
              ...formData,
              shipping_address: data.display_name || `Lat: ${latitude}, Lon: ${longitude}`,
            });
          }
          
          setIsGettingLocation(false);
        } catch (err) {
          setError('Error al obtener la dirección. Intenta ingresarla manualmente.');
          setIsGettingLocation(false);
        }
      },
      (error) => {
        let errorMessage = 'Error al obtener tu ubicación. ';
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage += 'Permiso de ubicación denegado.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage += 'Ubicación no disponible.';
            break;
          case error.TIMEOUT:
            errorMessage += 'Tiempo de espera agotado.';
            break;
          default:
            errorMessage += 'Error desconocido.';
            break;
        }
        setError(errorMessage);
        setIsGettingLocation(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsProcessing(true);
    setError('');

    e.preventDefault();
    setIsProcessing(true);
    setError('');

    try {
      const shippingAmount = cartQuery.data.total >= 50 ? 0 : 5;
      
      if (paymentMethod === 'stripe') {
        stripeMutation.mutate({
          ...formData,
          shipping_cost: shippingAmount,
        });
      } else {
        mercadoPagoMutation.mutate({
          ...formData,
          shipping_cost: shippingAmount,
        });
      }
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <label htmlFor="shipping_address" style={{ marginBottom: 0 }}>Dirección de envío</label>
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={isGettingLocation}
                    className="btn-location"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.85rem',
                      background: 'var(--turquoise)',
                      color: 'var(--white)',
                      border: 'none',
                      borderRadius: '0.5rem',
                      cursor: isGettingLocation ? 'not-allowed' : 'pointer',
                      fontWeight: '600',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      opacity: isGettingLocation ? 0.7 : 1,
                      transition: 'all 0.3s ease',
                    }}
                  >
                    {isGettingLocation ? (
                      <>
                        <span>🔄</span>
                        <span>Detectando...</span>
                      </>
                    ) : (
                      <>
                        <span>📍</span>
                        <span>Agregar mi ubicación</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="shipping_address"
                  value={formData.shipping_address}
                  onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })}
                  rows="3"
                  placeholder="Ingresa tu dirección o usa el botón para detectarla automáticamente"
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
              
              <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('stripe')}
                  className={`payment-method-btn ${paymentMethod === 'stripe' ? 'active' : ''}`}
                  style={{
                    flex: 1,
                    minWidth: '200px',
                    padding: '1rem',
                    borderRadius: '0.75rem',
                    border: `2px solid ${paymentMethod === 'stripe' ? 'var(--pink)' : 'var(--alabaster)'}`,
                    background: paymentMethod === 'stripe' ? 'var(--alabaster)' : 'var(--white)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                  }}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>💳</div>
                  <strong style={{ display: 'block', marginBottom: '0.25rem' }}>Stripe / Google Pay</strong>
                  <small style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>
                    Tarjeta, Google Pay, Apple Pay
                  </small>
                </button>

                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('mercado_pago')}
                  className={`payment-method-btn ${paymentMethod === 'mercado_pago' ? 'active' : ''}`}
                  style={{
                    flex: 1,
                    minWidth: '200px',
                    padding: '1rem',
                    borderRadius: '0.75rem',
                    border: `2px solid ${paymentMethod === 'mercado_pago' ? 'var(--pink)' : 'var(--alabaster)'}`,
                    background: paymentMethod === 'mercado_pago' ? 'var(--alabaster)' : 'var(--white)',
                    cursor: 'pointer',
                    transition: 'all 0.3s ease',
                  }}
                >
                  <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>💵</div>
                  <strong style={{ display: 'block', marginBottom: '0.25rem' }}>Mercado Pago</strong>
                  <small style={{ color: 'var(--text-light)', fontSize: '0.85rem' }}>
                    Tarjeta, Efectivo, Transferencia
                  </small>
                </button>
              </div>

              {paymentMethod === 'stripe' && !stripeData && (
                <div style={{ 
                  padding: '1.25rem', 
                  background: 'linear-gradient(135deg, var(--alabaster) 0%, var(--blond) 100%)', 
                  borderRadius: '0.75rem',
                  border: '2px solid var(--turquoise)',
                  marginBottom: '1.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '1.5rem' }}>💳</span>
                    <strong style={{ color: 'var(--pink)', fontSize: '1rem' }}>Pago con Stripe</strong>
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-dark)', fontSize: '0.9rem', lineHeight: '1.6' }}>
                    Completa el formulario y haz clic en "Continuar con Stripe" para pagar con tarjeta, Google Pay o Apple Pay.
                  </p>
                </div>
              )}

              {paymentMethod === 'mercado_pago' && (
                <div style={{ 
                  padding: '1.25rem', 
                  background: 'linear-gradient(135deg, var(--alabaster) 0%, var(--blond) 100%)', 
                  borderRadius: '0.75rem',
                  border: '2px solid var(--turquoise)',
                  marginBottom: '1.5rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                    <span style={{ fontSize: '1.5rem' }}>💵</span>
                    <strong style={{ color: 'var(--pink)', fontSize: '1rem' }}>Pago Seguro con Mercado Pago</strong>
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-dark)', fontSize: '0.9rem', lineHeight: '1.6' }}>
                    Serás redirigido a Mercado Pago donde podrás elegir tu método de pago preferido.
                  </p>
                </div>
              )}
            </div>

            {error && <div className="error-message">{error}</div>}

            {paymentMethod === 'stripe' && stripeData ? (
              <StripePayment
                clientSecret={stripeData.clientSecret}
                publishableKey={stripeData.publishableKey}
                orderId={stripeData.orderId}
                onSuccess={handleStripeSuccess}
                onError={handleStripeError}
              />
            ) : (
              <button
                type="submit"
                disabled={isProcessing || mercadoPagoMutation.isPending || stripeMutation.isPending}
                className="btn btn-primary btn-large"
              >
                {isProcessing || mercadoPagoMutation.isPending || stripeMutation.isPending
                  ? 'Procesando...'
                  : paymentMethod === 'stripe'
                    ? `Continuar con Stripe - S/. ${total.toFixed(2)}`
                    : `Pagar con Mercado Pago - S/. ${total.toFixed(2)}`}
              </button>
            )}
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
