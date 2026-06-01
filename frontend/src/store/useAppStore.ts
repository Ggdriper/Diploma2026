import { create } from 'zustand';
import { authApi, productsApi, ordersApi, deliveryApi, notificationsApi, paymentApi } from '../api/api';
import type { User, Product, Order, Notification, DeliveryInfo, Courier } from '../api/api';

export type { User, Product, Order, Notification, DeliveryInfo, Courier };

export interface CartItem {
  product: Product;
  quantity: number;
  removedOptions?: string[];
  addedOptions?: string[];
}

interface AppState {
  // Аутентификация
  currentUser: User | null;
  isAuthenticated: boolean;
  authLoading: boolean;
  authError: string | null;

  // Продукты
  products: Product[];
  productsLoading: boolean;

  // Корзина (локально)
  cart: CartItem[];

  // Заказы
  orders: Order[];
  ordersLoading: boolean;

  // Доставка
  deliveryInfo: DeliveryInfo | null;
  deliveryLoading: boolean;
  deliveryError: string | null;

  // Курьеры
  couriers: Courier[];

  // Уведомления
  notifications: Notification[];

  // Всплывающие уведомления (только UI)
  toasts: { id: string; message: string; type: 'success' | 'error' | 'info' | 'warning' }[];

  // Действия
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  loadCurrentUser: () => Promise<void>;

  loadProducts: () => Promise<void>;
  addToCart: (product: Product, removedOptions?: string[], addedOptions?: string[]) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;

  placeOrder: (deliveryAddress: string, latitude?: number | null, longitude?: number | null, deliveryCost?: number) => Promise<Order | null>;
  loadMyOrders: () => Promise<void>;
  loadAllOrders: () => Promise<void>;
  loadAvailableOrders: () => Promise<void>;
  loadCourierOrders: (courierId: string) => Promise<void>;
  payOrder: (orderId: string, amount: number) => Promise<boolean>;
  acceptOrder: (courierId: string, orderId: string) => Promise<boolean>;
  startDelivery: (courierId: string, orderId: string) => Promise<boolean>;

  fetchDeliveryInfo: (address: string) => Promise<void>;

  loadCouriers: () => Promise<void>;
  loadNotifications: () => Promise<void>;

  addToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  removeToast: (id: string) => void;
}

export function getFastProductImage(product: Product): string {
  const category = product.category || '';
  let emoji = '🍔';
  let startColor = '%23ef4444';
  let endColor = '%23f97316';
  
  if (category === 'Хотдоги') {
    emoji = '🌭';
    startColor = '%23f97316';
    endColor = '%23f59e0b';
  } else if (category === 'Бургеры') {
    emoji = '🍔';
    startColor = '%23ef4444';
    endColor = '%23f97316';
  } else if (category === 'Боксы') {
    emoji = '🍱';
    startColor = '%23eab308';
    endColor = '%23d97706';
  } else if (category === 'Шаурма') {
    emoji = '🥙';
    startColor = '%2310b981';
    endColor = '%2314b8a6';
  } else if (category === 'Биг Доги') {
    emoji = '🌭';
    startColor = '%23f43f5e';
    endColor = '%23e11d48';
  } else if (category === 'Напитки') {
    emoji = '🥤';
    startColor = '%233b82f6';
    endColor = '%236366f1';
  } else if (category === 'Добавки') {
    emoji = '🍟';
    startColor = '%238b5cf6';
    endColor = '%23d946ef';
  }
  
  return `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
    <defs>
      <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${startColor}"/>
        <stop offset="100%" stop-color="${endColor}"/>
      </linearGradient>
    </defs>
    <rect width="300" height="200" fill="url(%23g)"/>
    <rect width="300" height="200" fill="black" fill-opacity="0.15"/>
    <circle cx="150" cy="95" r="50" fill="white" fill-opacity="0.2"/>
    <text x="150" y="115" text-anchor="middle" font-size="64">${emoji}</text>
  </svg>`;
}

