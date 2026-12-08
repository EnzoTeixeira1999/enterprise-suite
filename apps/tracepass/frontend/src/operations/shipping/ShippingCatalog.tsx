import { language, locale, t } from "../../i18n";
import { useState } from "react";
import type { Workspace } from "../../services/demoWorkspace";
import { Photo, Status } from "../Catalog";
import { statusOf, titleOf, visibleShipments, type Shipment } from "../model";
import PartyIcon from "../parties/PartyIcon";
import { ShippingPassport } from "./ShippingPassport";
import { shippingRecord } from "./shippingData";
import { usePublishedShipping } from "./usePublishedShipping";

const steps = [
  ["building", t("Empresa"), t("responsável")], ["cube", t("Produto"), t("cadastrado")],
  ["stack", t("Lote de fabricação"), t("origem")], ["truck", t("Lote de envio"), t("remessa")],
] as const;
const pageSize = 4;
const shortDate = new Intl.DateTimeFormat(locale);

export default function ShippingCatalog({ workspace, selected, hidden, sessionOnly, dirty, saving, revision, onSelect, onRefresh, onCreate, onMovement, onEdit }: {
  workspace?: Workspace; selected: string; hidden: boolean; sessionOnly: boolean; dirty: boolean; saving: boolean; revision?: number;
  onSelect: (id: string) => void; onRefresh: () => void; onCreate: () => void;
  onMovement: (id: string) => void; onEdit: (shipment: Shipment) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [page, setPage] = useState(() => {
    const index = visibleShipments(workspace).findIndex((shipment) => shipment.id === selected);
    return index < 0 ? 0 : Math.floor(index / pageSize);
  });
  const search = query.trim().toLocaleLowerCase(locale);
  const shipments = visibleShipments(workspace);
  const matches = workspace ? shipments.filter((shipment) => {
    if (status && statusOf(shipment).color !== status) return false;
    if (!search) return true;
    const record = shippingRecord(workspace, shipment);
    return [shipment.code, titleOf(record.product), record.company, record.origin, record.destination, record.batch]
      .join(" ").toLocaleLowerCase(locale).includes(search);
  }) : [];
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = matches.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const shipment = visible.find((row) => row.id === selected) ?? visible[0];
  const id = shipment?.id;
  const { publishedUrl, availability } = usePublishedShipping(id, revision, !hidden, sessionOnly);

  return <div className="shipping-catalog" hidden={hidden}>
    <header className="shipping-top">
      <div className="shipping-title"><p>{t("Rastreabilidade de envio")}</p><h1>{t("Lotes de Envio")}</h1>
        <p>{t("Gerencie os lotes de envio, consulte o passaporte da remessa e acompanhe toda a movimentação.")}</p>
      </div>
      <div className="shipping-toolbar">
        <button type="button" disabled={saving} onClick={onRefresh}><PartyIcon name="refresh" />{dirty ? t("Descartar teste e recarregar") : t("Atualizar dados")}</button>
        <button className="shipping-primary" type="button" disabled={!id} onClick={() => { if (id) onMovement(id); }}><PartyIcon name="plus" />{t("Adicionar movimentação")}</button>
      </div>
    </header>
    <section className="shipping-guide" aria-label={t("Como funciona")}>
      <div><PartyIcon name="info" /><span><h2>{t("Como funciona")}</h2><p>{t("Rastreabilidade completa do envio, do lote de fabricação à entrega.")}</p></span></div>
      <ol>{steps.map(([icon, label, sub], index) => <li key={label}>
        {index > 0 && <span className="party-flow-arrow"><PartyIcon name="doubleArrow" /></span>}
        <PartyIcon name={icon} /><strong>{label}</strong><span>({sub})</span>
      </li>)}</ol>
    </section>
    <div className="shipping-columns">
      <section className="shipping-list" aria-label={t("Catálogo de lotes de envio")}>
        <header><h2>{t("Catálogo de Lotes de Envio ")}<span>({shipments.length})</span></h2>
          <button className="shipping-create" type="button" disabled={!workspace || saving} onClick={onCreate}><PartyIcon name="plus" />{language === "en" ? t("Novo lote de envio") : "Novo lote"}</button>
        </header>
        <div className="shipping-search"><label><PartyIcon name="search" />
          <input type="search" aria-label={t("Buscar lotes de envio")} placeholder={t("Buscar por código, produto ou empresa…")} value={query}
            onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        </label>
          <button type="button" aria-expanded={filtersVisible} aria-controls="shipping-status-filter" onClick={() => setFiltersVisible(!filtersVisible)}><PartyIcon name="filter" />{t("Filtros")}{status ? " (1)" : ""}</button>
        </div>
        <label className="shipping-filter" id="shipping-status-filter" hidden={!filtersVisible}>{t("Status")}<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
            <option value="">{t("Todos os status")}</option><option value="red">{t("Não enviado")}</option>
            <option value="yellow">{t("Em trânsito")}</option><option value="green">{t("Concluído")}</option>
          </select>
        </label>
        <div className="shipping-list-rows">
          {workspace && visible.map((row) => {
            const record = shippingRecord(workspace, row);
            return <button type="button" className="shipping-row" key={row.id} aria-pressed={row.id === id} onClick={() => {
              onSelect(row.id);
              if (window.matchMedia(t("(max-width: 780px)")).matches) {
                window.requestAnimationFrame(() => document.querySelector<HTMLElement>(".shipping-passport")?.focus());
              }
            }}>
              <Photo row={record.product} />
              <span className="shipping-row-info">
                <strong>{row.code}</strong><span>{titleOf(record.product) || t("Produto indisponível")}</span>
                <span><PartyIcon name="building" />{record.company}</span>
                <span><PartyIcon name="clock" />{Number.isFinite(Date.parse(row.assignedAt)) ? shortDate.format(new Date(row.assignedAt)) : "—"}</span>
              </span>
              <span className="shipping-row-meta"><Status shipment={row} /><strong>{record.quantity}</strong></span>
              <PartyIcon name="arrow" />
            </button>;
          })}
          {workspace && !matches.length && <p className="shipping-empty" role="status">{query || status ? t("Nenhum envio corresponde à busca.") : t("Crie um lote de envio a partir de um lote de fabricação.")}</p>}
        </div>
        {!!matches.length && <footer><span>{t("Mostrando ")}{currentPage * pageSize + 1}–{currentPage * pageSize + visible.length}{t(" de ")}{matches.length}</span>
          <nav aria-label={t("Páginas de lotes de envio")}>
            <button type="button" disabled={currentPage === 0} aria-label={t("Página anterior")} onClick={() => setPage(currentPage - 1)}>‹</button>
            <span aria-live="polite">{currentPage + 1}/{lastPage + 1}</span>
            <button type="button" disabled={currentPage === lastPage} aria-label={t("Próxima página")} onClick={() => setPage(currentPage + 1)}>›</button>
          </nav>
        </footer>}
      </section>
      {workspace && shipment && <ShippingPassport key={shipment.id} shipment={shipment} workspace={workspace} publishedUrl={publishedUrl} sessionOnly={sessionOnly}
        availability={availability}
        onEdit={() => onEdit(shipment)} />}
    </div>
  </div>;
}
