package com.example.dostavka.notification.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.from:noreply@dostavka.local}")
    private String fromEmail;

    @Async("taskExecutor")
    public CompletableFuture<Void> sendOrderConfirmation(String toEmail, String orderId, String customerName) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject("Заказ #" + orderId + " подтверждён");
            message.setText("""
                Уважаемый(ая) %s!
                
                Ваш заказ #%s успешно создан и подтверждён.
                
                Статус заказа: ОЖИДАЕТ ОПЛАТЫ
                
                Спасибо за использование нашего сервиса доставки!
                
                С уважением,
                Команда Доставка
                """.formatted(customerName, orderId));

            mailSender.send(message);
            log.info("Order confirmation email sent to {} for order {}", toEmail, orderId);
            return CompletableFuture.completedFuture(null);
        } catch (Exception e) {
            log.error("Failed to send order confirmation email to {}: {}", toEmail, e.getMessage());
            return CompletableFuture.failedFuture(e);
        }
    }

    @Async("taskExecutor")
    public CompletableFuture<Void> sendPaymentSuccess(String toEmail, String orderId, String amount) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject("Оплата заказа #" + orderId + " прошла успешно");
            message.setText("""
                Уважаемый клиент!
                
                Оплата вашего заказа #%s на сумму %s ₽ прошла успешно.
                
                Ваш заказ передан в доставку. Курьер скоро свяжется с вами.
                
                Спасибо за заказ!
                
                С уважением,
                Команда Доставка
                """.formatted(orderId, amount));

            mailSender.send(message);
            log.info("Payment success email sent to {} for order {}", toEmail, orderId);
            return CompletableFuture.completedFuture(null);
        } catch (Exception e) {
            log.error("Failed to send payment success email to {}: {}", toEmail, e.getMessage());
            return CompletableFuture.failedFuture(e);
        }
    }

    @Async("taskExecutor")
    public CompletableFuture<Void> sendDeliveryAssigned(String toEmail, String orderId, String courierName) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject("Курьер назначен для заказа #" + orderId);
            message.setText("""
                Уважаемый клиент!
                
                Для вашего заказа #%s назначен курьер: %s.
                
                Курьер скоро будет у вас на адресе доставки.
                
                Вы можете отслеживать статус заказа в приложении.
                
                С уважением,
                Команда Доставка
                """.formatted(orderId, courierName));

            mailSender.send(message);
            log.info("Delivery assigned email sent to {} for order {}", toEmail, orderId);
            return CompletableFuture.completedFuture(null);
        } catch (Exception e) {
            log.error("Failed to send delivery assigned email to {}: {}", toEmail, e.getMessage());
            return CompletableFuture.failedFuture(e);
        }
    }

    @Async("taskExecutor")
    public CompletableFuture<Void> sendDeliveryCompleted(String toEmail, String orderId) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject("Заказ #" + orderId + " доставлен");
            message.setText("""
                Уважаемый клиент!
                
                Ваш заказ #%s успешно доставлен.
                
                Надеемся, вы остались довольны нашим сервисом!
                Ждём вас снова!
                
                С уважением,
                Команда Доставка
                """.formatted(orderId));

            mailSender.send(message);
            log.info("Delivery completed email sent to {} for order {}", toEmail, orderId);
            return CompletableFuture.completedFuture(null);
        } catch (Exception e) {
            log.error("Failed to send delivery completed email to {}: {}", toEmail, e.getMessage());
            return CompletableFuture.failedFuture(e);
        }
    }
}
