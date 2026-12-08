import { shipmentProgress, statusOf, type Shipment } from "../model";

export const movementStages = ["Planejamento", "Separação", "Embalagem", "Expedição", "Transporte", "Recebimento"] as const;

export function movementStagesFor(shipment: Shipment) {
  const { current, times, legacy } = shipmentProgress(shipment);
  return movementStages.map((label, index) => ({
    label, at: times[index],
    state: index < current ? "done" : index === current ? "current" : "pending",
    historical: legacy && index < current && !times[index],
  }));
}

export function movementIncidentCount(shipment: Shipment) {
  return shipment.history.filter((event) => event.label.startsWith("Ocorrência · ")).length;
}

export function confirmedStops(shipment: Shipment) {
  return shipment.stops.slice(1, -1).filter((stop) => stop.confirmedAt).length;
}

export const movementFilters = [
  ["all", "Todos"], ["active", "Em andamento"], ["done", "Concluídas"],
  ["incident", "Com ocorrências"], ["stops", "Com paradas confirmadas"], ["waiting", "Não enviados"], ["transit", "Em trânsito"],
] as const;

export type MovementFilter = typeof movementFilters[number][0];

export function matchesMovementFilter(shipment: Shipment, filter: MovementFilter) {
  const status = statusOf(shipment).color;
  switch (filter) {
    case "active": return status !== "green";
    case "done": return status === "green";
    case "incident": return movementIncidentCount(shipment) > 0;
    case "stops": return confirmedStops(shipment) > 0;
    case "waiting": return status === "red";
    case "transit": return status === "yellow";
    default: return true;
  }
}

export function movementSearchKey(text: string) {
  return text.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
}
