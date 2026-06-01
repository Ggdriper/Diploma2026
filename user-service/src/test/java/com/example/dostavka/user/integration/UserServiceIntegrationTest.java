package com.example.dostavka.user.integration;

import com.example.dostavka.user.domain.User;
import com.example.dostavka.user.repository.UserRepository;
import com.example.dostavka.user.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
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
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Disabled;

/**
 * Интеграционное тестирование user-service (раздел 6.4 диплома).
 * Проверяется: Spring-контекст + Testcontainers (PostgreSQL, Redis),
 * миграции Flyway, JPA-репозиторий, корректность хеширования паролей в БД.
 */
@Disabled("Requires Docker daemon")
@SpringBootTest
@Testcontainers
@ActiveProfiles("test")
class UserServiceIntegrationTest {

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
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Test
    void contextLoads() {
        assertThat(dataSource).isNotNull();
    }

    @Test
    void flywayMigrations_appliedSuccessfully() {
        List<String> tables = jdbcTemplate.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'auth'",
                String.class);
        assertThat(tables).contains("users");
    }

    @Test
    void userRepository_saveAndFindByEmail() {
        User user = User.builder()
                .email("integration-test@delivery.com")
                .passwordHash(passwordEncoder.encode("testpass123"))
                .firstName("Integration")
                .lastName("Test")
                .role("USER")
                .isActive(true)
                .build();
        User saved = userRepository.save(user);
        assertThat(saved.getId()).isNotNull();

        Optional<User> found = userRepository.findByEmail("integration-test@delivery.com");
        assertThat(found).isPresent();
        assertThat(found.get().getRole()).isEqualTo("USER");
    }

    @Test
    void passwordStoredAsHash_notPlaintext() {
        String plainPassword = "my-secret-password";
        User user = User.builder()
                .email("hash-test@delivery.com")
                .passwordHash(passwordEncoder.encode(plainPassword))
                .firstName("Hash")
                .lastName("Test")
                .role("USER")
                .isActive(true)
                .build();
        userRepository.save(user);

        String storedHash = jdbcTemplate.queryForObject(
                "SELECT password_hash FROM auth.users WHERE email = ?",
                String.class, "hash-test@delivery.com");

        assertThat(storedHash).isNotEqualTo(plainPassword);
        assertThat(passwordEncoder.matches(plainPassword, storedHash)).isTrue();
    }

    @Test
    void jwtService_generatesValidToken_forPersistedUser() {
        User user = User.builder()
                .email("jwt-test@delivery.com")
                .passwordHash(passwordEncoder.encode("pass"))
                .firstName("JWT")
                .lastName("Test")
                .role("ADMIN")
                .isActive(true)
                .build();
        User saved = userRepository.save(user);

        String token = jwtService.generateToken(saved.getId(), saved.getEmail(), saved.getRole());
        assertThat(jwtService.isTokenValid(token)).isTrue();
        assertThat(jwtService.extractEmail(token)).isEqualTo("jwt-test@delivery.com");
        assertThat(jwtService.extractRole(token)).isEqualTo("ADMIN");
    }
}
