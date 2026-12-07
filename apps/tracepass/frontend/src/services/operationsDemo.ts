import sensorPhoto from "../assets/portfolio-demo/sensor.jpg?inline";
import kitPhoto from "../assets/portfolio-demo/kit.jpg?inline";
import cablePhoto from "../assets/portfolio-demo/cabo.jpg?inline";
import { seedShipments, type Stop } from "../operations/model";
import { seedDemoWorkspace } from "./demoWorkspace";

export const guidedShipmentId = "portfolio-envio-exemplo-2";
export const guidedStopId = "parada-1";

export function seedOperations(guided = false) {
  const workspace = seedDemoWorkspace();
  const reference = workspace.batches[0];
  const stamp = String(reference.createdAt);
  const dates = { createdAt: stamp, updatedAt: stamp };
  const kitCompany = { companyId: "portfolio-conecta", companyName: "Conecta Litoral" };
  const cableCompany = { companyId: "portfolio-fios", companyName: "Fios da Serra" };
  for (const company of [kitCompany, cableCompany]) {
    workspace.companies.push({ id: company.companyId, legalName: company.companyName, tradeName: company.companyName, status: "ACTIVE", ...dates });
  }

  workspace.products[0].photoUrl = sensorPhoto;
  const alternatives = [
    { id: "portfolio-kit", supplierId: "portfolio-componentes", name: "Kit de Conectores", sku: "KIT-CON-001", category: "Conectores", photoUrl: kitPhoto, ...kitCompany },
    { id: "portfolio-cabo", supplierId: null, name: "Cabo Industrial", sku: "CAB-IND-001", category: "Cabos", photoUrl: cablePhoto, ...cableCompany },
  ];
  workspace.suppliers.push({
    id: "portfolio-componentes", legalName: "Componentes do Sul", tradeName: "Componentes do Sul", status: "ACTIVE", ...kitCompany, ...dates,
  });
  for (const product of alternatives) {
    workspace.products.push({ ...product, unit: "UNIT", status: "ACTIVE", ...dates });
    workspace.batches.push({
      id: product.id + "-lote", productId: product.id, productName: product.name, productSku: product.sku,
      companyId: product.companyId, companyName: product.companyName, supplierId: product.supplierId,
      supplierName: product.supplierId ? "Componentes do Sul" : null,
      batchCode: product.id === "portfolio-kit" ? "FAB-KIT-001" : "FAB-CAB-001",
      status: "IN_STORAGE", manufactureDate: reference.manufactureDate, expirationDate: reference.expirationDate,
      currentQuantity: 250, initialQuantity: 250, ...dates,
    });
  }

  const shipments = seedShipments(reference.id);
  const waiting = shipments[0];
  waiting.batchId = alternatives[0].id + "-lote";
  const concluded = shipments[2];
  concluded.batchId = alternatives[1].id + "-lote";
  const route: Array<Omit<Stop, "id">> = [
    { name: "Biguaçu", lat: -27.496, lng: -48.655 },
    { name: "Santo Amaro da Imperatriz", lat: -27.686, lng: -48.781 },
    { name: "Águas Mornas", lat: -27.694, lng: -48.825 },
  ];
  concluded.stops = concluded.stops.map((stop, index) => ({ ...stop, ...route[index] }));
  waiting.stops = [
    { id: "parada-0", name: "Palhoça", lat: -27.6457, lng: -48.6696 },
    { id: "parada-1", name: "Biguaçu", lat: -27.496, lng: -48.655 },
  ];
  const arrival = concluded.stops.at(-1)?.confirmedAt;
  if (arrival) concluded.history.push({ at: arrival, label: "Ocorrência · Avaria — Embalagem externa inspecionada no destino. Carga aceita na conferência." });
  workspace.products[0].supplierId = reference.supplierId ?? null;
  workspace.shipments = guided ? shipments.map((shipment) => ({ ...shipment, id: "portfolio-" + shipment.id })) : shipments;
  return workspace;
}
