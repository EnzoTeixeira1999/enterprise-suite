import { t } from "../i18n";
import TracePassMark from "../components/TracePassMark";
import { useState, type ReactNode } from "react";
import type { Workspace } from "../services/demoWorkspace";
import { isPublishedDemoPhoto } from "../services/publishedDemoSeed";
import { statusOf, titleOf, valueOf, type CatalogRow, type Shipment } from "./model";

export type Profile = { collection: "companies" | "suppliers"; id: string };

export function Photo({ row, className = "" }: { row?: CatalogRow; className?: string }) {
  const url = valueOf(row?.photoUrl);
  const title = titleOf(row);
  const [failedUrl, setFailedUrl] = useState("");
  const validPhoto = isPublishedDemoPhoto(url) || /^https:\/\//i.test(url) || /^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(url);
  return <div className={"ops-photo " + className}>
    {validPhoto && url !== failedUrl
      ? <img src={url} alt={title ? t("Foto de ") + title : t("Foto selecionada")} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />
      : title ? <span aria-hidden="true">{title.slice(0, 2).toUpperCase()}</span> : <TracePassMark />}
  </div>;
}

export function CompactCard({ row, title, subtitle, status, actions, children }: {
  row?: CatalogRow; title?: string; subtitle?: string; status?: ReactNode;
  actions?: ReactNode; children?: ReactNode;
}) {
  return <article className="ops-card ops-compact">
    <div className="ops-compact-header">
      <Photo row={row} />
      <div className="ops-compact-identity">
        {title && <h3>{title}</h3>}
        {subtitle && <p>{subtitle}</p>}
      </div>
      {status}
    </div>
    {children && <div className="ops-compact-detail">{children}</div>}
    {actions && <div className="ops-actions ops-compact-actions">{actions}</div>}
  </article>;
}

export function ProductCard({ product, workspace, children, actions, hideTitle = false }: {
  product: CatalogRow; workspace: Workspace; children?: ReactNode; actions?: ReactNode; hideTitle?: boolean;
}) {
  const company = workspace.companies.find((row) => row.id === product.companyId);
  const supplierIds = new Set(workspace.batches.filter((batch) => batch.productId === product.id && !batch.archivedAt)
    .map((batch) => batch.supplierId).filter(Boolean));
  const supplier = workspace.suppliers.find((row) => row.id === product.supplierId || (supplierIds.size === 1 && supplierIds.has(row.id)));
  const metadata = [valueOf(product.sku), valueOf(product.brand), titleOf(company)].filter(Boolean).join(" · ");
  return <CompactCard row={product} title={hideTitle ? undefined : titleOf(product)} subtitle={metadata} actions={actions}>
    <p>{supplier ? titleOf(supplier) : supplierIds.size ? t("Fornecimento por lote") : t("Fabricação própria")}</p>
    {hideTitle && Boolean(product.description) && <p>{t(valueOf(product.description))}</p>}
    {children}
  </CompactCard>;
}
export function Status({ shipment }: { shipment: Shipment }) {
  const status = statusOf(shipment);
  return <span className={"ops-status ops-status--" + status.color}>{status.name}</span>;
}

export function Roadmap({ shipment }: { shipment: Shipment }) {
  return <ol className="ops-roadmap" aria-label={t("Roteiro do envio")}>
    {shipment.stops.map((stop) => <li key={stop.id} data-done={!!stop.confirmedAt}>
      <span>{t(stop.name)}</span><small>{stop.confirmedAt ? t("Confirmado") : t("Planejado")}</small>
    </li>)}
  </ol>;
}
