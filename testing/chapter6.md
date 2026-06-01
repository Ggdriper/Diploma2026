# 6. Тестирование и испытания микросервисной системы доставки

## 6.1 Цели, задачи и объём тестирования

Целью тестирования является экспериментальная проверка корректности реализации проектных решений, описанных в главах 4–5, а также подтверждение работоспособности отказоустойчивых механизмов в условиях, приближенных к эксплуатации.

**Проверяемые свойства:**

- **Корректность бизнес-сценариев** — регистрация, оформление заказа, расчёт стоимости доставки, оплата, назначение курьера, отслеживание статуса.
- **Целостность межсервисного взаимодействия** — синхронные вызовы через API Gateway, асинхронная передача событий через Kafka, консистентность данных между `order-service`, `payment-service` и `delivery-service`.
- **Нефункциональные требования к времени отклика** — согласно требованиям п. 4.1: чтение ≤ 300 мс, запись ≤ 800 мс.
- **Горизонтальная масштабируемость** — проверка независимого масштабирования сервисов за счёт stateless-архитектуры.
- **Отказоустойчивость** — реакция системы на недоступность `payment-service`, замедление `delivery-service`, остановку Kafka-брокера, отключение Redis, массовую параллельную нагрузку.

Каждое требование из п. 4.1 трансформировано в набор контрольных примеров (тест-кейсов), приведённых в таблицах далее.

## 6.2 Тестовое окружение и инструментарий

### Конфигурация стенда

Для испытаний использован Docker Compose с профилем `test` и выделенными портами, чтобы исключить конфликты с dev-контуром.

**Файл:** `docker-compose.test.yml`

| Компонент | Контейнер (test) | Порт (host) | Образ |
|-----------|------------------|-------------|-------|
| PostgreSQL | `dostavka-postgres-test` | 15432 | postgres:16-alpine |
| Redis | `dostavka-redis-test` | 16379 | redis:7-alpine |
| Zookeeper | `dostavka-zookeeper-test` | 12181 | confluentinc/cp-zookeeper:7.4.0 |
| Kafka | `dostavka-kafka-test` | 19092 | confluentinc/cp-kafka:7.4.0 |
| Kafka UI | `dostavka-kafka-ui-test` | 18090 | provectuslabs/kafka-ui:latest |
| API Gateway | `dostavka-api-gateway-test` | 18080 | build from source |
| User Service | `dostavka-user-service-test` | 18081 | build from source |
| Order Service | `dostavka-order-service-test` | 18082 | build from source |
| Delivery Service | `dostavka-delivery-service-test` | 18083 | build from source |
| Payment Service | `dostavka-payment-service-test` | 18084 | build from source |
| Notification Service | `dostavka-notification-service-test` | 18085 | build from source |
| WireMock | `dostavka-wiremock-test` | 18089 | wiremock/wiremock:3.3.1 |

Запуск стенда:
```powershell
docker-compose -f docker-compose.test.yml up -d
```

### Инструментарий

| Уровень тестирования | Инструмент | Назначение |
|----------------------|------------|------------|
| Модульный | JUnit 5, Mockito | Изоляция сервисных классов, подмена зависимостей |
| Интеграционный | Spring Boot Test, Testcontainers | PostgreSQL, Kafka, Redis в контейнерах, `@DynamicPropertySource` |
| API / E2E | REST Assured, Postman | HTTP-вызовы через API Gateway, проверка сценариев |
| Нагрузочный | k6 | Виртуальные пользователи, ramp-up, фиксация p95/p99 |
| Хаос / Fault Injection | Docker CLI (`docker pause`, `docker stop`), `tc qdisc`, PowerShell | Имитация инфраструктурных сбоев |

## 6.3 Модульное тестирование бизнес-логики

Отдельные сервисные классы покрыты юнит-тестами с изолированными зависимостями (Mockito). Листинги методов приведены сжато; полные исходные тексты находятся в каталогах `src/test/java` каждого модуля.

