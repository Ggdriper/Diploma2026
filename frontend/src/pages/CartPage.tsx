import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { ShoppingCart, Trash2, Plus, Minus, MapPin, CreditCard, ArrowLeft, Truck, Loader2, Clock, Utensils, Home } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Расположение ресторанов во Владивостоке (6 реальных точек)
const RESTAURANTS = [
  { name: 'Ресторан "Еда и Точка" - Центр', lat: 43.1155, lon: 131.8855, address: 'ул. Светланская, 25' },
  { name: 'Ресторан "Еда и Точка" - Луговая', lat: 43.1198, lon: 131.8934, address: 'ул. Луговая, 55' },
  { name: 'Ресторан "Еда и Точка" - Первая Речка', lat: 43.1285, lon: 131.8910, address: 'Океанский проспект, 72' },
  { name: 'Ресторан "Еда и Точка" - Вторая Речка', lat: 43.1555, lon: 131.9110, address: 'проспект 100-летия Владивостока, 57' },
  { name: 'Ресторан "Еда и Точка" - Чуркин', lat: 43.0955, lon: 131.8955, address: 'ул. Черемуховая, 15' },
  { name: 'Ресторан "Еда и Точка" - Баляева', lat: 43.1255, lon: 131.9325, address: 'ул. Адмирала Юмашева, 4' },
];

const VLADIVOSTOK_ADDRESSES = [
  'пр-т Красного Знамени, 100',
  'ул. Адмирала Фокина, 14',
  'ул. Алеутская, 25',
  'ул. Посьетская, 8',
  'ул. Светловская, 12',
  'ул. Морская, 42',
  'ул. Тихоокеанская, 18',
];

