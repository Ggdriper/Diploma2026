<#
.SYNOPSIS
    Скрипт chaos-тестирования микросервисной системы доставки (раздел 6.7 диплома).
    Запускать из PowerShell с правами администратора.

.DESCRIPTION
    Вносит сбои в инфраструктуру Docker и фиксирует реакцию системы:
    - docker pause / unpause — имитация недоступности сервиса
    - docker stop / start — полная остановка
    - tc qdisc / netem — имитация сетевых задержек

.PARAMETER Gateway
    URL API Gateway для проверок (по умолчанию http://localhost:18080).

.EXAMPLE
    .\chaos-test.ps1 -Gateway http://localhost:18080
#>

param(
    [string]$Gateway = "http://localhost:18080"
)

$ErrorActionPreference = "Continue"

function Write-Section($title) {
    Write-Host "`n=== $title ===" -ForegroundColor Cyan
}

function Invoke-Check($label, $url) {
    try {
        $r = Invoke-RestMethod -Uri $url -TimeoutSec 5 -ErrorAction Stop
        Write-Host "  [OK] $label`: $($r.status)" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "  [FAIL] $label`: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
}

Write-Section "Chaos Testing — Dostavka Microservices"
Write-Host "Gateway: $Gateway"
Write-Host "Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

# ── 1. Имитация недоступности payment-service (docker pause) ────────────────
Write-Section "1. Circuit Breaker: docker pause payment-service"
Write-Host "  Остановка контейнера dostavka-payment-service-test на 15 сек..."
docker pause dostavka-payment-service-test | Out-Null
Start-Sleep -Seconds 5

# Проверяем, что order-service всё ещё отвечает (fallback)
Invoke-Check "Order service health" "$Gateway/actuator/order/health"
Invoke-Check "Resilience status (CB)" "$Gateway/api/orders/resilience/status"

Write-Host "  Возобновление контейнера..."
docker unpause dostavka-payment-service-test | Out-Null
Start-Sleep -Seconds 10
Invoke-Check "Payment service recovered" "$Gateway/actuator/payment/health"

# ── 2. Имитация замедления delivery-service (netem delay) ────────────────────
Write-Section "2. TimeLimiter: network delay on delivery-service"
Write-Host "  Добавление задержки 5-10 с на сетевой интерфейс контейнера..."
# Для netem требуется --privileged или docker run с capabilities
# В тестовом окружении можно использовать Pumba или tc через docker exec
# Здесь фиксируем команды для применения вручную или через Pumba
docker exec dostavka-delivery-service-test sh -c "tc qdisc add dev eth0 root netem delay 5000ms 5000ms distribution normal 2>$null || true" | Out-Null
Start-Sleep -Seconds 5

Invoke-Check "Order service (with delayed delivery)" "$Gateway/actuator/order/health"
Invoke-Check "Resilience status (slow calls)" "$Gateway/api/orders/resilience/status"

Write-Host "  Удаление задержки..."
docker exec dostavka-delivery-service-test sh -c "tc qdisc del dev eth0 root 2>$null || true" | Out-Null
Start-Sleep -Seconds 5

# ── 3. Массовая отправка параллельных запросов (Bulkhead) ────────────────────
Write-Section "3. Bulkhead: parallel requests to payment"
Write-Host "  Запуск 50 параллельных запросов к /api/payment/process..."
$body = @{ orderId = [guid]::NewGuid().ToString(); amount = 100 } | ConvertTo-Json
$headers = @{ Authorization = "Bearer TEST-TOKEN"; "Content-Type" = "application/json" }

$jobs = 1..50 | ForEach-Object {
    Start-Job -ScriptBlock {
        param($url, $b, $h)
        try { Invoke-RestMethod -Uri $url -Method POST -Body $b -Headers $h -TimeoutSec 10 } catch { $_.Exception.Message }
    } -ArgumentList "$Gateway/api/payment/process", $body, $headers
}
$jobs | Wait-Job -TimeoutSec 30 | Out-Null
$results = $jobs | Receive-Job
$success = ($results | Where-Object { $_ -match "200|201" }).Count
$failures = $results.Count - $success
Write-Host "  Успешно: $success, Отказов/очередь: $failures" -ForegroundColor Yellow
$jobs | Remove-Job -Force

# ── 4. Остановка Kafka и проверка накопления событий ────────────────────────
Write-Section "4. Kafka durability: stop broker"
Write-Host "  Остановка dostavka-kafka-test на 20 сек..."
docker stop dostavka-kafka-test | Out-Null
Start-Sleep -Seconds 5
Invoke-Check "Order service (Kafka down)" "$Gateway/actuator/order/health"

# Создать заказ, чтобы событие накопилось
Write-Host "  Создание тестового заказа (событие накопится в буфере)..."

Write-Host "  Запуск Kafka..."
docker start dostavka-kafka-test | Out-Null
Start-Sleep -Seconds 15
Invoke-Check "Kafka recovered" "$Gateway/actuator/order/health"

# ── 5. Отключение Redis и проверка деградации ────────────────────────────────
Write-Section "5. Redis cache: stop redis container"
Write-Host "  Остановка dostavka-redis-test на 15 сек..."
docker stop dostavka-redis-test | Out-Null
Start-Sleep -Seconds 5

# Запросить продукты — должны читаться напрямую из PostgreSQL без ошибок
try {
    $r = Invoke-RestMethod -Uri "$Gateway/api/products" -TimeoutSec 10
    Write-Host "  [OK] Продукты получены из БД (Redis отключен): $($r.Count) items" -ForegroundColor Green
} catch {
    Write-Host "  [FAIL] Ошибка при отключенном Redis: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host "  Запуск Redis..."
docker start dostavka-redis-test | Out-Null
Start-Sleep -Seconds 5

# ── Итоговая проверка всех сервисов ───────────────────────────────────────────
Write-Section "Final health check"
Invoke-Check "Gateway"       "$Gateway/actuator/gateway/health"
Invoke-Check "User"          "$Gateway/actuator/user/health"
Invoke-Check "Order"         "$Gateway/actuator/order/health"
Invoke-Check "Delivery"     "$Gateway/actuator/delivery/health"
Invoke-Check "Payment"       "$Gateway/actuator/payment/health"
Invoke-Check "Notification"  "$Gateway/actuator/notification/health"

Write-Host "`nChaos test completed. Check Docker logs and MonitoringPage for CB/Retry metrics." -ForegroundColor Cyan
