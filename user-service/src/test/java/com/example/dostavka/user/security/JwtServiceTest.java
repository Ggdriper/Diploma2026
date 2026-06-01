package com.example.dostavka.user.security;

import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Модульные тесты JWT-генерации и валидации (раздел 6.3 диплома).
 * Проверяется: генерация токена, извлечение claims, истечение срока действия.
 */
class JwtServiceTest {

    private static final String TEST_SECRET = "test-secret-key-must-be-at-least-32-bytes-long";

    private JwtService jwtService;

    @BeforeEach
    void setUp() throws Exception {
        jwtService = new JwtService();
        setField(jwtService, "secret", TEST_SECRET);
        setField(jwtService, "expirationMs", 3600000L); // 1 час
    }

    @Test
    void generateToken_containsExpectedClaims() {
        UUID userId = UUID.randomUUID();
        String token = jwtService.generateToken(userId, "test@example.com", "USER");

        assertThat(token).isNotBlank();
        assertThat(token.split("\\.")).hasSize(3); // заголовок.полезная_нагрузка.подпись

        Claims claims = jwtService.extractAllClaims(token);
        assertThat(claims.getSubject()).isEqualTo("test@example.com");
        assertThat(claims.get("role", String.class)).isEqualTo("USER");
        assertThat(claims.get("userId", String.class)).isEqualTo(userId.toString());
    }

    @Test
    void isTokenValid_returnsTrue_forFreshToken() {
        String token = jwtService.generateToken(UUID.randomUUID(), "test@example.com", "USER");
        assertThat(jwtService.isTokenValid(token)).isTrue();
    }

    @Test
    void isTokenValid_returnsFalse_forExpiredToken() throws Exception {
        setField(jwtService, "expirationMs", -1000L); // уже просрочен
        String token = jwtService.generateToken(UUID.randomUUID(), "test@example.com", "USER");
        assertThat(jwtService.isTokenValid(token)).isFalse();
    }

    @Test
    void isTokenValid_returnsFalse_forTamperedToken() {
        String token = jwtService.generateToken(UUID.randomUUID(), "test@example.com", "USER");
        String tampered = token.substring(0, token.length() - 5) + "XXXXX";
        assertThat(jwtService.isTokenValid(tampered)).isFalse();
    }

    @Test
    void extractEmail_returnsSubject() {
        String token = jwtService.generateToken(UUID.randomUUID(), "admin@delivery.com", "ADMIN");
        assertThat(jwtService.extractEmail(token)).isEqualTo("admin@delivery.com");
    }

    @Test
    void extractRole_returnsRoleClaim() {
        String token = jwtService.generateToken(UUID.randomUUID(), "courier@delivery.com", "COURIER");
        assertThat(jwtService.extractRole(token)).isEqualTo("COURIER");
    }

    private void setField(Object target, String fieldName, Object value) throws Exception {
        Field field = JwtService.class.getDeclaredField(fieldName);
        field.setAccessible(true);
        field.set(target, value);
    }
}
