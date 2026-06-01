package com.example.dostavka.payment.controller;

import com.example.dostavka.payment.domain.Payment;
import com.example.dostavka.payment.service.PaymentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/payment")
@RequiredArgsConstructor
@Tag(name = "Payments")
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/process")
    @Operation(summary = "Process payment for an order")
    public ResponseEntity<Map<String, Object>> processPayment(@RequestBody Map<String, Object> request) {
        UUID orderId = UUID.fromString(request.get("orderId").toString());
        BigDecimal amount = new BigDecimal(request.get("amount").toString());
        Payment payment = paymentService.processPayment(orderId, amount);
        if ("FAILED".equals(payment.getStatus())) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of(
                            "orderId", payment.getOrderId(),
                            "status", "FAILED",
                            "message", "Payment gateway unavailable (Circuit Breaker OPEN)"
                    ));
        }
        return ResponseEntity.ok(Map.of(
                "orderId", payment.getOrderId(),
                "status", payment.getStatus(),
                "transactionId", payment.getTransactionId(),
                "amount", payment.getAmount()
        ));
    }

    @GetMapping("/order/{orderId}")
    @Operation(summary = "Get payment status by order ID")
    public ResponseEntity<Payment> getByOrderId(@PathVariable UUID orderId) {
        return ResponseEntity.ok(paymentService.getByOrderId(orderId));
    }
}
