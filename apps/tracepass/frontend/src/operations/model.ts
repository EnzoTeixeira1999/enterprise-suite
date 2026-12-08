import { locale, t } from "../i18n";
import type { Workspace } from "../services/demoWorkspace";

export type Stop = { id: string; name: string; lat: number; lng: number; confirmedAt?: string; kind?: "transfer" | "customs" | "delivery" };
export type Shipment = {
  id: string;
  batchId: string;
  code: string;
  quantity: number;
  assignedAt: string;
  archivedAt?: string;
  stops: Stop[];
  workflow?: { pickedAt?: string; packedAt?: string; receivedAt?: string };
  history: { at: string; label: string }[];
};

export type CatalogRow = Workspace["products"][number];

export const activeRows = (rows: CatalogRow[]) => rows.filter((row) => !row.archivedAt && row.status !== "INACTIVE");
export const visibleShipments = (workspace?: Workspace) => (workspace?.shipments ?? []).filter((shipment) => !shipment.archivedAt);
export const valueOf = (value: unknown) => typeof value === "string" ? value : "";
export const titleOf = (row: CatalogRow | undefined) => t(valueOf(row?.tradeName || row?.name || row?.legalName));
export const dateTime = (value: string) => new Date(value).toLocaleString(locale, { dateStyle: "short", timeStyle: "short" });
export function calendarDate(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale, {
    year: "numeric", month: "2-digit", day: "2-digit", timeZone: "UTC",
  }) : undefined;
}
export function dateInput(value = new Date().toISOString()) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function statusOf(shipment: Shipment) {
  if (!shipment.stops[0]?.confirmedAt) return { color: "red", name: t("Não enviado") };
  if (shipment.workflow ? shipment.workflow.receivedAt : shipment.stops.at(-1)?.confirmedAt) return { color: "green", name: t("Concluído") };
  return { color: "yellow", name: t("Em trânsito") };
}

export function batchBalance(batch: CatalogRow, shipments: Shipment[], exceptId?: string) {
  let reserved = 0;
  let dispatched = 0;
  for (const item of shipments) {
    if (item.batchId !== batch.id || item.id === exceptId) continue;
    if (item.stops[0]?.confirmedAt) dispatched += item.quantity;
    else if (!item.archivedAt) reserved += item.quantity;
  }
  const available = Number(batch.currentQuantity ?? batch.initialQuantity) - reserved - dispatched;
  return { available: Math.round(available * 1000) / 1000, reserved, dispatched };
}

export function shipmentProgress(shipment: Shipment) {
  const departed = shipment.stops[0]?.confirmedAt;
  const arrival = shipment.stops.at(-1)?.confirmedAt;
  const legacy = !shipment.workflow && !!departed;
  const picked = shipment.workflow?.pickedAt;
  const packed = shipment.workflow?.packedAt;
  const received = legacy ? arrival : shipment.workflow?.receivedAt;
  const current = received ? 6 : arrival ? 5 : departed ? 4 : packed ? 3 : picked ? 2 : 1;
  const pendingIndex = shipment.stops.findIndex((stop) => !stop.confirmedAt);
  return {
    current, pendingIndex, legacy,
    pendingStop: shipment.stops[pendingIndex],
    times: [shipment.assignedAt, picked, packed, departed, arrival, received],
  };
}

export function nextShipmentAction(shipment: Shipment) {
  const { current, pendingIndex, pendingStop } = shipmentProgress(shipment);
  switch (current) {
    case 1: return "Confirmar separação";
    case 2: return "Confirmar embalagem";
    case 3: return "Confirmar expedição";
    case 4: return pendingIndex === shipment.stops.length - 1 ? "Confirmar chegada ao destino"
      : "Confirmar passagem por " + pendingStop.name;
    case 5: return "Confirmar recebimento";
    default: return undefined;
  }
}

export function shipmentActionLabel(label: string): string;
export function shipmentActionLabel(label: string | undefined): string | undefined;
export function shipmentActionLabel(label: string | undefined) {
  if (!label) return label;
  const passage = "Confirmar passagem por ";
  return label.split(/( · | — )/).map((part) =>
    part.startsWith(passage) ? t(passage) + t(part.slice(passage.length)) : t(part)).join("");
}

