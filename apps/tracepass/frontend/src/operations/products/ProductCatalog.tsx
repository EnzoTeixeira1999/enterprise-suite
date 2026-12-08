import TracePassMark from "../../components/TracePassMark";
import { useRef, useState, type ComponentProps } from "react";
import type { Workspace } from "../../services/demoWorkspace";
import { Photo, Status } from "../Catalog";
import { batchBalance, dateTime, titleOf, valueOf, type CatalogRow } from "../model";
import PartyIcon from "../parties/PartyIcon";
import PartyTabs, { type PartyTab } from "../parties/PartyTabs";
import { websiteOf } from "../parties/partyData";
import "./product-catalog.css";

const tabs: PartyTab[] = [
  { id: "link", label: "Produtos / Vínculo", icon: "link" },
  { id: "batches", label: "Lotes recentes", icon: "stack" },
  { id: "specs", label: "Especificações", icon: "info" },
  { id: "trace", label: "Linha de rastreabilidade", icon: "truck" },
];
const flow: PartyTab[] = [
  { id: "product", label: "Produto", icon: "building" },
  { id: "link", label: "Vínculo (empresa e fornecedor)", icon: "link" },
  { id: "batch", label: "Lote de fabricação", icon: "stack" },
  { id: "shipment", label: "Movimentações e envios", icon: "truck" },
];
const units: Record<string, string> = { UNIT: "Unidade (un.)", BOX: "Caixa", KG: "Quilograma", LITER: "Litro", METER: "Metro" };
const batchStatus: Record<string, string> = { REGISTERED: "Registrado", IN_TRANSIT: "Em trânsito", COMPLETED: "Encerrado", BLOCKED: "Bloqueado", RELEASED: "Liberado", IN_STORAGE: "Em estoque" };
const dateLabel = (value: unknown) => valueOf(value).split("-").reverse().join("/") || "Não informada";
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR").trim();
type IconName = ComponentProps<typeof PartyIcon>["name"];

function productData(workspace: Workspace, product: CatalogRow) {
  const company = workspace.companies.find((row) => row.id === product.companyId && !row.archivedAt);
  const batches = workspace.batches.filter((row) => row.productId === product.id && !row.archivedAt)
    .sort((a, b) => valueOf(b.manufactureDate).localeCompare(valueOf(a.manufactureDate)) || valueOf(b.createdAt).localeCompare(valueOf(a.createdAt)));
  const supplierIds = new Set([product.supplierId, ...batches.map((row) => row.supplierId)].filter(Boolean));
  const suppliers = workspace.suppliers.filter((row) => supplierIds.has(row.id) && !row.archivedAt);
  const supplier = suppliers.find((row) => row.id === product.supplierId) ?? (suppliers.length === 1 ? suppliers[0] : undefined);
  const origin = supplier ? titleOf(supplier) : supplierIds.size ? "Fornecimento por lote" : "Fabricação própria";
  const batchIds = new Set(batches.map((row) => row.id));
  const movements = workspace.movements.filter((row) => !row.archivedAt && batchIds.has(valueOf(row.batchId)));
  const shipments = (workspace.shipments ?? []).filter((row) => batchIds.has(row.batchId));
  return { company, supplier, suppliers, origin, batches, movements, shipments };
}

function ProductStatus({ product }: { product: CatalogRow }) {
  if (product.status === "ACTIVE") return <span className="party-active">Ativo</span>;
  if (product.status === "INACTIVE") return <span className="party-tag">Inativo</span>;
  return null;
}

function LinkCard({ label, row, empty, icon }: { label: string; row?: CatalogRow; empty: string; icon: IconName }) {
  const site = row ? websiteOf(row) : undefined;
  return <div className="product-link-card">
    <span className="product-icon-tile"><PartyIcon name={icon} /></span>
    <div><strong>{label}</strong><p>{titleOf(row) || empty}</p>
      {site && <a href={site.href} target="_blank" rel="noreferrer">{site.hostname} ↗</a>}</div>
    {row && <span className="party-active">Vínculo</span>}
  </div>;
}