// Хелпер для динамического центрирования карты Leaflet
function ChangeMapCenter({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function CartPage() {
  const { cart, updateCartQty, removeFromCart, placeOrder, deliveryInfo, deliveryLoading, deliveryError, fetchDeliveryInfo } = useAppStore();
  const [address, setAddress] = useState('');
  const [placing, setPlacing] = useState(false);
  const navigate = useNavigate();

  const total = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const deliveryFee = deliveryInfo?.cost ?? 0;
  const finalTotal = total + deliveryFee;

  // Хелпер для расчёта расстояния в км по формуле гаверсинуса
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Радиус Земли в км
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
  };

  // Найти ближайший ресторан
  let nearestRestaurant = RESTAURANTS[0];
  let minDistance = Infinity;
  if (deliveryInfo) {
    RESTAURANTS.forEach((r) => {
      const dist = getDistance(deliveryInfo.latitude, deliveryInfo.longitude, r.lat, r.lon);
      if (dist < minDistance) {
        minDistance = dist;
        nearestRestaurant = r;
      }
    });
  }

  const fetchInfo = useCallback(() => {
    if (address.trim().length > 5) fetchDeliveryInfo(address);
  }, [address, fetchDeliveryInfo]);

  useEffect(() => {
    const timer = setTimeout(fetchInfo, 800);
    return () => clearTimeout(timer);
  }, [fetchInfo]);

  const handlePlace = async () => {
    if (!address.trim()) return;
    setPlacing(true);
    const order = await placeOrder(address, deliveryInfo?.latitude ?? null, deliveryInfo?.longitude ?? null, deliveryFee || undefined);
    setPlacing(false);
    if (order) navigate('/orders');
  };

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 bg-gray-900 border border-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <ShoppingCart className="w-9 h-9 text-gray-600" />
          </div>
          <h2 className="text-white font-bold text-xl mb-2">Корзина пуста</h2>
          <p className="text-gray-500 text-sm mb-6">Добавьте блюда из меню</p>
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-6 py-3 text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Перейти в меню
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center gap-3 mb-6">
          <Link to="/menu" className="text-gray-400 hover:text-white transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-xl font-bold text-white">Корзина</h1>
          <span className="text-gray-500 text-sm">({cart.length} позиции)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Список позиций */}
          <div className="lg:col-span-2 space-y-3">
            {cart.map((item, index) => (
              <div key={`${item.product.id}-${index}`} className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center gap-4">
                <img
                  src={item.product.imageUrl}
                  alt={item.product.name}
                  className="w-16 h-16 rounded-xl object-cover bg-gray-800 flex-shrink-0"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" fill="%231f2937" rx="12"/><text x="32" y="40" text-anchor="middle" fill="%236b7280" font-size="24">🍔</text></svg>';
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold text-sm truncate">{item.product.name}</p>
                  <p className="text-gray-400 text-xs mt-0.5">{item.product.price.toLocaleString('ru-RU')} ₽/шт</p>
                  {item.removedOptions && item.removedOptions.length > 0 && (
                    <p className="text-xs text-red-400 mt-0.5">Без: {item.removedOptions.join(', ')}</p>
                  )}
                  {item.addedOptions && item.addedOptions.length > 0 && (
                    <p className="text-xs text-orange-400 mt-0.5">+ Дополнительно: {item.addedOptions.join(', ')}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateCartQty(item.product.id, item.quantity - 1)}
                    className="w-7 h-7 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center justify-center transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-white font-bold text-sm w-5 text-center">{item.quantity}</span>
                  <button
                    onClick={() => updateCartQty(item.product.id, item.quantity + 1)}
                    className="w-7 h-7 bg-gray-800 hover:bg-gray-700 text-white rounded-lg flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-right min-w-16">
                  <p className="text-white font-bold text-sm">
                    {(item.product.price * item.quantity).toLocaleString('ru-RU')} ₽
                  </p>
                </div>
                <button
                  onClick={() => removeFromCart(item.product.id)}
                  className="text-gray-600 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

          </div>

          {/* Сводка заказа */}
          <div className="space-y-4">
            {/* Адрес доставки */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 mb-4">
                <MapPin className="w-4 h-4 text-orange-400" />
                <h3 className="text-white font-semibold text-sm">Адрес доставки</h3>
              </div>
              <div className="space-y-2">
                {VLADIVOSTOK_ADDRESSES.map((a) => (
                  <label key={a} className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="radio"
                      name="address"
                      value={a}
                      checked={address === a}
                      onChange={() => setAddress(a)}
                      className="mt-0.5 accent-orange-500 flex-shrink-0"
                    />
                    <span className="text-xs text-gray-300 leading-relaxed">{a}</span>
                  </label>
                ))}
                <input
                  type="text"
                  placeholder="Или введите свой адрес..."
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 mt-2"
                />

                {/* Информация о доставке от бэкенда */}
                {deliveryLoading && (
                  <div className="flex items-center gap-2 text-gray-500 text-xs mt-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Рассчитываем стоимость...
                  </div>
                )}
                {deliveryInfo && !deliveryLoading && (
                  <div className="mt-3 p-3 bg-gray-800 rounded-xl space-y-1 border border-emerald-500/20">
                    <p className="text-xs text-emerald-400 font-medium">Район: {deliveryInfo.district}</p>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Время доставки: ~{deliveryInfo.estimatedMinutes} мин
                    </p>
                  </div>
                )}

                {/* Сообщение об ошибке доставки */}
                {deliveryError && !deliveryLoading && (
                  <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-start gap-2 text-red-400 text-xs">
                    <span className="text-sm leading-none">⚠️</span>
                    <div>
                      <p className="font-semibold">Адрес не найден</p>
                      <p className="text-gray-400 mt-0.5">{deliveryError}</p>
                    </div>
                  </div>
                )}

                {/* Карта Leaflet с ресторанами и точкой доставки */}
                {deliveryInfo && (
                  <div className="mt-3 rounded-xl overflow-hidden border border-gray-700" style={{ height: 220 }}>
                    <MapContainer
                      center={[deliveryInfo.latitude, deliveryInfo.longitude]}
                      zoom={12}
                      style={{ height: '100%', width: '100%' }}
                      scrollWheelZoom={false}
                    >
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <ChangeMapCenter center={[deliveryInfo.latitude, deliveryInfo.longitude]} />
                      {/* Маркеры ресторанов */}
                      {RESTAURANTS.map((rest) => {
                        const isNearest = rest.name === nearestRestaurant.name;
                        return (
                          <Marker
                            key={rest.name}
                            position={[rest.lat, rest.lon]}
                            icon={L.divIcon({
                              className: 'custom-restaurant-marker',
                              html: `<div style="background: #f97316; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M3 3h18v18H3zM9 3v18M15 3v18M3 9h18M3 15h18"/></svg></div>`,
                              iconSize: [24, 24],
                              iconAnchor: [12, 12],
                            })}
                          >
                            <Popup>
                              <div className="text-center">
                                <p className="font-semibold text-orange-600">{rest.name}</p>
                                <p className="text-xs text-gray-600">{rest.address}</p>
                                {isNearest && <p className="text-xs text-orange-500 font-bold mt-1">🔥 Ближайший к вам ресторан</p>}
                              </div>
                            </Popup>
                          </Marker>
                        );
                      })}
                      {/* Маркер адреса доставки */}
                      <Marker
                        position={[deliveryInfo.latitude, deliveryInfo.longitude]}
                        icon={L.divIcon({
                          className: 'custom-delivery-marker',
                          html: `<div style="background: #10b981; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg></div>`,
                          iconSize: [28, 28],
                          iconAnchor: [14, 14],
                        })}
                      >
                        <Popup>
                          <div className="text-center">
                            <p className="font-semibold text-emerald-600">📍 Ваш адрес</p>
                            <p className="text-xs text-gray-600 truncate max-w-40">{address}</p>
                            <p className="text-xs text-emerald-600 mt-1">Доставка: ~{deliveryInfo.estimatedMinutes} мин</p>
                          </div>
                        </Popup>
                      </Marker>
                    </MapContainer>
                  </div>
                )}

                {/* Наши рестораны / Блок ближайшего ресторана */}
                <div className="mt-3 p-4 bg-orange-500/10 border border-orange-500/20 rounded-2xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Utensils className="w-4 h-4 text-orange-400" />
                    <span className="text-xs font-bold text-orange-400 uppercase tracking-wider">
                      {deliveryInfo ? 'Ближайший ресторан' : 'Наши рестораны в городе (6 точек)'}
                    </span>
                  </div>
                  {deliveryInfo ? (
                    <div>
                      <p className="text-white font-semibold text-sm">{nearestRestaurant.name}</p>
                      <p className="text-gray-400 text-xs mt-0.5">{nearestRestaurant.address}</p>
                      <div className="mt-2.5 flex items-center gap-1.5 text-xs text-orange-400 font-medium bg-orange-500/5 p-2 rounded-lg border border-orange-500/10">
                        <Truck className="w-3.5 h-3.5 animate-pulse" />
                        <span>Расстояние: {minDistance.toFixed(1)} км (заказ готовится здесь)</span>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <p className="text-gray-400 text-xs leading-relaxed mb-3">
                        «Еда и Точка» — крупная сеть быстрого питания во Владивостоке. Введите свой адрес, и мы определим ближайший к вам филиал:
                      </p>
                      <div className="grid grid-cols-2 gap-1.5">
                        {RESTAURANTS.map((r) => (
                          <span key={r.name} className="text-[10px] px-2 py-1 bg-gray-800 rounded-lg text-gray-300 border border-gray-700/50 truncate">
                            📍 {r.address.replace('ул. ', '').replace('проспект ', '').replace('пр-т ', '')}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Детализация цены */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-blue-400" />
                Итого
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-400">
                  <span>Товары</span>
                  <span>{total.toLocaleString('ru-RU')} ₽</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span className="flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    Доставка
                  </span>
                  <span>
                    {deliveryLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin inline" />
                    ) : deliveryFee > 0 ? `${deliveryFee} ₽` : '—'}
                  </span>
                </div>
                <div className="border-t border-gray-800 pt-2 mt-2 flex justify-between text-white font-bold">
                  <span>К оплате</span>
                  <span>{finalTotal.toLocaleString('ru-RU')} ₽</span>
                </div>
              </div>

              <button
                onClick={handlePlace}
                disabled={placing || !address.trim() || deliveryLoading || !deliveryInfo}
                className="mt-4 w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl py-3 text-sm transition-all shadow-lg shadow-orange-500/20"
              >
                {placing ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Оформляем...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <CreditCard className="w-4 h-4" />
                    Оплатить заказ
                  </span>
                )}
              </button>

              <p className="text-center text-xs text-gray-600 mt-3">
                Симуляция оплаты · Payment Service · Kafka
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
