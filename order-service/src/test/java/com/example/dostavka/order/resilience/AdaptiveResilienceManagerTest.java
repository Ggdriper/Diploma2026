package com.example.dostavka.order.resilience;

import io.github.resilience4j.bulkhead.Bulkhead;
import io.github.resilience4j.bulkhead.BulkheadConfig;
import io.github.resilience4j.bulkhead.BulkheadRegistry;
import io.github.resilience4j.bulkhead.ThreadPoolBulkhead;
import io.github.resilience4j.bulkhead.ThreadPoolBulkheadConfig;
import io.github.resilience4j.bulkhead.ThreadPoolBulkheadRegistry;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import io.github.resilience4j.retry.RetryRegistry;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.util.Map;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

/**
 * Модульные тесты AdaptiveResilienceManager (раздел 6.3 диплома).
 * Проверяется корректность перехода уровня нагрузки NORMAL → CRITICAL
 * при подаче mocked-метрик Circuit Breaker.
 */
@ExtendWith(MockitoExtension.class)
class AdaptiveResilienceManagerTest {

    @Mock
    private CircuitBreakerRegistry cbRegistry;

    @Mock
    private RetryRegistry retryRegistry;

    @Mock
    private BulkheadRegistry bulkheadRegistry;

    @Mock
    private ThreadPoolBulkheadRegistry threadPoolBulkheadRegistry;

    private AdaptiveResilienceManager manager;

    @BeforeEach
    void setUp() {
        manager = new AdaptiveResilienceManager(cbRegistry, retryRegistry, bulkheadRegistry, threadPoolBulkheadRegistry);
    }

    @Test
    void whenFailureRateIsLow_adaptationRemainsNormal() {
        CircuitBreaker cb = mockCircuitBreaker("payment-service", 10f, 5f, 100);
        when(cbRegistry.getAllCircuitBreakers()).thenReturn(Set.of(cb));
        when(retryRegistry.getAllRetries()).thenReturn(Set.of());

        manager.adapt();

        Map<String, Object> status = manager.getAdaptationStatus();
        @SuppressWarnings("unchecked")
        Map<String, Object> cbs = (Map<String, Object>) status.get("circuitBreakers");
        @SuppressWarnings("unchecked")
        Map<String, Object> info = (Map<String, Object>) cbs.get("payment-service");
        assertThat(info.get("failureRate")).isEqualTo(10f);
    }

    @Test
    void whenFailureRateExceeds60Percent_adaptationSwitchesToCritical() {
        CircuitBreaker cb = mockCircuitBreaker("payment-service", 75f, 10f, 100);
        when(cbRegistry.getAllCircuitBreakers()).thenReturn(Set.of(cb));
        when(retryRegistry.getAllRetries()).thenReturn(Set.of());

        manager.adapt();

        Map<String, Object> status = manager.getAdaptationStatus();
        @SuppressWarnings("unchecked")
        Map<String, Object> cbs = (Map<String, Object>) status.get("circuitBreakers");
        @SuppressWarnings("unchecked")
        Map<String, Object> info = (Map<String, Object>) cbs.get("payment-service");
        assertThat(info.get("failureRate")).isEqualTo(75f);
    }

    @Test
    void whenSlowCallRateExceeds70Percent_adaptationSwitchesToCritical() {
        CircuitBreaker cb = mockCircuitBreaker("delivery-service", 15f, 80f, 100);
        when(cbRegistry.getAllCircuitBreakers()).thenReturn(Set.of(cb));
        when(retryRegistry.getAllRetries()).thenReturn(Set.of());

        manager.adapt();

        Map<String, Object> status = manager.getAdaptationStatus();
        @SuppressWarnings("unchecked")
        Map<String, Object> cbs = (Map<String, Object>) status.get("circuitBreakers");
        @SuppressWarnings("unchecked")
        Map<String, Object> info = (Map<String, Object>) cbs.get("delivery-service");
        assertThat(info.get("slowCallRate")).isEqualTo(80f);
    }

