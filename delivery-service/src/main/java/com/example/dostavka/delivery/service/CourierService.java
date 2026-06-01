package com.example.dostavka.delivery.service;

import com.example.dostavka.delivery.domain.Courier;
import com.example.dostavka.delivery.repository.CourierRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CourierService {

    private final CourierRepository courierRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    @Cacheable(value = "couriers", key = "'available'")
    @Retry(name = "database")
    public List<Courier> getAvailableCouriers() {
        return courierRepository.findByIsAvailableTrue();
    }

    @Cacheable(value = "couriers", key = "'all'")
    @Retry(name = "database")
    public List<Courier> getAllCouriers() {
        return courierRepository.findAll();
    }

    @Cacheable(value = "couriers", key = "#id")
    @Retry(name = "database")
    public Courier getById(UUID id) {
        return courierRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Courier not found: " + id));
    }

    @Cacheable(value = "couriers", key = "'user:' + #userId")
    @Retry(name = "database")
    public Courier getByUserId(UUID userId) {
        return courierRepository.findByUserId(userId)
                .orElseThrow(() -> new NoSuchElementException("Courier profile not found for user: " + userId));
    }

    @Transactional
    @CacheEvict(value = "couriers", allEntries = true)
    @Retry(name = "database")
    public Courier updateLocation(UUID courierId, BigDecimal lat, BigDecimal lon) {
        Courier courier = getById(courierId);
        courier.setCurrentLatitude(lat);
        courier.setCurrentLongitude(lon);
        return courierRepository.save(courier);
    }

    @Transactional
    @CacheEvict(value = "couriers", allEntries = true)
    public Courier assignToOrder(UUID orderId, String deliveryAddress, double lat, double lon) {
        List<Courier> available = courierRepository.findByIsAvailableTrue();
        if (available.isEmpty()) {
            log.warn("No available couriers for order {}", orderId);
            throw new IllegalStateException("No couriers available");
        }

        Courier courier = available.get(0);
        // Не делаем курьера недоступным здесь — пусть он примет заказ вручную
        courier.setCurrentLatitude(BigDecimal.valueOf(lat));
        courier.setCurrentLongitude(BigDecimal.valueOf(lon));
        courierRepository.save(courier);

        int estimatedMinutes = 15 + (int) (Math.random() * 20);

        sendEvent("courier.assigned", orderId.toString(), Map.of(
                "orderId", orderId,
                "courierId", courier.getId(),
                "courierName", "Courier #" + courier.getId().toString().substring(0, 8),
                "estimatedDeliveryMinutes", estimatedMinutes,
                "event", "COURIER_ASSIGNED"
        ));

        log.info("Courier {} assigned to order {}", courier.getId(), orderId);
        return courier;
    }

    @Transactional
    @CacheEvict(value = "couriers", allEntries = true)
    public void acceptOrder(UUID courierId, UUID orderId) {
        Courier courier = getById(courierId);
        courier.setAvailable(false);
        courierRepository.save(courier);

        int estimatedMinutes = 15 + (int) (Math.random() * 20);

        sendEvent("courier.assigned", orderId.toString(), Map.of(
                "orderId", orderId,
                "courierId", courierId,
                "courierName", "Courier #" + courierId.toString().substring(0, 8),
                "estimatedDeliveryMinutes", estimatedMinutes,
                "event", "COURIER_ASSIGNED"
        ));

        log.info("Courier {} manually accepted order {}", courierId, orderId);
    }

    @Transactional
    @CacheEvict(value = "couriers", allEntries = true)
    public void startDelivery(UUID courierId, UUID orderId) {
        sendEvent("delivery.status", orderId.toString(), Map.of(
                "orderId", orderId,
                "courierId", courierId,
                "status", "IN_DELIVERY",
                "event", "DELIVERY_STARTED"
        ));
        log.info("Delivery started: courier={} order={}", courierId, orderId);
    }

    @Transactional
    @CacheEvict(value = "couriers", allEntries = true)
    public void completeDelivery(UUID courierId, UUID orderId) {
        courierRepository.findById(courierId).ifPresent(c -> {
            c.setAvailable(true);
            courierRepository.save(c);
        });

        sendEvent("delivery.status", orderId.toString(), Map.of(
                "orderId", orderId,
                "courierId", courierId,
                "status", "DELIVERED",
                "event", "DELIVERY_COMPLETED"
        ));
        log.info("Delivery completed: courier={} order={}", courierId, orderId);
    }

    private void sendEvent(String topic, String key, Map<String, Object> payload) {
        try {
            kafkaTemplate.send(topic, key, objectMapper.writeValueAsString(payload));
        } catch (Exception e) {
            log.error("Failed to send Kafka event to {}: {}", topic, e.getMessage());
        }
    }
}