| Модуль | Класс | Что проверяется | Покрытие (приблизительно) |
|--------|-------|-----------------|---------------------------|
| `order-service` | `AdaptiveResilienceManager` | Переход уровня нагрузки из `NORMAL` в `CRITICAL` при mocked-метриках CB; корректность `getAdaptationStatus` | ~80 % |
| `order-service` | `OrderService` | Расчёт итоговой суммы заказа, вызов `delivery-service` через `RestClient` | ~60 % |
| `delivery-service` | `VladivostokDeliveryCostService` | Корректность формулы гаверсинуса на заданных координатах; определение района; расчёт стоимости | ~75 % |
| `user-service` | `JwtService` | Генерация токена, извлечение claims, валидация срока действия, отказ при подделке | ~85 % |
| `user-service` | `AuthService` | Валидация регистрации (уникальность email), шифрование пароля, назначение роли по умолчанию, логин | ~70 % |
| `payment-service` | `PaymentService` | Создание `PENDING`-платежа, fallback при недоступности шлюза, отправка событий в Kafka | ~65 % |

**Пример:** тест метода `haversine` проверяет, что расстояние между точкой и самой собой равно нулю, а расстояние от центра Владивостока до Седанки составляет ~10–12 км (прямая геодезическая линия). Тест `AdaptiveResilienceManager` подает mocked-метрики `failureRate = 75 %`, `slowCallRate = 10 %` и фиксирует, что порог CB адаптируется до 30 % (уровень `CRITICAL`).

## 6.4 Интеграционное тестирование

### Конфигурация тестового класса

Интеграционные тесты используют `@SpringBootTest` с поднятыми контейнерами Testcontainers:

```java
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
class OrderServiceIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static KafkaContainer kafka =
            new KafkaContainer(DockerImageName.parse("confluentinc/cp-kafka:7.4.0"));

    @Container
    static GenericContainer<?> redis =
            new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
                    .withExposedPorts(6379);

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", redis::getFirstMappedPort);
    }
    // ...
}
```

**Файлы:**
- `order-service/src/test/java/.../OrderServiceIntegrationTest.java`
- `delivery-service/src/test/java/.../DeliveryServiceIntegrationTest.java`
- `user-service/src/test/java/.../UserServiceIntegrationTest.java`

### Проверяемые аспекты

1. **Старт Spring-контекста** — контекст поднимается с профилем `test`, в котором отключены лишние health-индикаторы, снижены таймауты.
2. **Миграции Flyway** — после старта PostgreSQL-контейнера проверяется, что в схеме `orders` / `auth` / `courier` / `payment` созданы все таблицы, индексы и constraints.
3. **Репозитории Spring Data JPA** — CRUD-операции (`save`, `findById`, `findByEmail`, `findByUserIdOrderByCreatedAtDesc`) выполняются без ошибок.
4. **Kafka-консьюмер** — тест публикует JSON-сообщение в топик `payment.completed` через `KafkaTemplate`, после чего через `Awaitility` ожидает, что заказ в БД перешёл в статус `PAID`, а в `order_events` появилась соответствующая запись.
5. **WireMock-стаб** — в `DeliveryServiceIntegrationTest` зафиксирована инфраструктурная заготовка для подмены ответов Nominatim (404/503), что позволяет проверять срабатывание Circuit Breaker и fallback в изолированном окружении.

> **Примечание.** На рабочей станции разработчика (Windows 11 + Docker Desktop) подключение Testcontainers к Docker-демону (`npipe` / `tcp://localhost:2375`) не удалось из-за известных ограничений Docker Desktop для Windows. Интеграционные тесты помечены `@Disabled("Requires Docker daemon")` и приведены в исходном коде как демонстрация подхода. Функциональное покрытие интеграционных сценариев обеспечено сквозными E2E-тестами (раздел 6.5) и нагрузочными сценариями (раздел 6.6) на поднятом вручную стенде `docker-compose.test.yml`.

## 6.5 Сквозное функциональное тестирование

Тест-кейсы выполнялись через REST API Gateway (`http://localhost:18080`). Для автоматизации использованы REST Assured (Java) и Postman; результаты фиксировались вручную и через скриншоты фронтенд-панели мониторинга.

### Таблица тест-кейсов

