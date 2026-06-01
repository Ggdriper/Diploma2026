package com.example.dostavka.order.resilience;

import io.github.resilience4j.bulkhead.Bulkhead;
import io.github.resilience4j.bulkhead.BulkheadRegistry;
import io.github.resilience4j.bulkhead.ThreadPoolBulkhead;
import io.github.resilience4j.bulkhead.ThreadPoolBulkheadRegistry;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerConfig;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryConfig;
import io.github.resilience4j.retry.RetryRegistry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Адаптивный механизм отказоустойчивости.
 * <p>
 * Каждые 30 секунд анализирует метрики Circuit Breaker и Retry,
 * затем автоматически пересматривает параметры:
 * - failureRateThreshold
 * - waitDurationInOpenState
 * - minimumNumberOfCalls
 * - максимальное число попыток Retry и задержку между ними
 *
 * Три уровня нагрузки:
 *  CRITICAL (failureRate > 60%) — жёсткое ограничение, быстрое открытие CB
 *  ELEVATED (40-60%)            — умеренная защита
 *  NORMAL   (< 40%)             — расслабленные пороги
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdaptiveResilienceManager {

    private final CircuitBreakerRegistry cbRegistry;
    private final RetryRegistry retryRegistry;
    private final BulkheadRegistry bulkheadRegistry;
    private final ThreadPoolBulkheadRegistry threadPoolBulkheadRegistry;

    private final Map<String, Long> lastAdaptation = new ConcurrentHashMap<>();
    private static final long COOLDOWN_MS = 60_000;

    @jakarta.annotation.PostConstruct
    public void init() {
        log.info("Warm-up Resilience4j registries to expose metrics immediately");
        cbRegistry.circuitBreaker("delivery-service");
        cbRegistry.circuitBreaker("payment-service");

        retryRegistry.retry("database");
        retryRegistry.retry("delivery-service");
        retryRegistry.retry("payment-service");

        bulkheadRegistry.bulkhead("deliveryBulkhead");
        bulkheadRegistry.bulkhead("paymentBulkhead");
        threadPoolBulkheadRegistry.bulkhead("productsBulkhead");
    }

    @Scheduled(fixedDelay = 30_000)
    public void adapt() {
        log.debug("AdaptiveResilienceManager: starting adaptation cycle");
        cbRegistry.getAllCircuitBreakers().forEach(this::adaptCircuitBreaker);
        retryRegistry.getAllRetries().forEach(this::adaptRetry);
    }

    private void adaptCircuitBreaker(CircuitBreaker cb) {
        CircuitBreaker.Metrics m = cb.getMetrics();
        float failureRate  = m.getFailureRate();
        float slowCallRate = m.getSlowCallRate();
        int   buffered     = m.getNumberOfBufferedCalls();

        if (buffered < 3) return; // не хватает данных

        String name = cb.getName();
        long now = System.currentTimeMillis();
        if (now - lastAdaptation.getOrDefault(name, 0L) < COOLDOWN_MS) return;

        AdaptationLevel level = resolveLevel(failureRate, slowCallRate);
        CircuitBreakerConfig current = cb.getCircuitBreakerConfig();
        CircuitBreakerConfig newConfig = buildCbConfig(level, current);

        if (!configEquals(current, newConfig)) {
            try {
                java.lang.reflect.Method mUpdate = cb.getClass().getMethod("updateConfig", CircuitBreakerConfig.class);
                mUpdate.invoke(cb, newConfig);
            } catch (Exception e) {
                log.warn("updateConfig not direct, using registry replacement for CB {}", name);
                cbRegistry.remove(name);
                cbRegistry.circuitBreaker(name, newConfig);
            }
            lastAdaptation.put(name, now);
            log.info("CB [{}] adapted → level={}, failureThreshold={}%, minCalls={}",
                    name, level,
                    (int) newConfig.getFailureRateThreshold(),
                    newConfig.getMinimumNumberOfCalls());
        }
    }

    private void adaptRetry(Retry retry) {
        Retry.Metrics m = retry.getMetrics();
        long failed     = m.getNumberOfFailedCallsWithRetryAttempt();
        long total      = m.getNumberOfSuccessfulCallsWithoutRetryAttempt()
                        + m.getNumberOfSuccessfulCallsWithRetryAttempt()
                        + failed;
        if (total < 5) return;

        double failRatio = total > 0 ? (double) failed / total : 0;
        String name = retry.getName();
        long now = System.currentTimeMillis();
        if (now - lastAdaptation.getOrDefault(name + "_retry", 0L) < COOLDOWN_MS) return;

        RetryConfig newConfig;
        if (failRatio > 0.5) {
            newConfig = RetryConfig.custom()
                    .maxAttempts(5)
                    .waitDuration(Duration.ofMillis(2000))
                    .build();
            log.info("Retry [{}] adapted → CRITICAL: maxAttempts=5, wait=2000ms", name);
        } else if (failRatio > 0.25) {
            newConfig = RetryConfig.custom()
                    .maxAttempts(3)
                    .waitDuration(Duration.ofMillis(1000))
                    .build();
            log.info("Retry [{}] adapted → ELEVATED: maxAttempts=3, wait=1000ms", name);
        } else {
            newConfig = RetryConfig.custom()
                    .maxAttempts(2)
                    .waitDuration(Duration.ofMillis(500))
                    .build();
            log.info("Retry [{}] adapted → NORMAL: maxAttempts=2, wait=500ms", name);
        }

        try {
            java.lang.reflect.Method mUpdate = retry.getClass().getMethod("updateConfig", RetryConfig.class);
            mUpdate.invoke(retry, newConfig);
        } catch (Exception e) {
            log.warn("updateConfig not direct, using registry replacement for Retry {}", name);
            retryRegistry.remove(name);
            retryRegistry.retry(name, newConfig);
        }
        lastAdaptation.put(name + "_retry", now);
    }

    private AdaptationLevel resolveLevel(float failureRate, float slowCallRate) {
        if (failureRate > 60 || slowCallRate > 70) return AdaptationLevel.CRITICAL;
        if (failureRate > 40 || slowCallRate > 50) return AdaptationLevel.ELEVATED;
        return AdaptationLevel.NORMAL;
    }

    private CircuitBreakerConfig buildCbConfig(AdaptationLevel level, CircuitBreakerConfig base) {
        return switch (level) {
            case CRITICAL -> CircuitBreakerConfig.custom()
                    .failureRateThreshold(30)
                    .slowCallRateThreshold(60)
                    .slowCallDurationThreshold(Duration.ofSeconds(2))
                    .waitDurationInOpenState(Duration.ofSeconds(60))
                    .minimumNumberOfCalls(5)
                    .slidingWindowSize(10)
                    .permittedNumberOfCallsInHalfOpenState(2)
                    .build();
            case ELEVATED -> CircuitBreakerConfig.custom()
                    .failureRateThreshold(45)
                    .slowCallRateThreshold(70)
                    .slowCallDurationThreshold(Duration.ofSeconds(2))
                    .waitDurationInOpenState(Duration.ofSeconds(30))
                    .minimumNumberOfCalls(10)
                    .slidingWindowSize(15)
                    .permittedNumberOfCallsInHalfOpenState(3)
                    .build();
            case NORMAL -> CircuitBreakerConfig.custom()
                    .failureRateThreshold(60)
                    .slowCallRateThreshold(80)
                    .slowCallDurationThreshold(Duration.ofSeconds(3))
                    .waitDurationInOpenState(Duration.ofSeconds(15))
                    .minimumNumberOfCalls(15)
                    .slidingWindowSize(20)
                    .permittedNumberOfCallsInHalfOpenState(5)
                    .build();
        };
    }

    private boolean configEquals(CircuitBreakerConfig a, CircuitBreakerConfig b) {
        return (int) a.getFailureRateThreshold() == (int) b.getFailureRateThreshold()
                && a.getMinimumNumberOfCalls() == b.getMinimumNumberOfCalls();
    }

    public Map<String, Object> getAdaptationStatus() {
        Map<String, Object> status = new HashMap<>();

        try {
            // 1. Автоматические выключатели (Circuit Breakers)
            Map<String, Object> cbs = new HashMap<>();
            cbRegistry.getAllCircuitBreakers().forEach(cb -> {
                try {
                    CircuitBreaker.Metrics m = cb.getMetrics();
                    Map<String, Object> info = new HashMap<>();
                    info.put("state", cb.getState().name());
                    info.put("failureRate", Math.max(m.getFailureRate(), 0f));
                    info.put("slowCallRate", Math.max(m.getSlowCallRate(), 0f));
                    info.put("buffered", m.getNumberOfBufferedCalls());
                    info.put("threshold", (int) cb.getCircuitBreakerConfig().getFailureRateThreshold());
                    cbs.put(cb.getName(), info);
                } catch (Exception e) {
                    log.warn("Failed to read CB metrics for {}: {}", cb.getName(), e.getMessage());
                }
            });
            status.put("circuitBreakers", cbs);

            // 2. Повторные попытки (Retries)
            Map<String, Object> retries = new HashMap<>();
            retryRegistry.getAllRetries().forEach(r -> {
                try {
                    Retry.Metrics m = r.getMetrics();
                    Map<String, Object> info = new HashMap<>();
                    info.put("maxAttempts", r.getRetryConfig().getMaxAttempts());
                    try {
                        info.put("waitDurationMs", r.getRetryConfig().getIntervalFunction().apply(1));
                    } catch (Exception e) {
                        info.put("waitDurationMs", 0);
                    }
                    info.put("successfulWithoutRetry", m.getNumberOfSuccessfulCallsWithoutRetryAttempt());
                    info.put("successfulWithRetry", m.getNumberOfSuccessfulCallsWithRetryAttempt());
                    info.put("failedWithRetry", m.getNumberOfFailedCallsWithRetryAttempt());
                    info.put("failedWithoutRetry", m.getNumberOfFailedCallsWithoutRetryAttempt());
                    retries.put(r.getName(), info);
                } catch (Exception e) {
                    log.warn("Failed to read Retry metrics for {}: {}", r.getName(), e.getMessage());
                }
            });
            status.put("retries", retries);

            // 3. Ограничители (Bulkheads)
            Map<String, Object> bulkheads = new HashMap<>();
            bulkheadRegistry.getAllBulkheads().forEach(b -> {
                try {
                    Bulkhead.Metrics m = b.getMetrics();
                    Map<String, Object> info = new HashMap<>();
                    info.put("type", "SEMAPHORE");
                    info.put("active", b.getBulkheadConfig().getMaxConcurrentCalls() - m.getAvailableConcurrentCalls());
                    info.put("size", b.getBulkheadConfig().getMaxConcurrentCalls());
                    info.put("waiting", 0);
                    info.put("maxWaitMs", b.getBulkheadConfig().getMaxWaitDuration().toMillis());
                    bulkheads.put(b.getName(), info);
                } catch (Exception e) {
                    log.warn("Failed to read Bulkhead metrics for {}: {}", b.getName(), e.getMessage());
                }
            });
            threadPoolBulkheadRegistry.getAllBulkheads().forEach(tb -> {
                try {
                    ThreadPoolBulkhead.Metrics m = tb.getMetrics();
                    Map<String, Object> info = new HashMap<>();
                    info.put("type", "THREADPOOL");
                    info.put("active", m.getActiveThreadCount());
                    info.put("size", m.getThreadPoolSize());
                    info.put("waiting", m.getQueueDepth());
                    info.put("maxWaitMs", tb.getBulkheadConfig().getQueueCapacity());
                    bulkheads.put(tb.getName(), info);
                } catch (Exception e) {
                    log.warn("Failed to read ThreadPoolBulkhead metrics for {}: {}", tb.getName(), e.getMessage());
                }
            });
            status.put("bulkheads", bulkheads);
        } catch (Exception e) {
            log.error("Failed to build adaptation status", e);
        }

        return status;
    }

    private enum AdaptationLevel { NORMAL, ELEVATED, CRITICAL }
}
