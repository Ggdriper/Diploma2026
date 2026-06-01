import { useState } from 'react';
import { Cpu, Database, Server, GitBranch, Box, ArrowRight, Layers, Code2, Terminal, Cloud } from 'lucide-react';

const MICROSERVICES = [
  {
    name: 'api-gateway',
    port: 8080,
    tech: 'Spring Cloud Gateway',
    color: 'from-blue-600 to-blue-700',
    border: 'border-blue-800/40',
    description: 'Единая точка входа. Маршрутизация, авторизация JWT, rate limiting.',
    endpoints: ['GET /api/v1/products', 'POST /api/v1/orders', 'GET /api/v1/orders/{id}', 'POST /api/v1/auth/login'],
    resilience: ['Rate Limiting', 'JWT Filter', 'Load Balancer'],
  },
  {
    name: 'auth-service',
    port: 8081,
    tech: 'Spring Security + JWT',
    color: 'from-purple-600 to-purple-700',
    border: 'border-purple-800/40',
    description: 'Аутентификация, авторизация, управление пользователями. JWT access + refresh tokens.',
    endpoints: ['POST /auth/login', 'POST /auth/refresh', 'GET /auth/me', 'POST /auth/register'],
    resilience: ['BCrypt hashing', 'JWT HS256', 'Role-based Access'],
  },
  {
    name: 'order-service',
    port: 8082,
    tech: 'Spring Boot + Kafka',
    color: 'from-orange-600 to-orange-700',
    border: 'border-orange-800/40',
    description: 'Управление заказами. Публикует события в Kafka. Паттерн Outbox для надёжности.',
    endpoints: ['POST /orders', 'GET /orders/{id}', 'GET /orders/user/{userId}', 'PATCH /orders/{id}/status'],
    resilience: ['@Retry', '@CircuitBreaker', 'Outbox Pattern', 'Kafka Events'],
  },
  {
    name: 'payment-service',
    port: 8083,
    tech: 'Spring Boot + Resilience4j',
    color: 'from-emerald-600 to-emerald-700',
    border: 'border-emerald-800/40',
    description: 'Обработка платежей. Circuit Breaker + Retry + Fallback на всех вызовах внешних API.',
    endpoints: ['POST /payments', 'GET /payments/{orderId}', 'POST /payments/{id}/refund'],
    resilience: ['@CircuitBreaker', '@Retry (3x)', '@TimeLimiter(3s)', '@Fallback'],
  },
  {
    name: 'courier-service',
    port: 8084,
    tech: 'Spring Boot + WebSocket',
    color: 'from-amber-600 to-amber-700',
    border: 'border-amber-800/40',
    description: 'Управление курьерами, назначение заказов, real-time GPS трекинг через WebSocket.',
    endpoints: ['GET /couriers/available', 'POST /couriers/{id}/assign', 'PATCH /couriers/{id}/location', 'WS /ws/tracking'],
    resilience: ['@CircuitBreaker', '@Bulkhead', 'WebSocket STOMP'],
  },
  {
    name: 'notification-service',
    port: 8085,
    tech: 'Spring Boot + Kafka Consumer',
    color: 'from-rose-600 to-rose-700',
    border: 'border-rose-800/40',
    description: 'Email/Push уведомления. Консьюмер Kafka, @RetryableTopic, Dead Letter Queue.',
    endpoints: ['Kafka: orders.created', 'Kafka: payment.completed', 'Kafka: courier.assigned'],
    resilience: ['@RetryableTopic(3x)', 'Dead Letter Queue', '@Fallback (log-only)'],
  },
];

const DB_SCHEMAS = [
  { schema: 'auth', tables: ['users'], color: 'text-purple-400' },
  { schema: 'orders', tables: ['products', 'orders', 'order_items', 'order_events'], color: 'text-orange-400' },
  { schema: 'courier', tables: ['couriers'], color: 'text-amber-400' },
  { schema: 'payment', tables: ['payments'], color: 'text-emerald-400' },
];

