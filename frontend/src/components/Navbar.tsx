import { Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import {
  Package,
  ShoppingCart,
  LogOut,
  Cpu,
  ClipboardList,
  Bike,
  LayoutDashboard,
  Activity,
} from 'lucide-react';

export default function Navbar() {
  const { currentUser, logout, cart } = useAppStore();
  const location = useLocation();
  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  const isActive = (path: string) =>
    location.pathname === path
      ? 'bg-gray-800 text-white'
      : 'text-gray-400 hover:text-white hover:bg-gray-800/50';

  const userLinks = [
    { to: '/menu', icon: <Package className="w-4 h-4" />, label: 'Меню' },
    { to: '/orders', icon: <ClipboardList className="w-4 h-4" />, label: 'Мои заказы' },
  ];

  const courierLinks = [
    { to: '/courier', icon: <Bike className="w-4 h-4" />, label: 'Заказы' },
  ];

  const adminLinks = [
    { to: '/admin', icon: <LayoutDashboard className="w-4 h-4" />, label: 'Dashboard' },
    { to: '/monitoring', icon: <Activity className="w-4 h-4" />, label: 'Мониторинг' },
    { to: '/infrastructure', icon: <Cpu className="w-4 h-4" />, label: 'Инфраструктура' },
  ];

  const links =
    currentUser?.role === 'USER'
      ? userLinks
      : currentUser?.role === 'COURIER'
      ? courierLinks
      : adminLinks;

  return (
    <nav className="bg-gray-900 border-b border-gray-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center gap-4 h-14">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 flex-shrink-0">
            <div className="w-8 h-8 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg flex items-center justify-center">
              <Package className="w-4 h-4 text-white" />
            </div>
            <span className="text-white font-bold text-base hidden sm:block">DeliveryOS</span>
          </Link>

          {/* Nav links */}
          <div className="flex items-center gap-1 flex-1">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isActive(l.to)}`}
              >
                {l.icon}
                <span className="hidden sm:block">{l.label}</span>
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Cart (user only) */}
            {currentUser?.role === 'USER' && (
              <Link
                to="/cart"
                className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${isActive('/cart')}`}
              >
                <ShoppingCart className="w-4 h-4" />
                <span className="hidden sm:block">Корзина</span>
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-orange-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                    {cartCount}
                  </span>
                )}
              </Link>
            )}

            {/* Logout */}
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-gray-400 hover:text-red-400 hover:bg-red-900/20 transition-all"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:block">Выход</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
}
