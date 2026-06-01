package com.example.dostavka.delivery.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.spy;

/**
 * Модульные тесты расчёта стоимости доставки (раздел 6.3 диплома).
 * Проверяется корректность формулы гаверсинуса на заданных координатах.
 */
class VladivostokDeliveryCostServiceTest {

    private VladivostokDeliveryCostService costService;

    @BeforeEach
    void setUp() {
        // Spy-объект на реальном экземпляре; geocodeAddress заменяем через doReturn
        costService = spy(new VladivostokDeliveryCostService(null, null));
    }

    @Test
    void haversine_samePoint_returnsZero() {
        double result = invokeHaversine(43.1155, 131.8855, 43.1155, 131.8855);
        assertThat(result).isEqualTo(0.0);
    }

    @Test
    void haversine_knownDistance_isApproximatelyCorrect() {
        // Центр Владивостока → Седанка (примерно 10.5 км по прямой)
        double distance = invokeHaversine(43.1155, 131.8855, 43.2100, 131.9550);
        assertThat(distance).isBetween(10.0, 12.0);
    }

    @Test
    void haversine_symmetricProperty() {
        double d1 = invokeHaversine(43.1155, 131.8855, 43.0900, 131.8600);
        double d2 = invokeHaversine(43.0900, 131.8600, 43.1155, 131.8855);
        assertThat(d1).isEqualTo(d2);
    }

    @Test
    void calculateCost_forCenterAddress_returnsBaseCostOrMore() {
        // "Светланская" отображается на центр → минимальная стоимость
        doReturn(new VladivostokDeliveryCostService.GeoPoint(43.1155, 131.8855))
                .when(costService).geocodeAddress("Светланская 1");

        BigDecimal cost = costService.calculateCost("Светланская 1");
        assertThat(cost).isGreaterThanOrEqualTo(BigDecimal.valueOf(150));
    }

    @Test
    void calculateCost_forDistantDistrict_returnsHigherCost() {
        // "Седанка" дальше от центра, чем "Светланская"
        doReturn(new VladivostokDeliveryCostService.GeoPoint(43.1155, 131.8855))
                .when(costService).geocodeAddress("Светланская 1");
        doReturn(new VladivostokDeliveryCostService.GeoPoint(43.2100, 131.9550))
                .when(costService).geocodeAddress("Седанка");

        BigDecimal centerCost = costService.calculateCost("Светланская 1");
        BigDecimal sedankaCost = costService.calculateCost("Седанка");
        assertThat(sedankaCost).isGreaterThan(centerCost);
    }

    @Test
    void getDeliveryInfo_containsAllFields() {
        doReturn(new VladivostokDeliveryCostService.GeoPoint(43.1198, 131.8934))
                .when(costService).geocodeAddress("Луговая 10");

        VladivostokDeliveryCostService.DeliveryInfo info = costService.getDeliveryInfo("Луговая 10");
        assertThat(info.cost()).isNotNull();
        assertThat(info.district()).isNotBlank();
        assertThat(info.estimatedMinutes()).isGreaterThan(0);
        assertThat(info.latitude()).isNotEqualTo(0.0);
        assertThat(info.longitude()).isNotEqualTo(0.0);
    }

    private double invokeHaversine(double lat1, double lon1, double lat2, double lon2) {
        try {
            var method = VladivostokDeliveryCostService.class.getDeclaredMethod("haversine", double.class, double.class, double.class, double.class);
            method.setAccessible(true);
            return (double) method.invoke(costService, lat1, lon1, lat2, lon2);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
