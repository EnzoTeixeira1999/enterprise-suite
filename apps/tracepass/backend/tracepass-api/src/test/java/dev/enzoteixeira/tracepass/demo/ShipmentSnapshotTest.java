package dev.enzoteixeira.tracepass.demo;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

class ShipmentSnapshotTest {
    private final ObjectMapper json = new ObjectMapper();
    private final String snapshot = """
            {
              "batches": [{"id":"fabricacao","currentQuantity":10}],
              "shipments": [{
                "id":"envio",
                "code":"ENV-01",
                "batchId":"fabricacao",
                "quantity":8,
                "assignedAt":"2025-02-10T10:00:00Z",
                "stops":[
                  {"id":"origem","name":"Origem","lat":-23.55,"lng":-46.63},
                  {"id":"destino","name":"Destino","lat":-22.91,"lng":-43.20}
                ],
                "history":[{"at":"2025-02-10T10:00:00Z","label":"Registro do envio"}]
              }]
            }
            """;

    @Test
    void acceptsExistingAndRedesignedSnapshots() {
        assertDoesNotThrow(() -> ShipmentSnapshot.validate(json.readTree("{}")));
        assertDoesNotThrow(() -> ShipmentSnapshot.validate(json.readTree(snapshot)));
    }

    @Test
    void rejectsQuantityGreaterThanBatchBalance() {
        assertThrows(ResponseStatusException.class,
                () -> ShipmentSnapshot.validate(json.readTree(snapshot.replace("\"quantity\":8", "\"quantity\":11"))));
    }

    @Test
    void archivedUndispatchedShipmentReleasesInventoryButArchivedDispatchDoesNot() {
        String archived = snapshot.replace("\"quantity\":8", "\"quantity\":11,\"archivedAt\":\"2025-02-11T10:00:00Z\"");
        assertDoesNotThrow(() -> ShipmentSnapshot.validate(json.readTree(archived)));
        String dispatched = archived.replace("\"lng\":-46.63", "\"lng\":-46.63,\"confirmedAt\":\"2025-02-10T11:00:00Z\"");
        assertThrows(ResponseStatusException.class, () -> ShipmentSnapshot.validate(json.readTree(dispatched)));
    }

    @Test
    void rejectsArrivalWithoutDeparture() {
        String outOfOrder = snapshot.replace("\"lng\":-43.20", "\"lng\":-43.20,\"confirmedAt\":\"2025-02-10T12:00:00Z\"");
        assertThrows(ResponseStatusException.class, () -> ShipmentSnapshot.validate(json.readTree(outOfOrder)));
    }

    @Test
    void guidedShipmentsRequirePreparationAndArrival() {
        String pending = snapshot.replace("\"stops\":[", "\"workflow\":{},\"stops\":[");
        assertDoesNotThrow(() -> ShipmentSnapshot.validate(json.readTree(pending)));

        String bypassedPreparation = pending.replace("\"lng\":-46.63", "\"lng\":-46.63,\"confirmedAt\":\"2025-02-10T11:00:00Z\"");
        assertThrows(ResponseStatusException.class, () -> ShipmentSnapshot.validate(json.readTree(bypassedPreparation)));

        String bypassedArrival = pending.replace("\"workflow\":{}", "\"workflow\":{\"receivedAt\":\"2025-02-10T12:00:00Z\"}");
        assertThrows(ResponseStatusException.class, () -> ShipmentSnapshot.validate(json.readTree(bypassedArrival)));
    }
}
