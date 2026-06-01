package com.example.dostavka.order.kafka;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderKafkaProducer {

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    public void sendOrderCreated(UUID orderId, UUID userId, double totalAmount, String address) {
        send("orders.created", orderId.toString(), Map.of(
                "orderId", orderId,
                "userId", userId,
                "totalAmount", totalAmount,
                "deliveryAddress", address,
                "event", "ORDER_CREATED"
        ));
    }

    public void sendOrderStatusChanged(UUID orderId, String status) {
        send("orders.status", orderId.toString(), Map.of(
                "orderId", orderId,
                "status", status,
                "event", "ORDER_STATUS_CHANGED"
        ));
    }

    private void send(String topic, String key, Map<String, Object> payload) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            kafkaTemplate.send(topic, key, json)
                    .whenComplete((result, ex) -> {
                        if (ex != null) {
                            log.error("Failed to send to topic={}: {}", topic, ex.getMessage());
                        } else {
                            log.debug("Sent to topic={} key={}", topic, key);
                        }
                    });
        } catch (Exception e) {
            log.error("Serialization error for topic={}: {}", topic, e.getMessage());
        }
    }
}
