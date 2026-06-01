package com.example.dostavka.notification.health;

import com.example.dostavka.notification.service.NotificationStore;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

@Component("notificationServiceHealthIndicator")
@RequiredArgsConstructor
public class NotificationServiceHealthIndicator implements HealthIndicator {

    private final NotificationStore notificationStore;
    private final KafkaTemplate<String, String> kafkaTemplate;

    @Override
    public Health health() {
        try {
            long totalNotifications = notificationStore.getAll().size();
            
            Health.Builder builder = Health.up()
                    .withDetail("totalNotifications", totalNotifications)
                    .withDetail("kafkaConnected", kafkaTemplate.getProducerFactory() != null);
            
            return builder.build();
        } catch (Exception e) {
            return Health.down().withDetail("error", e.getMessage()).build();
        }
    }
}
