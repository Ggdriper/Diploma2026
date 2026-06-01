package com.example.dostavka.notification.kafka;

import com.example.dostavka.notification.model.Notification;
import com.example.dostavka.notification.service.NotificationStore;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationKafkaConsumer {

    private final NotificationStore store;
    private final SimpMessagingTemplate ws;
    private final ObjectMapper objectMapper;

    @KafkaListener(topics = "orders.created", groupId = "notification-service")
    public void onOrderCreated(String message) {
        handle(message, "ORDER_CREATED", "Новый заказ создан");
    }

    @KafkaListener(topics = "payment.completed", groupId = "notification-service")
    public void onPaymentCompleted(String message) {
        handle(message, "PAYMENT_COMPLETED", "Оплата прошла успешно");
    }

    @KafkaListener(topics = "payment.failed", groupId = "notification-service")
    public void onPaymentFailed(String message) {
        handle(message, "PAYMENT_FAILED", "Оплата не прошла");
    }

    @KafkaListener(topics = "courier.assigned", groupId = "notification-service")
    public void onCourierAssigned(String message) {
        handle(message, "COURIER_ASSIGNED", "Курьер назначен");
    }

    @KafkaListener(topics = "delivery.status", groupId = "notification-service")
    public void onDeliveryStatus(String message) {
        handle(message, "DELIVERY_STATUS", "Статус доставки обновлён");
    }

    private void handle(String message, String type, String defaultMsg) {
        try {
            Map<String, Object> payload = objectMapper.readValue(message, new TypeReference<>() {});
            String orderId = payload.getOrDefault("orderId", "").toString();
            String userId  = payload.getOrDefault("userId",  "").toString();
            String msg     = payload.containsKey("message")
                    ? payload.get("message").toString()
                    : defaultMsg + (orderId.isEmpty() ? "" : " — заказ " + orderId.substring(0, Math.min(8, orderId.length())));

            Notification n = Notification.of(type, msg, orderId, userId);
            store.add(n);

            ws.convertAndSend("/topic/notifications", n);
            if (!userId.isEmpty()) {
                ws.convertAndSendToUser(userId, "/queue/notifications", n);
            }
            log.info("Notification dispatched: type={} orderId={}", type, orderId);
        } catch (Exception e) {
            log.error("Error processing Kafka event type={}: {}", type, e.getMessage());
        }
    }
}