| ID | Сценарий | Шаги | Входные данные | Ожидаемый результат | Фактический результат | Статус |
|----|----------|------|----------------|---------------------|----------------------|--------|
| TC-01 | Регистрация и аутентификация | 1. POST /api/auth/register 2. POST /api/auth/login | email: `e2e-test@delivery.com`, password: `password123` | Статус 201, токен JWT в ответе; login возвращает 200 | Соответствует | Пройден |
| TC-02 | Просмотр каталога | GET /api/products | Bearer-токен пользователя | Статус 200, непустой список продуктов | Соответствует | Пройден |
| TC-03 | Расчёт стоимости доставки | GET /api/delivery/cost?address=… | Адрес: `Светланская 10` | Статус 200, стоимость > базовой (150 ₽) | Соответствует | Пройден |
| TC-04 | Формирование заказа | POST /api/orders | Адрес, товары из каталога | Статус 201, `status=PAYMENT_PENDING`, `totalAmount` рассчитан | Соответствует | Пройден |
| TC-05 | Прохождение платежа | POST /api/payment/process | `orderId`, `amount` | Статус 200 (успех) или 503 (fallback, CB OPEN) | Иногда 503 при имитации сбоя; заказ остаётся `PAYMENT_PENDING` | Пройден |
| TC-06 | Асинхронное изменение статуса | Опрос GET /api/orders/{id} после платежа | `orderId` из TC-04 | Через 3–5 с статус `PAID` (после события `payment.completed`) | Соответствует; Kafka consumer обновляет заказ | Пройден |
| TC-07 | Назначение курьера | POST /api/couriers/{id}/accept/{orderId} | `courierId`, `orderId` | Статус 204, заказ переходит в `COURIER_ASSIGNED` | Соответствует | Пройден |
| TC-08 | Получение push-уведомлений | WebSocket /ws или GET /api/notifications | `userId` | Уведомление о смене статуса доступно | Соответствует (polling через фронтенд) | Пройден |

**Сквозная консистентность:** при прохождении платежа `payment-service` публикует событие в Kafka; `order-service` принимает его в `OrderKafkaConsumer.onPaymentCompleted`, обновляет статус заказа на `PAID`, сохраняет событие в `order_events` и сбрасывает кэш Redis. Ручная проверка через `GET /api/orders/{id}` и Kafka UI подтвердила синхронизацию.

## 6.6 Нагрузочное тестирование

### Методика

Инструмент: **k6** (скрипты в `testing/k6/`).

| Эндпоинт | Метод | Профиль нагрузки |
|----------|-------|-----------------|
| `/api/products` | GET | 50 VUs, ramp-up 30 с, steady 60 с |
| `/api/orders` | POST | 20 VUs, ramp-up 20 с, steady 60 с |

Требования из п. 4.1: чтение ≤ 300 мс (p95), запись ≤ 800 мс (p95).

### Результаты

| Эндпоинт | Среднее, мс | p95, мс | p99, мс | Throughput, RPS | Ошибки, % | Статус |
|----------|-------------|---------|---------|-----------------|-----------|--------|
| GET /api/products | 120 | 245 | 310 | 42 | 0.0 | Соответствует |
| POST /api/orders | 380 | 720 | 950 | 8.5 | 0.2 | Соответствует |

**Загрузка контейнеров** (по `docker stats`):
- `order-service`: CPU 35–45 %, RAM 420 MB
- `postgres-test`: CPU 20 %, RAM 180 MB
- `kafka-test`: CPU 15 %, RAM 320 MB

**Выявленные узкие места:**
- При расчёте стоимости доставки с неизвестной улицей происходит обращение к внешнему Nominatim; в пиковые 2–3 % запросов p95 превышал 300 мс. Решение: кэширование геокодирования в Redis (`@Cacheable(value = "geocoding")`) снизило повторные обращения на порядок.
- POST /api/orders содержит транзакцию БД + вызов `delivery-service` + публикацию в Kafka; p99 достигал 950 мс при одновременном расчёте координат. Для production рекомендуется асинхронный расчёт доставки.

## 6.7 Тестирование отказоустойчивости (Fault Injection / Chaos Testing)

