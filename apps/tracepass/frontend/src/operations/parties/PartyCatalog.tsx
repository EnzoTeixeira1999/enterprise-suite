import { locale, t } from "../../i18n";
import TracePassMark from "../../components/TracePassMark";
import { useRef, useState } from "react";
import type { Workspace } from "../../services/demoWorkspace";
import { Photo, type Profile } from "../Catalog";
import { titleOf, valueOf, type CatalogRow } from "../model";
import PartyIcon from "./PartyIcon";
import PartyProfile from "./PartyProfile";
import PartyTabs, { type PartyTab } from "./PartyTabs";
import { locationOf, partyLinks, websiteOf, type Origin } from "./partyData";
import "./party-catalog.css";

const catalogTabs: PartyTab[] = [
  { id: "companies", label: t("Empresas"), icon: "building" },
  { id: "suppliers", label: t("Fornecedores"), icon: "partner" },
];
const flow: PartyTab[] = [
  { id: "company", label: t("Empresa responsável"), icon: "building" },
  { id: "product", label: t("Produto"), icon: "cube" },
  { id: "batch", label: t("Lote de fabricação"), icon: "stack" },
  { id: "shipment", label: t("Lote de envio"), icon: "truck" },
];
const pageSize = 4;
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase(locale).trim();
const total = (records: CatalogRow[]) => records.filter((item) => !item.archivedAt).length;

function Overview({ admin, dirty, saving, onRefresh }: {
  admin: boolean; dirty: boolean; saving: boolean; onRefresh: () => void;
}) {
  return <div className="party-overview">
    <header className="party-heading">
      <span className="party-eyebrow">{t("Gestão da cadeia de fornecimento")}</span>
      <button type="button" className="party-refresh" disabled={saving} onClick={onRefresh}>
        <PartyIcon name="refresh" />{dirty ? t("Descartar teste e recarregar") : t("Atualizar dados")}
      </button>
      <h1>{t("Empresas e Fornecedores")}</h1>
      <p>{t("Gerencie as empresas responsáveis pela operação e seus parceiros de fornecimento.")}</p>
      <small>{admin ? t("Alterações salvas ficam disponíveis na demonstração pública.") : t("Ambiente de teste · As alterações duram até você sair ou recarregar.")}</small>
    </header>
    <section className="party-flow party-panel" aria-label={t("Como funciona")}>
      <div className="party-flow-title"><PartyIcon name="info" /><div><h2>{t("Como funciona")}</h2><p>{t("Vínculo, origem e rastreabilidade em uma única cadeia.")}</p></div></div>
      <ol>{flow.map((item, index) => <li key={item.id}>
        {index > 0 && <span className="party-flow-arrow"><PartyIcon name="doubleArrow" /></span>}
        <PartyIcon name={item.icon} /><span>{item.label}</span>
      </li>)}</ol>
    </section>
  </div>;
}

function EnterpriseSummary({ workspace }: { workspace: Workspace }) {
  const metrics = [
    { id: "products", label: t("Prod. cadastrados"), icon: "cube", count: total(workspace.products) },
    { id: "companies", label: t("Empresas"), icon: "building", count: total(workspace.companies) },
    { id: "suppliers", label: t("Fornecedores"), icon: "partner", count: total(workspace.suppliers) },
  ] as const;
  return <section className="party-enterprise party-panel" aria-label={t("Resumo do TracePass Enterprise")}>
    <div className="party-enterprise-brand"><TracePassMark /><div>
      <h2>{t("TracePass Enterprise")}</h2><p>{t("Controle, vínculo e rastreabilidade da origem ao destino, conectando empresas, fornecedores, produtos e lotes.")}</p>
    </div></div>
    <dl>{metrics.map((item) => <div key={item.id}><dt><PartyIcon name={item.icon} />{item.label}</dt><dd>{item.count}</dd></div>)}</dl>
  </section>;
}

function PartyCard({ row, profile, workspace, selected, onSelect }: {
  row: CatalogRow; profile: Profile; workspace: Workspace; selected: boolean; onSelect: () => void;
}) {
  const { products, suppliers, company, ownCompany } = partyLinks(workspace, profile);
  const site = websiteOf(row);
  return <button type="button" className="party-card party-panel" aria-pressed={selected} onClick={onSelect}>
    <Photo row={row} />
    <span className="party-card-identity">
      <strong>{titleOf(row)}</strong>
      <small><PartyIcon name="pin" />{locationOf(row) || t("Localização não informada")}</small>
      {site && <small><PartyIcon name="link" />{site.hostname}</small>}
    </span>
    <span className="party-card-facts">
      <small><PartyIcon name="cube" />{products.length} {products.length === 1 ? t("produto") : t("produtos")}</small>
      <span className="party-tag">{ownCompany ? t("Empresa responsável") : t("Fornecedor")}</span>
      <small><PartyIcon name="link" />{ownCompany
        ? suppliers.length + (suppliers.length === 1 ? t(" parceiro vinculado") : t(" parceiros vinculados"))
        : company ? t("1 empresa vinculada") : t("Sem empresa vinculada")}</small>
    </span>
    <PartyIcon name="arrow" />
  </button>;
}

