package com.example.dostavka.delivery.health;

import com.example.dostavka.delivery.repository.CourierRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class DeliveryServiceHealthIndicator implements HealthIndicator {

    private final CourierRepository courierRepository;

    @Override
    public Health health() {
        try {
            long totalCouriers = courierRepository.count();
            long availableCouriers = courierRepository.countByIsAvailableTrue();

            Map<String, Object> details = new HashMap<>();
            details.put("totalCouriers", totalCouriers);
            details.put("availableCouriers", availableCouriers);
            details.put("busyCouriers", totalCouriers - availableCouriers);
            details.put("availabilityRate", totalCouriers > 0 ? 
                (double) availableCouriers / totalCouriers * 100 : 100.0);

            if (availableCouriers == 0 && totalCouriers > 0) {
                return Health.down()
                        .withDetails(details)
                        .withDetail("warning", "No couriers available")
                        .build();
            }

            return Health.up()
                    .withDetails(details)
                    .build();
        } catch (Exception e) {
            log.error("Delivery service health check failed", e);
            return Health.down()
                    .withDetail("error", e.getMessage())
                    .build();
        }
    }
}
