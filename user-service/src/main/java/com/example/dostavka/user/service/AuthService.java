package com.example.dostavka.user.service;

import com.example.dostavka.user.domain.User;
import com.example.dostavka.user.dto.*;
import com.example.dostavka.user.repository.UserRepository;
import com.example.dostavka.user.security.JwtService;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final KafkaTemplate<String, Object> kafkaTemplate;

    @Transactional
    @Retry(name = "database", fallbackMethod = "registerFallback")
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new IllegalArgumentException("Email already in use: " + req.getEmail());
        }
        String assignedRole = (req.getRole() != null && !req.getRole().isBlank()) ? req.getRole() : "USER";
        User user = User.builder()
                .email(req.getEmail())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .firstName(req.getFirstName())
                .lastName(req.getLastName())
                .role(assignedRole)
                .isActive(true)
                .build();
        user = userRepository.save(user);

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
        kafkaTemplate.send("auth.events", user.getId().toString(),
                "{\"event\":\"USER_REGISTERED\",\"userId\":\"" + user.getId() + "\",\"role\":\"" + user.getRole() + "\"}");
        log.info("User registered: {}", user.getEmail());
        return new AuthResponse(token, toDto(user));
    }

    public AuthResponse registerFallback(RegisterRequest req, Throwable t) {
        log.error("Register fallback triggered: {}", t.getMessage());
        throw new RuntimeException("Registration temporarily unavailable. Please try again later.");
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Invalid credentials"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid credentials");
        }
        if (!user.isActive()) {
            throw new IllegalArgumentException("Account is deactivated");
        }

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getRole());
        kafkaTemplate.send("auth.events", user.getId().toString(),
                "{\"event\":\"USER_LOGIN\",\"userId\":\"" + user.getId() + "\",\"role\":\"" + user.getRole() + "\"}");
        log.info("User logged in: {}", user.getEmail());
        return new AuthResponse(token, toDto(user));
    }

    @Cacheable(value = "users", key = "#email")
    @Retry(name = "database")
    public UserDto getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .map(this::toDto)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + email));
    }

    @Cacheable(value = "users", key = "#id")
    @Retry(name = "database")
    public UserDto getUserById(UUID id) {
        return userRepository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
    }

    @Retry(name = "database")
    public List<UserDto> getAllUsers() {
        return userRepository.findAll().stream().map(this::toDto).toList();
    }

    public UserDto toDto(User user) {
        return UserDto.builder()
                .id(user.getId())
                .email(user.getEmail())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .role(user.getRole())
                .isActive(user.isActive())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
