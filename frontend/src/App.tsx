import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store/useAppStore';
import LoginPage from './pages/LoginPage';
import MenuPage from './pages/MenuPage';
import CartPage from './pages/CartPage';
import OrdersPage from './pages/OrdersPage';
import CourierPage from './pages/CourierPage';
import AdminDashboard from './pages/AdminDashboard';
import MonitoringPage from './pages/MonitoringPage';
import InfrastructurePage from './pages/InfrastructurePage';
import Navbar from './components/Navbar';
import NotificationToast from './components/NotificationToast';

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { currentUser, isAuthenticated } = useAppStore();
  if (!isAuthenticated || !currentUser) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(currentUser.role)) {
    // Redirect to role-appropriate home
    if (currentUser.role === 'USER') return <Navigate to="/menu" replace />;
    if (currentUser.role === 'COURIER') return <Navigate to="/courier" replace />;
    if (currentUser.role === 'ADMIN') return <Navigate to="/admin" replace />;
  }
  return <>{children}</>;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar />
      {children}
      <NotificationToast />
    </div>
  );
}

function HomeRedirect() {
  const { currentUser } = useAppStore();
  if (!currentUser) return <Navigate to="/login" replace />;
  if (currentUser.role === 'USER') return <Navigate to="/menu" replace />;
  if (currentUser.role === 'COURIER') return <Navigate to="/courier" replace />;
  return <Navigate to="/admin" replace />;
}

export default function App() {
  const { isAuthenticated } = useAppStore();

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={isAuthenticated ? <HomeRedirect /> : <LoginPage />} />

        {/* Маршруты пользователя */}
        <Route
          path="/menu"
          element={
            <ProtectedRoute roles={['USER']}>
              <AppLayout><MenuPage /></AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/cart"
          element={
            <ProtectedRoute roles={['USER']}>
              <AppLayout><CartPage /></AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute roles={['USER']}>
              <AppLayout><OrdersPage /></AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Маршруты курьера */}
        <Route
          path="/courier"
          element={
            <ProtectedRoute roles={['COURIER']}>
              <AppLayout><CourierPage /></AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Маршруты администратора */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AppLayout><AdminDashboard /></AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/monitoring"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AppLayout><MonitoringPage /></AppLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/infrastructure"
          element={
            <ProtectedRoute roles={['ADMIN']}>
              <AppLayout><InfrastructurePage /></AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Резервный маршрут */}
        <Route path="/" element={<HomeRedirect />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
