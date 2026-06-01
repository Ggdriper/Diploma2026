package com.example.dostavka.order.controller;

import com.example.dostavka.order.domain.Product;
import com.example.dostavka.order.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
@Tag(name = "Products")
public class ProductController {

    private final ProductService productService;

    @GetMapping
    @Operation(summary = "Get available products, optionally filtered by category or search")
    public ResponseEntity<List<Product>> getAll(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search) {
        if (category != null && !category.isEmpty()) {
            return ResponseEntity.ok(productService.getByCategory(category));
        }
        if (search != null && !search.isEmpty()) {
            return ResponseEntity.ok(productService.search(search));
        }
        return ResponseEntity.ok(productService.getAll());
    }

    @GetMapping("/categories")
    @Operation(summary = "Get all available product categories")
    public ResponseEntity<List<String>> getCategories() {
        return ResponseEntity.ok(productService.getAllCategories());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Product> getById(@PathVariable UUID id) {
        return ResponseEntity.ok(productService.getById(id));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Create product (admin)")
    public ResponseEntity<Product> create(@RequestBody Product product) {
        return ResponseEntity.ok(productService.save(product));
    }

    @PatchMapping("/{id}/availability")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> setAvailability(@PathVariable UUID id,
                                                @RequestParam boolean available) {
        productService.toggleAvailability(id, available);
        return ResponseEntity.noContent().build();
    }
}
