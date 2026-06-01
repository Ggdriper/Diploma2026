/**
 * Smoke-тест: базовая проверка доступности всех сервисов.
 * Запуск: k6 run --env GATEWAY=http://localhost:18080 smoke-test.js
 */

import http from 'k6/http';
import { check } from 'k6';

const GATEWAY = __ENV.GATEWAY || 'http://localhost:18080';

export const options = {
  vus: 1,
  iterations: 1,
};

export default function () {
  const checks = {
    'Gateway health': http.get(`${GATEWAY}/actuator/gateway/health`),
    'User service health': http.get(`${GATEWAY}/actuator/user/health`),
    'Order service health': http.get(`${GATEWAY}/actuator/order/health`),
    'Delivery service health': http.get(`${GATEWAY}/actuator/delivery/health`),
    'Payment service health': http.get(`${GATEWAY}/actuator/payment/health`),
    'Notification service health': http.get(`${GATEWAY}/actuator/notification/health`),
  };

  for (const [name, res] of Object.entries(checks)) {
    check(res, {
      [`${name} status 200`]: (r) => r.status === 200,
      [`${name} UP`]: (r) => r.json('status') === 'UP',
    });
  }
}