function ProductOverview({ product, workspace, onOpen, onEdit, onBatch, onShipment }: {
  product: CatalogRow; workspace: Workspace; onOpen: () => void; onEdit: () => void; onBatch: () => void; onShipment: (id: string) => void;
}) {
  const [tab, setTab] = useState("link");
  const [batchId, setBatchId] = useState("");
  const [shipmentId, setShipmentId] = useState("");
  const { company, supplier, suppliers, origin, batches, movements, shipments } = productData(workspace, product);
  const batch = batches.find((item) => item.id === batchId) ?? batches[0];
  const available = batch ? batchBalance(batch, shipments).available : undefined;
  const currentMovements = movements.filter((item) => item.batchId === batch?.id);
  const currentShipments = shipments.filter((item) => item.batchId === batch?.id && !item.archivedAt);
  const shipment = currentShipments.find((item) => item.id === shipmentId);
  const recordedStops = shipment
    ? shipment.stops.filter((item) => item.confirmedAt).length
    : currentShipments.reduce((count, item) => count + item.stops.filter((stop) => stop.confirmedAt).length, 0);
  const movementCount = recordedStops + (shipment ? 0 : currentMovements.length);
  const transit = shipment
    ? shipment.stops[0]?.confirmedAt
    : valueOf(currentMovements.find((item) => ["IN_TRANSIT", "DISPATCH"].includes(valueOf(item.movementType)))?.occurredAt)
      || currentShipments.find((item) => item.stops[0]?.confirmedAt)?.stops[0]?.confirmedAt;
  const receivedAt = (item: (typeof shipments)[number]) =>
    item.workflow ? item.workflow.receivedAt : item.stops.at(-1)?.confirmedAt;
  const completion = shipment ? receivedAt(shipment)
    : valueOf(currentMovements.find((item) => item.movementType === "COMPLETION")?.occurredAt)
      || currentShipments.map(receivedAt).find(Boolean);
  const specs = [
    ["Categoria", valueOf(product.category)],
    ["Código", valueOf(product.sku)],
    ["Unidade", units[valueOf(product.unit)] || valueOf(product.unit)],
    ["Marca", valueOf(product.brand)],
  ].filter((item) => item[1]);
  const stages: { label: string; value: string; icon: IconName; done: boolean }[] = [
    { label: "Fabricação", value: batch ? dateLabel(batch.manufactureDate) : "Sem registro", icon: "building", done: !!batch?.manufactureDate },
    { label: "Lote registrado", value: valueOf(batch?.batchCode) || "Sem registro", icon: "cube", done: !!batch },
    { label: "Movimentação", value: movementCount ? movementCount + (movementCount === 1 ? " registro" : " registros") : "Sem registro", icon: "truck", done: !!movementCount },
    { label: "Em trânsito", value: transit ? dateTime(transit) : "Sem registro", icon: "pin", done: !!transit },
    { label: "Entregue", value: completion ? dateTime(completion) : "Sem registro", icon: "info", done: !!completion },
  ];
  return <>
    <section className="product-summary party-panel" aria-label="Resumo do produto">
      <TracePassMark />
      <div><h2>{titleOf(product)}</h2><p>{[titleOf(company), valueOf(product.sku)].filter(Boolean).join(" · ")}</p>
        {batch && <p>Lote {valueOf(batch.batchCode)}{available !== undefined && Number.isFinite(available) ? " · Saldo disponível: " + available.toLocaleString("pt-BR") : ""}</p>}
      </div>
      <dl><div><dt><PartyIcon name="stack" />Lotes</dt><dd>{batches.length}</dd></div>
        <div><dt><PartyIcon name="truck" />Movimentações</dt><dd>{movements.length + shipments.filter((item) => !item.archivedAt).reduce((count, item) => count + item.stops.filter((stop) => stop.confirmedAt).length, 0)}</dd></div></dl><ProductStatus product={product} />
    </section>
    <article className="party-panel product-overview">
      <div className="product-overview-header">
        <Photo row={product} />
        <div className="product-identity">
          <div className="party-profile-title"><h2>{titleOf(product)}</h2><ProductStatus product={product} /></div>
          <p>{valueOf(product.description) || "Sem descrição cadastrada."}</p>
          <div className="product-meta">
            <span><PartyIcon name="cube" />Código: {valueOf(product.sku) || "—"}</span>
            <span><PartyIcon name="stack" />Categoria: {valueOf(product.category) || "Não informada"}</span>
            <span><PartyIcon name="building" />Empresa: {titleOf(company) || "Sem vínculo"}</span>
            <span><PartyIcon name="link" />{supplier ? "Fornecedor: " : "Origem: "}{origin}</span>
          </div>
        </div>
        <div className="party-profile-actions">
          <button type="button" className="party-primary" onClick={onOpen}><PartyIcon name="arrow" />Abrir produto</button>
          <button type="button" onClick={onEdit}><PartyIcon name="edit" />Editar</button>
          <button type="button" disabled={!company || company.status === "INACTIVE" || product.status === "INACTIVE"} onClick={onBatch}><PartyIcon name="stack" />Novo lote</button>
        </div>
      </div>
      <PartyTabs tabs={tabs} selected={tab} onSelect={setTab} prefix="product-details-" label="Detalhes do produto" />
      <div className="product-section-grid" role="tabpanel" id="product-details-panel" aria-labelledby={"product-details-" + tab} tabIndex={0}>
        {tab === "link" && <>
          <section className="party-inner product-links">
            <h3>Vínculo do produto</h3>
            <LinkCard label="Empresa responsável" row={company} icon="building" empty="Empresa indisponível" />
            <LinkCard label="Fornecedor" row={supplier} icon="truck" empty={origin} />
            {suppliers.length > 1 && <p>Fornecedores registrados: {suppliers.map(titleOf).join(", ")}</p>}
          </section>
          <section className="party-inner product-specs"><h3><PartyIcon name="info" />Especificações</h3>
            <dl>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {specs.length === 0 && <p>Sem especificações cadastradas.</p>}
          </section>
        </>}
        {tab === "specs" && <section className="party-inner product-specs product-section-full">
          <h3><PartyIcon name="info" />Especificações</h3>
          <dl>{specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          {specs.length === 0 && <p>Sem especificações cadastradas.</p>}
        </section>}
        {(tab === "link" || tab === "batches") && <section className="party-inner product-batches">
          <div className="party-inner-heading"><h3><PartyIcon name="stack" />{tab === "batches" ? "Lotes de fabricação" : "Lotes recentes"}</h3>
            {tab === "link" && <button type="button" className="party-text-button" onClick={() => setTab("batches")}>Ver todos os lotes <PartyIcon name="arrow" /></button>}
          </div>
          {(tab === "link" ? batches.slice(0, 4) : batches).map((item) => <button type="button" key={item.id}
            aria-pressed={item.id === batch?.id} onClick={() => { setBatchId(item.id); setShipmentId(""); }} className="product-batch-row">
            <span><PartyIcon name="stack" /><strong>{valueOf(item.batchCode)}</strong></span>
            <time>{dateLabel(item.manufactureDate)}</time>
            <span className="party-tag">{batchStatus[valueOf(item.status)] || "Sem situação"}</span>
          </button>)}
          {!batches.length && <p>Nenhum lote de fabricação cadastrado.</p>}
        </section>}
        {(tab === "link" || tab === "batches" || tab === "trace") && <section className={"party-inner product-trace" + (tab === "trace" ? " product-section-full" : "")}>
          <h3><PartyIcon name="link" />Linha de rastreabilidade</h3>
          {tab !== "link" && currentShipments.length > 0 && <label className="product-trace-filter">Recorte da linha de rastreabilidade
            <select value={shipment ? shipment.id : ""} onChange={(event) => setShipmentId(event.target.value)}>
              <option value="">Todos os registros do lote</option>
              {currentShipments.map((item) => <option key={item.id} value={item.id}>{item.code}</option>)}
            </select>
          </label>}
          <ol>{stages.map((stage) => <li key={stage.label} data-recorded={stage.done}>
            <span className="product-trace-icon"><PartyIcon name={stage.icon} /></span>
            <strong>{stage.label}</strong><small>{stage.value}</small>
          </li>)}</ol>
          {tab !== "link" && <>
            {(shipment ? [shipment] : currentShipments).map((item) => <button type="button" key={item.id} className="party-row-button" onClick={() => onShipment(item.id)}>
              <PartyIcon name="truck" />{item.code}<Status shipment={item} />
            </button>)}
            {!shipment && currentMovements.map((item) => <p key={item.id} className="product-movement">{valueOf(item.title) || valueOf(item.movementType)}{item.occurredAt ? " · " + dateTime(valueOf(item.occurredAt)) : ""}</p>)}
          </>}
        </section>}
      </div>
    </article>
  </>;
}

export default function ProductCatalog({ workspace, admin, dirty, saving, hidden, selected, onSelect,
  onRefresh, onCreate, onOpen, onEdit, onBatch, onShipment }: {
  workspace?: Workspace; admin: boolean; dirty: boolean; saving: boolean; hidden: boolean; selected: string;
  onSelect: (id: string) => void; onRefresh: () => void; onCreate: () => void;
  onOpen: (id: string) => void; onEdit: (product: CatalogRow) => void; onBatch: (product: CatalogRow) => void; onShipment: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const detail = useRef<HTMLElement>(null);
  const rows = workspace?.products.filter((item) => !item.archivedAt) ?? [];
  const entries = rows.map((product) => ({ product, ...productData(workspace!, product) }));
  const queryText = normalize(query);
  const matches = entries.filter((item) => (!category || item.product.category === category)
    && (!company || item.product.companyId === company) && (!status || item.product.status === status)
    && normalize([titleOf(item.product), item.product.sku, titleOf(item.company), item.product.category, ...item.suppliers.map(titleOf)].map(valueOf).join(" ")).includes(queryText));
  const pageSize = 4;
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const activePage = Math.min(page, pages);
  const start = (activePage - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  const product = rows.find((item) => item.id === selected) ?? visible[0]?.product;
  const categories = [...new Set(rows.map((item) => valueOf(item.category)).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  function select(id: string) {
    onSelect(id);
    if (window.matchMedia("(max-width: 900px)").matches) requestAnimationFrame(() => detail.current?.focus());
  }

  return <div className="party-workspace product-catalog-page" hidden={hidden}>
    <header className="product-heading">
      <div className="product-heading-top">
        <p>{admin ? "Alterações salvas ficam disponíveis na demonstração pública." : "Alterações de teste duram até você sair ou recarregar."}</p>
        <button type="button" className="product-refresh" disabled={saving} onClick={onRefresh}><PartyIcon name="refresh" />{dirty ? "Descartar teste e recarregar" : "Atualizar dados"}</button>
      </div>
      <h1>Produtos</h1><p>Gerencie o catálogo de produtos e acompanhe seus vínculos e lotes de fabricação.</p>
      <div className="product-head-actions">
        <section className="party-flow party-panel" aria-label="Como funciona">
          <div className="party-flow-title"><PartyIcon name="info" /><div><h2>Como funciona</h2><p>Cadastro, vínculo e rastreabilidade de produtos na cadeia.</p></div></div>
          <ol>{flow.map((item, index) => <li key={item.id}>
            {index > 0 && <span className="party-flow-arrow"><PartyIcon name="doubleArrow" /></span>}
            <PartyIcon name={item.icon} /><span>{item.label}</span>
          </li>)}</ol>
        </section>
        <button type="button" className="product-new" onClick={onCreate} disabled={!workspace}>{workspace?.companies.some((item) => !item.archivedAt && item.status === "ACTIVE") ? "Novo produto" : "Cadastrar empresa"}</button>
      </div>
    </header>
    {workspace && <div className="party-grid product-grid">
      <section aria-label="Catálogo de produtos">
        <div className="party-tools product-tools">
          <label className="party-search"><PartyIcon name="search" /><input type="search" aria-label="Buscar produtos"
            placeholder="Buscar por nome, código ou empresa…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
          <details className="party-filters"><summary><PartyIcon name="filter" />Filtros{category || company || status ? " •" : ""}</summary>
            <div className="party-filter-panel party-panel">
              <label>Categoria<select value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">Todas</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label>Empresa<select value={company} onChange={(event) => { setCompany(event.target.value); setPage(1); }}><option value="">Todas</option>{workspace.companies.filter((item) => !item.archivedAt).map((item) => <option key={item.id} value={item.id}>{titleOf(item)}</option>)}</select></label>
              <label>Situação<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">Todas</option><option value="ACTIVE">Ativos</option><option value="INACTIVE">Inativos</option></select></label>
            </div>
          </details>
        </div>
        <div className="party-cards">{visible.map((item) => <button type="button" aria-pressed={item.product.id === product?.id}
          className="party-card party-panel product-card" key={item.product.id} onClick={() => select(item.product.id)}>
          <Photo row={item.product} />
          <span className="party-card-identity"><strong>{titleOf(item.product)}</strong>
            <small><PartyIcon name="cube" />Código: {valueOf(item.product.sku) || "—"}</small>
            <small><PartyIcon name="building" />Empresa: {titleOf(item.company) || "Sem vínculo"}</small>
            <small><PartyIcon name="link" />{item.supplier ? "Fornecedor: " : ""}{item.origin}</small>
          </span>
          <span className="product-card-side"><small><PartyIcon name="stack" />Lotes: {item.batches.length}</small>
            {Boolean(item.product.description) && <small className="product-card-description">{valueOf(item.product.description)}</small>}
          </span><PartyIcon name="arrow" />
        </button>)}</div>
        {!visible.length && <p className="party-empty">{rows.length ? "Nenhum produto corresponde à busca ou aos filtros." : "Nenhum produto cadastrado."}</p>}
        <div className="party-catalog-footer"><span role="status">{matches.length ? "Mostrando " + (start + 1) + "–" + (start + visible.length) + " de " + matches.length : "0 resultados"}</span>
          {pages > 1 && <nav className="party-pagination" aria-label="Páginas de produtos">
            <button type="button" disabled={activePage === 1} aria-label="Página anterior" onClick={() => setPage(activePage - 1)}>‹</button>
            <span>Página {activePage} de {pages}</span>
            <button type="button" disabled={activePage === pages} aria-label="Próxima página" onClick={() => setPage(activePage + 1)}>›</button>
          </nav>}
        </div>
      </section>
      <section className="party-detail" ref={detail} tabIndex={-1} aria-label="Detalhes do produto selecionado">
        {product ? <ProductOverview key={product.id} product={product} workspace={workspace} onOpen={() => onOpen(product.id)}
          onEdit={() => onEdit(product)} onBatch={() => onBatch(product)} onShipment={onShipment} />
          : <p className="party-empty">Selecione um produto para consultar seus detalhes.</p>}
      </section>
    </div>}
  </div>;
}