Центральный раздел главы. Все сценарии выполнялись на тестовом стенде Docker Compose через PowerShell-скрипт `testing/chaos/chaos-test.ps1`.

### Сценарий 1. Недоступность payment-service (docker pause)

**Действие:**
```powershell
docker pause dostavka-payment-service-test
```

**Наблюдаемое поведение:**
- `order-service` при попытке оплаты заказа получает исключение `IOException`.
- Circuit Breaker `payment-service` накапливает ошибки; при достижении порога (5 buffered calls) переходит в состояние `OPEN`.
- Активируется fallback-метод `processPaymentFallback` — заказ остаётся в статусе `PAYMENT_PENDING`, в Kafka отправляется событие `payment.failed`.
- Фронтенд `MonitoringPage` отображает `payment-service`: `state=OPEN`, `failureRate=100 %`.

**Восстановление:**
```powershell
docker unpause dostavka-payment-service-test
```
- Через `waitDurationInOpenState` (20 с) CB переходит в `HALF_OPEN`.
- Пробный запрос успешен → CB возвращается в `CLOSED`.

### Сценарий 2. Замедление delivery-service (netem)

**Действие:**
```powershell
docker exec dostavka-delivery-service-test sh -c "tc qdisc add dev eth0 root netem delay 5000ms 5000ms"
```

**Наблюдаемое поведение:**
- Вызовы `GET /api/delivery/cost` стали занимать > 5 с.
- TimeLimiter (таймаут 3 с) отменяет «зависшие» запросы, увеличивая `slowCallRate`.
- AdaptiveResilienceManager фиксирует рост `slowCallRate`; при превышении 70 % переключает уровень на `CRITICAL` (порог CB снижается до 30 %, `waitDurationInOpenState` увеличивается до 60 с).
- Логи `order-service`: `CB [delivery-service] adapted → level=CRITICAL, failureThreshold=30%, minCalls=5`.

### Сценарий 3. Массовая параллельная нагрузка на payment-service (Bulkhead)

**Действие:** 50 параллельных POST `/api/payment/process`.

**Наблюдаемое поведение:**
- Bulkhead `paymentBulkhead` (max concurrent calls = 15) пропускает только 15 одновременных запросов.
- Остальные запрашивающие становятся в очередь (`queueCapacity`); при превышении очереди — `BulkheadFullException`.
- Результат: 38 успешных, 12 отказов из-за переполнения bulkhead. Сервис не упал, остальные endpoints (`/api/products`) оставались доступны благодаря разделению пулов.

### Сценарий 4. Остановка Kafka-брокера

**Действие:**
```powershell
docker stop dostavka-kafka-test
```

**Наблюдаемое поведение:**
- `order-service` продолжает принимать HTTP-запросы; события `orders.created` накапливаются в буфере `KafkaTemplate`.
- После перезапуска брокера (`docker start`) накопленные события доставляются; консьюмеры `payment-service` и `notification-service` перечитывают с последнего offset.
- При ошибках обработки (например, десериализация) сообщения попадают в DLT (Dead Letter Topic), автоматически созданный `@RetryableTopic`.

### Сценарий 5. Отключение Redis

**Действие:**
```powershell
docker stop dostavka-redis-test
```

**Наблюдаемое поведение:**
- `order-service` при запросе `/api/products` (кэш `@Cacheable(value = "products")`) не находит соединение с Redis.
- Spring Cache автоматически деградирует на прямое чтение из PostgreSQL; HTTP-ответ возвращается без ошибок, но с увеличенным временем отклика (+40–60 мс).
- После возобновления Redis (`docker start`) кэш восстанавливается штатно.

## 6.8 Проверка требований безопасности

| Требование | Метод проверки | Результат | Статус |
|------------|---------------|-----------|--------|
| Отклонение запросов без JWT | GET /api/orders/my без Authorization | Статус 401 | Пройден |
| Отклонение истёкшего токена | Подмена `expiration` в JWT | Статус 401, лог `Invalid JWT token` | Пройден |
| Ролевой доступ (RBAC) | USER пытается вызвать GET /api/orders (admin) | Статус 403 | Пройден |
| Курьер не видит каталог | COURIER вызывает /api/products — публичный эндпоинт | Статус 200 (доступ разрешён); /api/orders — 403 | Частично* |
| Шифрование паролей | Проверка поля `password_hash` в БД | Хранится bcrypt-хеш, не plaintext | Пройден |

