package com.example.dostavka.user.service;

import com.example.dostavka.user.domain.User;
import com.example.dostavka.user.dto.AuthResponse;
import com.example.dostavka.user.dto.LoginRequest;
import com.example.dostavka.user.dto.RegisterRequest;
import com.example.dostavka.user.repository.UserRepository;
import com.example.dostavka.user.security.JwtService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Модульные тесты бизнес-логики аутентификации (раздел 6.3 диплома).
 * Проверяется: валидация регистрации, шифрование пароля, назначение роли, логин.
 */
@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private KafkaTemplate<String, Object> kafkaTemplate;

    @InjectMocks
    private AuthService authService;

    @Test
    void register_newUser_savesWithEncodedPassword() {
        RegisterRequest req = new RegisterRequest();
        req.setEmail("new@example.com");
        req.setPassword("password123");
        req.setFirstName("Ivan");
        req.setLastName("Ivanov");

        when(userRepository.existsByEmail("new@example.com")).thenReturn(false);
        when(passwordEncoder.encode("password123")).thenReturn("encoded-hash");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(jwtService.generateToken(any(), any(), any())).thenReturn("jwt-token");

        AuthResponse response = authService.register(req);

        assertThat(response.getToken()).isEqualTo("jwt-token");
        verify(userRepository).save(argThat(u ->
                u.getEmail().equals("new@example.com") &&
                u.getPasswordHash().equals("encoded-hash") &&
                u.getRole().equals("USER")
        ));
    }

    @Test
    void register_existingEmail_throwsException() {
        RegisterRequest req = new RegisterRequest();
        req.setEmail("existing@example.com");

        when(userRepository.existsByEmail("existing@example.com")).thenReturn(true);

        assertThatThrownBy(() -> authService.register(req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Email already in use");
    }

    @Test
    void register_nullRole_defaultsToUser() {
        RegisterRequest req = new RegisterRequest();
        req.setEmail("role-test@example.com");
        req.setPassword("pass");
        req.setRole(null);

        when(userRepository.existsByEmail(any())).thenReturn(false);
        when(passwordEncoder.encode(any())).thenReturn("hash");
        when(userRepository.save(any())).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(UUID.randomUUID());
            return u;
        });
        when(jwtService.generateToken(any(), any(), any())).thenReturn("token");

        authService.register(req);

        verify(userRepository).save(argThat(u -> u.getRole().equals("USER")));
    }

    @Test
    void login_validCredentials_returnsToken() {
        LoginRequest req = new LoginRequest();
        req.setEmail("user@delivery.com");
        req.setPassword("password123");

        User user = User.builder()
                .id(UUID.randomUUID())
                .email("user@delivery.com")
                .passwordHash("encoded-hash")
                .role("USER")
                .isActive(true)
                .build();

        when(userRepository.findByEmail("user@delivery.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "encoded-hash")).thenReturn(true);
        when(jwtService.generateToken(any(), any(), any())).thenReturn("login-token");

        AuthResponse response = authService.login(req);

        assertThat(response.getToken()).isEqualTo("login-token");
    }

    @Test
    void login_wrongPassword_throwsException() {
        LoginRequest req = new LoginRequest();
        req.setEmail("user@delivery.com");
        req.setPassword("wrongpass");

        User user = User.builder()
                .email("user@delivery.com")
                .passwordHash("encoded-hash")
                .isActive(true)
                .build();

        when(userRepository.findByEmail("user@delivery.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongpass", "encoded-hash")).thenReturn(false);

        assertThatThrownBy(() -> authService.login(req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Invalid credentials");
    }

    @Test
    void login_inactiveUser_throwsException() {
        LoginRequest req = new LoginRequest();
        req.setEmail("blocked@delivery.com");
        req.setPassword("password123");

        User user = User.builder()
                .email("blocked@delivery.com")
                .passwordHash("encoded-hash")
                .isActive(false)
                .build();

        when(userRepository.findByEmail("blocked@delivery.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("password123", "encoded-hash")).thenReturn(true);

        assertThatThrownBy(() -> authService.login(req))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Account is deactivated");
    }
}
