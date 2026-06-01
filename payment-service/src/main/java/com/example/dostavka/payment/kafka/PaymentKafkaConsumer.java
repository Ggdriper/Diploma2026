package com.example.dostavka.payment.kafka;

import com.example.dostavka.payment.service.PaymentService;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class PaymentKafkaConsumer {

    private final PaymentService paymentService;
    private final ObjectMapper objectMapper;

    @RetryableTopic(attempts = "3", backoff = @Backoff(delay = 2000, multiplier = 2.0),
                    dltTopicSuffix = ".dlt")
    @KafkaListener(topics = "orders.created", groupId = "payment-service")
    public void onOrderCreated(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId    = UUID.fromString(payload.get("orderId").toString());
            BigDecimal amount = new BigDecimal(payload.get("totalAmount").toString());

            log.info("Setting up PENDING payment record for orderId={} amount={}", orderId, amount);
            paymentService.createPendingPayment(orderId, amount);
        } catch (Exception e) {
            log.error("Error in orders.created consumer: {}", e.getMessage(), e);
        }
    }
}