export default function PartyCatalog({ workspace, admin, dirty, saving, hidden, tab, selection, onTab, onSelect, onRefresh,
  onCreate, onEdit, onProduct, onSupplier, onOpenProduct, onShipment, onCatalog }: {
  workspace?: Workspace; admin: boolean; dirty: boolean; saving: boolean; hidden: boolean;
  tab: Profile["collection"]; selection?: Profile; onTab: (kind: Profile["collection"]) => void;
  onSelect: (profile: Profile) => void; onRefresh: () => void; onCreate: () => void;
  onEdit: (row: CatalogRow, collection: Profile["collection"]) => void;
  onProduct: (companyId: string, supplierId?: string, origin?: Origin) => void;
  onSupplier: (companyId: string) => void; onOpenProduct: (id: string) => void; onShipment: (id: string) => void; onCatalog: () => void;
}) {
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState("default");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const profileArea = useRef<HTMLElement>(null);
  const rows = (workspace?.[tab] ?? []).filter((row) => !row.archivedAt);
  const search = normalize(query);
  const results = rows.filter((row) => (status === "all" || (status === "active" ? row.status === "ACTIVE" : row.status !== "ACTIVE"))
    && normalize([titleOf(row), row.legalName, row.taxId, row.code, row.id, row.city].map(valueOf).join(" ")).includes(search));
  if (order !== "default") {
    results.sort((a, b) => titleOf(a).localeCompare(titleOf(b), locale) * (order === "az" ? 1 : -1));
  }
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const visible = results.slice(start, start + pageSize);
  const selected = (selection?.collection === tab ? rows.find((row) => row.id === selection.id) : undefined) ?? visible[0];
  const profile = selected ? { collection: tab, id: selected.id } : undefined;
  const canCreate = tab === "companies" || workspace?.companies.some((row) => !row.archivedAt && row.status === "ACTIVE");

  function select(row: Profile) {
    if (row.collection !== tab) {
      onTab(row.collection);
      setPage(1);
    }
    onSelect(row);
    if (window.matchMedia(t("(max-width: 900px)")).matches) {
      requestAnimationFrame(() => { profileArea.current?.focus(); });
    }
  }

  return <div className="party-workspace" hidden={hidden}>
    <Overview admin={admin} dirty={dirty} saving={saving} onRefresh={onRefresh} />
    {workspace && <div className="party-grid">
      <section className="party-catalog" aria-label={t("Catálogo de empresas e fornecedores")}>
        <PartyTabs tabs={catalogTabs} selected={tab} onSelect={(kind) => {
          onTab(kind === "suppliers" ? "suppliers" : "companies"); setPage(1);
        }} prefix="party-catalog-" label={t("Tipo de cadastro")} />
        <div id="party-catalog-panel" role="tabpanel" aria-labelledby={"party-catalog-" + tab}>
          <div className="party-tools">
            <label className="party-search"><PartyIcon name="search" /><input type="search" aria-label={t("Buscar no catálogo")}
              placeholder={t("Buscar por nome, razão social, código…")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
            <details className="party-filters">
              <summary><PartyIcon name="filter" />{t("Filtros")}{status !== "all" || order !== "default" ? " •" : ""}</summary>
              <div className="party-filter-panel party-panel">
                <label>{t("Situação")}<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                  <option value="all">{t("Todas")}</option><option value="active">{t("Ativos")}</option><option value="other">{t("Outras situações")}</option>
                </select></label>
                <label>{t("Ordenação")}<select value={order} onChange={(event) => { setOrder(event.target.value); setPage(1); }}>
                  <option value="default">{t("Ordem de cadastro")}</option><option value="az">{t("Nome de A a Z")}</option><option value="za">{t("Nome de Z a A")}</option>
                </select></label>
              </div>
            </details>
          </div>
          <div className="party-cards">
            {visible.map((row) => <PartyCard key={row.id} workspace={workspace} row={row}
              profile={{ collection: tab, id: row.id }} selected={profile?.id === row.id}
              onSelect={() => select({ collection: tab, id: row.id })} />)}
            {!visible.length && <p className="party-empty">{rows.length ? t("Nenhum cadastro corresponde à busca ou aos filtros.")
              : tab === "companies" ? t("Nenhuma empresa cadastrada.") : t("Nenhum fornecedor cadastrado.")}</p>}
          </div>
          <div className="party-catalog-footer">
            <span role="status">{results.length ? t("Mostrando ") + (start + 1) + "–" + (start + visible.length) + t(" de ") + results.length : t("0 resultados")}</span>
            {pages > 1 && <nav className="party-pagination" aria-label={t("Páginas do catálogo")}>
              <button type="button" aria-label={t("Página anterior")} disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>
              <span>{t("Página ")}{currentPage}{t(" de ")}{pages}</span>
              <button type="button" aria-label={t("Próxima página")} disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>›</button>
            </nav>}
          </div>
          <button className="party-create" type="button" onClick={onCreate}><PartyIcon name="plus" />
            {tab === "companies" || !canCreate ? t("Cadastrar empresa") : t("Cadastrar fornecedor")}
          </button>
        </div>
      </section>
      <section className="party-detail" tabIndex={-1} ref={profileArea} aria-label={t("Resumo e perfil do cadastro")}>
        <EnterpriseSummary workspace={workspace} />
        {profile ? <PartyProfile key={profile.collection + profile.id} workspace={workspace} profile={profile} admin={admin}
          onParty={select} onEdit={(row) => onEdit(row, profile.collection)} onProduct={onProduct} onSupplier={onSupplier}
          onOpenProduct={onOpenProduct} onShipment={onShipment} onCatalog={onCatalog} />
          : <p className="party-empty">{t("Selecione um cadastro para consultar seu perfil.")}</p>}
      </section>
    </div>}
  </div>;
}
