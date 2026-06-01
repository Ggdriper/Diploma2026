import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { deliveryApi, ordersApi } from '../api/api';
import { OrderStatusBadge } from '../components/StatusBadge';
import {
  Bike, MapPin, Clock, Package, CheckCircle,
  Navigation, Star, RefreshCw, Utensils
} from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Расположение ресторанов во Владивостоке
const RESTAURANTS = [
  { name: 'Ресторан "Еда и Точка" - Центр', lat: 43.1155, lon: 131.8855, address: 'ул. Светланская, 25' },
  { name: 'Ресторан "Еда и Точка" - Луговая', lat: 43.1198, lon: 131.8934, address: 'ул. Луговая, 55' },
  { name: 'Ресторан "Еда и Точка" - Первая Речка', lat: 43.1285, lon: 131.8910, address: 'Океанский проспект, 72' },
  { name: 'Ресторан "Еда и Точка" - Вторая Речка', lat: 43.1555, lon: 131.9110, address: 'проспект 100-летия Владивостока, 57' },
  { name: 'Ресторан "Еда и Точка" - Чуркин', lat: 43.0955, lon: 131.8955, address: 'ул. Черемуховая, 15' },
  { name: 'Ресторан "Еда и Точка" - Баляева', lat: 43.1255, lon: 131.9325, address: 'ул. Адмирала Юмашева, 4' },
];

const courierIcon = new L.DivIcon({
  html: '<div style="background:#f97316;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)">🛵</div>',
  iconSize: [32, 32], iconAnchor: [16, 16], className: ''
});

const restaurantIcon = new L.DivIcon({
  html: '<div style="background:#8b5cf6;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)">🍽️</div>',
  iconSize: [32, 32], iconAnchor: [16, 16], className: ''
});

const orderIcon = new L.DivIcon({
  html: '<div style="background:#ef4444;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)">📦</div>',
  iconSize: [32, 32], iconAnchor: [16, 32], className: ''
});

const VLADIVOSTOK_CENTER: [number, number] = [43.1155, 131.8855];

// Вычислить расстояние между двумя координатами в км по формуле гаверсинуса
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Радиус Земли в км
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Найти ближайший ресторан к заданному местоположению
function findNearestRestaurant(lat: number, lon: number) {
  let nearest = RESTAURANTS[0];
  let minDist = calculateDistance(lat, lon, nearest.lat, nearest.lon);

  for (const restaurant of RESTAURANTS) {
    const dist = calculateDistance(lat, lon, restaurant.lat, restaurant.lon);
    if (dist < minDist) {
      minDist = dist;
      nearest = restaurant;
    }
  }

  return { nearest, distance: minDist };
}

