import axios from 'axios';

const apiBase = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');

export const apiClient = axios.create({
  baseURL: apiBase,
  withCredentials: true,
});

// Interceptor para agregar token de autenticación
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Token ${token}`;
  }
  return config;
});

// Interceptor de respuesta para manejar errores de autenticación
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Si hay un error 401, limpiar el token
      localStorage.removeItem('authToken');
    }
    return Promise.reject(error);
  }
);

const sanitizeId = (value) => (typeof value === 'number' ? value : Number(value));

export const fetchProducts = async (params = {}) => {
  const { data } = await apiClient.get('/products/', { params });
  return data;
};

export const fetchProduct = async (productId) => {
  const id = sanitizeId(productId);
  const { data } = await apiClient.get(`/products/${id}/`);
  return data;
};

export const fetchCategories = async () => {
  const { data } = await apiClient.get('/categories/');
  return data;
};

export const fetchCategory = async (categoryId) => {
  const id = sanitizeId(categoryId);
  const { data } = await apiClient.get(`/categories/${id}/`);
  return data;
};

export const fetchCart = async () => {
  const { data } = await apiClient.get('/cart/');
  return data;
};

export const addToCartRequest = async ({ productId, quantity }) => {
  const { data } = await apiClient.post('/cart/', {
    product_id: productId,
    quantity,
  });
  return data;
};

export const updateCartRequest = async ({ productId, quantity }) => {
  const { data } = await apiClient.patch('/cart/', {
    product_id: productId,
    quantity,
  });
  return data;
};

export const deleteCartItemRequest = async (productId) => {
  const { data } = await apiClient.delete('/cart/', {
    data: { product_id: productId },
  });
  return data;
};

export const clearCartRequest = async () => {
  const { data } = await apiClient.delete('/cart/');
  return data;
};

// Autenticación
export const registerRequest = async ({ username, email, password, password2 }) => {
  const { data } = await apiClient.post('/auth/register/', {
    username,
    email,
    password,
    password2,
  });
  return data;
};

export const loginRequest = async ({ username, password }) => {
  const { data } = await apiClient.post('/auth/login/', {
    username,
    password,
  });
  return data;
};

export const fetchUserInfo = async () => {
  try {
    const { data } = await apiClient.get('/auth/user/');
    return data;
  } catch (error) {
    // Si no hay token o el token es inválido, retornar null
    if (error.response?.status === 401) {
      localStorage.removeItem('authToken');
      return null;
    }
    throw error;
  }
};

export const googleAuthRequest = async (token) => {
  const { data } = await apiClient.post('/auth/google/', { token });
  return data;
};

// Checkout
export const checkoutRequest = async (checkoutData) => {
  const { data } = await apiClient.post('/checkout/', checkoutData);
  return data;
};

// Historial de compras
export const fetchOrderHistory = async () => {
  const { data } = await apiClient.get('/orders/');
  return data;
};

// Mercado Pago
export const createPaymentPreference = async (checkoutData) => {
  const { data } = await apiClient.post('/payments/create-preference/', checkoutData);
  return data;
};

// Stripe
export const createStripePaymentIntent = async (checkoutData) => {
  const { data } = await apiClient.post('/payments/stripe/create-intent/', checkoutData);
  return data;
};

export const api = {
  fetchProducts,
  fetchProduct,
  fetchCategories,
  fetchCategory,
  fetchCart,
  addToCartRequest,
  updateCartRequest,
  deleteCartItemRequest,
  clearCartRequest,
  registerRequest,
  loginRequest,
  fetchUserInfo,
  googleAuthRequest,
  checkoutRequest,
  fetchOrderHistory,
  createPaymentPreference,
  createStripePaymentIntent,
};
