package com.example.dostavka.order.kafka;

import com.example.dostavka.order.domain.OrderEvent;
import com.example.dostavka.order.repository.OrderEventRepository;
import com.example.dostavka.order.repository.OrderRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.CacheManager;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.annotation.RetryableTopic;
import org.springframework.retry.annotation.Backoff;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class OrderKafkaConsumer {

    private final OrderRepository orderRepository;
    private final OrderEventRepository eventRepository;
    private final ObjectMapper objectMapper;
    private final CacheManager cacheManager;

    private void evictOrdersCache(UUID userId) {
        if (userId != null && cacheManager != null) {
            try {
                var cache = cacheManager.getCache("orders");
                if (cache != null) {
                    cache.evict(userId);
                    log.info("Evicted orders cache for user: {}", userId);
                }
            } catch (Exception e) {
                log.error("Failed to evict orders cache for user {}: {}", userId, e.getMessage());
            }
        }
    }

    @RetryableTopic(attempts = "3", backoff = @Backoff(delay = 1000, multiplier = 2.0))
    @KafkaListener(topics = "payment.completed", groupId = "order-service")
    @Transactional
    public void onPaymentCompleted(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId = UUID.fromString(payload.get("orderId").toString());
            orderRepository.findById(orderId).ifPresent(order -> {
                order.setStatus("PAID");
                orderRepository.save(order);
                saveEvent(orderId, "PAYMENT_COMPLETED", payload);
                log.info("Order {} marked as PAID", orderId);
                evictOrdersCache(order.getUserId());
            });
        } catch (Exception e) {
            log.error("Error processing payment.completed: {}", e.getMessage(), e);
            throw new RuntimeException("payment.completed processing failed", e);
        }
    }

    @RetryableTopic(attempts = "3", backoff = @Backoff(delay = 1000, multiplier = 2.0))
    @KafkaListener(topics = "payment.failed", groupId = "order-service")
    @Transactional
    public void onPaymentFailed(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId = UUID.fromString(payload.get("orderId").toString());
            orderRepository.findById(orderId).ifPresent(order -> {
                // Оставляем заказ в статусе PAYMENT_PENDING, чтобы пользователь мог повторить оплату позже
                saveEvent(orderId, "PAYMENT_FAILED", payload);
                log.info("Order {} payment failed — order remains PAYMENT_PENDING for retry", orderId);
                evictOrdersCache(order.getUserId());
            });
        } catch (Exception e) {
            log.error("Error processing payment.failed: {}", e.getMessage(), e);
            throw new RuntimeException("payment.failed processing failed", e);
        }
    }

    @RetryableTopic(attempts = "3", backoff = @Backoff(delay = 500))
    @KafkaListener(topics = "courier.assigned", groupId = "order-service")
    @Transactional
    public void onCourierAssigned(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId = UUID.fromString(payload.get("orderId").toString());
            UUID courierId = UUID.fromString(payload.get("courierId").toString());
            orderRepository.findById(orderId).ifPresent(order -> {
                order.setStatus("COURIER_ASSIGNED");
                order.setCourierId(courierId);
                orderRepository.save(order);
                saveEvent(orderId, "COURIER_ASSIGNED", payload);
                log.info("Courier {} assigned to order {}", courierId, orderId);
                evictOrdersCache(order.getUserId());
            });
        } catch (Exception e) {
            log.error("Error processing courier.assigned: {}", e.getMessage(), e);
            throw new RuntimeException("courier.assigned processing failed", e);
        }
    }

    @RetryableTopic(attempts = "3", backoff = @Backoff(delay = 500))
    @KafkaListener(topics = "delivery.status", groupId = "order-service")
    @Transactional
    public void onDeliveryStatus(String message) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            UUID orderId = UUID.fromString(payload.get("orderId").toString());
            String status = payload.get("status").toString();
            orderRepository.findById(orderId).ifPresent(order -> {
                order.setStatus(status);
                orderRepository.save(order);
                saveEvent(orderId, "DELIVERY_STATUS_" + status, payload);
                log.info("Order {} status updated to {} via delivery event", orderId, status);
                evictOrdersCache(order.getUserId());
            });
        } catch (Exception e) {
            log.error("Error processing delivery.status: {}", e.getMessage(), e);
            throw new RuntimeException("delivery.status processing failed", e);
        }
    }

    private void saveEvent(UUID orderId, String eventType, Map<String, Object> payload) {
        eventRepository.save(OrderEvent.builder()
                .orderId(orderId)
                .eventType(eventType)
                .payload(payload)
                .build());
    }
}
