package com.example.dostavka.order.health;

import com.example.dostavka.order.repository.OrderRepository;
import com.example.dostavka.order.repository.ProductRepository;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

@Component("orderServiceHealthIndicator")
@RequiredArgsConstructor
public class OrderServiceHealthIndicator implements HealthIndicator {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final CircuitBreakerRegistry cbRegistry;

    @Override
    public Health health() {
        try {
            long orders   = orderRepository.count();
            long products = productRepository.count();

            Health.Builder builder = Health.up()
                    .withDetail("totalOrders", orders)
                    .withDetail("totalProducts", products);

            cbRegistry.getAllCircuitBreakers().forEach(cb ->
                    builder.withDetail("cb." + cb.getName(), cb.getState().name()));

            return builder.build();
        } catch (Exception e) {
            return Health.down().withDetail("error", e.getMessage()).build();
        }
    }
}
