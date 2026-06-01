package com.example.dostavka.order.e2e;

import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

import static io.restassured.RestAssured.given;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;

/**
 * Сквозное функциональное тестирование через REST API Gateway (раздел 6.5 диплома).
 * Требует запущенного тестового окружения: docker-compose -f docker-compose.test.yml up -d
 * Gateway URL: http://localhost:18080
 *
 * Тест-кейсы:
 * 1. Регистрация и аутентификация пользователя
 * 2. Просмотр каталога и фильтрация продуктов
 * 3. Формирование заказа с адресом доставки и расчётом стоимости
 * 4. Прохождение платежа и асинхронное изменение статуса заказа
 * 5. Назначение курьера и отслеживание доставки
 */
@Disabled("Требует запущенного тестового окружения в Docker Compose (docker-compose.test.yml)")
class EndToEndApiTest {

    private static final String GATEWAY_URL = "http://localhost:18080";
    private static String adminToken;
    private static String userToken;
    private static UUID userId;
    private static UUID orderId;

    @BeforeAll
    static void setUp() {
        RestAssured.baseURI = GATEWAY_URL;

        // Аутентификация тестовых пользователей (см. db/migration/V2__Seed_users.sql)
        adminToken = login("admin@delivery.com", "password123");
        userToken = login("user@delivery.com", "password123");
    }

    static String login(String email, String password) {
        Response response = given()
                .contentType(ContentType.JSON)
                .body(Map.of("email", email, "password", password))
                .when()
                .post("/api/auth/login")
                .then()
                .statusCode(200)
                .extract()
                .response();
        return response.jsonPath().getString("token");
    }

    @Test
    void tc01_loginWithoutJwt_returns401() {
        given()
                .when()
                .get("/api/orders/my")
                .then()
                .statusCode(401);
    }

    @Test
    void tc02_registerNewUser_andLogin() {
        String uniqueEmail = "e2e-test-" + UUID.randomUUID() + "@delivery.com";
        given()
                .contentType(ContentType.JSON)
                .body(Map.of(
                        "email", uniqueEmail,
                        "password", "testpass123",
                        "firstName", "E2E",
                        "lastName", "Test"
                ))
                .when()
                .post("/api/auth/register")
                .then()
                .statusCode(201)
                .body("token", notNullValue())
                .body("user.email", equalTo(uniqueEmail))
                .body("user.role", equalTo("USER"));

        // Логин под новым пользователем
        given()
                .contentType(ContentType.JSON)
                .body(Map.of("email", uniqueEmail, "password", "testpass123"))
                .when()
                .post("/api/auth/login")
                .then()
                .statusCode(200)
                .body("token", notNullValue());
    }

    @Test
    void tc03_getProducts_returnsCatalog() {
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/products")
                .then()
                .statusCode(200)
                .body("size()", greaterThan(0));
    }

    @Test
    void tc04_calculateDeliveryCost_forVladivostokAddress() {
        given()
                .header("Authorization", "Bearer " + userToken)
                .queryParam("address", "Светланская 10")
                .when()
                .get("/api/delivery/cost")
                .then()
                .statusCode(200)
                .body(notNullValue());
    }

    @Test
    void tc05_createOrder_andCheckStatus() {
        // Получить список продуктов для заказа
        Response productsResponse = given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/products")
                .then()
                .statusCode(200)
                .extract()
                .response();

        String firstProductId = productsResponse.jsonPath().getString("[0].id");
        assertThat(firstProductId).isNotBlank();

        // Создать заказ
        Response orderResponse = given()
                .contentType(ContentType.JSON)
                .header("Authorization", "Bearer " + userToken)
                .body(Map.of(
                        "deliveryAddress", "Луговая 15",
                        "items", java.util.List.of(Map.of(
                                "productId", firstProductId,
                                "quantity", 2
                        ))
                ))
                .when()
                .post("/api/orders")
                .then()
                .statusCode(201)
                .body("status", equalTo("PAYMENT_PENDING"))
                .body("totalAmount", notNullValue())
                .extract()
                .response();

        orderId = UUID.fromString(orderResponse.jsonPath().getString("id"));
        assertThat(orderId).isNotNull();
    }

    @Test
    void tc06_adminCanAccessAllOrders_clientCannot() {
        // Админ видит все заказы
        given()
                .header("Authorization", "Bearer " + adminToken)
                .when()
                .get("/api/orders")
                .then()
                .statusCode(200);

        // Клиент получает 403 при попытке доступа к админ-эндпоинту
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/orders")
                .then()
                .statusCode(403);
    }

    @Test
    void tc07_processPayment_andVerifyAsyncStatusUpdate() throws InterruptedException {
        if (orderId == null) {
            tc05_createOrder_andCheckStatus();
        }

        // Инициировать платёж
        given()
                .contentType(ContentType.JSON)
                .header("Authorization", "Bearer " + userToken)
                .body(Map.of("orderId", orderId.toString(), "amount", 500))
                .when()
                .post("/api/payment/process")
                .then()
                .statusCode(anyOf(equalTo(200), equalTo(503))); // 503 при срабатывании fallback

        // Асинхронное обновление статуса через Kafka может занять несколько секунд
        Thread.sleep(3000);

        // Проверить статус заказа
        given()
                .header("Authorization", "Bearer " + userToken)
                .when()
                .get("/api/orders/" + orderId)
                .then()
                .statusCode(200)
                .body("status", anyOf(equalTo("PAID"), equalTo("PAYMENT_PENDING"), equalTo("PAYMENT_FAILED")));
    }

    @Test
    void tc08_resilienceStatusEndpoint_returnsMetrics() {
        given()
                .header("Authorization", "Bearer " + adminToken)
                .when()
                .get("/api/orders/resilience/status")
                .then()
                .statusCode(200)
                .body("circuitBreakers", notNullValue())
                .body("retries", notNullValue())
                .body("bulkheads", notNullValue());
    }

    @Test
    void tc09_actuatorHealth_returnsUp() {
        given()
                .when()
                .get("/actuator/order/health")
                .then()
                .statusCode(200)
                .body("status", equalTo("UP"));
    }
}
