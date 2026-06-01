# Отказоустойчивая микросервисная система доставки

Дипломная работа: **"Проектирование и разработка отказоустойчивой микросервисной системы с применением адаптивного механизма восстановления на основе паттернов Circuit Breaker, Retry и Fallback"**

---

## Обзор системы

Микросервисная платформа для службы доставки еды. Реализованы паттерны отказоустойчивости (Resilience4j), адаптивный механизм динамического пересмотра параметров, событийная архитектура на Kafka и мониторинг через фронтенд-админку.

---

## Технологический стек

**Backend:**
- Java 21
- Spring Boot 4.0.6
- Spring Cloud 2025.1.1 (Gateway, OpenFeign)
- PostgreSQL 16 (схемы: `auth`, `orders`, `courier`, `payment`)
- Redis 7 (кэширование)
- Apache Kafka (Confluent 7.4.0)
- Resilience4j (Circuit Breaker, Retry, Bulkhead, TimeLimiter, Rate Limiter)
- Flyway (миграции БД)
- Spring Security (JWT)
- Spring Boot Actuator

**Frontend:**
- React 19 + TypeScript
- Vite
- TailwindCSS
- Leaflet.js (карты OpenStreetMap)
- Axios
- Zustand
- Recharts (визуализация метрик)

**DevOps:**
- Docker Compose
- Gradle (Kotlin DSL)

---

## Микросервисы

| Сервис | Порт | Схема БД | Описание |
|--------|------|----------|----------|
| `api-gateway` | 8080 | — | Spring Cloud Gateway, маршрутизация, JWT-фильтр |
| `user-service` | 8081 | `auth` | Аутентификация, регистрация, управление пользователями |
| `order-service` | 8082 | `orders` | Заказы, продукты, адаптивный resilience, Kafka producer/consumer |
| `delivery-service` | 8083 | `courier` | Курьеры, геокодирование Nominatim, расчёт стоимости |
| `payment-service` | 8084 | `payment` | Обработка платежей (с имитацией сбоев) |
| `notification-service` | 8085 | — | Kafka consumer, уведомления |

---

## Паттерны отказоустойчивости

### 1. Circuit Breaker
- **Где:** `order-service` → `payment-service`, `delivery-service`; `delivery-service` → Nominatim
- **Поведение:** Автооткрытие при `failureRate > 50%`, переход в `HALF_OPEN` для пробного запроса
- **Fallback:** возврат значений по умолчанию или кэш

### 2. Retry
- **Где:** временные сбои БД, сетевые вызовы
- **Конфигурация:** 2–3 попытки с задержкой 500 мс–2 с
- **Kafka:** `@RetryableTopic` с экспоненциальным backoff + DLT (Dead Letter Topic)

### 3. Bulkhead
- **Разделение:** `productsBulkhead`, `paymentBulkhead`, `deliveryBulkhead`, `geocodingBulkhead`
- **Тип:** thread-pool и semaphore, чтобы ошибка в одном потоке не блокировала другие

### 4. TimeLimiter
- **Где:** `payment-service`, `delivery-service`, Nominatim
- **Таймаут:** 3–5 с, автоматическая отмена «зависших» запросов

### 5. Fallback
- Graceful degradation при недоступности сервисов
- Кэшированные данные или дефолтные значения

---

## Адаптивный механизм отказоустойчивости

### `AdaptiveResilienceManager` (order-service)

Фоновый компонент, запускаемый каждые 30 секунд (`@Scheduled`). Анализирует метрики Circuit Breaker и Retry, затем динамически пересматривает параметры:

| Уровень | Условие | Действие |
|---------|---------|----------|
| **CRITICAL** | `failureRate > 60%` | Жёсткое ограничение, быстрое открытие CB, минимум retry |
| **ELEVATED** | `40–60%` | Умеренная защита |
| **NORMAL** | `< 40%` | Расслабленные пороги, стандартные retry |

**Адаптируемые параметры:**
- `failureRateThreshold` (Circuit Breaker)
- `waitDurationInOpenState`
- `minimumNumberOfCalls`
- `maxAttempts`, `waitDuration` (Retry)

**Эндпоинт:** `GET /api/orders/resilience/status`

---

## Инфраструктура

### PostgreSQL
- База: `delivery`
- Схемы: `auth`, `orders`, `courier`, `payment`
- Миграции: Flyway (`db/migration` в каждом сервисе)

### Redis
- Кэш продуктов, заказов, геокодирования, платежей
- TTL: 5–60 минут

