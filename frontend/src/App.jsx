import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthProvider } from './contexts/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import HomePage from './pages/Home.jsx'
import CategoriesPage from './pages/Categories.jsx'
import CategoryProductsPage from './pages/CategoryProducts.jsx'
import ProductDetailPage from './pages/ProductDetail.jsx'
import CartPage from './pages/Cart.jsx'
import CheckoutPage from './pages/Checkout.jsx'
import LoginPage from './pages/Login.jsx'
import RegisterPage from './pages/Register.jsx'
import OrderHistoryPage from './pages/OrderHistory.jsx'
import OrderSuccessPage from './pages/OrderSuccess.jsx'
import OrderPendingPage from './pages/OrderPending.jsx'

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="categorias" element={<CategoriesPage />} />
          <Route path="categorias/:categoryId" element={<CategoryProductsPage />} />
          <Route path="producto/:productId" element={<ProductDetailPage />} />
          <Route path="carrito" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="registro" element={<RegisterPage />} />
          <Route path="historial" element={<OrderHistoryPage />} />
          <Route path="orden-exitosa" element={<OrderSuccessPage />} />
          <Route path="orden-pendiente" element={<OrderPendingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}

export default App
