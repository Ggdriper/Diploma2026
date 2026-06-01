import { useEffect, useState } from 'react';
import { monitoringApi, ordersApi } from '../api/api';
import { CircuitBreakerBadge } from '../components/StatusBadge';
import {
  Activity, Zap, RefreshCw, AlertTriangle,
  XCircle, RotateCcw, MessageSquare, Shield
} from 'lucide-react';
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';

const SERVICE_DESCRIPTIONS: Record<string, string> = {
  'payment-service': 'Обработка платежей, Stripe/Tinkoff API',
  'notification-service': 'Email / Push / SMS уведомления',
  'courier-service': 'Назначение и трекинг курьеров',
};

const SERVICES = [
  { name: 'user-service', actuator: 'user', short: 'auth' },
  { name: 'order-service', actuator: 'order', short: 'orders' },
  { name: 'delivery-service', actuator: 'delivery', short: 'delivery' },
  { name: 'payment-service', actuator: 'payment', short: 'payment' },
  { name: 'notification-service', actuator: 'notification', short: 'notify' },
];

type ServiceStatus = 'UP' | 'DOWN' | 'DEGRADED';
interface SvcHealth { name: string; status: ServiceStatus; responseTime: number; components?: Record<string, { status: string }> }
interface CbMetric { service: string; state: 'CLOSED' | 'OPEN' | 'HALF_OPEN'; failureRate: number; calls: number }
interface RetryMetric { name: string; maxAttempts: number; waitDurationMs: number; successfulWithoutRetry: number; successfulWithRetry: number; failedWithRetry: number; failedWithoutRetry: number }
interface BulkheadMetric { name: string; type: 'SEMAPHORE' | 'THREADPOOL'; active: number; size: number; waiting: number; maxWaitMs: number }

