package com.example.dostavka.delivery.repository;

import com.example.dostavka.delivery.domain.Courier;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CourierRepository extends JpaRepository<Courier, UUID> {
    List<Courier> findByIsAvailableTrue();
    Optional<Courier> findByUserId(UUID userId);
    long countByIsAvailableTrue();
}
