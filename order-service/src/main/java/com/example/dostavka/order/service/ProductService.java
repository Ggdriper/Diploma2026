package com.example.dostavka.order.service;

import com.example.dostavka.order.domain.Product;
import com.example.dostavka.order.repository.ProductRepository;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;

    @Cacheable("products")
    @Retry(name = "database")
    public List<Product> getAll() {
        return productRepository.findByIsAvailableTrue();
    }

    @Cacheable(value = "products", key = "#category")
    @Retry(name = "database")
    public List<Product> getByCategory(String category) {
        return productRepository.findByCategoryAndIsAvailableTrue(category);
    }

    @Cacheable(value = "products", key = "#search")
    @Retry(name = "database")
    public List<Product> search(String search) {
        if (search == null || search.trim().isEmpty()) {
            return getAll();
        }
        return productRepository.searchByNameOrDescription(search.trim());
    }

    @Cacheable("categories")
    @Retry(name = "database")
    public List<String> getAllCategories() {
        return productRepository.findAllCategories();
    }

    @Cacheable(value = "products", key = "#id")
    @Retry(name = "database")
    public Product getById(UUID id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new java.util.NoSuchElementException("Product not found: " + id));
    }

    @CacheEvict(value = "products", allEntries = true)
    @Retry(name = "database")
    public Product save(Product product) {
        return productRepository.save(product);
    }

    @CacheEvict(value = "products", allEntries = true)
    public void toggleAvailability(UUID id, boolean available) {
        productRepository.findById(id).ifPresent(p -> {
            p.setAvailable(available);
            productRepository.save(p);
        });
    }
}