export default function MonitoringPage() {
  const [serviceHealths, setServiceHealths] = useState<SvcHealth[]>([]);
  const [cbMetrics, setCbMetrics] = useState<CbMetric[]>([]);
  const [retryMetrics, setRetryMetrics] = useState<RetryMetric[]>([]);
  const [bulkheadMetrics, setBulkheadMetrics] = useState<BulkheadMetric[]>([]);
  const [kafkaEvents, setKafkaEvents] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'cb' | 'retry' | 'kafka' | 'bulkhead'>('cb');
  const [loading, setLoading] = useState(true);

  const fetchHealthAll = async () => {
    const results = await Promise.all(
      SERVICES.map(async (svc) => {
        const start = Date.now();
        const res = await monitoringApi.health(svc.actuator);
        const rt = Date.now() - start;
        const status = res.data?.status === 'UP' ? 'UP' : res.data?.status === 'DOWN' ? 'DOWN' : 'DEGRADED';
        return { name: svc.name, status: status as ServiceStatus, responseTime: rt, components: res.data?.components };
      })
    );
    setServiceHealths(results);
    setLoading(false);
  };

  const fetchResilience = async () => {
    try {
      const { data } = await ordersApi.resilienceStatus();
      
      // Разбор circuit breakers
      const cbData = data.circuitBreakers ? Object.entries(data.circuitBreakers).map(([name, d]: [string, any]) => ({
        service: name,
        state: d.state as 'CLOSED' | 'OPEN' | 'HALF_OPEN',
        failureRate: Number(d.failureRate ?? 0),
        calls: Number(d.buffered ?? 0),
      })) : [];
      setCbMetrics(cbData);

      // Разбор retries
      const retryData = data.retries ? Object.entries(data.retries).map(([name, d]: [string, any]) => ({
        name,
        maxAttempts: Number(d.maxAttempts ?? 0),
        waitDurationMs: Number(d.waitDurationMs ?? 0),
        successfulWithoutRetry: Number(d.successfulWithoutRetry ?? 0),
        successfulWithRetry: Number(d.successfulWithRetry ?? 0),
        failedWithRetry: Number(d.failedWithRetry ?? 0),
        failedWithoutRetry: Number(d.failedWithoutRetry ?? 0),
      })) : [];
      setRetryMetrics(retryData);

      // Разбор bulkheads
      const bulkheadData = data.bulkheads ? Object.entries(data.bulkheads).map(([name, d]: [string, any]) => ({
        name,
        type: d.type as 'SEMAPHORE' | 'THREADPOOL',
        active: Number(d.active ?? 0),
        size: Number(d.size ?? 0),
        waiting: Number(d.waiting ?? 0),
        maxWaitMs: Number(d.maxWaitMs ?? 0),
      })) : [];
      setBulkheadMetrics(bulkheadData);

    } catch (err) {
      console.error('Failed to load resilience metrics:', err);
    }
  };

  const fetchEvents = async () => {
    try {
      const { data } = await ordersApi.getEvents();
      setKafkaEvents(data);
    } catch (err) {
      console.error('Failed to load Kafka events:', err);
    }
  };

  useEffect(() => {
    fetchHealthAll();
    fetchResilience();
    fetchEvents();
    const t = setInterval(() => { 
      fetchHealthAll(); 
      fetchResilience(); 
      fetchEvents(); 
    }, 10_000);
    return () => clearInterval(t);
  }, []);

  const getEventCount = (topic: string) => {
    if (topic === 'orders.created') return kafkaEvents.filter(e => e.eventType === 'ORDER_CREATED').length;
    if (topic === 'payment.completed') return kafkaEvents.filter(e => e.eventType === 'PAYMENT_COMPLETED').length;
    if (topic === 'payment.failed') return kafkaEvents.filter(e => e.eventType === 'PAYMENT_FAILED').length;
    if (topic === 'courier.assigned') return kafkaEvents.filter(e => e.eventType === 'COURIER_ASSIGNED').length;
    if (topic === 'delivery.status') return kafkaEvents.filter(e => e.eventType.startsWith('DELIVERY_STATUS_') || e.eventType === 'DELIVERY_STATUS').length;
    if (topic === 'notifications') return kafkaEvents.filter(e => e.eventType === 'NOTIFICATION_SENT' || e.eventType === 'NOTIFICATION').length;
    return 0;
  };

  const kafkaTopics = ['orders.created', 'payment.completed', 'payment.failed', 'courier.assigned', 'delivery.status', 'notifications'];
  const kafkaBarData = kafkaTopics.map((topic) => ({
    topic: topic.replace('orders.', 'ord.').replace('payment.', 'pay.').replace('courier.', 'cou.').replace('delivery.', 'del.').replace('notifications', 'notif'),
    count: getEventCount(topic),
  }));

  const tabs = [
    { id: 'cb', label: 'Circuit Breaker', icon: <Shield className="w-4 h-4" /> },
    { id: 'retry', label: 'Retry / Fallback', icon: <RotateCcw className="w-4 h-4" /> },
    { id: 'kafka', label: 'Kafka Events', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'bulkhead', label: 'Bulkhead', icon: <Activity className="w-4 h-4" /> },
  ] as const;

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Шапка */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-400" />
              Мониторинг · Resilience4j
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">
              /actuator/metrics/resilience4j.* · Spring Boot Actuator
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-400">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            <span>Live metrics</span>
          </div>
        </div>

        {/* Сетка состояния сервисов */}
        <div className="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-9 gap-2 mb-6">
          {serviceHealths.map((h) => (
            <div key={h.name} className={`rounded-xl p-2.5 text-center border ${
              h.status === 'UP' ? 'bg-emerald-950/30 border-emerald-800/30' :
              h.status === 'DEGRADED' ? 'bg-amber-950/30 border-amber-800/30' :
              'bg-red-950/30 border-red-800/30'
            }`}>
              <div className={`w-2 h-2 rounded-full mx-auto mb-1 ${
                h.status === 'UP' ? 'bg-emerald-400' :
                h.status === 'DEGRADED' ? 'bg-amber-400 animate-pulse' :
                'bg-red-400 animate-pulse'
              }`} />
              <p className="text-xs text-gray-300 font-medium truncate">{h.name}</p>
              <p className={`text-xs font-bold mt-0.5 ${
                h.status === 'UP' ? 'text-emerald-400' :
                h.status === 'DEGRADED' ? 'text-amber-400' : 'text-red-400'
              }`}>{h.responseTime}ms</p>
            </div>
          ))}
        </div>

        {/* Вкладки */}
        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 mb-5 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-gray-800 text-white'
                  : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Вкладка Circuit Breaker */}
        {activeTab === 'cb' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-sm text-gray-400">
              <p className="font-semibold text-white mb-1 flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-400" />
                Circuit Breaker (Resilience4j) — конфигурация
              </p>
              <div className="font-mono text-xs grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1 mt-2 text-gray-500">
                <span><span className="text-emerald-400">slidingWindowSize</span>: 10</span>
                <span><span className="text-emerald-400">failureRateThreshold</span>: 50%</span>
                <span><span className="text-emerald-400">slowCallDurationThreshold</span>: 3s</span>
                <span><span className="text-emerald-400">waitDurationInOpenState</span>: 30s</span>
                <span><span className="text-emerald-400">permittedCallsInHalfOpenState</span>: 3</span>
                <span><span className="text-emerald-400">timeLimiterTimeout</span>: 3s</span>
              </div>
            </div>

            {loading && cbMetrics.length === 0 && (
              <div className="text-center py-8 text-gray-500">Загрузка Actuator...</div>
            )}
            {!loading && cbMetrics.length === 0 && (
              <div className="bg-gray-900 border border-amber-800/30 rounded-2xl p-5 text-amber-400 text-sm">
                ℹ️ Circuit Breaker метрики недоступны. Запустите order-service для получения данных через /api/orders/resilience/status.
              </div>
            )}
            {cbMetrics.map((m) => (
              <div key={m.service} className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
                <div className="p-5">
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-white font-bold">{m.service}</h3>
                        <CircuitBreakerBadge state={m.state} />
                      </div>
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{m.calls} calls</span>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    {[
                      { label: 'Всего вызовов', value: m.calls, icon: <Zap className="w-3.5 h-3.5 text-blue-400" /> },
                      { label: 'Failure Rate', value: `${m.failureRate.toFixed(1)}%`, icon: <XCircle className="w-3.5 h-3.5 text-red-400" /> },
                      { label: 'Состояние', value: m.state, icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> },
                    ].map((stat) => (
                      <div key={stat.label} className="bg-gray-800/50 rounded-xl p-3">
                        <div className="flex items-center gap-1.5 mb-1">{stat.icon}<span className="text-xs text-gray-500">{stat.label}</span></div>
                        <p className="text-xl font-bold text-white">{stat.value}</p>
                      </div>
                    ))}
                  </div>

                  {/* Полоса уровня ошибок */}
                  <div className="mb-4">
                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                      <span>Failure Rate</span>
                      <span className={m.failureRate > 50 ? 'text-red-400 font-bold' : 'text-emerald-400'}>{m.failureRate}%</span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${m.failureRate > 50 ? 'bg-red-500' : m.failureRate > 25 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${m.failureRate}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-gray-600 mt-0.5">
                      <span>0%</span>
                      <span className="text-amber-600">Порог: 50%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  <div className="mt-3 bg-gray-800/50 rounded-xl px-4 py-3">
                    <p className="text-xs font-semibold text-gray-400">Источник: <code className="text-emerald-400 font-mono">/api/orders/resilience/status</code></p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Вкладка Retry */}
        {activeTab === 'retry' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-sm text-gray-400">
              <p className="font-semibold text-white mb-1 flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-amber-400" />
                Retry конфигурация (Resilience4j + @RetryableTopic Kafka)
              </p>
              <div className="font-mono text-xs grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1 mt-2 text-gray-500">
                <span><span className="text-amber-400">maxAttempts</span>: 3</span>
                <span><span className="text-amber-400">waitDuration</span>: 1s → 2s → 4s (exponential)</span>
                <span><span className="text-amber-400">retryExceptions</span>: IOException, TimeoutException</span>
                <span><span className="text-amber-400">ignoreExceptions</span>: ValidationException</span>
                <span><span className="text-amber-400">Kafka DLQ</span>: orders.dead-letter</span>
                <span><span className="text-amber-400">@RetryableTopic</span>: attempts=3, backoff=1s</span>
              </div>
            </div>

            {retryMetrics.length === 0 ? (
              <div className="bg-gray-900 border border-amber-800/30 rounded-2xl p-5 text-amber-400 text-sm">
                ℹ️ Метрики Retry пока не зарегистрированы в order-service. Вызовите неустойчивые методы, чтобы увидеть попытки повтора.
              </div>
            ) : (
              retryMetrics.map((m) => {
                const totalCalls = m.successfulWithoutRetry + m.successfulWithRetry + m.failedWithRetry + m.failedWithoutRetry;
                const retriesCount = m.successfulWithRetry + m.failedWithRetry;
                const successRate = totalCalls > 0 ? (((m.successfulWithoutRetry + m.successfulWithRetry) / totalCalls) * 100).toFixed(1) : '100';
                return (
                  <div key={m.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                    <h3 className="text-white font-bold mb-4 font-mono">{m.name}</h3>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
                      {[
                        { label: 'Всего вызовов', value: totalCalls, color: 'text-white' },
                        { label: 'Успех (без retry)', value: m.successfulWithoutRetry, color: 'text-emerald-400' },
                        { label: 'Успех (через retry)', value: m.successfulWithRetry, color: 'text-blue-400' },
                        { label: 'Провалено', value: m.failedWithRetry + m.failedWithoutRetry, color: 'text-red-400' },
                        { label: 'Повторные попытки', value: retriesCount, color: 'text-amber-400' },
                      ].map((s) => (
                        <div key={s.label} className="bg-gray-800/50 rounded-xl p-3 text-center">
                          <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                          <p className="text-xs text-gray-500 mt-1 leading-tight">{s.label}</p>
                        </div>
                      ))}
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>Доля успешных вызовов</span>
                        <span className="text-emerald-400 font-bold">{successRate}%</span>
                      </div>
                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden flex">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${totalCalls > 0 ? (m.successfulWithoutRetry / totalCalls) * 100 : 100}%` }} />
                        <div className="h-full bg-blue-500 transition-all" style={{ width: `${totalCalls > 0 ? (m.successfulWithRetry / totalCalls) * 100 : 0}%` }} />
                        <div className="h-full bg-red-500 transition-all" style={{ width: `${totalCalls > 0 ? ((m.failedWithRetry + m.failedWithoutRetry) / totalCalls) * 100 : 0}%` }} />
                      </div>
                      <div className="flex gap-4 mt-1.5 text-xs">
                        <span className="flex items-center gap-1 text-gray-400"><span className="w-2 h-2 bg-emerald-500 rounded-full" />Без retry</span>
                        <span className="flex items-center gap-1 text-gray-400"><span className="w-2 h-2 bg-blue-500 rounded-full" />С retry</span>
                        <span className="flex items-center gap-1 text-gray-400"><span className="w-2 h-2 bg-red-500 rounded-full" />Провалено</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {/* Ограничитель времени */}
            <div className="bg-gray-900 border border-amber-800/30 rounded-2xl p-5">
              <h3 className="text-white font-bold mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Time Limiter
              </h3>
              <p className="text-xs text-gray-500 mb-3">Операции автоматически отменяются через 3 секунды</p>
              <div className="font-mono text-xs text-gray-500 space-y-1">
                <p><span className="text-amber-400">@TimeLimiter</span>(name = "payment-service", timeoutDuration = 3s)</p>
                <p><span className="text-amber-400">@TimeLimiter</span>(name = "courier-service", timeoutDuration = 3s)</p>
                <p className="text-gray-600">// TimeoutException → Fallback метод → плавная деградация</p>
              </div>
            </div>
          </div>
        )}

        {/* Вкладка событий Kafka */}
        {activeTab === 'kafka' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Статистика топиков */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-purple-400" />
                  Топики Kafka
                </h3>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={kafkaBarData}>
                    <XAxis dataKey="topic" tick={{ fill: '#6b7280', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 11 }}
                    />
                    <Bar dataKey="count" fill="#a855f7" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Конфигурация Kafka */}
              <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                <h3 className="text-white font-semibold mb-3">Конфигурация</h3>
                <div className="font-mono text-xs text-gray-500 space-y-1.5">
                  {[
                    ['bootstrap.servers', 'kafka:9092'],
                    ['group.id', 'delivery-service-group'],
                    ['auto.offset.reset', 'earliest'],
                    ['enable.auto.commit', 'false'],
                    ['@RetryableTopic attempts', '3'],
                    ['@RetryableTopic backoff', '1s, 2x multiplier'],
                    ['Dead Letter Topic', 'orders.dead-letter'],
                    ['Partitions', '3 (orders), 1 (payments)'],
                    ['Replication factor', '1 (dev) / 3 (prod)'],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-purple-400 flex-shrink-0">{k}:</span>
                      <span>{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Журнал событий */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-800 flex items-center justify-between">
                <h3 className="text-white font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  Kafka Event Log (База данных)
                </h3>
                <span className="text-xs text-gray-500">{kafkaEvents.length} событий</span>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-gray-800">
                {kafkaEvents.length === 0 ? (
                  <div className="px-5 py-8 text-center text-gray-600 text-sm">
                    Нет зарегистрированных событий Kafka
                  </div>
                ) : (
                  kafkaEvents.map((evt) => (
                    <div key={evt.id} className="px-5 py-3 text-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="bg-purple-900/40 text-purple-300 px-1.5 py-0.5 rounded font-bold font-mono">
                            {evt.eventType}
                          </span>
                          <span className="text-gray-500 font-mono">Order ID: {evt.orderId}</span>
                        </div>
                        <pre className="text-[10px] text-gray-400 bg-gray-950 p-1.5 rounded font-mono max-w-full overflow-x-auto">
                          {JSON.stringify(evt.payload, null, 2)}
                        </pre>
                      </div>
                      <span className="text-gray-500 font-mono self-end md:self-center">
                        {new Date(evt.createdAt).toLocaleString('ru-RU')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* Вкладка Bulkhead */}
        {activeTab === 'bulkhead' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 text-sm text-gray-400">
              <p className="font-semibold text-white mb-1 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                Bulkhead — изоляция пулов потоков
              </p>
              <p className="text-xs mt-1">Каждый тип операции использует изолированный пул потоков. При перегрузке одного сервиса другие продолжают работать.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bulkheadMetrics.length === 0 ? (
                <div className="md:col-span-2 bg-gray-900 border border-amber-800/30 rounded-2xl p-5 text-amber-400 text-sm">
                  ℹ️ Метрики Bulkhead пока не зарегистрированы в order-service.
                </div>
              ) : (
                bulkheadMetrics.map((pool) => {
                  const usePct = pool.size > 0 ? (pool.active / pool.size) * 100 : 0;
                  return (
                    <div key={pool.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="text-white font-bold text-sm font-mono">{pool.name}</h3>
                          <p className="text-xs text-gray-500 mt-0.5">{pool.type === 'THREADPOOL' ? 'Thread Pool Bulkhead' : 'Semaphore Bulkhead'}</p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full font-semibold ${
                          usePct > 80 ? 'bg-red-900/50 text-red-300' :
                          usePct > 50 ? 'bg-amber-900/50 text-amber-300' :
                          'bg-emerald-900/50 text-emerald-300'
                        }`}>
                          {usePct.toFixed(0)}%
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 mb-3 text-center">
                        <div className="bg-gray-800/50 rounded-lg p-2">
                          <p className="text-white font-bold">{pool.active}</p>
                          <p className="text-xs text-gray-500">Активных</p>
                        </div>
                        <div className="bg-gray-800/50 rounded-lg p-2">
                          <p className="text-amber-400 font-bold">{pool.waiting}</p>
                          <p className="text-xs text-gray-500">{pool.type === 'THREADPOOL' ? 'В очереди' : 'Ожидание'}</p>
                        </div>
                        <div className="bg-gray-800/50 rounded-lg p-2">
                          <p className="text-gray-400 font-bold">{pool.size}</p>
                          <p className="text-xs text-gray-500">Пул / Лимит</p>
                        </div>
                      </div>

                      <div className="h-3 bg-gray-800 rounded-full overflow-hidden flex gap-px">
                        {Array.from({ length: pool.size || 1 }, (_, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-sm transition-all ${
                              i < pool.active ? (usePct > 80 ? 'bg-red-500' : 'bg-emerald-500') :
                              i < pool.active + pool.waiting ? 'bg-amber-500' :
                              'bg-gray-700'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex gap-3 mt-1.5 text-xs">
                        <span className="flex items-center gap-1 text-gray-500"><span className="w-2 h-2 bg-emerald-500 rounded-sm" />Активные</span>
                        <span className="flex items-center gap-1 text-gray-500"><span className="w-2 h-2 bg-amber-500 rounded-sm" />Очередь</span>
                        <span className="flex items-center gap-1 text-gray-500"><span className="w-2 h-2 bg-gray-700 rounded-sm" />Свободные</span>
                      </div>

                      <div className="mt-3 pt-3 border-t border-gray-800">
                        <p className="text-xs font-mono text-gray-600">
                          @Bulkhead(name = "{pool.name}", type = {pool.type})
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>
        )}
      </div>
    </div>
  );
}
