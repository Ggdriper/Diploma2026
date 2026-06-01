type OrderStatus = 'CREATED' | 'PAYMENT_PENDING' | 'PAID' | 'COURIER_ASSIGNED' | 'IN_DELIVERY' | 'DELIVERED' | 'CANCELLED';
type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

const orderStatusConfig: Record<OrderStatus, { label: string; className: string }> = {
  CREATED: { label: 'Создан', className: 'bg-gray-700 text-gray-300' },
  PAYMENT_PENDING: { label: 'Ожидание оплаты', className: 'bg-amber-900/50 text-amber-300 border border-amber-700/50' },
  PAID: { label: 'Оплачен', className: 'bg-blue-900/50 text-blue-300 border border-blue-700/50' },
  COURIER_ASSIGNED: { label: 'Курьер назначен', className: 'bg-purple-900/50 text-purple-300 border border-purple-700/50' },
  IN_DELIVERY: { label: 'В пути', className: 'bg-orange-900/50 text-orange-300 border border-orange-700/50' },
  DELIVERED: { label: 'Доставлен', className: 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/50' },
  CANCELLED: { label: 'Отменён', className: 'bg-red-900/50 text-red-300 border border-red-700/50' },
};

const paymentStatusConfig: Record<PaymentStatus, { label: string; className: string }> = {
  PENDING: { label: 'Ожидание', className: 'bg-amber-900/50 text-amber-300' },
  COMPLETED: { label: 'Выполнен', className: 'bg-emerald-900/50 text-emerald-300' },
  FAILED: { label: 'Ошибка', className: 'bg-red-900/50 text-red-300' },
  REFUNDED: { label: 'Возврат', className: 'bg-gray-700 text-gray-300' },
};

const cbStateConfig: Record<CircuitBreakerState, { label: string; className: string; dot: string }> = {
  CLOSED: { label: 'CLOSED', className: 'bg-emerald-900/50 text-emerald-300 border border-emerald-700/50', dot: 'bg-emerald-400' },
  OPEN: { label: 'OPEN', className: 'bg-red-900/50 text-red-300 border border-red-700/50', dot: 'bg-red-400 animate-pulse' },
  HALF_OPEN: { label: 'HALF-OPEN', className: 'bg-amber-900/50 text-amber-300 border border-amber-700/50', dot: 'bg-amber-400 animate-pulse' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const cfg = orderStatusConfig[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const cfg = paymentStatusConfig[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function CircuitBreakerBadge({ state }: { state: CircuitBreakerState }) {
  const cfg = cbStateConfig[state];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${cfg.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
