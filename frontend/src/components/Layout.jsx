import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchProduct, fetchCategory, fetchCart } from '../services/api.js';
import { useAuth } from '../contexts/AuthContext.jsx';

const navLinkStyles = ({ isActive }) => ({
  fontWeight: isActive ? '700' : '500',
  color: '#ffffff',
  background: isActive ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)',
});

const Layout = () => {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, logout } = useAuth();

  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const { data: cartData } = useQuery({ 
    queryKey: ['cart'], 
    queryFn: fetchCart,
    enabled: isAuthenticated,
  });

  const cartCount = cartData?.items?.reduce((sum, item) => sum + (item.quantity ?? 0), 0) ?? 0;

  const showToast = (message, duration = 2000) => {
    setToastMessage(message);
    setToastVisible(true);
    window.clearTimeout(window.__toastTimeout);
    window.__toastTimeout = window.setTimeout(() => {
      setToastVisible(false);
    }, duration);
  };

  const prefetchProduct = (productId) => {
    queryClient.prefetchQuery({
      queryKey: ['product', productId],
      queryFn: () => fetchProduct(productId),
      staleTime: 1000 * 60,
    });
  };

  const prefetchCategory = (categoryId) => {
    queryClient.prefetchQuery({
      queryKey: ['category', categoryId],
      queryFn: () => fetchCategory(categoryId),
      staleTime: 1000 * 60,
    });
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <span className="brand-icon">🧁</span>
            <span className="brand-text">Pastelería Deliciosa</span>
          </div>
          <nav>
            <NavLink to="/" className="nav-link" style={navLinkStyles}>
              Inicio
            </NavLink>
            <NavLink to="/categorias" className="nav-link" style={navLinkStyles}>
              Categorías
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/carrito" className="nav-link nav-link-cart" style={navLinkStyles}>
                  Carrito
                  {cartCount > 0 && <span className="cart-count-badge">{cartCount}</span>}
                </NavLink>
                <NavLink to="/historial" className="nav-link" style={navLinkStyles}>
                  Historial
                </NavLink>
                <div className="user-menu">
                  <span className="user-name">{user?.username}</span>
                  <button onClick={logout} className="btn-logout">
                    Cerrar Sesión
                  </button>
                </div>
              </>
            ) : (
              <>
                <NavLink to="/login" className="nav-link" style={navLinkStyles}>
                  Iniciar Sesión
                </NavLink>
                <NavLink to="/registro" className="nav-link" style={navLinkStyles}>
                  Registrarse
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main>
        <Outlet context={{ prefetchProduct, prefetchCategory, showToast }} />
      </main>
      {toastVisible && <div className="toast">{toastMessage}</div>}
    </div>
  );
};

export default Layout;
