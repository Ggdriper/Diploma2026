package com.example.dostavka.order.controller;

import com.example.dostavka.order.domain.OrderEvent;
import com.example.dostavka.order.dto.CreateOrderRequest;
import com.example.dostavka.order.dto.OrderDto;
import com.example.dostavka.order.resilience.AdaptiveResilienceManager;
import com.example.dostavka.order.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
@Tag(name = "Orders")
public class OrderController {

    private final OrderService orderService;
    private final AdaptiveResilienceManager adaptiveResilienceManager;

    @PostMapping
    @Operation(summary = "Place a new order")
    public ResponseEntity<OrderDto> create(
            @RequestHeader("X-User-Id") UUID userId,
            @Valid @RequestBody CreateOrderRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orderService.createOrder(userId, request));
    }

    @GetMapping("/my")
    @Operation(summary = "Get orders for current user")
    public ResponseEntity<List<OrderDto>> myOrders(@RequestHeader("X-User-Id") UUID userId) {
        return ResponseEntity.ok(orderService.getOrdersByUser(userId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<OrderDto> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(orderService.getOrderById(id));
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "All orders (admin)")
    public ResponseEntity<List<OrderDto>> getAll() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    @GetMapping("/available")
    @PreAuthorize("hasAnyRole('ADMIN', 'COURIER')")
    @Operation(summary = "Available orders for couriers to pick up (PAID without courier)")
    public ResponseEntity<List<OrderDto>> getAvailableOrders() {
        return ResponseEntity.ok(orderService.getAvailableOrders());
    }

    @GetMapping("/courier/{courierId}")
    @Operation(summary = "Orders assigned to courier")
    public ResponseEntity<List<OrderDto>> byCourier(@PathVariable UUID courierId) {
        return ResponseEntity.ok(orderService.getOrdersByCourier(courierId));
    }

    @GetMapping("/events")
    @Operation(summary = "Get recent Kafka events (admin/monitoring)")
    public ResponseEntity<List<OrderEvent>> getEvents() {
        return ResponseEntity.ok(orderService.getAllEvents());
    }

    @GetMapping("/resilience/status")
    @Operation(summary = "Adaptive resilience status")
    public ResponseEntity<Map<String, Object>> resilienceStatus() {
        return ResponseEntity.ok(adaptiveResilienceManager.getAdaptationStatus());
    }
}
