package dev.enzoteixeira.tracepass.demo;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;

final class ShipmentSnapshot {
    private ShipmentSnapshot() {}

    static void validate(JsonNode workspace) {
        JsonNode shipments = workspace.path("shipments");
        if (shipments.isMissingNode()) return;
        require(shipments.isArray(), "A lista de envios é inválida.");
        Map<String, JsonNode> batches = new HashMap<>();
        workspace.path("batches").forEach(batch -> batches.put(batch.path("id").asText(), batch));
        Map<String, BigDecimal> allocated = new HashMap<>();
        var ids = new HashSet<String>();
        var codes = new HashSet<String>();
        for (JsonNode shipment : shipments) {
            String id = requiredText(shipment, "id");
            String code = requiredText(shipment, "code");
            String batchId = requiredText(shipment, "batchId");
            require(ids.add(id) && codes.add(code.toLowerCase(Locale.ROOT)), "Código ou ID de envio duplicado.");
            JsonNode batch = batches.get(batchId);
            require(batch != null, "O lote de fabricação do envio não existe.");
            JsonNode quantity = shipment.path("quantity");
            require(quantity.isNumber() && quantity.decimalValue().signum() > 0, "A quantidade de envio é inválida.");
            BigDecimal total = archivedBeforeDispatch(shipment) ? allocated.getOrDefault(batchId, BigDecimal.ZERO)
                    : allocated.merge(batchId, quantity.decimalValue(), BigDecimal::add);
            JsonNode available = batch.path("currentQuantity");
            if (available.isNull() || available.isMissingNode()) available = batch.path("initialQuantity");
            require(available.isNumber() && total.compareTo(available.decimalValue()) <= 0, "Os envios excedem o saldo do lote de fabricação.");
            validateJourney(shipment);
        }
    }

    private static boolean archivedBeforeDispatch(JsonNode shipment) {
        if (shipment.path("archivedAt").isMissingNode()) return false;
        instant(requiredText(shipment, "archivedAt"));
        return shipment.path("stops").path(0).path("confirmedAt").isMissingNode();
    }

    private static void validateJourney(JsonNode shipment) {
        Instant previous = instant(requiredText(shipment, "assignedAt"));
        JsonNode stops = shipment.path("stops");
        require(stops.isArray() && stops.size() >= 2, "Informe a origem e o destino.");
        var ids = new HashSet<String>();
        boolean pending = false;
        Instant now = Instant.now();
        for (JsonNode stop : stops) {
            require(ids.add(requiredText(stop, "id")), "Há paradas duplicadas.");
            requiredText(stop, "name");
            coordinate(stop.path("lat"), 90);
            coordinate(stop.path("lng"), 180);
            JsonNode confirmation = stop.path("confirmedAt");
            if (confirmation.isMissingNode()) {
                pending = true;
                continue;
            }
            Instant time = instant(requiredText(stop, "confirmedAt"));
            require(!pending && !time.isBefore(previous) && !time.isAfter(now), "Confirme as paradas na ordem e no horário da operação.");
            previous = time;
        }
        validateWorkflow(shipment.path("workflow"), stops, instant(requiredText(shipment, "assignedAt")), now);
        JsonNode history = shipment.path("history");
        require(history.isArray(), "O histórico do envio é inválido.");
        for (JsonNode event : history) {
            instant(requiredText(event, "at"));
            requiredText(event, "label");
        }
    }

    private static void validateWorkflow(JsonNode workflow, JsonNode stops, Instant assigned, Instant now) {
        if (workflow.isMissingNode()) return;
        require(workflow.isObject(), "As etapas da operação são inválidas.");
        Instant picked = optionalInstant(workflow, "pickedAt");
        Instant packed = optionalInstant(workflow, "packedAt");
        Instant departure = optionalInstant(stops.get(0), "confirmedAt");
        Instant arrival = optionalInstant(stops.get(stops.size() - 1), "confirmedAt");
        Instant received = optionalInstant(workflow, "receivedAt");
        require(follows(assigned, picked, now) && follows(picked, packed, now)
                && follows(packed, departure, now), "Confirme separação, embalagem e expedição nessa ordem.");
        require(follows(arrival, received, now), "Confirme o recebimento após a chegada ao destino.");
    }

    private static Instant optionalInstant(JsonNode node, String field) {
        return node.path(field).isMissingNode() ? null : instant(requiredText(node, field));
    }

    private static boolean follows(Instant previous, Instant current, Instant now) {
        return current == null || (previous != null && !current.isBefore(previous) && !current.isAfter(now));
    }

    private static void coordinate(JsonNode value, int limit) {
        require(value.isNumber() && Math.abs(value.asDouble()) <= limit, "As coordenadas da parada são inválidas.");
    }

    private static String requiredText(JsonNode node, String key) {
        JsonNode value = node.path(key);
        require(value.isString() && !value.asText().isBlank(), "Campo obrigatório no envio: " + key);
        return value.asText().strip();
    }

    private static Instant instant(String value) {
        try {
            return Instant.parse(value);
        } catch (DateTimeParseException error) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data inválida no envio.");
        }
    }

    private static void require(boolean condition, String message) {
        if (!condition) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
