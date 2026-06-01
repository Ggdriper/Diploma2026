package com.example.dostavka.order.service;

import com.example.dostavka.order.domain.Order;
import com.example.dostavka.order.domain.OrderEvent;
import com.example.dostavka.order.domain.OrderItem;
import com.example.dostavka.order.domain.Product;
import com.example.dostavka.order.dto.CreateOrderRequest;
import com.example.dostavka.order.dto.OrderDto;
import com.example.dostavka.order.kafka.OrderKafkaProducer;
import com.example.dostavka.order.repository.OrderEventRepository;
import com.example.dostavka.order.repository.OrderRepository;
import com.example.dostavka.order.repository.ProductRepository;
import io.github.resilience4j.bulkhead.annotation.Bulkhead;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import io.github.resilience4j.timelimiter.annotation.TimeLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final OrderEventRepository eventRepository;
    private final ProductRepository productRepository;
    private final OrderKafkaProducer kafkaProducer;
    private final RestClient restClient;

    @Value("${services.delivery-service}")
    private String deliveryServiceUrl;

    @Value("${services.payment-service}")
    private String paymentServiceUrl;

    private OrderService self;

    @org.springframework.beans.factory.annotation.Autowired
    public void setSelf(@org.springframework.context.annotation.Lazy OrderService self) {
        this.self = self;
    }

    // ── Продукты ────────────────────────────────────────────────────────────

    @Cacheable(value = "products")
    @Retry(name = "database")
    @Bulkhead(name = "productsBulkhead", type = Bulkhead.Type.THREADPOOL)
    public CompletableFuture<List<Product>> getAvailableProducts() {
        return CompletableFuture.supplyAsync(() ->
                productRepository.findByIsAvailableTrue());
    }

    @Cacheable(value = "products", key = "#id")
    @Retry(name = "database")
    public Product getProduct(UUID id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Product not found: " + id));
    }

    // ── Заказы ─────────────────────────────────────────────────────────────────

    @Transactional
    @Retry(name = "database")
    @CacheEvict(value = "orders", key = "#userId")
    public OrderDto createOrder(UUID userId, CreateOrderRequest req) {
        List<OrderItem> items = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;

        for (CreateOrderRequest.OrderItemRequest itemReq : req.getItems()) {
            Product product = self.getProduct(UUID.fromString(itemReq.getProductId()));
            if (!product.isAvailable()) {
                throw new IllegalStateException("Product not available: " + product.getName());
            }
            BigDecimal lineTotal = product.getPrice().multiply(BigDecimal.valueOf(itemReq.getQuantity()));
            total = total.add(lineTotal);
            
            String removedOptionsStr = itemReq.getRemovedOptions() != null ? String.join(",", itemReq.getRemovedOptions()) : null;
            String addedOptionsStr = itemReq.getAddedOptions() != null ? String.join(",", itemReq.getAddedOptions()) : null;
            
            items.add(OrderItem.builder()
                    .productId(product.getId())
                    .quantity(itemReq.getQuantity())
                    .priceAtPurchase(product.getPrice())
                    .removedOptions(removedOptionsStr)
                    .addedOptions(addedOptionsStr)
                    .build());
        }

        BigDecimal deliveryCost = req.getDeliveryCost() != null
                ? req.getDeliveryCost()
                : self.requestDeliveryCostAsync(req.getDeliveryAddress());
        total = total.add(deliveryCost);

        BigDecimal lat = req.getLatitude();
        BigDecimal lon = req.getLongitude();

        if (lat == null || lon == null) {
            try {
                String url = deliveryServiceUrl + "/api/delivery/info?address=" +
                             java.net.URLEncoder.encode(req.getDeliveryAddress(), java.nio.charset.StandardCharsets.UTF_8);
                Map<String, Object> info = restClient.get()
                        .uri(url)
                        .retrieve()
                        .body(new org.springframework.core.ParameterizedTypeReference<Map<String, Object>>() {});
                if (info != null && info.get("latitude") != null && info.get("longitude") != null) {
                    lat = new BigDecimal(info.get("latitude").toString());
                    lon = new BigDecimal(info.get("longitude").toString());
                    log.info("Geocoded coordinates from delivery-service fallback: lat={}, lon={}", lat, lon);
                }
            } catch (Exception e) {
                log.warn("Could not fetch coordinates fallback from delivery-service: {}", e.getMessage());
            }
        }

        Order order = Order.builder()
                .userId(userId)
                .status("PAYMENT_PENDING")
                .totalAmount(total)
                .deliveryAddress(req.getDeliveryAddress())
                .deliveryCost(deliveryCost)
                .latitude(lat)
                .longitude(lon)
                .build();
        order = orderRepository.save(order);

        for (OrderItem item : items) {
            item.setOrder(order);
        }
        order.getItems().addAll(items);
        order = orderRepository.save(order);

        eventRepository.save(OrderEvent.builder()
                .orderId(order.getId())
                .eventType("ORDER_CREATED")
                .payload(Map.of("status", "CREATED", "totalAmount", total, "address", req.getDeliveryAddress()))
                .build());

        kafkaProducer.sendOrderCreated(order.getId(), userId, total.doubleValue(), req.getDeliveryAddress());

        log.info("Order {} created for user {}, total={}", order.getId(), userId, total);
        return toDto(order);
    }

    @Cacheable(value = "orders", key = "#userId")
    @Retry(name = "database")
    public List<OrderDto> getOrdersByUser(UUID userId) {
        return new ArrayList<>(orderRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(this::toDto).toList());
    }

    @Retry(name = "database")
    public List<OrderDto> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc()
                .stream().map(this::toDto).toList();
    }

    @Retry(name = "database")
    public List<OrderDto> getAvailableOrders() {
        return orderRepository.findByStatusAndCourierIdIsNullOrderByCreatedAtDesc("PAID")
                .stream().map(this::toDto).toList();
    }

    @Retry(name = "database")
    public OrderDto getOrderById(UUID id) {
        return orderRepository.findById(id)
                .map(this::toDto)
                .orElseThrow(() -> new NoSuchElementException("Order not found: " + id));
    }

    @Retry(name = "database")
    public List<OrderDto> getOrdersByCourier(UUID courierId) {
        return orderRepository.findByCourierIdOrderByCreatedAtDesc(courierId)
                .stream().map(this::toDto).toList();
    }

    @Retry(name = "database")
    public List<OrderEvent> getAllEvents() {
        return eventRepository.findAllByOrderByCreatedAtDesc();
    }

    // ── Стоимость доставки через delivery-service ────────────────────────────────

    @CircuitBreaker(name = "delivery-service", fallbackMethod = "deliveryCostFallback")
    @Retry(name = "delivery-service")
    @Bulkhead(name = "deliveryBulkhead")
    public BigDecimal requestDeliveryCostAsync(String address) {
        return requestDeliveryCost(address);
    }

    private BigDecimal requestDeliveryCost(String address) {
        try {
            String url = deliveryServiceUrl + "/api/delivery/cost?address=" +
                         java.net.URLEncoder.encode(address, java.nio.charset.StandardCharsets.UTF_8);
            BigDecimal cost = restClient.get()
                    .uri(url)
                    .retrieve()
                    .body(BigDecimal.class);
            return cost != null ? cost : BigDecimal.valueOf(200);
        } catch (Exception e) {
            log.warn("Could not fetch delivery cost from delivery-service, using fallback: {}", e.getMessage());
            return BigDecimal.valueOf(200);
        }
    }

    public BigDecimal deliveryCostFallback(String address, Throwable t) {
        log.warn("CB fallback for delivery-service (address={}): {}", address, t.getMessage());
        return BigDecimal.valueOf(200);
    }

    // ── Оплата через payment-service ──────────────────────────────────────────

    @CircuitBreaker(name = "payment-service", fallbackMethod = "processPaymentFallback")
    @Retry(name = "payment-service")
    @Bulkhead(name = "paymentBulkhead")
    public void processPaymentAsync(UUID orderId, BigDecimal amount) {
        processPayment(orderId, amount);
    }

    private void processPayment(UUID orderId, BigDecimal amount) {
        try {
            String url = paymentServiceUrl + "/api/payment/process";
            Map<String, Object> request = Map.of(
                "orderId", orderId.toString(),
                "amount", amount
            );
            restClient.post()
                    .uri(url)
                    .body(request)
                    .retrieve();
            log.info("Payment processed for order {}", orderId);
        } catch (Exception e) {
            log.error("Failed to process payment for order {}: {}", orderId, e.getMessage());
            throw new RuntimeException("Payment processing failed", e);
        }
    }

    public void processPaymentFallback(UUID orderId, BigDecimal amount, Throwable t) {
        log.warn("CB fallback for payment-service (order={}): {}", orderId, t.getMessage());
        // В fallback можно пометить заказ как PAYMENT_FAILED или повторить позже
        // Пока просто логируем и оставляем заказ в статусе PAYMENT_PENDING
    }

    // ── Преобразование (Mapping) ───────────────────────────────────────────────

    public OrderDto toDto(Order order) {
        Map<UUID, String> productNames = new HashMap<>();
        productRepository.findAll().forEach(p -> productNames.put(p.getId(), p.getName()));

        List<OrderDto.OrderItemDto> itemDtos = order.getItems().stream()
                .map(i -> {
                    List<String> removedOpts = i.getRemovedOptions() != null 
                            ? Arrays.asList(i.getRemovedOptions().split(",")) 
                            : null;
                    List<String> addedOpts = i.getAddedOptions() != null 
                            ? Arrays.asList(i.getAddedOptions().split(",")) 
                            : null;
                    return OrderDto.OrderItemDto.builder()
                            .id(i.getId())
                            .productId(i.getProductId())
                            .productName(productNames.getOrDefault(i.getProductId(), "Unknown"))
                            .quantity(i.getQuantity())
                            .priceAtPurchase(i.getPriceAtPurchase())
                            .removedOptions(removedOpts)
                            .addedOptions(addedOpts)
                            .build();
                })
                .toList();

        return OrderDto.builder()
                .id(order.getId())
                .userId(order.getUserId())
                .courierId(order.getCourierId())
                .status(order.getStatus())
                .totalAmount(order.getTotalAmount())
                .deliveryCost(order.getDeliveryCost())
                .deliveryAddress(order.getDeliveryAddress())
                .latitude(order.getLatitude())
                .longitude(order.getLongitude())
                .items(itemDtos)
                .createdAt(order.getCreatedAt())
                .updatedAt(order.getUpdatedAt())
                .build();
    }
}
