import { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { OrderStatusBadge } from '../components/StatusBadge';
import { ClipboardList, MapPin, Clock, ChevronDown, ChevronUp, RefreshCw, Loader2, CreditCard, Check } from 'lucide-react';
import { Link } from 'react-router-dom';

const STATUS_STEPS = [
  { key: 'PAYMENT_PENDING', label: 'Ожидание оплаты' },
  { key: 'PAID', label: 'Оплачено' },
  { key: 'COURIER_ASSIGNED', label: 'Курьер назначен' },
  { key: 'IN_DELIVERY', label: 'В доставке' },
  { key: 'DELIVERED', label: 'Доставлено' },
] as const;

function OrderProgress({ status }: { status: string }) {
  const currentIndex = STATUS_STEPS.findIndex(s => s.key === status);
  if (status === 'CANCELLED') return (
    <div className="text-xs text-red-400 bg-red-950/30 border border-red-800/30 rounded-lg px-3 py-2">
      Заказ отменён
    </div>
  );

  return (
    <div className="flex items-center gap-1 mt-3">
      {STATUS_STEPS.map((s, i) => {
        const done = i <= currentIndex;
        const active = i === currentIndex;
        return (
          <div key={s.key} className="flex items-center flex-1 group relative">
            <div 
              className={`w-2.5 h-2.5 rounded-full flex-shrink-0 transition-all cursor-help ${
                active ? 'bg-orange-400 ring-2 ring-orange-400/30 scale-125' :
                done ? 'bg-emerald-500' : 'bg-gray-700'
              }`}
              title={s.label}
            />
            {i < STATUS_STEPS.length - 1 && (
              <div className={`h-0.5 flex-1 mx-1 transition-all ${done && i < currentIndex ? 'bg-emerald-500' : 'bg-gray-700'}`} />
            )}
            {active && (
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-800 text-white text-xs px-2 py-1 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
                {s.label}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OrdersPage() {
  const { orders, ordersLoading, loadMyOrders, payOrder, currentUser } = useAppStore();
  const [expanded, setExpanded] = useState<string | null>(null);

  // Состояния оплаты
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [payingAmount, setPayingAmount] = useState<number>(0);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  useEffect(() => {
    loadMyOrders();
    const t = setInterval(loadMyOrders, 10_000);
    return () => clearInterval(t);
  }, []);

  const handleConfirmPayment = async () => {
    if (!payingOrderId) return;
    setIsSubmittingPayment(true);
    const success = await payOrder(payingOrderId, payingAmount);
    setIsSubmittingPayment(false);
    if (success) {
      setPayingOrderId(null);
      setCardNumber('');
      setCardExpiry('');
      setCardCvv('');
    }
  };

  const myOrders = [...orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {/* Шапка */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-orange-400" />
              Мои заказы
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">Обновляется в реальном времени</p>
          </div>
          <button onClick={loadMyOrders} className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300">
            <RefreshCw className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
            {ordersLoading ? 'Загрузка...' : 'Live'}
          </button>
        </div>

        {ordersLoading && myOrders.length === 0 ? (
          <div className="flex items-center justify-center py-20 text-gray-500">
            <Loader2 className="w-7 h-7 animate-spin mr-3" />
            <span>Загрузка заказов...</span>
          </div>
        ) : myOrders.length === 0 ? (
          <div className="text-center py-20">
            <ClipboardList className="w-12 h-12 mx-auto mb-3 text-gray-700" />
            <p className="text-gray-500 mb-4">У вас пока нет заказов</p>
            <Link
              to="/menu"
              className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              Сделать первый заказ
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {myOrders.map((order) => {
              const isExpanded = expanded === order.id;

              return (
                <div
                  key={order.id}
                  className={`bg-gray-900 border rounded-2xl overflow-hidden transition-all ${
                    order.status === 'IN_DELIVERY' ? 'border-orange-700/50 shadow-lg shadow-orange-500/5' :
                    order.status === 'DELIVERED' ? 'border-emerald-700/30' :
                    'border-gray-800'
                  }`}
                >
                  {/* Шапка заказа */}
                  <div
                    className="p-4 cursor-pointer"
                    onClick={() => setExpanded(isExpanded ? null : order.id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-white font-bold text-sm font-mono">
                            #{order.id.slice(-8).toUpperCase()}
                          </span>
                          <OrderStatusBadge status={order.status} />
                          {order.status === 'IN_DELIVERY' && (
                            <span className="text-xs text-orange-400 animate-pulse">● Курьер в пути</span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-gray-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(order.createdAt).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span className="truncate max-w-48">{order.deliveryAddress}</span>
                          </span>
                        </div>

                        <OrderProgress status={order.status} />
                      </div>

                      <div className="text-right flex-shrink-0">
                        <p className="text-white font-bold">{order.totalAmount.toLocaleString('ru-RU')} ₽</p>
                      </div>
                    </div>

                    {/* Информация о курьере */}
                    {order.courierId && (
                      <div className="mt-3 flex items-center gap-2 text-xs text-gray-400 bg-gray-800/50 rounded-lg px-3 py-2">
                        <Clock className="w-3.5 h-3.5 text-orange-400" />
                        <span>Курьер назначен — ID: <span className="font-mono text-white">{order.courierId.slice(-8)}</span></span>
                      </div>
                    )}

                    {/* Кнопка оплаты заказа */}
                    {order.status === 'PAYMENT_PENDING' && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setPayingOrderId(order.id);
                          setPayingAmount(order.totalAmount);
                        }}
                        className="mt-3.5 w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white text-xs font-bold rounded-xl py-2.5 shadow-lg shadow-orange-500/10 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-1.5"
                      >
                        <CreditCard className="w-4 h-4" />
                        Оплатить заказ ({order.totalAmount.toLocaleString('ru-RU')} ₽)
                      </button>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <button className="text-xs text-gray-500 flex items-center gap-1">
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        {isExpanded ? 'Скрыть детали' : 'Показать детали'}
                      </button>
                    </div>
                  </div>

                  {/* Развёрнутые позиции */}
                  {isExpanded && (
                    <div className="border-t border-gray-800 px-4 py-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Состав заказа</p>
                      <div className="space-y-2">
                        {order.items.map((item) => (
                          <div key={item.id} className="text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-gray-300">{item.productName}</span>
                              <div className="flex items-center gap-3 text-gray-400">
                                <span>× {item.quantity}</span>
                                <span className="text-white font-medium">
                                  {(item.priceAtPurchase * item.quantity).toLocaleString('ru-RU')} ₽
                                </span>
                              </div>
                            </div>
                            {(item.removedOptions && item.removedOptions.length > 0) && (
                              <div className="text-xs text-red-400 mt-1 ml-2">
                                Без: {item.removedOptions.join(', ')}
                              </div>
                            )}
                            {(item.addedOptions && item.addedOptions.length > 0) && (
                              <div className="text-xs text-orange-400 mt-1 ml-2">
                                + Добавки: {item.addedOptions.join(', ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {order.deliveryCost > 0 && (
                        <div className="mt-3 pt-3 border-t border-gray-800 text-xs text-gray-500">
                          Доставка: <span className="text-gray-300">{order.deliveryCost} ₽</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Модальное окно банковской карты */}
      {payingOrderId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-gray-900 border border-gray-800 rounded-3xl max-w-md w-full p-6 relative shadow-2xl">
            <h3 className="text-white font-bold text-lg mb-1">Оплата заказа</h3>
            <p className="text-gray-400 text-xs mb-5">Безопасный эквайринг · Симуляция платёжного шлюза</p>
            
            {/* Визуальная банковская карта */}
            <div className="bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl p-5 text-white mb-5 shadow-xl shadow-orange-500/10 relative overflow-hidden">
              <div className="absolute right-4 top-4 text-xl font-bold italic">VISA</div>
              <p className="text-[10px] uppercase tracking-wider text-white/70">Номер карты</p>
              <p className="font-mono text-lg tracking-widest mt-1 mb-6">
                {cardNumber || '•••• •••• •••• ••••'}
              </p>
              <div className="flex justify-between">
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-white/70">Действителен до</p>
                  <p className="font-mono text-sm">{cardExpiry || 'ММ/ГГ'}</p>
                </div>
                <div>
                  <p className="text-[9px] uppercase tracking-wider text-white/70">CVC</p>
                  <p className="font-mono text-sm">{cardCvv || '•••'}</p>
                </div>
              </div>
            </div>

            <div className="space-y-3.5 font-sans">
              <div>
                <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Номер банковской карты</label>
                <input
                  type="text"
                  maxLength={19}
                  placeholder="2200 4812 3456 7890"
                  value={cardNumber}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^0-9]/g, '');
                    const formatted = raw.match(/.{1,4}/g)?.join(' ') || raw;
                    setCardNumber(formatted);
                  }}
                  className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">Срок действия</label>
                  <input
                    type="text"
                    maxLength={5}
                    placeholder="12/28"
                    value={cardExpiry}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\//g, '').replace(/[^0-9]/gi, '');
                      if (val.length >= 2) {
                        setCardExpiry(val.substring(0,2) + '/' + val.substring(2,4));
                      } else {
                        setCardExpiry(val);
                      }
                    }}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-gray-400 font-bold mb-1">CVC / CVV</label>
                  <input
                    type="password"
                    maxLength={3}
                    placeholder="•••"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value.replace(/[^0-9]/gi, ''))}
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-orange-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6 pt-2">
                <button
                  onClick={() => setPayingOrderId(null)}
                  className="flex-1 py-2.5 border border-gray-800 hover:bg-gray-800 text-gray-400 rounded-xl text-sm font-semibold transition-colors"
                >
                  Отмена
                </button>
                <button
                  disabled={isSubmittingPayment || cardNumber.length < 16 || cardExpiry.length < 5 || cardCvv.length < 3}
                  onClick={handleConfirmPayment}
                  className="flex-1 py-2.5 bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white rounded-xl text-sm font-semibold shadow-lg shadow-orange-500/15 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5"
                >
                  {isSubmittingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Обработка...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Оплатить {payingAmount.toLocaleString('ru-RU')} ₽
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
