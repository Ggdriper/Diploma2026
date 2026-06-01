pluginManagement {
    plugins {
        kotlin("jvm") version "2.2.0"
    }
}
rootProject.name = "dostavka"

include("user-service")
include("api-gateway")
include("order-service")
include("payment-service")
include("delivery-service")
include("notification-service")
