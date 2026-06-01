package com.example.dostavka.order.repository;

import com.example.dostavka.order.domain.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID> {
    List<Product> findByIsAvailableTrue();

    List<Product> findByCategoryAndIsAvailableTrue(String category);

    @Query("SELECT p FROM Product p WHERE p.isAvailable = true AND " +
           "(LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
           "LOWER(p.description) LIKE LOWER(CONCAT('%', :search, '%')))"
    )
    List<Product> searchByNameOrDescription(@Param("search") String search);

    @Query("SELECT DISTINCT p.category FROM Product p WHERE p.isAvailable = true AND p.category IS NOT NULL")
    List<String> findAllCategories();
}
