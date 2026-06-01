package com.example.dostavka.delivery.controller;

import com.example.dostavka.delivery.domain.Courier;
import com.example.dostavka.delivery.service.CourierService;
import com.example.dostavka.delivery.service.VladivostokDeliveryCostService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@Tag(name = "Delivery")
public class DeliveryController {

    private final CourierService courierService;
    private final VladivostokDeliveryCostService costService;

    @GetMapping("/api/couriers")
    @Operation(summary = "List all couriers")
    public ResponseEntity<List<Courier>> getAllCouriers() {
        return ResponseEntity.ok(courierService.getAllCouriers());
    }

    @GetMapping("/api/couriers/available")
    @Operation(summary = "List available couriers")
    public ResponseEntity<List<Courier>> getAvailableCouriers() {
        return ResponseEntity.ok(courierService.getAvailableCouriers());
    }

    @GetMapping("/api/couriers/{id}")
    public ResponseEntity<Courier> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(courierService.getById(id));
    }

    @GetMapping("/api/couriers/user/{userId}")
    @Operation(summary = "Get courier profile by user ID")
    public ResponseEntity<Courier> getByUserId(@PathVariable UUID userId) {
        return ResponseEntity.ok(courierService.getByUserId(userId));
    }

    @PutMapping("/api/couriers/{id}/location")
    @Operation(summary = "Update courier GPS location")
    public ResponseEntity<Courier> updateLocation(
            @PathVariable UUID id,
            @RequestParam BigDecimal lat,
            @RequestParam BigDecimal lon) {
        return ResponseEntity.ok(courierService.updateLocation(id, lat, lon));
    }

    @PostMapping("/api/couriers/{courierId}/accept/{orderId}")
    @Operation(summary = "Courier manually accepts a paid order")
    public ResponseEntity<Void> acceptOrder(
            @PathVariable UUID courierId,
            @PathVariable UUID orderId) {
        courierService.acceptOrder(courierId, orderId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/couriers/{courierId}/start/{orderId}")
    @Operation(summary = "Courier marks order as in delivery")
    public ResponseEntity<Void> startDelivery(
            @PathVariable UUID courierId,
            @PathVariable UUID orderId) {
        courierService.startDelivery(courierId, orderId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/couriers/{courierId}/complete/{orderId}")
    @Operation(summary = "Mark delivery as completed")
    public ResponseEntity<Void> completeDelivery(
            @PathVariable UUID courierId,
            @PathVariable UUID orderId) {
        courierService.completeDelivery(courierId, orderId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/delivery/cost")
    @Operation(summary = "Calculate delivery cost for Vladivostok address")
    public ResponseEntity<BigDecimal> deliveryCost(@RequestParam String address) {
        return ResponseEntity.ok(costService.calculateCost(address));
    }

    @GetMapping("/api/delivery/info")
    @Operation(summary = "Full delivery info: cost, district, ETA, coordinates")
    public ResponseEntity<Map<String, Object>> deliveryInfo(@RequestParam String address) {
        VladivostokDeliveryCostService.DeliveryInfo info = costService.getDeliveryInfo(address);
        return ResponseEntity.ok(Map.of(
                "cost", info.cost(),
                "district", info.district(),
                "estimatedMinutes", info.estimatedMinutes(),
                "latitude", info.latitude(),
                "longitude", info.longitude()
        ));
    }
}