export default function CourierPage() {
  const { couriers, currentUser, loadCouriers, acceptOrder, startDelivery } = useAppStore();
  const [courierPos, setCourierPos] = useState<[number, number] | null>(null);
  const [availableOrders, setAvailableOrders] = useState<Order[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);

  const courier = couriers.find((c) => c.userId === currentUser?.id);

  const loadOrders = async () => {
    if (courier?.id) {
      try {
        const [courierRes, availableRes] = await Promise.all([
          ordersApi.byCourier(courier.id),
          ordersApi.getAvailable()
        ]);
        setMyOrders(courierRes.data);
        setAvailableOrders(availableRes.data);
      } catch (err) {
        console.error('Failed to load orders:', err);
      }
    } else {
      try {
        const { data } = await ordersApi.getAvailable();
        setAvailableOrders(data);
        setMyOrders([]);
      } catch (err) {
        console.error('Failed to load available orders:', err);
      }
    }
  };

  useEffect(() => {
    loadCouriers();
    loadOrders();
    if (courier?.currentLatitude && courier?.currentLongitude) {
      setCourierPos([Number(courier.currentLatitude), Number(courier.currentLongitude)]);
    } else {
      setCourierPos(VLADIVOSTOK_CENTER);
    }
  }, [courier?.id]);

  useEffect(() => {
    loadOrders();
    const t = setInterval(() => {
      loadCouriers();
      loadOrders();
    }, 10_000);
    return () => clearInterval(t);
  }, [courier?.id]);

  const availablePaidOrders = availableOrders;

  const activeOrders = myOrders.filter(
    (o) => ['COURIER_ASSIGNED', 'IN_DELIVERY'].includes(o.status),
  );
  const completedOrders = myOrders.filter((o) => o.status === 'DELIVERED');

  // Вычислить расстояния для активных заказов
  const activeOrdersWithDistance = activeOrders.map(order => {
    let distanceToDelivery = null;
    let distanceToRestaurant = null;
    let nearestRestaurant = null;

    if (courierPos && order.latitude && order.longitude) {
      distanceToDelivery = calculateDistance(
        courierPos[0], courierPos[1],
        Number(order.latitude), Number(order.longitude)
      );
      const restaurantInfo = findNearestRestaurant(
        Number(order.latitude), Number(order.longitude)
      );
      nearestRestaurant = restaurantInfo.nearest;
      distanceToRestaurant = restaurantInfo.distance;
    }

    return {
      ...order,
      distanceToDelivery,
      distanceToRestaurant,
      nearestRestaurant
    };
  });

  const handleUpdateLocation = async () => {
    if (!courier) return;
    const lat = VLADIVOSTOK_CENTER[0] + (Math.random() - 0.5) * 0.01;
    const lon = VLADIVOSTOK_CENTER[1] + (Math.random() - 0.5) * 0.01;
    await deliveryApi.updateLocation(courier.id, lat, lon);
    setCourierPos([lat, lon]);
  };

  const handleCompleteDelivery = async (orderId: string) => {
    if (!courier) return;
    await deliveryApi.completeDelivery(courier.id, orderId);
    loadOrders();
  };

  const handleAcceptOrder = async (orderId: string) => {
    if (!courier) return;
    const success = await acceptOrder(courier.id, orderId);
    if (success) {
      loadOrders();
    }
  };

  const handleStartDelivery = async (orderId: string) => {
    if (!courier) return;
    const success = await startDelivery(courier.id, orderId);
    if (success) {
      loadOrders();
    }
  };

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6">

        {/* Шапка курьера */}
        <div className="bg-gradient-to-r from-orange-900/30 to-gray-900 border border-orange-800/30 rounded-2xl p-5 mb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-orange-500/20 border border-orange-500/30 rounded-2xl flex items-center justify-center text-2xl">
                🛵
              </div>
              <div>
                <h1 className="text-white font-bold text-lg">
                  {currentUser?.firstName} {currentUser?.lastName}
                </h1>
                <div className="flex items-center gap-1 mt-0.5">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span className="text-amber-300 text-sm font-semibold">{typeof courier?.rating === 'number' ? courier.rating : 5.0}</span>
                  <span className="text-gray-500 text-xs">рейтинг</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button onClick={handleUpdateLocation}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700 transition-all">
                <Navigation className="w-3.5 h-3.5 text-blue-400" />
                Обновить GPS
              </button>
              <div className="flex items-center gap-1.5 text-xs">
                <span className={`w-2 h-2 rounded-full ${activeOrders.length > 0 ? 'bg-orange-400 animate-pulse' : courier?.isAvailable ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
                <span className={activeOrders.length > 0 ? 'text-orange-400' : courier?.isAvailable ? 'text-emerald-400' : 'text-gray-500'}>
                  {activeOrders.length > 0 ? 'Активен' : courier?.isAvailable ? 'Доступен' : 'Недоступен'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4">
            {[
              { icon: <Package className="w-4 h-4 text-orange-400" />, label: 'Активных', value: activeOrders.length },
              { icon: <CheckCircle className="w-4 h-4 text-emerald-400" />, label: 'Доставлено', value: completedOrders.length },
            ].map((s) => (
              <div key={s.label} className="bg-gray-900/60 border border-gray-800 rounded-xl p-3 text-center">
                <div className="flex justify-center mb-1">{s.icon}</div>
                <p className="text-white font-bold text-lg">{s.value}</p>
                <p className="text-gray-500 text-xs">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Активный заказ + карта / Пул доступных заказов */}
          <div className="space-y-4">
            {activeOrdersWithDistance.length > 0 ? (
              activeOrdersWithDistance.map((order) => (
                <div key={order.id} className="space-y-3">
                  <div className="bg-gray-900 border border-orange-700/40 rounded-2xl p-4 shadow-lg shadow-orange-500/5">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="text-xs text-gray-500 font-mono mb-0.5">#{order.id.slice(-8).toUpperCase()}</p>
                        <h3 className="text-white font-bold">Активный заказ</h3>
                      </div>
                      <OrderStatusBadge status={order.status} />
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-300">{order.deliveryAddress}</span>
                      </div>
                      {order.distanceToDelivery !== null && (
                        <div className="flex items-center gap-1.5 text-gray-400">
                          <Navigation className="w-4 h-4 text-blue-400" />
                          <span>До клиента: <span className="text-white font-bold">{order.distanceToDelivery.toFixed(1)} км</span></span>
                        </div>
                      )}
                      {order.nearestRestaurant && (
                        <div className="flex items-center gap-1.5 text-gray-400">
                          <Utensils className="w-4 h-4 text-purple-400" />
                          <span>Ресторан: <span className="text-white font-semibold">{order.nearestRestaurant.name}</span></span>
                        </div>
                      )}
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5 text-gray-400">
                          <Clock className="w-4 h-4 text-blue-400" />
                          <span>Сумма: <span className="text-white font-bold">{order.totalAmount.toLocaleString('ru-RU')} ₽</span></span>
                        </div>
                        {order.deliveryCost > 0 && (
                          <span className="text-xs text-gray-500">Доставка: {order.deliveryCost} ₽</span>
                        )}
                      </div>
                    </div>

                    {/* Состав заказа */}
                    <div className="mt-3 pt-3 border-t border-gray-800">
                      <p className="text-xs text-gray-500 mb-2">Состав заказа:</p>
                      {order.items.map((item) => (
                        <div key={item.id} className="mb-2">
                          <div className="flex justify-between text-xs text-gray-300">
                            <span>{item.productName}</span>
                            <span>× {item.quantity}</span>
                          </div>
                          {(item.removedOptions && item.removedOptions.length > 0) && (
                            <div className="text-xs text-red-400 ml-2">Без: {item.removedOptions.join(', ')}</div>
                          )}
                          {(item.addedOptions && item.addedOptions.length > 0) && (
                            <div className="text-xs text-orange-400 ml-2">+ Добавки: {item.addedOptions.join(', ')}</div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Кнопка действия */}
                    {order.status === 'COURIER_ASSIGNED' && (
                      <button
                        onClick={() => handleStartDelivery(order.id)}
                        className="mt-3 w-full bg-orange-500 hover:bg-orange-600 text-white rounded-xl py-2.5 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                      >
                        <Bike className="w-4 h-4" />
                        Забрал заказ — Начать доставку
                      </button>
                    )}
                    {order.status === 'IN_DELIVERY' && (
                      <button
                        onClick={() => handleCompleteDelivery(order.id)}
                        className="mt-3 w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl py-2.5 text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Подтвердить доставку
                      </button>
                    )}
                  </div>

                  {/* Карта Leaflet */}
                  {courierPos && (
                    <div className="rounded-2xl overflow-hidden border border-gray-800" style={{ height: 280 }}>
                      <div className="flex items-center gap-2 px-4 py-2 bg-gray-900 border-b border-gray-800">
                        <Navigation className="w-4 h-4 text-blue-400" />
                        <span className="text-sm font-semibold text-white">Карта · Владивосток</span>
                        <span className="ml-auto text-xs text-emerald-400 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                          GPS Live
                        </span>
                      </div>
                      <MapContainer center={courierPos} zoom={14}
                        style={{ height: 240 }} scrollWheelZoom={false}>
                        <TileLayer
                          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        <Marker position={courierPos} icon={courierIcon}>
                          <Popup>Вы (курьер)</Popup>
                        </Marker>
                        {/* Показать ресторан, готовящий этот заказ */}
                        {order.nearestRestaurant ? (
                          <Marker position={[order.nearestRestaurant.lat, order.nearestRestaurant.lon]} icon={restaurantIcon}>
                            <Popup>{order.nearestRestaurant.name}</Popup>
                          </Marker>
                        ) : (
                          // Запасной вариант: показать все рестораны, если ближайший не вычислен
                          RESTAURANTS.map((r) => (
                            <Marker key={r.name} position={[r.lat, r.lon]} icon={restaurantIcon}>
                              <Popup>{r.name}</Popup>
                            </Marker>
                          ))
                        )}
                        {order.latitude && order.longitude && (
                          <>
                            <Marker position={[order.latitude, order.longitude]} icon={orderIcon}>
                              <Popup>📍 Адрес клиента: {order.deliveryAddress}</Popup>
                            </Marker>
                            <Polyline
                              positions={[courierPos, [order.latitude, order.longitude]]}
                              pathOptions={{ color: '#f97316', dashArray: '8 6', weight: 3 }}
                            />
                          </>
                        )}
                      </MapContainer>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="space-y-4">
                <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 text-center">
                  <Bike className="w-12 h-12 mx-auto mb-3 text-gray-700" />
                  <p className="text-gray-400 font-medium">Нет активных заказов</p>
                  <p className="text-gray-600 text-sm mt-1">
                    {courier ? 'Свободен · Возьмите заказ из пула ниже' : 'Профиль курьера не найден'}
                  </p>
                </div>

                {/* Пул доступных оплаченных заказов */}
                <div className="space-y-3">
                  <h3 className="text-white font-bold text-sm flex items-center gap-2 px-1">
                    <Package className="w-4 h-4 text-orange-400" />
                    Доступные заказы в городе ({availablePaidOrders.length})
                  </h3>
                  {availablePaidOrders.length === 0 ? (
                    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 text-center text-gray-500">
                      <p className="text-xs">Все заказы доставлены или ожидают оплаты</p>
                    </div>
                  ) : (
                    availablePaidOrders.map((o) => (
                      <div key={o.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col gap-2.5 hover:border-gray-700 transition-colors">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="text-[10px] font-mono text-gray-500">#{o.id.slice(-8).toUpperCase()}</span>
                            <p className="text-white text-xs font-semibold mt-0.5">{o.deliveryAddress}</p>
                          </div>
                          <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] rounded font-bold border border-emerald-500/20">ОПЛАЧЕН</span>
                        </div>
                        <div className="flex justify-between items-center text-xs border-t border-gray-800/80 pt-2">
                          <span className="text-gray-400">Сумма: <strong className="text-white">{o.totalAmount.toLocaleString('ru-RU')} ₽</strong></span>
                          <button
                            onClick={() => handleAcceptOrder(o.id)}
                            className="px-3.5 py-1.5 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-lg text-xs font-bold transition-all"
                          >
                            Принять к доставке
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* История заказов */}
          <div className="space-y-4">
            <h2 className="text-white font-bold flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              История доставок
            </h2>
            {completedOrders.length === 0 ? (
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 text-center">
                <p className="text-gray-500 text-sm">Нет завершённых доставок</p>
              </div>
            ) : (
              <div className="space-y-2">
                {completedOrders.map((order) => (
                  <div key={order.id} className="bg-gray-900 border border-emerald-800/30 rounded-xl p-3 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-gray-500 font-mono">#{order.id.slice(-8).toUpperCase()}</span>
                      <p className="text-xs text-gray-400 mt-0.5 truncate max-w-48">{order.deliveryAddress}</p>
                    </div>
                    <div className="text-right">
                      <OrderStatusBadge status={order.status as never} />
                      <p className="text-xs text-gray-500 mt-1">{order.totalAmount.toLocaleString('ru-RU')} ₽</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
