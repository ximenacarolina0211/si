import { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';


const CheckoutForm = ({ clientSecret, orderId, onSuccess, onError }) => {
  const stripe = useStripe();
  const elements = useElements();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setError('');

    try {
      const { error: submitError } = await elements.submit();
      if (submitError) {
        setError(submitError.message);
        setIsProcessing(false);
        return;
      }

      const { error: confirmError, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret,
        confirmParams: {
          return_url: `${window.location.origin}/orden-exitosa?order_id=${orderId}`,
        },
        redirect: 'if_required',
      });

      if (confirmError) {
        setError(confirmError.message);
        setIsProcessing(false);
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        onSuccess();
      }
    } catch (err) {
      setError(err.message || 'Error al procesar el pago');
      setIsProcessing(false);
      onError(err);
    }
  };


  return (
    <form onSubmit={handleSubmit} className="stripe-payment-form">
      <PaymentElement />
      
      {error && <div className="error-message" style={{ marginTop: '1rem' }}>{error}</div>}

      <div style={{ marginTop: '1.5rem' }}>
        <button
          type="submit"
          disabled={isProcessing || !stripe}
          className="btn btn-primary btn-large"
        >
          {isProcessing ? 'Procesando...' : 'Pagar'}
        </button>
      </div>
      
      <div style={{ marginTop: '1rem', fontSize: '0.85rem', color: 'var(--text-light)', textAlign: 'center' }}>
        <p>💳 Google Pay y Apple Pay están disponibles automáticamente si tu navegador los soporta</p>
      </div>
    </form>
  );
};

const StripePayment = ({ clientSecret, publishableKey, orderId, onSuccess, onError }) => {
  if (!publishableKey || !clientSecret) {
    return <div className="error-message">Stripe no está configurado correctamente</div>;
  }

  const stripePromise = loadStripe(publishableKey);

  const options = {
    clientSecret,
    appearance: {
      theme: 'stripe',
      variables: {
        colorPrimary: '#FF637D',
        colorBackground: '#ffffff',
        colorText: '#2d3436',
        colorDanger: '#e74c3c',
        fontFamily: 'Poppins, system-ui, sans-serif',
        spacingUnit: '4px',
        borderRadius: '12px',
      },
    },
  };

  return (
    <Elements stripe={stripePromise} options={options}>
      <CheckoutForm
        clientSecret={clientSecret}
        orderId={orderId}
        onSuccess={onSuccess}
        onError={onError}
      />
    </Elements>
  );
};

export default StripePayment;

