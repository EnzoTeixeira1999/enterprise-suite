import type { Workspace } from "../../services/demoWorkspace";
import { dateTime, statusOf, titleOf, valueOf, type Shipment } from "../model";

const units: Record<string, string> = { UNIT: "un.", BOX: "caixas", KG: "kg", LITER: "L", METER: "m" };

export function shippingRecord(workspace: Workspace, shipment: Shipment) {
  const batch = workspace.batches.find((row) => row.id === shipment.batchId);
  const product = workspace.products.find((row) => row.id === batch?.productId);
  const company = workspace.companies.find((row) => row.id === (batch?.companyId ?? product?.companyId));
  const supplier = workspace.suppliers.find((row) => row.id === (batch ? batch.supplierId : product?.supplierId));
  return {
    product,
    company: titleOf(company) || "Empresa indisponível",
    supplier: titleOf(supplier),
    batch: valueOf(batch?.batchCode) || "Lote indisponível",
    origin: shipment.stops[0]?.name || "Origem indisponível",
    destination: shipment.stops.at(-1)?.name || "Destino indisponível",
    quantity: [shipment.quantity.toLocaleString("pt-BR"), units[valueOf(product?.unit)]].filter(Boolean).join(" "),
  };
}

export function shipmentDate(value?: string) {
  return value && Number.isFinite(Date.parse(value)) ? dateTime(value) : "—";
}

export function shippingEvents(shipment: Shipment) {
  const events = [...shipment.history];
  const recordedTimes = new Set(events.map((event) => Date.parse(event.at)));
  const include = (at: string | undefined, label: string) => {
    if (at && !recordedTimes.has(Date.parse(at))) {
      events.push({ at, label });
    }
  };
  if (!events.length) include(shipment.assignedAt, "Vinculação da remessa");
  include(shipment.workflow?.pickedAt, "Separação confirmada");
  include(shipment.workflow?.packedAt, "Embalagem confirmada");
  shipment.stops.forEach((stop, index) => {
    const label = index === 0 ? "Expedição" : index === shipment.stops.length - 1 ? "Chegada" : "Passagem";
    include(stop.confirmedAt, label + " · " + stop.name);
  });
  include(shipment.workflow?.receivedAt, "Recebimento confirmado");
  return events.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

export function publicShippingPath(id: string) {
  return "/laboratorio?" + new URLSearchParams({ envio: id });
}

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function downloadShippingPassport(workspace: Workspace, shipment: Shipment) {
  const record = shippingRecord(workspace, shipment);
  const facts = [
    ["Status", statusOf(shipment).name], ["Produto", titleOf(record.product)], ["Empresa", record.company],
    ["Fornecedor", record.supplier], ["Lote de fabricação", record.batch], ["Quantidade", record.quantity],
    ["Origem", record.origin], ["Destino", record.destination], ["Registrado em", shipmentDate(shipment.assignedAt)],
    ["Saída", shipmentDate(shipment.stops[0]?.confirmedAt)], ["Chegada", shipmentDate(shipment.stops.at(-1)?.confirmedAt)],
    ["Recebimento", shipmentDate(shipment.workflow?.receivedAt)],
  ];
  const entries = (rows: string[]) => rows.map((row) => "<li>" + escapeHtml(row) + "</li>").join("");
  const route = entries(shipment.stops.map((stop) => stop.name + " · " + (stop.confirmedAt ? shipmentDate(stop.confirmedAt) : "Planejada")));
  const history = entries(shippingEvents(shipment).map((event) => shipmentDate(event.at) + " · " + event.label));
  const metadata = facts.filter(([, value]) => value).map(([label, value]) => "<dt>" + label + "</dt><dd>" + escapeHtml(value) + "</dd>").join("");
  const title = "Passaporte da remessa " + escapeHtml(shipment.code);
  const html = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title
    + '</title><style>body{font:1rem/1.55 system-ui;color:#24151b;max-width:52rem;margin:3rem auto;padding:0 1rem}h1,h2{color:#a01740}dt{font-weight:bold}dd{margin:0 0 .5rem}</style>'
    + '<main><p>TracePass</p><h1>' + title + '</h1><dl>' + metadata + '</dl><h2>Trajetória</h2><ol>' + route
    + '</ol><h2>Movimentações</h2><ol>' + history + '</ol></main></html>';
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "TracePass-" + (shipment.code.replace(/[^a-z0-9_-]+/gi, "-") || "remessa") + ".html";
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
