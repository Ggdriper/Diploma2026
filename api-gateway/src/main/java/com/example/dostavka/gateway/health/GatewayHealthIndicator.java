package com.example.dostavka.gateway.health;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.stereotype.Component;

@Component("gatewayHealthIndicator")
@RequiredArgsConstructor
public class GatewayHealthIndicator implements HealthIndicator {

    private final RouteLocator routeLocator;

    @Override
    public Health health() {
        try {
            long routeCount = routeLocator.getRoutes().count().block();
            
            return Health.up()
                    .withDetail("totalRoutes", routeCount)
                    .withDetail("status", "Gateway is operational")
                    .build();
        } catch (Exception e) {
            return Health.down().withDetail("error", e.getMessage()).build();
        }
    }
}
