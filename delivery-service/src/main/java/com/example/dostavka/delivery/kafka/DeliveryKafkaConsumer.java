package com.example.dostavka.delivery.kafka;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class DeliveryKafkaConsumer {

    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "payment.completed", groupId = "delivery-service")
    public void onPaymentCompleted(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId = UUID.fromString(payload.get("orderId").toString());
            // Заказы остаются в статусе PAID, пока курьер не примет их вручную
            // Автоматическое назначение отключено — курьеры выбирают заказы из пула
            log.info("Payment completed for order {} - order is now available for couriers to accept", orderId);
        } catch (Exception e) {
            log.error("Error processing payment.completed: {}", e.getMessage(), e);
        }
    }
}
