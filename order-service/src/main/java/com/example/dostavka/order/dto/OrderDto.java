package com.example.dostavka.order.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderDto {
    private UUID id;
    private UUID userId;
    private UUID courierId;
    private String status;
    private BigDecimal totalAmount;
    private BigDecimal deliveryCost;
    private String deliveryAddress;
    private BigDecimal latitude;
    private BigDecimal longitude;
    private List<OrderItemDto> items;
    private OffsetDateTime createdAt;
    private OffsetDateTime updatedAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrderItemDto {
        private UUID id;
        private UUID productId;
        private String productName;
        private int quantity;
        private BigDecimal priceAtPurchase;
        private List<String> removedOptions;
        private List<String> addedOptions;
    }
}
