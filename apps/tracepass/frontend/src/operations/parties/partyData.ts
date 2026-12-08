import type { Workspace } from "../../services/demoWorkspace";
import { valueOf, visibleShipments, type CatalogRow } from "../model";
import type { Profile } from "../Catalog";

export type Origin = "own" | "partner";

export const locationOf = (row: CatalogRow) => [row.city, row.state].map(valueOf).filter(Boolean).join(", ") || valueOf(row.country);

export function websiteOf(row: CatalogRow) {
  const value = valueOf(row.website).trim();
  if (!value) return undefined;
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url;
  } catch { /* Show only saved links with a supported URL. */ }
  return undefined;
}

export function partyLinks(workspace: Workspace, profile: Profile) {
  const row = workspace[profile.collection].find((item) => item.id === profile.id && !item.archivedAt);
  const ownCompany = profile.collection === "companies";
  const suppliers = ownCompany ? workspace.suppliers.filter((item) => !item.archivedAt && item.companyId === profile.id) : [];
  const company = ownCompany ? row : workspace.companies.find((item) => item.id === row?.companyId && !item.archivedAt);
  const scopedBatches = workspace.batches.filter((item) => !item.archivedAt && (ownCompany
    ? item.companyId === profile.id : item.supplierId === profile.id && item.companyId === company?.id));
  const suppliedProducts = new Set(scopedBatches.map((batch) => batch.productId));
  const products = workspace.products.filter((item) => !!company && !item.archivedAt && item.companyId === company.id
    && (ownCompany || item.supplierId === profile.id || suppliedProducts.has(item.id)));
  const productIds = new Set(products.map((item) => item.id));
  const batches = scopedBatches.filter((batch) => productIds.has(valueOf(batch.productId)));
  const batchIds = new Set(batches.map((item) => item.id));
  const shipments = visibleShipments(workspace).filter((item) => batchIds.has(item.batchId));
  return { row, company, ownCompany, suppliers, products, batches, shipments };
}