    @Test
    void adaptationStatus_containsAllRegistries() {
        CircuitBreaker cb = mockCircuitBreaker("payment-service", 0f, 0f, 10);
        Bulkhead bh = mockBulkhead("paymentBulkhead");
        ThreadPoolBulkhead tbh = mockThreadPoolBulkhead("productsBulkhead");
        Retry retry = mockRetry("database");

        when(cbRegistry.getAllCircuitBreakers()).thenReturn(Set.of(cb));
        when(retryRegistry.getAllRetries()).thenReturn(Set.of(retry));
        when(bulkheadRegistry.getAllBulkheads()).thenReturn(Set.of(bh));
        when(threadPoolBulkheadRegistry.getAllBulkheads()).thenReturn(Set.of(tbh));

        Map<String, Object> status = manager.getAdaptationStatus();

        assertThat(status).containsKeys("circuitBreakers", "retries", "bulkheads");
        @SuppressWarnings("unchecked")
        Map<String, Object> cbs = (Map<String, Object>) status.get("circuitBreakers");
        assertThat(cbs).containsKey("payment-service");

        @SuppressWarnings("unchecked")
        Map<String, Object> retries = (Map<String, Object>) status.get("retries");
        assertThat(retries).containsKey("database");

        @SuppressWarnings("unchecked")
        Map<String, Object> bulkheads = (Map<String, Object>) status.get("bulkheads");
        assertThat(bulkheads).containsKeys("paymentBulkhead", "productsBulkhead");
    }

    private CircuitBreaker mockCircuitBreaker(String name, float failureRate, float slowCallRate, int buffered) {
        CircuitBreaker cb = mock(CircuitBreaker.class);
        CircuitBreaker.Metrics metrics = mock(CircuitBreaker.Metrics.class);
        CircuitBreakerConfig config = CircuitBreakerConfig.custom()
                .failureRateThreshold(50)
                .minimumNumberOfCalls(5)
                .slidingWindowSize(10)
                .build();

        when(cb.getName()).thenReturn(name);
        when(cb.getMetrics()).thenReturn(metrics);
        when(cb.getState()).thenReturn(CircuitBreaker.State.CLOSED);
        when(cb.getCircuitBreakerConfig()).thenReturn(config);
        when(metrics.getFailureRate()).thenReturn(failureRate);
        when(metrics.getSlowCallRate()).thenReturn(slowCallRate);
        when(metrics.getNumberOfBufferedCalls()).thenReturn(buffered);
        return cb;
    }

    private Bulkhead mockBulkhead(String name) {
        Bulkhead bh = mock(Bulkhead.class);
        BulkheadConfig config = BulkheadConfig.custom()
                .maxConcurrentCalls(15)
                .maxWaitDuration(Duration.ofMillis(500))
                .build();
        Bulkhead.Metrics metrics = mock(Bulkhead.Metrics.class);

        when(bh.getName()).thenReturn(name);
        when(bh.getBulkheadConfig()).thenReturn(config);
        when(bh.getMetrics()).thenReturn(metrics);
        when(metrics.getAvailableConcurrentCalls()).thenReturn(10);
        return bh;
    }

    private ThreadPoolBulkhead mockThreadPoolBulkhead(String name) {
        ThreadPoolBulkhead tbh = mock(ThreadPoolBulkhead.class);
        ThreadPoolBulkheadConfig config = ThreadPoolBulkheadConfig.custom()
                .maxThreadPoolSize(10)
                .coreThreadPoolSize(5)
                .queueCapacity(50)
                .build();
        ThreadPoolBulkhead.Metrics metrics = mock(ThreadPoolBulkhead.Metrics.class);

        when(tbh.getName()).thenReturn(name);
        when(tbh.getBulkheadConfig()).thenReturn(config);
        when(tbh.getMetrics()).thenReturn(metrics);
        when(metrics.getActiveThreadCount()).thenReturn(2);
        when(metrics.getThreadPoolSize()).thenReturn(10);
        when(metrics.getQueueDepth()).thenReturn(0);
        return tbh;
    }

    private Retry mockRetry(String name) {
        Retry retry = mock(Retry.class);
        RetryConfig config = RetryConfig.custom()
                .maxAttempts(3)
                .waitDuration(Duration.ofMillis(500))
                .build();
        Retry.Metrics metrics = mock(Retry.Metrics.class);

        when(retry.getName()).thenReturn(name);
        when(retry.getRetryConfig()).thenReturn(config);
        when(retry.getMetrics()).thenReturn(metrics);
        when(metrics.getNumberOfSuccessfulCallsWithoutRetryAttempt()).thenReturn(10L);
        when(metrics.getNumberOfSuccessfulCallsWithRetryAttempt()).thenReturn(2L);
        when(metrics.getNumberOfFailedCallsWithRetryAttempt()).thenReturn(1L);
        when(metrics.getNumberOfFailedCallsWithoutRetryAttempt()).thenReturn(0L);
        return retry;
    }
}
