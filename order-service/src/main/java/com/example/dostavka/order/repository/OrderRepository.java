package com.example.dostavka.order.repository;

import com.example.dostavka.order.domain.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<Order, UUID> {
    List<Order> findByUserIdOrderByCreatedAtDesc(UUID userId);
    List<Order> findByStatusOrderByCreatedAtDesc(String status);
    List<Order> findByCourierIdOrderByCreatedAtDesc(UUID courierId);
    List<Order> findAllByOrderByCreatedAtDesc();
    List<Order> findByStatusAndCourierIdIsNullOrderByCreatedAtDesc(String status);
}