export default function InfrastructurePage() {
  const [activeService, setActiveService] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'arch' | 'db' | 'docker' | 'cicd'>('arch');

  const tabs = [
    { id: 'arch', label: 'Архитектура', icon: <Layers className="w-4 h-4" /> },
    { id: 'db', label: 'База данных', icon: <Database className="w-4 h-4" /> },
    { id: 'docker', label: 'Docker', icon: <Box className="w-4 h-4" /> },
    { id: 'cicd', label: 'CI/CD', icon: <GitBranch className="w-4 h-4" /> },
  ] as const;

  return (
    <div className="min-h-screen bg-gray-950">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyan-400" />
            Инфраструктура · Monorepo
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Архитектура, база данных, контейнеризация, CI/CD</p>
        </div>

        {/* Вкладки */}
        <div className="flex gap-1 bg-gray-900 border border-gray-800 rounded-xl p-1 mb-6 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Вкладка Архитектура */}
        {activeTab === 'arch' && (
          <div className="space-y-5">
            {/* Диаграмма потока */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <ArrowRight className="w-4 h-4 text-blue-400" />
                Поток запроса (Request Flow)
              </h3>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {['Клиент', 'API Gateway :8080', 'Auth Service :8081', 'Order Service :8082', 'Kafka', 'Payment Service :8083', 'Notification :8085'].map((step, i, arr) => (
                  <div key={step} className="flex items-center gap-2">
                    <div className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-gray-300 font-medium whitespace-nowrap">
                      {step}
                    </div>
                    {i < arr.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" />}
                  </div>
                ))}
              </div>
            </div>

            {/* Карточки микросервисов */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {MICROSERVICES.map((svc) => {
                const isActive = activeService === svc.name;
                return (
                  <div
                    key={svc.name}
                    className={`bg-gray-900 border ${svc.border} rounded-2xl overflow-hidden cursor-pointer hover:border-opacity-80 transition-all ${isActive ? 'ring-1 ring-white/10' : ''}`}
                    onClick={() => setActiveService(isActive ? null : svc.name)}
                  >
                    <div className={`bg-gradient-to-r ${svc.color} px-4 py-3 flex items-center justify-between`}>
                      <div>
                        <p className="text-white font-bold text-sm">{svc.name}</p>
                        <p className="text-white/70 text-xs">:{svc.port}</p>
                      </div>
                      <div className="text-right">
                        <span className="text-white/80 text-xs bg-white/10 rounded-lg px-2 py-1">{svc.tech}</span>
                      </div>
                    </div>
                    <div className="p-4">
                      <p className="text-gray-400 text-xs leading-relaxed mb-3">{svc.description}</p>
                      {isActive && (
                        <>
                          <div className="mb-3">
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Endpoints</p>
                            <div className="space-y-1">
                              {svc.endpoints.map((e) => (
                                <code key={e} className="block text-xs text-emerald-400 bg-gray-800 rounded px-2 py-1">{e}</code>
                              ))}
                            </div>
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Resilience</p>
                            <div className="flex flex-wrap gap-1">
                              {svc.resilience.map((r) => (
                                <span key={r} className="text-xs bg-gray-800 border border-gray-700 text-gray-300 rounded px-2 py-0.5">{r}</span>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                      {!isActive && (
                        <div className="flex flex-wrap gap-1">
                          {svc.resilience.map((r) => (
                            <span key={r} className="text-xs bg-gray-800/50 text-gray-500 rounded px-1.5 py-0.5">{r}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Структура монорепозитория */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Code2 className="w-4 h-4 text-amber-400" />
                Monorepo структура
              </h3>
              <div className="font-mono text-xs text-gray-400 space-y-1">
                {[
                  ['folder', 'delivery-platform/'],
                  ['folder', '├── api-gateway/           # Spring Cloud Gateway'],
                  ['folder', '├── auth-service/          # Spring Security + JWT'],
                  ['folder', '├── order-service/         # Бизнес-логика заказов'],
                  ['folder', '├── payment-service/       # Платёжный сервис'],
                  ['folder', '├── courier-service/       # Сервис курьеров'],
                  ['folder', '├── notification-service/  # Уведомления'],
                  ['folder', '├── frontend/              # React (Vite + Tailwind)'],
                  ['file', '├── docker-compose.yml'],
                  ['file', '├── docker-compose.dev.yml'],
                  ['file', '├── .github/workflows/ci.yml'],
                  ['file', '└── README.md'],
                ].map(([type, line]) => (
                  <div key={line} className={type === 'file' ? 'text-emerald-500' : 'text-gray-400'}>
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Вкладка База данных */}
        {activeTab === 'db' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-400" />
                PostgreSQL 15 — Схемы и таблицы
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {DB_SCHEMAS.map((schema) => (
                  <div key={schema.schema} className="bg-gray-800 rounded-xl p-4">
                    <p className={`font-bold text-sm mb-3 font-mono ${schema.color}`}>schema: {schema.schema}</p>
                    <div className="space-y-1.5">
                      {schema.tables.map((table) => (
                        <div key={table} className="flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full bg-gray-600" />
                          <code className="text-xs text-gray-300">{table}</code>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Flyway */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-emerald-400" />
                Flyway Migrations
              </h3>
              <div className="space-y-2">
                {[
                  { version: 'V1__init_schemas.sql', desc: 'Создание схем auth, orders, courier, payment' },
                  { version: 'V2__create_users.sql', desc: 'Таблица auth.users + индексы' },
                  { version: 'V3__create_products.sql', desc: 'Таблица orders.products' },
                  { version: 'V4__create_orders.sql', desc: 'Таблицы orders, order_items, order_events' },
                  { version: 'V5__create_couriers.sql', desc: 'Таблица courier.couriers + координаты' },
                  { version: 'V6__create_payments.sql', desc: 'Таблица payment.payments + индексы' },
                  { version: 'V7__seed_data.sql', desc: 'Тестовые данные: пользователи, продукты, заказ' },
                ].map((m) => (
                  <div key={m.version} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-4 py-3">
                    <span className="w-2 h-2 bg-emerald-500 rounded-full flex-shrink-0" />
                    <code className="text-xs text-emerald-400 font-mono min-w-52 flex-shrink-0">{m.version}</code>
                    <span className="text-xs text-gray-400">{m.desc}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Redis */}
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                <Server className="w-4 h-4 text-red-400" />
                Redis — Кэширование
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-gray-400 font-mono">
                {[
                  { key: 'products:all', ttl: '10 мин', desc: 'Список всех продуктов' },
                  { key: 'orders:user:{id}', ttl: '2 мин', desc: 'Заказы пользователя' },
                  { key: 'jwt:blacklist:{token}', ttl: 'до истечения', desc: 'Отозванные токены' },
                  { key: 'cb:state:{service}', ttl: 'volatile', desc: 'Состояние Circuit Breaker' },
                ].map((r) => (
                  <div key={r.key} className="bg-gray-800 rounded-xl p-3">
                    <p className="text-red-400 mb-1">{r.key}</p>
                    <p className="text-gray-500">TTL: {r.ttl}</p>
                    <p className="text-gray-600 mt-0.5">{r.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Вкладка Docker */}
        {activeTab === 'docker' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Box className="w-4 h-4 text-blue-400" />
                docker-compose.yml
              </h3>
              <pre className="text-xs text-gray-400 font-mono overflow-x-auto leading-relaxed bg-gray-800/50 rounded-xl p-4">
{`version: '3.9'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: delivery_db
      POSTGRES_USER: delivery_user
      POSTGRES_PASSWORD: delivery_pass
    ports: ["5432:5432"]
    volumes: [postgres_data:/var/lib/postgresql/data]

  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
    ports: ["9092:9092"]

  api-gateway:
    build: ./api-gateway
    ports: ["8080:8080"]
    environment:
      SPRING_PROFILES_ACTIVE: docker
    depends_on: [auth-service, order-service]

  order-service:
    build: ./order-service
    ports: ["8082:8082"]
    depends_on: [postgres, kafka, redis]

  payment-service:
    build: ./payment-service
    ports: ["8083:8083"]
    depends_on: [postgres, kafka]

  courier-service:
    build: ./courier-service
    ports: ["8084:8084"]
    depends_on: [postgres, kafka]

  notification-service:
    build: ./notification-service
    ports: ["8085:8085"]
    depends_on: [kafka]

volumes:
  postgres_data:`}
              </pre>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-emerald-400" />
                Dockerfile (multi-stage build)
              </h3>
              <pre className="text-xs text-gray-400 font-mono overflow-x-auto leading-relaxed bg-gray-800/50 rounded-xl p-4">
{`# Stage 1: Build
FROM eclipse-temurin:17-jdk-alpine AS builder
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN ./mvnw package -DskipTests

# Stage 2: Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=builder /app/target/*.jar app.jar

# Health check
HEALTHCHECK --interval=30s --timeout=3s \\
  CMD wget -qO- http://localhost:8080/actuator/health || exit 1

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]`}
              </pre>
            </div>
          </div>
        )}

        {/* Вкладка CI/CD */}
        {activeTab === 'cicd' && (
          <div className="space-y-5">
            <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-purple-400" />
                GitHub Actions — .github/workflows/ci.yml
              </h3>
              <pre className="text-xs text-gray-400 font-mono overflow-x-auto leading-relaxed bg-gray-800/50 rounded-xl p-4">
{`name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:15
        env: { POSTGRES_PASSWORD: test }
        ports: ["5432:5432"]

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-java@v4
        with: { java-version: '17', distribution: 'temurin' }

      - name: Run tests (Testcontainers)
        run: mvn test -pl order-service,payment-service

      - name: SonarQube analysis
        run: mvn sonar:sonar

  build-and-push:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - name: Build Docker images
        run: docker-compose build

      - name: Push to Registry
        run: docker-compose push

  deploy:
    needs: build-and-push
    if: github.ref == 'refs/heads/main'
    steps:
      - name: Deploy to server
        run: |
          ssh deploy@server \\
            "cd /opt/delivery && \\
             docker-compose pull && \\
             docker-compose up -d"`}
              </pre>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { icon: <Code2 className="w-5 h-5 text-blue-400" />, title: 'Testcontainers', desc: 'Интеграционные тесты с реальными PostgreSQL, Kafka в Docker. @SpringBootTest + @Testcontainers.' },
                { icon: <Cloud className="w-5 h-5 text-purple-400" />, title: 'Actuator Health', desc: '/actuator/health · /actuator/metrics · /actuator/info. Кастомные HealthIndicators для Kafka, Redis, CB.' },
                { icon: <Server className="w-5 h-5 text-emerald-400" />, title: 'OpenAPI / Swagger', desc: 'SpringDoc OpenAPI 2.x. Документация автогенерируется из аннотаций @Operation, @ApiResponse.' },
              ].map((c) => (
                <div key={c.title} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
                  <div className="w-10 h-10 bg-gray-800 rounded-xl flex items-center justify-center mb-3">
                    {c.icon}
                  </div>
                  <h3 className="text-white font-semibold mb-1">{c.title}</h3>
                  <p className="text-xs text-gray-500 leading-relaxed">{c.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
