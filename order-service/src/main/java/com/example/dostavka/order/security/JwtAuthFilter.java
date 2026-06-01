package com.example.dostavka.order.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import javax.crypto.SecretKey;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;

@Slf4j
@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    @Value("${jwt.secret}")
    private String secret;

    private static final List<String> PUBLIC_PATHS = List.of(
            "/actuator",
            "/swagger-ui",
            "/v3/api-docs",
            "/api/products",
            "/api/orders/resilience/status"
    );

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        log.debug("JwtAuthFilter checking path: {}", path);
        boolean shouldSkip = PUBLIC_PATHS.stream().anyMatch(path::startsWith);
        log.debug("JwtAuthFilter should skip: {}", shouldSkip);
        return shouldSkip;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                String token = header.substring(7);
                SecretKey key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
                Claims claims = Jwts.parser().verifyWith(key).build()
                        .parseSignedClaims(token).getPayload();

                String email  = claims.getSubject();
                String role   = claims.get("role", String.class);
                String userId = claims.get("userId", String.class);

                if (userId != null) {
                    request.setAttribute("userId", userId);
                    
                    // Защита заголовка X-User-Id от подмены (spoofing)
                    String xUserId = request.getHeader("X-User-Id");
                    if (xUserId != null && !xUserId.trim().isEmpty()) {
                        if (!xUserId.equalsIgnoreCase(userId) && !"ADMIN".equalsIgnoreCase(role)) {
                            log.warn("Spoofing attempt blocked: JWT userId {} != X-User-Id header {} for user role {}", userId, xUserId, role);
                            response.sendError(HttpServletResponse.SC_FORBIDDEN, "Access Denied: User ID mismatch");
                            return;
                        }
                    }
                }

                UsernamePasswordAuthenticationToken auth =
                        new UsernamePasswordAuthenticationToken(email, null,
                                List.of(new SimpleGrantedAuthority("ROLE_" + role)));
                SecurityContextHolder.getContext().setAuthentication(auth);
            } catch (Exception e) {
                log.warn("JWT validation failed: {}", e.getMessage());
            }
        }
        chain.doFilter(request, response);
    }
}