function loadStoredUser(): User | null {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export const useAppStore = create<AppState>((set, get) => ({
  currentUser: loadStoredUser(),
  isAuthenticated: !!localStorage.getItem('token'),
  authLoading: false,
  authError: null,

  products: [],
  productsLoading: false,

  cart: [],

  orders: [],
  ordersLoading: false,

  deliveryInfo: null,
  deliveryLoading: false,
  deliveryError: null,

  couriers: [],
  notifications: [],
  toasts: [],

  // ── Аутентификация ─────────────────────────────────────────────────────

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const { data } = await authApi.login(email, password);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      set({ currentUser: data.user, isAuthenticated: true, authLoading: false });
      return true;
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Неверный email или пароль';
      set({ authError: msg, authLoading: false });
      return false;
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ currentUser: null, isAuthenticated: false, cart: [], orders: [] });
  },

  loadCurrentUser: async () => {
    try {
      const { data } = await authApi.me();
      localStorage.setItem('user', JSON.stringify(data));
      set({ currentUser: data, isAuthenticated: true });
    } catch {
      get().logout();
    }
  },

  // ── Продукты ─────────────────────────────────────────────────────────────

  loadProducts: async () => {
    set({ productsLoading: true });
    try {
      const { data } = await productsApi.getAll();
      const mapped = data.map((p) => ({
        ...p,
        imageUrl: getFastProductImage(p),
      }));
      set({ products: mapped, productsLoading: false });
    } catch {
      set({ productsLoading: false });
    }
  },

  // ── Корзина ──────────────────────────────────────────────────────────────

  addToCart: (product, removedOptions = [], addedOptions = []) => set((s) => {
    const existing = s.cart.find((i) => 
      i.product.id === product.id && 
      JSON.stringify(i.removedOptions) === JSON.stringify(removedOptions) &&
      JSON.stringify(i.addedOptions) === JSON.stringify(addedOptions)
    );
    if (existing) {
      return { cart: s.cart.map((i) => 
        i.product.id === product.id && 
        JSON.stringify(i.removedOptions) === JSON.stringify(removedOptions) &&
        JSON.stringify(i.addedOptions) === JSON.stringify(addedOptions)
          ? { ...i, quantity: i.quantity + 1 } 
          : i
      )};
    }
    return { cart: [...s.cart, { product, quantity: 1, removedOptions, addedOptions }] };
  }),

  removeFromCart: (productId) => set((s) => ({
    cart: s.cart.filter((i) => i.product.id !== productId),
  })),

  updateCartQty: (productId, qty) => set((s) => ({
    cart: qty <= 0
      ? s.cart.filter((i) => i.product.id !== productId)
      : s.cart.map((i) => i.product.id === productId ? { ...i, quantity: qty } : i),
  })),

  clearCart: () => set({ cart: [] }),

  // ── Заказы ────────────────────────────────────────────────────────────────

  placeOrder: async (deliveryAddress, latitude = null, longitude = null, deliveryCost = undefined) => {
    const { cart } = get();
    if (!cart.length) return null;
    try {
      const { data } = await ordersApi.create({
        deliveryAddress,
        items: cart.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          removedOptions: i.removedOptions,
          addedOptions: i.addedOptions
        })),
        latitude,
        longitude,
        deliveryCost,
      });
      set((s) => ({ orders: [data, ...s.orders] }));
      get().clearCart();
      get().addToast('Заказ успешно создан!', 'success');
      return data;
    } catch {
      get().addToast('Ошибка при создании заказа', 'error');
      return null;
    }
  },

  loadMyOrders: async () => {
    set({ ordersLoading: true });
    try {
      const { data } = await ordersApi.myOrders();
      set({ orders: data, ordersLoading: false });
    } catch {
      set({ ordersLoading: false });
    }
  },

  loadAllOrders: async () => {
    set({ ordersLoading: true });
    try {
      const { data } = await ordersApi.getAll();
      set({ orders: data, ordersLoading: false });
    } catch {
      set({ ordersLoading: false });
    }
  },

  loadAvailableOrders: async () => {
    set({ ordersLoading: true });
    try {
      const { data } = await ordersApi.getAvailable();
      set({ orders: data, ordersLoading: false });
    } catch {
      set({ ordersLoading: false });
    }
  },

  loadCourierOrders: async (courierId: string) => {
    set({ ordersLoading: true });
    try {
      const { data } = await ordersApi.byCourier(courierId);
      set({ orders: data, ordersLoading: false });
    } catch {
      set({ ordersLoading: false });
    }
  },

  payOrder: async (orderId, amount) => {
    try {
      const { data, status } = await paymentApi.process(orderId, amount);
      if (data?.status !== 'COMPLETED') {
        const msg = data?.message || 'Оплата не прошла';
        get().addToast(msg, 'error');
        await get().loadMyOrders();
        return false;
      }
      get().addToast('Оплата успешно проведена!', 'success');
      await get().loadMyOrders();
      return true;
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Ошибка при проведении оплаты';
      get().addToast(msg, 'error');
      await get().loadMyOrders();
      return false;
    }
  },

  acceptOrder: async (courierId, orderId) => {
    try {
      await deliveryApi.acceptOrder(courierId, orderId);
      get().addToast('Вы приняли заказ к доставке!', 'success');
      await get().loadAvailableOrders(); // перезагрузка
      return true;
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Ошибка при принятии заказа';
      get().addToast(errMsg, 'error');
      return false;
    }
  },

  startDelivery: async (courierId, orderId) => {
    try {
      await deliveryApi.startDelivery(courierId, orderId);
      get().addToast('Доставка началась!', 'info');
      await get().loadAvailableOrders(); // перезагрузка
      return true;
    } catch {
      get().addToast('Ошибка при начале доставки', 'error');
      return false;
    }
  },

  // ── Доставка ─────────────────────────────────────────────────────────────

  fetchDeliveryInfo: async (address) => {
    if (!address.trim()) {
      set({ deliveryInfo: null, deliveryError: null });
      return;
    }
    set({ deliveryLoading: true, deliveryError: null });
    try {
      const { data } = await deliveryApi.getInfo(address);
      set({ deliveryInfo: data, deliveryLoading: false, deliveryError: null });
    } catch (err: any) {
      const errMsg = err.response?.data?.message || 'Адрес не существует во Владивостоке или не найден';
      set({ deliveryInfo: null, deliveryLoading: false, deliveryError: errMsg });
    }
  },

  // ── Курьеры ──────────────────────────────────────────────────────────────

  loadCouriers: async () => {
    try {
      const { data } = await deliveryApi.getCouriers();
      set({ couriers: data });
    } catch { /* без звука */ }
  },

  // ── Уведомления ─────────────────────────────────────────────────────────

  loadNotifications: async () => {
    const { currentUser } = get();
    if (!currentUser) return;
    try {
      const { data } = await notificationsApi.getByUser(currentUser.id);
      const sorted = [...data].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      set({ notifications: sorted.slice(0, 50) });
    } catch { /* без звука */ }
  },

  // ── Всплывающие уведомления UI ────────────────────────────────────────────

  addToast: (message, type = 'info') => {
    const id = crypto.randomUUID();
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => get().removeToast(id), 4000);
  },

  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