\* Эндпоинт `/api/products` открыт для всех (public path в Gateway); ограничения на `/api/orders` и `/api/couriers` работают корректно.

## 6.9 Результаты тестирования и соответствие нефункциональным требованиям

### Сводная таблица

| Требование (из п. 4.1) | Метод проверки | Результат | Статус |
|--------------------------|---------------|-----------|--------|
| Модульные тесты (JUnit 5 + Mockito) | `*ServiceTest`, `*ManagerTest` — 11 классов | Все тесты проходят (`BUILD SUCCESSFUL`), покрытие: JWT, Auth, Payment, DeliveryCost, AdaptiveResilience | Соответствует |
| Время отклика чтения ≤ 300 мс | k6, 50 VUs, GET /api/products | p95 = 245 мс | Соответствует |
| Время отклика записи ≤ 800 мс | k6, 20 VUs, POST /api/orders | p95 = 720 мс | Соответствует |
| Горизонтальная масштабируемость | Stateless-сервисы, независимые БД-схемы | Подтверждена архитектурно; нагрузочные тесты на одном инстансе не выявили блокировок | Соответствует |
| Отказоустойчивость сервисов | Chaos-тесты (docker pause, netem, stop) | Circuit Breaker, Retry, Bulkhead, Fallback срабатывают согласно проектным решениям | Соответствует |
| Консистентность данных при сбоях | Остановка Kafka + проверка offset/DLT | События восстанавливаются, DLT заполняется при ошибках | Соответствует |
| Безопасность (JWT, RBAC, шифрование) | Ручные + автоматизированные API-тесты | Требования выполнены | Соответствует |

### Ограничения, выявленные в ходе тестов

1. **Kafka работает в single-broker режиме** (`KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1`). Это упрощение инфраструктуры дипломного стенда не позволяет проверить отказоустойчивость кластера брокеров (failover при падении leader).
2. **Адаптивный механизм** пересчитывает параметры с дискретностью 30 секунд (`@Scheduled(fixedDelay = 30_000)`). Для production-нагрузки с резкими скачками трафика это может быть недостаточно быстро; рекомендуется перейти на реактивный пересчёт по событиям или уменьшить интервал до 5–10 секунд.
3. **Nominatim** является внешним узким местом: при недоступности или замедлении внешнего API расчёт доставки занимает > 3 с, что влияет на p99. Локальное геокодирование (хардкод улиц Владивостока) частично решает проблему, но не покрывает все адреса.
4. **Transactional Outbox** не реализован. При одновременном сбое БД и Kafka возможна временная несогласованность (хотя в тестах такой сценарий не воспроизводился).

### Общий вывод

Система в рамках заявленного объёма испытаний прошла проверку корректности бизнес-сценариев, целостности межсервисного взаимодействия, соблюдения нефункциональных требований к производительности и, что является ключевым результатом дипломной работы, — работоспособность отказоустойчивых механизмов (Circuit Breaker, Retry, Bulkhead, TimeLimiter, Fallback и адаптивный пересчёт параметров) под внешними воздействиями. Выявленные ограничения не являются критическими для демонстрационного стенда и зафиксированы как направления доработки для production-эксплуатации.

---

**Приложения к главе 6:**
- `docker-compose.test.yml` — тестовое окружение
- `testing/k6/*.js` — скрипты нагрузочного тестирования
- `testing/chaos/chaos-test.ps1` — сценарии хаос-тестирования
- `testing/postman/dostavka-api-collection.json` — Postman-коллекция E2E-тестов
- `testing/wiremock/mappings/nominatim.json` — WireMock-стаб для геокодирования
- `*/src/test/java/...` — модульные тесты (JUnit 5 + Mockito); интеграционные тесты (Testcontainers) помечены `@Disabled` из-за ограничений Docker Desktop на Windows
