/**
 * Нагрузочное тестирование: POST /api/orders (раздел 6.6 диплома).
 * Запуск: k6 run --env GATEWAY=http://localhost:18080 --env TOKEN=<jwt> load-test-orders.js
 *
 * Профиль нагрузки:
 * - 20 VUs (запись тяжелее чтения)
 * - ramp-up 20 с, steady-state 60 с
 * - проверяется: среднее/p95/p99 ≤800 мс на запись (требование 4.1)
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

const GATEWAY = __ENV.GATEWAY || 'http://localhost:18080';
const TOKEN = __ENV.TOKEN || ''; // JWT токен пользователя

const responseTime = new Trend('response_time_create_order');
const errorRate = new Rate('errors');
const throughput = new Counter('requests_total');

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '60s', target: 20 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<800'],   // ≤800 мс на запись (требование 4.1)
    http_req_failed: ['rate<0.05'],
    errors: ['rate<0.05'],
  },
};

// Продукты для заказа (можно получить динамически в setup)
const payload = JSON.stringify({
  deliveryAddress: 'Светланская 10',
  items: [
    { productId: '00000000-0000-0000-0000-000000000001', quantity: 1 }
  ]
});

const headers = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${TOKEN}`,
};

export default function () {
  const res = http.post(`${GATEWAY}/api/orders`, payload, { headers });

  responseTime.add(res.timings.duration);
  throughput.add(1);

  const success = check(res, {
    'status is 201': (r) => r.status === 201,
    'response time < 800ms': (r) => r.timings.duration < 800,
  });

  errorRate.add(!success);
  sleep(2);
}

export function handleSummary(data) {
  return {
    stdout: JSON.stringify({
      title: 'Load Test: POST /api/orders',
      avg_response_time_ms: data.metrics.http_req_duration.values.avg,
      p95_response_time_ms: data.metrics.http_req_duration.values['p(95)'],
      p99_response_time_ms: data.metrics.http_req_duration.values['p(99)'],
      throughput_rps: data.metrics.http_reqs.values.rate,
      error_rate: data.metrics.http_req_failed.values.rate,
      timestamp: new Date().toISOString(),
    }, null, 2),
  };
}
