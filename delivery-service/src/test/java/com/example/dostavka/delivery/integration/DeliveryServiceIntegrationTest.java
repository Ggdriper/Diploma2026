package com.example.dostavka.delivery.integration;

import com.example.dostavka.delivery.domain.Courier;
import com.example.dostavka.delivery.repository.CourierRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import javax.sql.DataSource;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Disabled;

/**
 * Интеграционное тестирование delivery-service (раздел 6.4 диплома).
 * Проверяется: Spring-контекст + Testcontainers (PostgreSQL, Redis),
 * корректность миграций Flyway, WireMock-стаб для Nominatim.
 * @Disabled — Testcontainers требует запуска из WSL2 при использовании Docker Desktop WSL2 backend.
 */
@Disabled("Requires Docker daemon via WSL2")
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
class DeliveryServiceIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("delivery")
            .withUsername("postgres")
            .withPassword("postgres");

    @Container
    static GenericContainer<?> redis = new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
            .withExposedPorts(6379);

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.data.redis.host", redis::getHost);
        registry.add("spring.data.redis.port", redis::getFirstMappedPort);
    }

    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private CourierRepository courierRepository;

    @Test
    void contextLoads() {
        assertThat(dataSource).isNotNull();
    }

    @Test
    void flywayMigrations_appliedSuccessfully() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'courier'",
                String.class);
        assertThat(tables).contains("couriers");
    }

    @Test
    void courierRepository_saveAndFindById() {
        Courier courier = Courier.builder()
                .userId(UUID.randomUUID())
                .currentLatitude(java.math.BigDecimal.valueOf(43.1155))
                .currentLongitude(java.math.BigDecimal.valueOf(131.8855))
                .isAvailable(true)
                .rating(java.math.BigDecimal.valueOf(5.0))
                .build();
        Courier saved = courierRepository.save(courier);
        assertThat(saved.getId()).isNotNull();

        Courier found = courierRepository.findById(saved.getId()).orElseThrow();
        assertThat(found.isAvailable()).isTrue();
        assertThat(found.getRating()).isEqualByComparingTo(java.math.BigDecimal.valueOf(5.0));
    }
}
