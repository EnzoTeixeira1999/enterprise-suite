import type { Workspace } from "../services/demoWorkspace";
import { ProductCard, Status } from "./Catalog";
import { activeRows, batchBalance, titleOf, valueOf, type CatalogRow } from "./model";

const count = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });
const calendarDate = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
  ? value.split("-").reverse().join("/") : "Não informada";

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
      <div><h1>{titleOf(product)}</h1><p>Consulte a fabricação e acompanhe os envios deste produto.</p></div>
      <button type="button" onClick={onEdit}>Editar produto</button>
    </div>
    <ProductCard product={product} workspace={workspace} hideTitle />
    <div className="ops-heading">
      <div><h2>Lotes de fabricação</h2><p>Escolha o lote de origem para reservar a quantidade do envio.</p></div>
      <button className="ops-primary" type="button" onClick={() => onBatch()}>Adicionar lote de fabricação</button>
    </div>
    {!batches.length && <p>Cadastre um lote de fabricação para começar a criar envios.</p>}
    <div className="ops-grid">
      {batches.map((batch) => {
        const balance = batchBalance(batch, shipments);
        const linked = shipments.filter((item) => item.batchId === batch.id && !item.archivedAt);
        const supplier = workspace.suppliers.find((item) => item.id === batch.supplierId);
        const blocked = batch.status === "BLOCKED";
        return <article className="ops-card ops-card-body ops-batch-card" data-recent={batch.id === recentBatch} key={batch.id}>
          <h3>{valueOf(batch.batchCode)}</h3>
          <p>{supplier ? titleOf(supplier) : "Fabricação própria"}</p>
          <p>Fabricação {calendarDate(batch.manufactureDate)} · Validade {calendarDate(batch.expirationDate)}</p>
          <p>Quantidade original: {count.format(Number(batch.initialQuantity))}</p>
          <dl className="ops-balance">
            <div><dt>Disponível</dt><dd>{count.format(balance.available)}</dd></div>
            <div><dt>Reservado</dt><dd>{count.format(balance.reserved)}</dd></div>
            <div><dt>Despachado</dt><dd>{count.format(balance.dispatched)}</dd></div>
          </dl>
          <div className="ops-actions">
            <button className="ops-primary" type="button" disabled={blocked || !(balance.available > 0)} onClick={() => onShip(batch.id)}>Criar lote de envio</button>
            <button type="button" onClick={() => onBatch(batch)}>Editar lote</button>
          </div>
          {blocked && <p>Lote bloqueado por ocorrência.</p>}
          {!blocked && !(balance.available > 0) && <p>Sem saldo disponível para um novo envio.</p>}
          {linked.length > 0 && <details><summary>Envios vinculados ({linked.length})</summary>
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
