package com.example.dostavka.notification.controller;

import com.example.dostavka.notification.model.Notification;
import com.example.dostavka.notification.service.NotificationStore;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
@Tag(name = "Notifications")
public class NotificationController {

    private final NotificationStore store;

    @GetMapping
    @Operation(summary = "Get all recent notifications")
    public ResponseEntity<List<Notification>> getAll() {
        return ResponseEntity.ok(store.getAll());
    }

    @GetMapping("/user/{userId}")
    @Operation(summary = "Get notifications for a specific user")
    public ResponseEntity<List<Notification>> getByUser(@PathVariable String userId) {
        return ResponseEntity.ok(store.getByUserId(userId));
    }
}
