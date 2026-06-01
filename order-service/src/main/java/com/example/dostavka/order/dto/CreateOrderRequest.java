package com.example.dostavka.order.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.Data;

import java.util.List;

@Data
public class CreateOrderRequest {

    @NotBlank
    private String deliveryAddress;

    private java.math.BigDecimal latitude;
    private java.math.BigDecimal longitude;

    private java.math.BigDecimal deliveryCost;

    @NotEmpty
    private List<OrderItemRequest> items;

    @Data
    public static class OrderItemRequest {
        private String productId;
        private int quantity;
        private List<String> removedOptions;
        private List<String> addedOptions;
    }
}