### Kafka

| Топик | Описание | Producer | Consumer |
|-------|----------|----------|----------|
| `orders.created` | Создание заказа | order-service | payment-service, notification-service |
| `payment.completed` | Успешная оплата | payment-service | order-service |
| `payment.failed` | Неудачная оплата | payment-service | order-service |
| `courier.assigned` | Назначение курьера | delivery-service | order-service |
| `delivery.status` | Изменение статуса | delivery-service | order-service |
| `notifications` | Уведомления | order-service, payment-service | notification-service |

**DLT:** автоматический retry с `@RetryableTopic`, после исчерпания попыток — в Dead Letter Topic.

### OpenStreetMap + Nominatim
- Геокодирование адресов Владивостока
- Расчёт стоимости доставки по районам
- Отображение на Leaflet-карте (фронтенд)

---

## Frontend

### Страницы
- **Login / Register** — аутентификация
- **Menu / Cart** — просмотр продуктов, оформление заказа, карта Leaflet
- **Orders** — история заказов, оплата
- **Courier** — панель курьера, карта с маршрутом
- **Admin / Monitoring** — health-checks, метрики Circuit Breaker, Retry, Bulkhead, Kafka events

### MonitoringPage
- **Service Health:** polling `/actuator/{service}/health` каждые 10 сек через API Gateway
- **Circuit Breaker:** состояние (`CLOSED`/`OPEN`/`HALF_OPEN`), failure rate, buffered calls — реальные данные с `/api/orders/resilience/status`
- **Retry Metrics:** количество успешных/неудачных попыток
- **Bulkhead Metrics:** активные потоки, размер пула, очередь ожидания
- **Kafka Events:** BarChart по количеству событий из `/api/orders/events` (реальные данные из БД)
- **Мок-данные отсутствуют** — все метрики с бэкенда

---

## Тестовые пользователи

| Email | Пароль | Роль |
|-------|--------|------|
| `admin@delivery.com` | `password123` | ADMIN |
| `user@delivery.com` | `password123` | USER |
| `courier@delivery.com` | `password123` | COURIER |

---

## Запуск системы

### Вариант 1: Docker Compose (рекомендуется)

```powershell
docker-compose up -d --build

# Просмотр логов
docker-compose logs -f order-service

# Остановка
docker-compose down
```

Фронтенд запускается отдельно:
```powershell
cd frontend
npm install
npm run dev
```

### Вариант 2: Локальный запуск

```powershell
# Инфраструктура
docker-compose up postgres redis zookeeper kafka kafka-ui -d

# Микросервисы (в отдельных терминалах)
cd api-gateway && ..\gradlew bootRun
cd user-service && ..\gradlew bootRun
cd order-service && ..\gradlew bootRun
cd delivery-service && ..\gradlew bootRun
cd payment-service && ..\gradlew bootRun
cd notification-service && ..\gradlew bootRun

# Фронтенд
cd frontend
npm install
npm run dev
```

---

## Actuator & мониторинг

### Health через Gateway
```
GET http://localhost:8080/actuator/user/health
GET http://localhost:8080/actuator/order/health
GET http://localhost:8080/actuator/delivery/health
GET http://localhost:8080/actuator/payment/health
GET http://localhost:8080/actuator/notification/health
```

### Resilience статус
```
GET http://localhost:8080/api/orders/resilience/status
```

### Kafka events
```
GET http://localhost:8080/api/orders/events
```

### Kafka UI
```
http://localhost:8090
```

---

## API Endpoints (через Gateway: `http://localhost:8080`)

### Auth
- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`

### Products
- `GET /api/products`
- `GET /api/products/{id}`

### Orders
- `POST /api/orders`
- `GET /api/orders/my`
- `GET /api/orders/{id}`
- `GET /api/orders/courier/{courierId}`
- `GET /api/orders/resilience/status`
- `GET /api/orders/events`

### Delivery
- `GET /api/delivery/cost?address=...`
- `GET /api/delivery/info?address=...`
- `GET /api/couriers`
- `GET /api/couriers/available`
- `PUT /api/couriers/{id}/location?lat=...&lon=...`
- `POST /api/couriers/{courierId}/accept/{orderId}`
- `POST /api/couriers/{courierId}/start/{orderId}`
- `POST /api/couriers/{courierId}/complete/{orderId}`

### Payments
- `POST /api/payment/process` — `body: { orderId, amount }`
- `GET /api/payments/order/{orderId}`

### Notifications
- `GET /api/notifications`
- `GET /api/notifications/user/{userId}`

---

## Архитектура мониторинга

1. **Frontend** (`MonitoringPage`) запускает `fetchHealthAll()` при монтировании
2. `Promise.all` параллельно опрашивает `monitoringApi.health(service)` для всех сервисов
3. Запросы идут через **API Gateway**: `/actuator/{service}/health`
4. Gateway применяет `StripPrefix=2` + `PrefixPath=/actuator` и проксирует на `http://dostavka-{service}:{port}/actuator/health`
5. Каждый микросервис отвечает Spring Boot Actuator'ом
6. Если сервис не ответил за 3 секунды — статус считается `DOWN`
7. Процесс повторяется каждые 10 секунд (`setInterval`)

