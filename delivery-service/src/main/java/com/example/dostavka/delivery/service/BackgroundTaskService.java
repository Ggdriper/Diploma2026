package com.example.dostavka.delivery.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Slf4j
@Service
@RequiredArgsConstructor
public class BackgroundTaskService {

    private final CacheManager cacheManager;

    @Scheduled(fixedRate = 3600000) // Каждый час
    public void cleanupExpiredCache() {
        try {
            log.info("Starting cache cleanup task");
            int clearedCount = 0;
            
            for (String cacheName : cacheManager.getCacheNames()) {
                Cache cache = cacheManager.getCache(cacheName);
                if (cache != null) {
                    cache.clear();
                    clearedCount++;
                    log.debug("Cleared cache: {}", cacheName);
                }
            }
            
            log.info("Cache cleanup completed. Cleared {} caches", clearedCount);
        } catch (Exception e) {
            log.error("Error during cache cleanup", e);
        }
    }

    @Scheduled(fixedRate = 300000) // Каждые 5 минут
    public void aggregateMetrics() {
        try {
            log.debug("Aggregating delivery service metrics");
            // Здесь можно собирать и агрегировать пользовательские метрики
            // Например: среднее время доставки, доля доступных курьеров и т.д.
            // Это заглушка для реальной логики агрегации метрик
        } catch (Exception e) {
            log.error("Error during metrics aggregation", e);
        }
    }
}
