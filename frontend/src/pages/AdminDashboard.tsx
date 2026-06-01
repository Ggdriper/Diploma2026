import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { ordersApi } from '../api/api';
import { OrderStatusBadge } from '../components/StatusBadge';
import {
  LayoutDashboard, Package, DollarSign, Users, Bike,
  TrendingUp, RefreshCw, ShoppingBag, Clock
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const ORDER_STATUS_COLORS: Record<string, string> = {
  CREATED: '#6b7280',
  PAYMENT_PENDING: '#f59e0b',
  PAID: '#3b82f6',
  COURIER_ASSIGNED: '#a855f7',
  IN_DELIVERY: '#f97316',
  DELIVERED: '#10b981',
  CANCELLED: '#ef4444',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  CREATED: 'Создан',
  PAYMENT_PENDING: 'Ожидание',
  PAID: 'Оплачен',
  COURIER_ASSIGNED: 'Назначен',
  IN_DELIVERY: 'В пути',
  DELIVERED: 'Доставлен',
  CANCELLED: 'Отменён',
};

export default function AdminDashboard() {
  const { orders, products, couriers, ordersLoading, loadAllOrders, loadProducts, loadCouriers } = useAppStore();
  const [kafkaEvents, setKafkaEvents] = useState<any[]>([]);

  const fetchEvents = async () => {
    try {
      const { data } = await ordersApi.getEvents();
      setKafkaEvents(data);
    } catch (err) {
      console.error('Failed to load Kafka events:', err);
    }
  };

  useEffect(() => {
    loadAllOrders();
    loadProducts();
    loadCouriers();
    fetchEvents();
    const t = setInterval(() => { 
      loadAllOrders(); 
      loadCouriers(); 
      fetchEvents();
    }, 15_000);
    return () => clearInterval(t);
  }, []);

  const totalRevenue = orders
    .filter((o) => o.status === 'DELIVERED')
    .reduce((s, o) => s + o.totalAmount, 0);

  const activeOrders = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status));
  const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
  const availableCouriers = couriers.filter((c) => c.isAvailable);

  const statusDist = Object.entries(
    orders.reduce<Record<string, number>>((acc, o) => {
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    }, {}),
  ).map(([name, value]) => ({ name: ORDER_STATUS_LABELS[name] ?? name, value, color: ORDER_STATUS_COLORS[name] ?? '#6b7280' }));

  // Revenue by order date (group by hour)
  const revenueByHour = orders
    .filter((o) => o.status === 'DELIVERED')
    .reduce<Record<string, { revenue: number; orders: number }>>((acc, o) => {
      const hour = new Date(o.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }).slice(0, 5);
      if (!acc[hour]) acc[hour] = { revenue: 0, orders: 0 };
      acc[hour].revenue += o.totalAmount;
      acc[hour].orders += 1;
      return acc;
    }, {});
  const revenueChartData = Object.entries(revenueByHour)
    .map(([hour, d]) => ({ hour, ...d }))
    .slice(-8);

  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  const statCards = [
    {
      icon: <ShoppingBag className="w-5 h-5 text-blue-400" />,
      label: 'Всего заказов',
      value: orders.length,
      sub: `${activeOrders.length} активных`,
      color: 'border-blue-800/30',
    },
    {
      icon: <DollarSign className="w-5 h-5 text-emerald-400" />,
      label: 'Выручка',
      value: `${totalRevenue.toLocaleString('ru-RU')} ₽`,
      sub: `${deliveredOrders.length} выполнено`,
      color: 'border-emerald-800/30',
    },
    {
      icon: <Users className="w-5 h-5 text-purple-400" />,
      label: 'Заказов сегодня',
      value: orders.filter((o) => new Date(o.createdAt).toDateString() === new Date().toDateString()).length,
      sub: `${activeOrders.length} активных`,
      color: 'border-purple-800/30',
    },
    {
      icon: <Bike className="w-5 h-5 text-orange-400" />,
      label: 'Курьеры',
      value: availableCouriers.length,
      sub: `${couriers.length} всего`,
      color: 'border-orange-800/30',
    },
    {
      icon: <Package className="w-5 h-5 text-rose-400" />,
      label: 'Позиции меню',
      value: products.filter((p) => p.isAvailable).length,
      sub: `${products.length} всего`,
      color: 'border-rose-800/30',
    },
    {
      icon: <TrendingUp className="w-5 h-5 text-cyan-400" />,
      label: 'Средний чек',
      value: orders.length > 0 ? `${Math.round(totalRevenue / Math.max(deliveredOrders.length, 1)).toLocaleString('ru-RU')} ₽` : '—',
      sub: 'по выполненным',
      color: 'border-cyan-800/30',
    },
  ];

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Шапка */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <LayoutDashboard className="w-5 h-5 text-purple-400" />
              Admin Dashboard
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Обзор системы доставки</p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '3s' }} />
            <span>Обновляется в реальном времени</span>
          </div>
        </div>

        {/* Карточки статистики */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
          {statCards.map((s) => (
            <div key={s.label} className={`bg-gray-900 border ${s.color} rounded-2xl p-4`}>
              <div className="flex items-start justify-between mb-2">
                <div className="w-9 h-9 bg-gray-800 rounded-xl flex items-center justify-center">
                  {s.icon}
                </div>
              </div>
              <p className="text-2xl font-bold text-white">{s.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
              <p className="text-xs text-gray-600 mt-0.5">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mb-5">
          {/* График выручки */}
          <div className="xl:col-span-2 bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              Выручка по заказам
            </h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={revenueChartData}>
                <XAxis dataKey="hour" tick={{ fill: '#6b7280', fontSize: 11 }} />
                <YAxis tick={{ fill: '#6b7280', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
                  formatter={(v: unknown) => [`${Number(v).toLocaleString('ru-RU')} ₽`, 'Выручка']}
                />
                <Bar dataKey="revenue" fill="#f97316" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Круговая диаграмма статусов */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <h3 className="text-white font-semibold mb-4">Статусы заказов</h3>
            {statusDist.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={statusDist} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value">
                      {statusDist.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1 mt-2">
                  {statusDist.map((s) => (
                    <div key={s.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                        <span className="text-gray-400">{s.name}</span>
                      </div>
                      <span className="text-white font-semibold">{s.value}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-40 text-gray-600 text-sm">Нет данных</div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Последние заказы */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
              <Package className="w-4 h-4 text-blue-400" />
              <h3 className="text-white font-semibold">Последние заказы</h3>
            </div>
            <div className="divide-y divide-gray-800">
              {recentOrders.length === 0 ? (
                <div className="px-5 py-8 text-center text-gray-600 text-sm">Нет заказов</div>
              ) : (
                recentOrders.map((order) => (
                  <div key={order.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-gray-400">#{order.id.slice(-8).toUpperCase()}</span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">{order.userId.slice(-8)} · {order.deliveryAddress}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-white font-bold text-sm">{order.totalAmount.toLocaleString('ru-RU')} ₽</p>
                      <p className="text-xs text-gray-600">
                        <Clock className="inline w-3 h-3 mr-1" />
                        {new Date(order.createdAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Статус курьеров */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-800 flex items-center gap-2">
              <Bike className="w-4 h-4 text-orange-400" />
              <h3 className="text-white font-semibold">Курьеры</h3>
              <span className="ml-auto text-xs text-gray-500">{availableCouriers.length}/{couriers.length} доступно</span>
            </div>
            <div className="divide-y divide-gray-800">
              {couriers.length === 0 ? (
                <div className="px-5 py-8 text-center text-gray-600 text-sm">{ordersLoading ? 'Загрузка...' : 'Нет данных'}</div>
              ) : (
                couriers.map((c) => (
                  <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-mono text-gray-400">ID: {c.id.slice(-8)}</span>
                      <p className="text-xs text-gray-500 mt-0.5">Рейтинг: {typeof c.rating === 'number' ? c.rating.toFixed(1) : '—'}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className={`w-2 h-2 rounded-full ${c.isAvailable ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
                      <span className={c.isAvailable ? 'text-emerald-400' : 'text-gray-500'}>
                        {c.isAvailable ? 'Доступен' : 'Занят'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Панель журнала событий Kafka */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden mt-6">
          <div className="px-5 py-4 border-b border-gray-800 flex items-center justify-between">
            <h3 className="text-white font-semibold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-400" />
              Kafka Events Log (События брокера)
            </h3>
            <span className="text-xs text-gray-500">{kafkaEvents.length} событий зафиксировано</span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-800">
            {kafkaEvents.length === 0 ? (
              <div className="px-5 py-8 text-center text-gray-600 text-sm">Нет доступных событий в Kafka брокере</div>
            ) : (
              kafkaEvents.slice(0, 10).map((evt) => (
                <div key={evt.id} className="px-5 py-3 text-xs flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="bg-purple-950 text-purple-300 font-bold px-1.5 py-0.5 rounded font-mono text-[10px]">
                        {evt.eventType}
                      </span>
                      <span className="text-gray-500 font-mono hidden md:inline text-[10px]">Order ID: #{evt.orderId.slice(-8).toUpperCase()}</span>
                    </div>
                    <p className="text-gray-400 mt-1 truncate font-mono text-[10px]">
                      {JSON.stringify(evt.payload)}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 text-gray-500 font-mono text-[10px]">
                    {new Date(evt.createdAt).toLocaleTimeString('ru-RU')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
