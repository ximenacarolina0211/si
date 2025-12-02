import { Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthProvider } from './contexts/AuthContext.jsx'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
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
          <Route path="login" element={<LoginPage />} />
          <Route path="registro" element={<RegisterPage />} />
          <Route 
            index 
            element={
              <ProtectedRoute>
                <HomePage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="categorias" 
            element={
              <ProtectedRoute>
                <CategoriesPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="categorias/:categoryId" 
            element={
              <ProtectedRoute>
                <CategoryProductsPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="producto/:productId" 
            element={
              <ProtectedRoute>
                <ProductDetailPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="carrito" 
            element={
              <ProtectedRoute>
                <CartPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="checkout" 
            element={
              <ProtectedRoute>
                <CheckoutPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="historial" 
            element={
              <ProtectedRoute>
                <OrderHistoryPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="orden-exitosa" 
            element={
              <ProtectedRoute>
                <OrderSuccessPage />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="orden-pendiente" 
            element={
              <ProtectedRoute>
                <OrderPendingPage />
              </ProtectedRoute>
            } 
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}

export default App
