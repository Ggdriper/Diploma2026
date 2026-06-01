package com.example.dostavka.payment.health;

import com.example.dostavka.payment.repository.PaymentRepository;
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
public class PaymentServiceHealthIndicator implements HealthIndicator {

    private final PaymentRepository paymentRepository;

    @Override
    public Health health() {
        try {
            long totalPayments = paymentRepository.count();
            long completedPayments = paymentRepository.countByStatus("COMPLETED");
            long failedPayments = paymentRepository.countByStatus("FAILED");
            long pendingPayments = paymentRepository.countByStatus("PENDING");

            Map<String, Object> details = new HashMap<>();
            details.put("totalPayments", totalPayments);
            details.put("completedPayments", completedPayments);
            details.put("failedPayments", failedPayments);
            details.put("pendingPayments", pendingPayments);
            details.put("successRate", totalPayments > 0 ? 
                (double) completedPayments / totalPayments * 100 : 100.0);

            return Health.up()
                    .withDetails(details)
                    .build();
        } catch (Exception e) {
            log.error("Payment service health check failed", e);
            return Health.down()
                    .withDetail("error", e.getMessage())
                    .build();
        }
    }
}
