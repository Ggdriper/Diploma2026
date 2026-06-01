package com.example.dostavka.payment.service;

import com.example.dostavka.payment.domain.Payment;
import com.example.dostavka.payment.repository.PaymentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

/**
 * Симуляция платёжного шлюза.
 * С вероятностью 10% генерирует временный сбой (для демонстрации Circuit Breaker + Retry).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private final Random random = new Random();

    private static final double FAILURE_PROBABILITY = 0.1;

    @Transactional
    public void createPendingPayment(UUID orderId, BigDecimal amount) {
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElse(Payment.builder()
                        .orderId(orderId)
                        .amount(amount)
                        .status("PENDING")
                        .build());
        paymentRepository.save(payment);
        log.info("Created pending payment record in DB for orderId={}", orderId);
    }

    @Transactional
    @CircuitBreaker(name = "gateway", fallbackMethod = "processPaymentFallback")
    @Retry(name = "gateway")
    @io.github.resilience4j.bulkhead.annotation.Bulkhead(name = "paymentBulkhead")
    @CacheEvict(value = "payments", key = "#orderId")
    public Payment processPayment(UUID orderId, BigDecimal amount) {
        simulateGatewayCall();

        String txId = "TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElse(Payment.builder()
                        .orderId(orderId)
                        .amount(amount)
                        .status("PENDING")
                        .build());

        payment.setStatus("COMPLETED");
        payment.setTransactionId(txId);
        payment = paymentRepository.save(payment);

        sendEvent("payment.completed", orderId, Map.of(
                "orderId", orderId,
                "transactionId", txId,
                "amount", amount,
                "status", "COMPLETED",
                "event", "PAYMENT_COMPLETED"
        ));

        log.info("Payment {} COMPLETED for order {} amount={}", txId, orderId, amount);
        return payment;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Payment processPaymentFallback(UUID orderId, BigDecimal amount, Throwable t) {
        log.error("Payment gateway CB fallback for order {}: {}", orderId, t.getMessage());

        Payment payment = paymentRepository.findByOrderId(orderId)
                .orElse(Payment.builder().orderId(orderId).amount(amount).build());
        payment.setStatus("FAILED");
        payment.setTransactionId("FALLBACK-" + orderId.toString().substring(0, 8).toUpperCase());
        payment = paymentRepository.save(payment);

        sendEvent("payment.failed", orderId, Map.of(
                "orderId", orderId,
                "reason", "Payment gateway unavailable",
                "event", "PAYMENT_FAILED"
        ));

        return payment;
    }

    @Cacheable(value = "payments", key = "#orderId")
    @Retry(name = "database")
    public Payment getByOrderId(UUID orderId) {
        return paymentRepository.findByOrderId(orderId)
                .orElseThrow(() -> new java.util.NoSuchElementException("Payment not found for order: " + orderId));
    }

    /**
     * Симуляция случайного сбоя платёжного шлюза (для демонстрации CB/Retry)
     */
    private void simulateGatewayCall() {
        int delay = 100 + random.nextInt(300);
        try {
            Thread.sleep(delay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        if (random.nextDouble() < FAILURE_PROBABILITY) {
            throw new RuntimeException("Payment gateway timeout — simulated transient failure");
        }
    }

    private void sendEvent(String topic, UUID orderId, Map<String, Object> payload) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            kafkaTemplate.send(topic, orderId.toString(), json);
        } catch (Exception e) {
            log.error("Failed to send Kafka event to {}: {}", topic, e.getMessage());
        }
    }
}
