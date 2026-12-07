import { useState } from "react";
import type { Workspace } from "../../services/demoWorkspace";
import { Photo, Status, type Profile } from "../Catalog";
import { dateTime, titleOf, valueOf, type CatalogRow } from "../model";
import PartyIcon from "./PartyIcon";
import PartyTabs, { type PartyTab } from "./PartyTabs";
import { locationOf, partyLinks, websiteOf, type Origin } from "./partyData";

const formatNumber = new Intl.NumberFormat("pt-BR");
const dateLabel = (value: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(valueOf(value))
  ? valueOf(value).split("-").reverse().join("/") : "—";

function productOrigin(product: CatalogRow, batches: CatalogRow[]) {
  if (product.supplierId) return "Fornecido por parceiro";
  const supplied = batches.filter((batch) => batch.supplierId).length;
  if (supplied === 0) return "Fabricação própria";
  return supplied === batches.length ? "Fornecido por parceiro" : "Origem por lote";
}

export default function PartyProfile({ profile, workspace, admin, onParty, onEdit, onProduct, onSupplier, onOpenProduct, onShipment, onCatalog }: {
  profile: Profile; workspace: Workspace; admin: boolean;
  onParty: (profile: Profile) => void; onEdit: (row: CatalogRow) => void;
  onProduct: (companyId: string, supplierId?: string, origin?: Origin) => void; onSupplier: (companyId: string) => void;
  onOpenProduct: (id: string) => void; onShipment: (id: string) => void; onCatalog: () => void;
}) {
  const [tab, setTab] = useState("products");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedBatch, setSelectedBatch] = useState("");
  const { row, company, ownCompany, suppliers, products, batches, shipments } = partyLinks(workspace, profile);
  if (!row) return <p className="party-empty">Perfil indisponível.</p>;
  const website = websiteOf(row);
  const place = locationOf(row) || "Localização não informada";
  const canRegister = company?.status === "ACTIVE" && row.status === "ACTIVE";
  const product = products.find((item) => item.id === selectedProduct) ?? products[0];
  const productBatches = batches.filter((item) => item.productId === product?.id);
  const batch = productBatches.find((item) => item.id === selectedBatch) ?? productBatches[0];
  const shipment = shipments.find((item) => item.batchId === batch?.id);
  const supplier = workspace.suppliers.find((item) => item.id === (batch ? batch.supplierId : product?.supplierId));
  const relatedIds = new Set([row.id, ...products.map((item) => item.id), ...batches.map((item) => item.id)]);
  const audit = admin ? (workspace.audit ?? []).filter((item) => relatedIds.has(item.recordId)) : [];
  const history = [
    ...shipments.flatMap((item) => item.history.map((event) => ({
      key: item.id + event.at + event.label, at: event.at, label: item.code + " · " + event.label,
    }))),
    ...audit.map((event) => ({
      key: "audit:" + event.id, at: event.recordedAt,
      label: (event.action === "ARCHIVED" ? "Arquivamento" : "Edição de cadastro") + (event.reason ? " · " + event.reason : ""),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const tabs: PartyTab[] = [
    { id: "products", label: "Catálogo (" + products.length + ")", icon: "cube" },
    { id: "partners", label: ownCompany ? "Fornecedores (" + suppliers.length + ")" : "Empresa vinculada", icon: "partner" },
    { id: "batch", label: "Lotes (" + batches.length + ")", icon: "stack" },
    ...(history.length ? [{ id: "history", label: "Histórico", icon: "clock" as const }] : []),
  ];
  const activeTab = tabs.some((item) => item.id === tab) ? tab : "products";

  const create = (origin?: Origin) => {
    if (canRegister && company) onProduct(company.id, ownCompany ? undefined : row.id, origin);
  };

  return <article className="party-profile party-panel" aria-label={"Perfil de " + titleOf(row)}>
    <div className="party-profile-top">
      <Photo row={row} />
      <div className="party-profile-identity">
        <div className="party-profile-title">
          <h2>{titleOf(row)}</h2>
          {row.status === "ACTIVE" && <span className="party-active">Ativ{ownCompany ? "a" : "o"}</span>}
          {row.status === "INACTIVE" && <span className="party-tag">Inativ{ownCompany ? "a" : "o"}</span>}
        </div>
        {Boolean(row.legalName) && <p><strong>Razão social:</strong> {valueOf(row.legalName)}</p>}
        <div className="party-profile-meta">
          <span><PartyIcon name="pin" />{place}</span>
          {website && <a href={website.href} target="_blank" rel="noreferrer"><PartyIcon name="link" />{website.hostname}</a>}
        </div>
        <p>{valueOf(row.bio) || "Sem apresentação cadastrada."}</p>
      </div>
      <div className="party-profile-actions">
        <button className="party-primary" type="button" disabled={!canRegister} onClick={() => create()}><PartyIcon name="cube" />Cadastrar produto</button>
        {ownCompany && <button type="button" disabled={!canRegister} onClick={() => onSupplier(row.id)}><PartyIcon name="plus" />Adicionar fornecedor</button>}
        <button type="button" onClick={() => onEdit(row)}><PartyIcon name="edit" />Editar perfil</button>
      </div>
    </div>
    <PartyTabs tabs={tabs} selected={activeTab} onSelect={setTab} prefix="party-profile-" label="Seções do perfil" />
    <div id="party-profile-panel" role="tabpanel" aria-labelledby={"party-profile-" + activeTab} tabIndex={0} className="party-profile-body">
      <div className="party-inner party-related">
        {activeTab === "products" && <>
          <div className="party-inner-heading">
            <h3>{ownCompany ? "Produtos da empresa" : "Produtos do fornecedor"}</h3>
            <button className="party-text-button" type="button" onClick={onCatalog}>Ver catálogo completo <PartyIcon name="arrow" /></button>
          </div>
          {products.length === 0 && <p>Nenhum produto vinculado a este perfil.</p>}
          {products.map((item) => {
            const originBatches = batches.filter((entry) => entry.productId === item.id);
            const current = item.id === product?.id;
            return <div className="party-product-row" key={item.id}>
              <button className="party-product-select" type="button" aria-pressed={current} onClick={() => {
                setSelectedProduct(item.id); setSelectedBatch("");
              }}><Photo row={item} /><span><strong>{titleOf(item)}</strong><small>Código: {valueOf(item.sku) || "—"}</small></span></button>
              <span className="party-tag party-product-origin">{productOrigin(item, originBatches)}</span>
              <span className="party-lot-count">Lotes: {originBatches.length}</span>
              <button className="party-arrow-button" type="button" aria-label={"Abrir produto " + titleOf(item)} onClick={() => onOpenProduct(item.id)}><PartyIcon name="arrow" /></button>
            </div>;
          })}
        </>}
        {activeTab === "partners" && <>
          <h3>{ownCompany ? "Fornecedores vinculados" : "Empresa responsável"}</h3>
          {ownCompany ? suppliers.length ? suppliers.map((item) => <button className="party-row-button" key={item.id} type="button"
            onClick={() => onParty({ collection: "suppliers", id: item.id })}><Photo row={item} />{titleOf(item)}<PartyIcon name="arrow" /></button>)
            : <p>Nenhum fornecedor vinculado.</p>
            : company ? <button className="party-row-button" type="button" onClick={() => onParty({ collection: "companies", id: company.id })}>
              <Photo row={company} />{titleOf(company)}<PartyIcon name="arrow" />
            </button> : <p>Empresa responsável indisponível.</p>}
        </>}
        {activeTab === "batch" && <>
          <h3>Lotes de fabricação e de envio</h3>
          {!batches.length && <p>Nenhum lote de fabricação vinculado.</p>}
          {batches.map((item) => <div className="party-batch-row" key={item.id}>
            <button className="party-row-button" type="button" aria-pressed={batch?.id === item.id}
              onClick={() => { setSelectedProduct(valueOf(item.productId)); setSelectedBatch(item.id); }}>
              <PartyIcon name="stack" /><span><strong>{valueOf(item.batchCode)}</strong>
                <small>{titleOf(products.find((entry) => entry.id === item.productId))} · Fabricação {dateLabel(item.manufactureDate)} · Validade {dateLabel(item.expirationDate)}</small></span>
            </button>
            {shipments.filter((entry) => entry.batchId === item.id).map((entry) => <button className="party-row-button party-shipping-row" key={entry.id}
              type="button" onClick={() => onShipment(entry.id)}><PartyIcon name="truck" />{entry.code} · {formatNumber.format(entry.quantity)} <Status shipment={entry} /></button>)}
          </div>)}
        </>}
        {activeTab === "history" && <>
          <h3>Histórico registrado</h3>
          <ul className="party-history">{history.map((entry, index) => <li key={entry.key + index}>
            <strong>{entry.label}</strong><small>{dateTime(entry.at)}</small>
          </li>)}</ul>
        </>}
      </div>
      <aside className="party-inner party-provenance" aria-label="Proveniência e vínculo">
        <h3>Proveniência e vínculo</h3>
        <ol>
          <li><PartyIcon name="building" /><span><strong>Empresa responsável</strong>{titleOf(company) || "Sem vínculo"}</span></li>
          <li><PartyIcon name="cube" /><span><strong>Produto</strong>{product ? titleOf(product) + (product.sku ? " (" + valueOf(product.sku) + ")" : "") : "Nenhum produto vinculado"}</span></li>
          <li><PartyIcon name="stack" /><span><strong>Lote de fabricação</strong>{batch ? valueOf(batch.batchCode) + " · " + formatNumber.format(Number(batch.initialQuantity)) + " · " + dateLabel(batch.manufactureDate) : "Nenhum lote neste vínculo"}</span></li>
          <li><PartyIcon name="truck" /><span><strong>Lote de envio</strong>{shipment ? shipment.code + " · " + formatNumber.format(shipment.quantity) + " · " + dateTime(shipment.assignedAt) : "Nenhum envio neste lote"}</span></li>
        </ol>
        {supplier && <p className="party-supplier-line">Fornecedor: {titleOf(supplier)}</p>}
      </aside>
    </div>
    <section className="party-inner party-origin" aria-label="Vínculo do produto ao cadastrar">
      <h3>Vínculo do produto <small>(ao cadastrar)</small> <PartyIcon name="info" /></h3>
      <div className="party-origin-options">
        {ownCompany && <button className="party-origin-own" type="button" disabled={!canRegister} onClick={() => create("own")}>
          <span className="party-origin-dot" aria-hidden="true" /><PartyIcon name="building" /><span><strong>Fabricação própria</strong><small>O produto é fabricado pela própria empresa.</small></span>
        </button>}
        <button type="button" className={ownCompany ? undefined : "party-origin-own"} disabled={!canRegister} onClick={() => create("partner")}>
          <span className="party-origin-dot" aria-hidden="true" /><PartyIcon name="partner" /><span><strong>Fornecido por parceiro</strong>
            <small>{ownCompany ? "Selecione um fornecedor já cadastrado ou cadastre um novo parceiro." : "O cadastro abre com este fornecedor preenchido."}</small></span>
        </button>
      </div>
    </section>
  </article>;
}
