import { locale, t } from "../../i18n";
import { shipmentProgress, statusOf, type Shipment } from "../model";

export const movementStages = [t("Planejamento"), t("Separação"), t("Embalagem"), t("Expedição"), t("Transporte"), t("Recebimento")] as const;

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
  ["all", t("Todos")], ["active", t("Em andamento")], ["done", t("Concluídas")],
  ["incident", t("Com ocorrências")], ["stops", t("Com paradas confirmadas")], ["waiting", t("Não enviados")], ["transit", t("Em trânsito")],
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
  return text.toLocaleLowerCase(locale).normalize("NFD").replace(/\p{Diacritic}/gu, "");
}