---

## Демонстрация отказоустойчивости

### Circuit Breaker
Остановите `payment-service` и попробуйте оплатить заказ. Сработает fallback, заказ останется в статусе `PAYMENT_PENDING` для повторной попытки.

### Retry
`PaymentService` симулирует случайные сбои. Retry автоматически повторит запрос до 3 раз.

### Adaptive Resilience
Нагрузите систему запросами (`ab` или `k6`) и наблюдайте, как меняются параметры в `/api/orders/resilience/status` и на фронтенде.

### Bulkhead
Параллельные запросы к `products`, `payment`, `delivery` используют изолированные пулы потоков.

---

## Структура проекта

```
dostavka/
├── api-gateway/                # Spring Cloud Gateway, JWT-фильтр
├── user-service/               # Auth, JWT, пользователи
├── order-service/              # Заказы, продукты, Kafka, AdaptiveResilienceManager
│   ├── resilience/             # AdaptiveResilienceManager, ResilienceRegistryConfig
│   └── kafka/                  # OrderKafkaProducer, OrderKafkaConsumer
├── delivery-service/           # Курьеры, геокодирование, расчёт стоимости
├── payment-service/            # Платежи (с имитацией сбоев и CB fallback)
├── notification-service/       # Kafka consumer, уведомления
├── frontend/                   # React + TypeScript
│   ├── src/pages/              # MonitoringPage, CartPage, CourierPage (Leaflet)
│   ├── src/api/api.ts          # Axios, monitoringApi, ordersApi
│   └── src/store/              # Zustand store
├── docker-compose.yml          # Docker Compose конфигурация
├── build.gradle.kts          # Gradle Kotlin DSL (root)
└── HELP.md                     # Дополнительная справка по проекту
```

---

## Особенности реализации

1. **Адаптивный resilience** — параметры CB/Retry/Bulkhead динамически подстраиваются под live-метрики
2. **Event-driven архитектура** — Kafka для асинхронного обновления статусов заказа
3. **Геокодирование** — OpenStreetMap/Nominatim для Владивостока с кэшированием в Redis
4. **Кэширование** — Redis для снижения нагрузки на БД и внешние API
5. **Мониторинг** — фронтенд-админка с реальными метриками (без моков), polling health-checks
6. **Graceful degradation** — fallback методы при недоступности `payment` и `delivery`
7. **Правильная обработка ошибок оплаты** — HTTP 503 + сохранение статуса `PAYMENT_PENDING` для retry

---

## Тестирование (Глава 6 диплома)

### Запуск тестового окружения
```powershell
docker-compose -f docker-compose.test.yml up -d
```

### Модульные тесты
```powershell
.\gradlew.bat test
```

### Интеграционные тесты (Testcontainers)
Запускаются автоматически в рамках `./gradlew test` или отдельно через IDE.
Используются: PostgreSQL, Kafka, Redis в Docker-контейнерах.

### Нагрузочное тестирование (k6)
```powershell
k6 run --env GATEWAY=http://localhost:18080 testing/k6/load-test-products.js
k6 run --env GATEWAY=http://localhost:18080 --env TOKEN=<jwt> testing/k6/load-test-orders.js
```

### Хаос-тестирование
```powershell
testing/chaos/chaos-test.ps1 -Gateway http://localhost:18080
```

### Postman / E2E
Коллекция: `testing/postman/dostavka-api-collection.json`

### Документация главы 6
`testing/chapter6.md`

## Известные ограничения (для диплома)

- **Общая БД** со схемами вместо строгого Database-per-Service (упрощение инфраструктуры)
- **Transactional Outbox** не реализован (в дипломе не критично, но указано как направление развития)
- **Распределённая трассировка** (Zipkin/Jaeger) не добавлена

---

## Лицензия

Дипломная работа — образовательный проект.
