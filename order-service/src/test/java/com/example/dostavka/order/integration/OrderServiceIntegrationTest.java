package com.example.dostavka.order.integration;

import com.example.dostavka.order.domain.Order;
import com.example.dostavka.order.domain.Product;
import com.example.dostavka.order.repository.OrderEventRepository;
import com.example.dostavka.order.repository.OrderRepository;
import com.example.dostavka.order.repository.ProductRepository;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.KafkaContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import org.junit.jupiter.api.Disabled;

/**
 * Интеграционное тестирование order-service (раздел 6.4 диплома).
 * Конфигурация: @SpringBootTest, @Testcontainers, @DynamicPropertySource.
 * Проверяется: старт Spring-контекста, применение миграций Flyway,
 * работа репозиториев JPA, Kafka-консьюмер (публикация → БД → сброс кэша Redis).
 */
@Disabled("Requires Docker daemon")
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
class OrderServiceIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("delivery")
            .withUsername("postgres")
            .withPassword("postgres");

    @Container
    static KafkaContainer kafka = new KafkaContainer(DockerImageName.parse("confluentinc/cp-kafka:7.4.0"));

    @Container
    static GenericContainer<?> redis = new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
            .withExposedPorts(6379);

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.kafka.bootstrap-servers", kafka::getBootstrapServers);
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", redis::getFirstMappedPort);
    }

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Autowired
    private OrderEventRepository orderEventRepository;

    @Autowired
    private KafkaTemplate<String, String> kafkaTemplate;

    @BeforeAll
    static void beforeAll() {
        // Контейнеры стартуют автоматически благодаря @Testcontainers
    }

    @Test
    void contextLoads() {
        assertThat(dataSource).isNotNull();
        assertThat(jdbcTemplate).isNotNull();
    }

    @Test
    void flywayMigrations_appliedSuccessfully() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'orders'",
                String.class);
        assertThat(tables).contains("products", "orders", "order_items", "order_events");
    }

    @Test
    void productRepository_crudOperationsWork() {
        Product product = Product.builder()
                .name("Test Pizza")
                .description("Test desc")
                .price(BigDecimal.valueOf(499))
                .isAvailable(true)
                .build();
        Product saved = productRepository.save(product);
        assertThat(saved.getId()).isNotNull();

        Product found = productRepository.findById(saved.getId()).orElseThrow();
        assertThat(found.getName()).isEqualTo("Test Pizza");
    }

    @Test
    void orderRepository_saveAndFindByUserId() {
        UUID userId = UUID.randomUUID();
        Order order = Order.builder()
                .userId(userId)
                .status("PAYMENT_PENDING")
                .totalAmount(BigDecimal.valueOf(1000))
                .deliveryAddress("Светланская 1")
                .deliveryCost(BigDecimal.valueOf(150))
                .build();
        Order saved = orderRepository.save(order);
        assertThat(saved.getId()).isNotNull();

        List<Order> found = orderRepository.findByUserIdOrderByCreatedAtDesc(userId);
        assertThat(found).hasSize(1);
        assertThat(found.get(0).getStatus()).isEqualTo("PAYMENT_PENDING");
    }

    @Test
    void kafkaConsumer_onPaymentCompleted_updatesOrderStatus() {
        // Подготовка: создать заказ в статусе PAYMENT_PENDING
        UUID orderId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        Order order = Order.builder()
                .id(orderId)
                .userId(userId)
                .status("PAYMENT_PENDING")
                .totalAmount(BigDecimal.valueOf(500))
                .deliveryAddress("Луговая 10")
                .deliveryCost(BigDecimal.valueOf(150))
                .build();
        orderRepository.save(order);

        // Публикация события payment.completed в Kafka
        String message = String.format(
                "{\"orderId\":\"%s\",\"transactionId\":\"TXN-TEST01\",\"amount\":500,\"status\":\"COMPLETED\",\"event\":\"PAYMENT_COMPLETED\"}",
                orderId);
        kafkaTemplate.send("payment.completed", orderId.toString(), message);

        // Ожидание обработки консьюмером
        await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
            Order updated = orderRepository.findById(orderId).orElseThrow();
            assertThat(updated.getStatus()).isEqualTo("PAID");
        });

        // Проверка, что событие сохранено в order_events
        assertThat(orderEventRepository.findByOrderIdOrderByCreatedAtAsc(orderId))
                .anyMatch(e -> e.getEventType().equals("PAYMENT_COMPLETED"));
    }

    @Test
    void kafkaConsumer_onCourierAssigned_updatesOrderCourierAndStatus() {
        UUID orderId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID courierId = UUID.randomUUID();

        Order order = Order.builder()
                .id(orderId)
                .userId(userId)
                .status("PAID")
                .totalAmount(BigDecimal.valueOf(300))
                .deliveryAddress("Фокина 5")
                .deliveryCost(BigDecimal.valueOf(150))
                .build();
        orderRepository.save(order);

        String message = String.format(
                "{\"orderId\":\"%s\",\"courierId\":\"%s\",\"event\":\"COURIER_ASSIGNED\"}",
                orderId, courierId);
        kafkaTemplate.send("courier.assigned", orderId.toString(), message);

        await().atMost(10, TimeUnit.SECONDS).untilAsserted(() -> {
            Order updated = orderRepository.findById(orderId).orElseThrow();
            assertThat(updated.getStatus()).isEqualTo("COURIER_ASSIGNED");
            assertThat(updated.getCourierId()).isEqualTo(courierId);
        });
    }
}
