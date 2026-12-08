import { locale, t } from "../i18n";
import type { Workspace } from "../services/demoWorkspace";
import { ProductCard, Status } from "./Catalog";
import { activeRows, batchBalance, titleOf, valueOf, type CatalogRow } from "./model";

const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 3 });
const calendarDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  ? value.split("-").reverse().join("/") : t("Não informada");

export default function ProductDetails({ product, workspace, recentBatch, onEdit, onBatch, onShip, onOpenShipment }: {
  product: CatalogRow; workspace: Workspace; recentBatch: string;
  onEdit: () => void; onBatch: (row?: CatalogRow) => void;
  onShip: (batchId: string) => void; onOpenShipment: (shipmentId: string) => void;
}) {
  const batches = activeRows(workspace.batches).filter((batch) => batch.productId === product.id)
    .sort((a, b) => Number(b.id === recentBatch) - Number(a.id === recentBatch)
      || valueOf(b.manufactureDate).localeCompare(valueOf(a.manufactureDate)));
  const shipments = workspace.shipments ?? [];
  return <>
    <div className="ops-heading">
      <div><h1>{titleOf(product)}</h1><p>{t("Consulte a fabricação e acompanhe os envios deste produto.")}</p></div>
      <button type="button" onClick={onEdit}>{t("Editar produto")}</button>
    </div>
    <ProductCard product={product} workspace={workspace} hideTitle />
    <div className="ops-heading">
      <div><h2>{t("Lotes de fabricação")}</h2><p>{t("Escolha o lote de origem para reservar a quantidade do envio.")}</p></div>
      <button className="ops-primary" type="button" onClick={() => onBatch()}>{t("Adicionar lote de fabricação")}</button>
    </div>
    {!batches.length && <p>{t("Cadastre um lote de fabricação para começar a criar envios.")}</p>}
    <div className="ops-grid">
      {batches.map((batch) => {
        const balance = batchBalance(batch, shipments);
        const linked = shipments.filter((item) => item.batchId === batch.id && !item.archivedAt);
        const supplier = workspace.suppliers.find((item) => item.id === batch.supplierId);
        const blocked = batch.status === "BLOCKED";
        return <article className="ops-card ops-card-body ops-batch-card" data-recent={batch.id === recentBatch} key={batch.id}>
          <h3>{valueOf(batch.batchCode)}</h3>
          <p>{supplier ? titleOf(supplier) : t("Fabricação própria")}</p>
          <p>{t("Fabricação ")}{calendarDate(batch.manufactureDate)} {t("· Validade ")}{calendarDate(batch.expirationDate)}</p>
          <p>{t("Quantidade original: ")}{count.format(Number(batch.initialQuantity))}</p>
          <dl className="ops-balance">
            <div><dt>{t("Disponível")}</dt><dd>{count.format(balance.available)}</dd></div>
            <div><dt>{t("Reservado")}</dt><dd>{count.format(balance.reserved)}</dd></div>
            <div><dt>{t("Despachado")}</dt><dd>{count.format(balance.dispatched)}</dd></div>
          </dl>
          <div className="ops-actions">
            <button className="ops-primary" type="button" disabled={blocked || !(balance.available > 0)} onClick={() => onShip(batch.id)}>{t("Criar lote de envio")}</button>
            <button type="button" onClick={() => onBatch(batch)}>{t("Editar lote")}</button>
          </div>
          {blocked && <p>{t("Lote bloqueado por ocorrência.")}</p>}
          {!blocked && !(balance.available > 0) && <p>{t("Sem saldo disponível para um novo envio.")}</p>}
          {linked.length > 0 && <details><summary>{t("Envios vinculados (")}{linked.length})</summary>
            {linked.map((item) => <div className="ops-catalog-shipment" key={item.id}>
              <Status shipment={item} />
              <button type="button" onClick={() => onOpenShipment(item.id)}>{item.code} ↗</button>

            </div>)}
          </details>}
        </article>;
      })}
    </div>
  </>;
}
