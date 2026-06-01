import axios from 'axios';

export const API_BASE = 'http://localhost:8080';

const api = axios.create({
  baseURL: API_BASE,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  console.log('API Request:', config.method?.toUpperCase(), config.url, config.data);
  return config;
});

api.interceptors.response.use(
  (r) => {
    console.log('API Response:', r.status, r.data);
    return r;
  },
  (err) => {
    console.log('API Error:', err.response?.status, err.response?.data, err.message);
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

// ── Аутентификация ───────────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'USER' | 'COURIER' | 'ADMIN';
  isActive: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export const authApi = {
  login: (email: string, password: string) =>
    api.post<AuthResponse>('/api/auth/login', { email, password }),
  register: (email: string, password: string, firstName: string, lastName: string, role: 'USER' | 'COURIER' = 'USER') =>
    api.post<AuthResponse>('/api/auth/register', { email, password, firstName, lastName, role }),
  me: () => api.get<User>('/api/auth/me'),
};

// ── Продукты ──────────────────────────────────────────────────────────────────
export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  category: string | null;
}

export const productsApi = {
  getAll: () => api.get<Product[]>('/api/products'),
  getByCategory: (category: string) => api.get<Product[]>('/api/products', { params: { category } }),
  search: (query: string) => api.get<Product[]>('/api/products', { params: { search: query } }),
  getCategories: () => api.get<string[]>('/api/products/categories'),
  getById: (id: string) => api.get<Product>(`/api/products/${id}`),
};

// ── Заказы ────────────────────────────────────────────────────────────────────
export interface OrderItemDto {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  priceAtPurchase: number;
  removedOptions?: string[];
  addedOptions?: string[];
}

export interface Order {
  id: string;
  userId: string;
  courierId: string | null;
  status: string;
  totalAmount: number;
  deliveryCost: number;
  deliveryAddress: string;
  latitude: number | null;
  longitude: number | null;
  items: OrderItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderRequest {
  deliveryAddress: string;
  items: { productId: string; quantity: number; removedOptions?: string[]; addedOptions?: string[] }[];
  latitude?: number | null;
  longitude?: number | null;
  deliveryCost?: number;
}

export const ordersApi = {
  create: (req: CreateOrderRequest) =>
    api.post<Order>('/api/orders', req, {
      headers: { 'X-User-Id': getStoredUserId() },
    }),
  myOrders: () =>
    api.get<Order[]>('/api/orders/my', {
      headers: { 'X-User-Id': getStoredUserId() },
    }),
  getById: (id: string) => api.get<Order>(`/api/orders/${id}`),
  getAll: () => api.get<Order[]>('/api/orders'),
  getAvailable: () => api.get<Order[]>('/api/orders/available'),
  byCourier: (courierId: string) => api.get<Order[]>(`/api/orders/courier/${courierId}`),
  resilienceStatus: () => api.get<Record<string, unknown>>('/api/orders/resilience/status'),
  getEvents: () => api.get<any[]>('/api/orders/events'),
};

// ── Доставка ─────────────────────────────────────────────────────────────────
export interface DeliveryInfo {
  cost: number;
  district: string;
  estimatedMinutes: number;
  latitude: number;
  longitude: number;
}

export interface Courier {
  id: string;
  userId: string;
  currentLatitude: number | null;
  currentLongitude: number | null;
  isAvailable: boolean;
  rating: number;
}

export const deliveryApi = {
  getInfo: (address: string) =>
    api.get<DeliveryInfo>('/api/delivery/info', { params: { address } }),
  getCost: (address: string) =>
    api.get<number>('/api/delivery/cost', { params: { address } }),
  getCouriers: () => api.get<Courier[]>('/api/couriers'),
  getAvailableCouriers: () => api.get<Courier[]>('/api/couriers/available'),
  getCourierByUserId: (userId: string) =>
    api.get<Courier>(`/api/couriers/user/${userId}`),
  updateLocation: (courierId: string, lat: number, lon: number) =>
    api.put<Courier>(`/api/couriers/${courierId}/location`, null, {
      params: { lat, lon },
    }),
  completeDelivery: (courierId: string, orderId: string) =>
    api.post(`/api/couriers/${courierId}/complete/${orderId}`),
  acceptOrder: (courierId: string, orderId: string) =>
    api.post(`/api/couriers/${courierId}/accept/${orderId}`),
  startDelivery: (courierId: string, orderId: string) =>
    api.post(`/api/couriers/${courierId}/start/${orderId}`),
};

// ── Платежи ───────────────────────────────────────────────────────────────────
export const paymentApi = {
  process: (orderId: string, amount: number) =>
    api.post('/api/payment/process', { orderId, amount }),
};

// ── Уведомления ──────────────────────────────────────────────────────────────
export interface Notification {
  id: string;
  type: string;
  message: string;
  orderId: string;
  userId: string;
  timestamp: string;
}

export const notificationsApi = {
  getAll: () => api.get<Notification[]>('/api/notifications'),
  getByUser: (userId: string) =>
    api.get<Notification[]>(`/api/notifications/user/${userId}`),
};

// ── Actuator / Мониторинг ───────────────────────────────────────────────────
export const monitoringApi = {
  health: (service: string) =>
    api.get(`/actuator/${service}/health`, { timeout: 3000 })
      .then(r => r)
      .catch(() => ({ data: { status: 'DOWN' } })),
  metrics: (service: string) =>
    api.get(`/actuator/${service}/metrics`, { timeout: 3000 })
      .then(r => r)
      .catch(() => null),
};

// ── Вспомогательные функции ──────────────────────────────────────────────────
function getStoredUserId(): string {
  const raw = localStorage.getItem('user');
  if (!raw) return '';
  try { return JSON.parse(raw).id ?? ''; } catch { return ''; }
}

export default api;
