/**
 * Нагрузочное тестирование: GET /api/products (раздел 6.6 диплома).
 * Запуск: k6 run --env GATEWAY=http://localhost:18080 load-test-products.js
 *
 * Профиль нагрузки:
 * - 50 виртуальных пользователей (VUs)
 * - ramp-up 30 с
 * - steady-state 60 с
 * - проверяется: среднее/p95/p99 время отклика, throughput, ошибки
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

const GATEWAY = __ENV.GATEWAY || 'http://localhost:18080';

// Кастомные метрики
const responseTime = new Trend('response_time_products');
const errorRate = new Rate('errors');
const throughput = new Counter('requests_total');

export const options = {
  stages: [
    { duration: '30s', target: 50 },   // ramp-up
    { duration: '60s', target: 50 },   // steady state
    { duration: '10s', target: 0 },    // ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<300'],   // ≤300 мс на чтение (требование 4.1)
    http_req_failed: ['rate<0.01'],     // <1% ошибок
    errors: ['rate<0.01'],
  },
};

export default function () {
  const res = http.get(`${GATEWAY}/api/products`);

  responseTime.add(res.timings.duration);
  throughput.add(1);

  const success = check(res, {
    'status is 200': (r) => r.status === 200,
    'response time < 300ms': (r) => r.timings.duration < 300,
    'body is not empty': (r) => r.body && r.body.length > 0,
  });

  errorRate.add(!success);
  sleep(1);
}

export function handleSummary(data) {
  return {
    stdout: JSON.stringify({
      title: 'Load Test: GET /api/products',
      avg_response_time_ms: data.metrics.http_req_duration.values.avg,
      p95_response_time_ms: data.metrics.http_req_duration.values['p(95)'],
      p99_response_time_ms: data.metrics.http_req_duration.values['p(99)'],
      throughput_rps: data.metrics.http_reqs.values.rate,
      error_rate: data.metrics.http_req_failed.values.rate,
      timestamp: new Date().toISOString(),
    }, null, 2),
  };
}
