package com.example.dostavka.notification.model;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Notification {
    private String id;
    private String type;
    private String message;
    private String orderId;
    private String userId;
    private Instant timestamp;

    public static Notification of(String type, String message, String orderId, String userId) {
        return Notification.builder()
                .id(UUID.randomUUID().toString())
                .type(type)
                .message(message)
                .orderId(orderId)
                .userId(userId)
                .timestamp(Instant.now())
                .build();
    }
}