export function saveShipment(workspace: Workspace, shipment: Shipment) {
  const batch = activeRows(workspace.batches).find((item) => item.id === shipment.batchId);
  if (!batch) throw new Error(t("Selecione um lote de fabricação ativo."));
  if (batch.status === "BLOCKED") throw new Error(t("O lote está bloqueado. Trate a ocorrência antes de alterar o envio."));
  const existing = workspace.shipments ?? [];
  if (existing.some((item) => item.id === shipment.id && item.archivedAt)) throw new Error(t("A remessa está arquivada."));
  if (existing.some((item) => item.id !== shipment.id && item.code.toLowerCase() === shipment.code.toLowerCase())) {
    throw new Error(t("Já existe um envio com esse código."));
  }
  const { available } = batchBalance(batch, existing, shipment.id);
  if (!Number.isFinite(available) || !Number.isFinite(shipment.quantity) || Math.abs(shipment.quantity * 1000 - Math.round(shipment.quantity * 1000)) > 1e-7 || shipment.quantity <= 0 || Math.round(shipment.quantity * 1000) > Math.round(available * 1000)) {
    throw new Error(t("Informe uma quantidade positiva dentro do saldo disponível do lote."));
  }
  let previous = Date.parse(shipment.assignedAt);
  if (!Number.isFinite(previous) || !shipment.code.trim() || shipment.stops.length < 2) {
    throw new Error(t("Informe um código, data de vinculação, origem e destino."));
  }
  for (const stop of shipment.stops) {
    if (!stop.name.trim() || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lng) || Math.abs(stop.lat) > 90 || Math.abs(stop.lng) > 180) {
      throw new Error(t("Preencha cada parada com nome e coordenadas válidas."));
    }
    if (!stop.confirmedAt) {
      previous = Infinity;
      continue;
    }
    const time = Date.parse(stop.confirmedAt);
    if (!Number.isFinite(time) || time < previous || time > Date.now()) {
      throw new Error(t("Confirme os pontos em ordem, a partir da vinculação, com datas até o momento atual."));
    }
    previous = time;
  }
  if (shipment.workflow) {
    const { pickedAt, packedAt, receivedAt } = shipment.workflow;
    const departure = shipment.stops[0].confirmedAt;
    const arrival = shipment.stops.at(-1)?.confirmedAt;
    let time = Date.parse(shipment.assignedAt);
    for (const date of [pickedAt, packedAt, departure]) {
      if (!date) { time = Infinity; continue; }
      const actual = Date.parse(date);
      if (!Number.isFinite(actual) || actual < time || actual > Date.now()) {
        throw new Error(t("Confirme separação, embalagem e expedição nessa ordem, com horários válidos."));
      }
      time = actual;
    }
    if (receivedAt && (!arrival || !Number.isFinite(Date.parse(receivedAt)) || Date.parse(receivedAt) < Date.parse(arrival) || Date.parse(receivedAt) > Date.now())) {
      throw new Error(t("Confirme o recebimento após a chegada ao destino."));
    }
  }
  workspace.shipments = [...existing.filter((item) => item.id !== shipment.id), shipment];
}


export const collectionLabels = {
  companies: t("Empresa"), suppliers: t("Fornecedor"), products: t("Produto"), batches: t("Lote de fabricação"),
};

export function seedShipments(batchId: string): Shipment[] {
  const assignedAt = "2026-08-04T09:00:00-03:00";
  const cities = [
    { name: "Florianópolis", lat: -27.5969, lng: -48.5495 },
    { name: "São José", lat: -27.607, lng: -48.613 },
    { name: "Palhoça", lat: -27.6457, lng: -48.6696 },
  ];
  return [0, 1, 3].map((confirmed, i) => ({
    batchId, id: "envio-exemplo-" + (i + 1), code: "SC-ENV-00" + (i + 1),
    quantity: [60, 80, 100][i], assignedAt,
    workflow: confirmed ? {
      pickedAt: "2026-08-04T09:15:00-03:00",
      packedAt: "2026-08-04T09:30:00-03:00",
      receivedAt: confirmed === 3 ? "2026-08-04T12:15:00-03:00" : undefined,
    } : {},
    stops: cities.map((city, index) => ({
      ...city, id: "parada-" + index,
      confirmedAt: index < confirmed ? new Date(Date.parse(assignedAt) + (index + 1) * 3600000).toISOString() : undefined,
    })),
    history: [{ at: assignedAt, label: "Lote de envio registrado" }],
  }));
}
