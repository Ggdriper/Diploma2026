package com.example.dostavka.payment.service;

import com.example.dostavka.payment.domain.Payment;
import com.example.dostavka.payment.repository.PaymentRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Модульные тесты платёжной логики (раздел 6.3 диплома).
 * Проверяется: создание pending-платежа, fallback при недоступности шлюза.
 */
@ExtendWith(MockitoExtension.class)
class PaymentServiceUnitTest {

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private KafkaTemplate<String, String> kafkaTemplate;

    @Mock
    private ObjectMapper objectMapper;

    @InjectMocks
    private PaymentService paymentService;

    @Test
    void createPendingPayment_savesRecordWithPendingStatus() {
        UUID orderId = UUID.randomUUID();
        BigDecimal amount = BigDecimal.valueOf(999);

        when(paymentRepository.findByOrderId(orderId)).thenReturn(Optional.empty());
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));

        paymentService.createPendingPayment(orderId, amount);

        verify(paymentRepository).save(argThat(p ->
                p.getOrderId().equals(orderId) &&
                p.getAmount().compareTo(amount) == 0 &&
                p.getStatus().equals("PENDING")
        ));
    }

    @Test
    void processPaymentFallback_returnsFailedPaymentAndSendsEvent() throws Exception {
        UUID orderId = UUID.randomUUID();
        BigDecimal amount = BigDecimal.valueOf(500);

        when(paymentRepository.findByOrderId(orderId)).thenReturn(Optional.empty());
        when(paymentRepository.save(any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        when(objectMapper.writeValueAsString(any())).thenReturn("{}");

        Payment result = paymentService.processPaymentFallback(orderId, amount, new RuntimeException("gateway down"));

        assertThat(result.getStatus()).isEqualTo("FAILED");
        assertThat(result.getTransactionId()).startsWith("FALLBACK-");
        verify(kafkaTemplate).send(eq("payment.failed"), eq(orderId.toString()), anyString());
    }

    @Test
    void getByOrderId_returnsCachedPayment() {
        UUID orderId = UUID.randomUUID();
        Payment payment = Payment.builder()
                .orderId(orderId)
                .amount(BigDecimal.valueOf(250))
                .status("COMPLETED")
                .build();

        when(paymentRepository.findByOrderId(orderId)).thenReturn(Optional.of(payment));

        Payment result = paymentService.getByOrderId(orderId);

        assertThat(result.getStatus()).isEqualTo("COMPLETED");
    }
}
