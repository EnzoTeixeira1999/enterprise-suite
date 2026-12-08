import { t } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import type { Workspace } from "../../services/demoWorkspace";
import { Photo, Status } from "../Catalog";
import { titleOf, valueOf, visibleShipments } from "../model";
import PartyIcon from "../parties/PartyIcon";
import { shipmentDate, shippingRecord } from "../shipping/shippingData";
import { confirmedStops, movementIncidentCount, matchesMovementFilter, movementFilters, movementSearchKey, movementStagesFor, type MovementFilter } from "./movementData";
import "./movements.css";

const guide = [["stack", t("Lote de origem")], ["cube", t("Separação")], ["route", t("Expedição")], ["truck", t("Transporte")], ["pin", t("Recebimento")]] as const;
const metricIcons = ["truck", "play", "check", "warning", "pause"] as const;
const metricLabels = [t("Movimentações totais"), t("Em andamento"), t("Concluídas"), t("Ocorrências"), t("Paradas confirmadas")];
const pageSize = 4;

export default function MovementsHub({ workspace, hidden, dirty, saving, hasBatch, hasCompany, onRefresh, onOpen, onCreate }: {
  workspace?: Workspace; hidden: boolean; dirty: boolean; saving: boolean; hasBatch: boolean; hasCompany: boolean;
  onRefresh: () => void; onOpen: (id: string, register?: boolean) => void; onCreate: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MovementFilter>("all");
  const [page, setPage] = useState(0);
  const [list, setList] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registration, setRegistration] = useState("");
  const [lastOpened, setLastOpened] = useState("");
  const registrationField = useRef<HTMLSelectElement>(null);
  const shipments = visibleShipments(workspace);
  const eligible = shipments.filter((shipment) => matchesMovementFilter(shipment, "active"));
  const selectedRegistration = eligible.find((shipment) => shipment.id === registration);
  const records = workspace ? shipments.map((shipment) => ({ shipment, record: shippingRecord(workspace, shipment) })) : [];
  const terms = movementSearchKey(query.trim()).split(/\s+/).filter(Boolean);
  const matches = records.filter(({ shipment, record }) => {
    const text = movementSearchKey([shipment.code, titleOf(record.product), record.batch, record.company, ...shipment.stops.map((stop) => stop.name)].join(" "));
    return matchesMovementFilter(shipment, filter) && terms.every((term) => text.includes(term));
  }).sort((a, b) => Number(movementIncidentCount(b.shipment) > 0) - Number(movementIncidentCount(a.shipment) > 0));
  const lastPage = Math.max(0, Math.ceil(matches.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const first = currentPage * pageSize;
  const visible = matches.slice(first, first + pageSize);
  const count = (value: MovementFilter) => shipments.filter((shipment) => matchesMovementFilter(shipment, value)).length;
  const totals = [shipments.length, eligible.length, count("done"),
    shipments.reduce((total, shipment) => total + movementIncidentCount(shipment), 0),
    shipments.reduce((total, shipment) => total + confirmedStops(shipment), 0)];
  const openedCard = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!hidden && lastOpened) openedCard.current?.focus();
  }, [hidden, lastOpened]);

  const activeCard = visible.find(({ shipment }) => shipment.id === lastOpened)?.shipment.id
    ?? visible.find(({ shipment }) => matchesMovementFilter(shipment, "transit"))?.shipment.id
    ?? visible[0]?.shipment.id;
  const legacy = workspace?.batches.filter((row) => !row.archivedAt && workspace.movements.some((event) => event.batchId === row.id && !event.archivedAt)) ?? [];

  function changeFilter(value: MovementFilter) {
    setFilter(value);
    setPage(0);
  }

  function open(id: string, register = false) {
    setLastOpened(id);
    setRegistering(false);
    onOpen(id, register);
  }

  return <div className="movement-hub" hidden={hidden}>
    <header className="movement-hero">
      <span className="movement-hero-scene" aria-hidden="true" />
      <div className="movement-heading">
        <p className="movement-eyebrow">{t("Rastreabilidade operacional")}</p>
        <h1>{t("Movimentações")}</h1>
        <p>{t("Acompanhe cada etapa da remessa, do lote de fabricação ao recebimento final.")}</p>
      </div>
      <div className="movement-actions">
        <button type="button" disabled={saving} onClick={onRefresh}><PartyIcon name="refresh" />{dirty ? t("Descartar teste e recarregar") : t("Atualizar dados")}</button>
        <button type="button" className="movement-primary" disabled={!workspace} aria-expanded={registering} aria-controls="movement-registration"
          onClick={() => { setRegistering(!registering); if (!registering) requestAnimationFrame(() => registrationField.current?.focus()); }}>
          <PartyIcon name="plus" />{t("Registrar movimentação")}</button>
      </div>
    </header>
    <div className="movement-registration" id="movement-registration" hidden={!registering}>
      {eligible.length ? <form onSubmit={(event) => { event.preventDefault(); if (selectedRegistration) open(selectedRegistration.id, true); }}>
        <label>{t("Remessa para registrar")}<select ref={registrationField} required value={registration} onChange={(event) => setRegistration(event.target.value)}>
            <option value="">{t("Selecione um envio")}</option>
            {eligible.map((shipment) => <option key={shipment.id} value={shipment.id}>{shipment.code} · {shipment.stops.at(-1)?.name}</option>)}
          </select>
        </label>
        <button type="submit" className="movement-primary" disabled={!selectedRegistration}>{t("Abrir passo a passo")}</button>
      </form> : <p>{t("Crie um lote de envio para iniciar uma nova movimentação.")}</p>}
      <button type="button" onClick={onCreate}>{hasBatch ? t("Criar lote de envio") : hasCompany ? t("Abrir catálogo de produtos") : t("Cadastrar empresa")}</button>
    </div>
    <section className="movement-guide" aria-label={t("Como funciona")}>
      <div><PartyIcon name="info" /><span><h2>{t("Como funciona")}</h2><p>{t("Fluxo completo da movimentação da remessa na cadeia logística.")}</p></span></div>
      <ol>{guide.map(([icon, label], index) => <li key={label}>
        {index > 0 && <span className="party-flow-arrow"><PartyIcon name="doubleArrow" /></span>}
        <PartyIcon name={icon} /><span>{label}</span>
      </li>)}</ol>
    </section>
    <nav className="movement-metrics" aria-label={t("Indicadores operacionais")}>
      {movementFilters.slice(0, 5).map(([value], index) => <button key={value} type="button" aria-pressed={filter === value}
        onClick={() => changeFilter(value)}>
        <PartyIcon name={metricIcons[index]} /><span><strong>{totals[index]}</strong>{metricLabels[index]}</span>
      </button>)}
    </nav>
    <div className="movement-controls">
      <label className="movement-search"><PartyIcon name="search" />
        <input type="search" aria-label={t("Buscar movimentações")} placeholder={t("Buscar por código, produto, lote, empresa, rota ou cidade…")} value={query}
          onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
      </label>
      <button type="button" aria-expanded={showFilters} aria-controls="movement-filters" onClick={() => setShowFilters(!showFilters)}>
        <PartyIcon name="filter" />{t("Filtros")}{filter !== "all" ? " (1)" : ""}
      </button>
      <div className="movement-chips" aria-label={t("Filtros rápidos")}>
        {movementFilters.slice(0, 5).map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value}
          onClick={() => changeFilter(value)}>{label} ({count(value)})</button>)}
      </div>
      <div className="movement-layout" aria-label={t("Formato dos resultados")}>
        <button type="button" aria-label={t("Visualizar em grade")} aria-pressed={!list} onClick={() => setList(false)}><PartyIcon name="grid" /></button>
        <button type="button" aria-label={t("Visualizar em lista")} aria-pressed={list} onClick={() => setList(true)}><PartyIcon name="list" /></button>
      </div>
    </div>
    <label className="movement-filter" id="movement-filters" hidden={!showFilters}>{t("Status ou categoria")}<select value={filter} onChange={(event) => {
        const option = movementFilters.find(([value]) => value === event.target.value);
        if (option) changeFilter(option[0]);
      }}>{movementFilters.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    </label>
    <div className="movement-cards" data-layout={list ? "list" : "grid"}>
      {visible.map(({ shipment, record }) => <article className="movement-card" key={shipment.id} data-featured={shipment.id === activeCard}>
        <button className="movement-card-open" type="button" ref={shipment.id === lastOpened ? openedCard : undefined} aria-label={t("Abrir movimentação ") + shipment.code} onClick={() => open(shipment.id)} />
        <div className="movement-card-main">
          <Photo row={record.product} />
          <div className="movement-card-id">
            <h2>{shipment.code}</h2><p>{titleOf(record.product) || t("Produto indisponível")}</p>
            <div><PartyIcon name="stack" /><span>{t("Lote ")}{record.batch}</span></div>
            <div><PartyIcon name="building" /><span>{record.company}</span></div>
          </div>
          <div className="movement-card-route">
            <div className="movement-card-status"><Status shipment={shipment} />{movementIncidentCount(shipment) > 0 && <span className="movement-incident">{t("Ocorrência")}</span>}</div>
            <div><PartyIcon name="pin" /><span>{record.origin} → {record.destination}</span></div>
            <div><PartyIcon name="clock" /><span>{shipmentDate(shipment.stops[0]?.confirmedAt ?? shipment.assignedAt)}</span></div>
            <div><PartyIcon name="cube" /><span>{record.quantity}</span></div>
          </div>
          <PartyIcon name="arrow" />
        </div>
        <ol className="movement-mini" aria-label={t("Etapas do envio")}>
          {movementStagesFor(shipment).map((stage) => <li key={stage.label} data-state={stage.state}>
            <span className="movement-mini-dot" aria-hidden="true">{stage.state === "done" && <PartyIcon name="check" />}</span>
            <strong>{stage.label}</strong><small>{stage.at ? shipmentDate(stage.at) : stage.historical ? t("Registro anterior") : stage.state === "current" ? t("Em andamento") : t("Pendente")}</small>
          </li>)}
        </ol>
      </article>)}
    </div>
    {workspace && !matches.length && <p className="movement-empty" role="status">
      {shipments.length ? t("Nenhuma movimentação corresponde à busca e aos filtros.") : t("Crie o primeiro lote de envio para acompanhar a movimentação.")}
    </p>}
    {!!matches.length && <footer className="movement-pagination">
      <p aria-live="polite">{t("Mostrando ")}{first + 1}–{first + visible.length}{t(" de ")}{matches.length} {t("movimentações")}</p>
      <nav aria-label={t("Páginas de movimentações")}>
        <button type="button" aria-label={t("Página anterior")} disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>‹</button>
        {Array.from({ length: lastPage + 1 }, (_, index) => index).filter((index) => index === 0 || index === lastPage || Math.abs(currentPage - index) < 2)
          .map((index, position, pages) => <span key={index}>
            {position > 0 && index - pages[position - 1] > 1 && <span aria-hidden="true">…</span>}
            <button type="button" aria-current={index === currentPage ? "page" : undefined} aria-label={t("Página ") + (index + 1)} onClick={() => setPage(index)}>{index + 1}</button>
          </span>)}
        <button type="button" aria-label={t("Próxima página")} disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>›</button>
      </nav>
    </footer>}
    {!!legacy.length && !query && filter === "all" && <details className="movement-legacy">
      <summary>{t("Passaportes de lotes anteriores")}</summary>
      <div className="ops-actions">{legacy.map((row) => <a key={row.id} href={"/laboratorio/publico/passport/" + encodeURIComponent(row.id)}
        target="_blank" rel="noreferrer">{valueOf(row.batchCode)}</a>)}</div>
    </details>}
  </div>;
}
