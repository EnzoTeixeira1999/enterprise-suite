import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Workspace } from "../../services/demoWorkspace";
import { Status } from "../Catalog";
import { nextShipmentAction, titleOf, type Shipment } from "../model";
import PartyIcon from "../parties/PartyIcon";
import RouteMap from "../RouteMap";
import ShipmentGuide from "../ShipmentGuide";
import { guidedStopId } from "../../services/operationsDemo";
import { useNotify } from "../../components/notificationContext";
import { downloadShippingPassport, shipmentDate, shippingEvents, shippingRecord } from "../shipping/shippingData";
import { usePublishedShipping } from "../shipping/usePublishedShipping";
import { movementStagesFor } from "./movementData";

const views = [
  ["overview", "Visão geral", "route"], ["timeline", "Linha do tempo", "clock"], ["route", "Rota e mapa", "pin"],
  ["documents", "Documentos", "stack"], ["passport", "Passaporte", "link"], ["history", "Histórico", "refresh"],
] as const;
type DetailView = typeof views[number][0];
const stageIcons = ["cube", "stack", "cube", "truck", "route", "check"] as const;

function MovementTimeline({ shipment }: { shipment: Shipment }) {
  const stageDescriptions = [
    "Vinculação do lote de envio.", "Separação dos itens do lote de origem.", "Preparação dos volumes para expedição.",
    "Confirmação de saída na origem.", "Trajeto entre origem e destino.", "Conferência final no destino.",
  ];
  return <section className="movement-panel movement-timeline">
    <h2>Linha do tempo da movimentação</h2>
    <ol>{movementStagesFor(shipment).map((stage, index) => <li key={stage.label} data-state={stage.state}
      aria-current={stage.state === "current" ? "step" : undefined}>
      <span className="movement-timeline-marker" aria-hidden="true">{stage.state === "done" && <PartyIcon name="check" />}</span>
      <PartyIcon name={stageIcons[index]} />
      <div><strong>{stage.label}</strong><p>{stageDescriptions[index]}</p></div>
      <small>{stage.at ? <time dateTime={stage.at}>{shipmentDate(stage.at)}</time>
        : stage.historical ? "Registro anterior" : stage.state === "current" ? "Etapa atual" : "Pendente"}</small>
    </li>)}</ol>
  </section>;
}

function MovementRoute({ shipment, full }: { shipment: Shipment; full: boolean }) {
  const [stopId, setStopId] = useState<string>();
  const confirmed = shipment.stops.filter((stop) => stop.confirmedAt).length;
  const percent = shipment.stops.length ? Math.round(confirmed / shipment.stops.length * 100) : 0;
  return <section className="movement-panel movement-route" data-expanded={full}>
    <h2><PartyIcon name="pin" />Rota da movimentação</h2>
    {shipment.stops.length ? <>
      <RouteMap stops={shipment.stops} selected={stopId} showPlannedConnection showRouteMetrics />
      <div className="movement-route-progress"><PartyIcon name="route" /><span><strong>{percent}%</strong> · {confirmed}/{shipment.stops.length} pontos confirmados</span>
        <progress max={100} value={percent} aria-label="Pontos confirmados da rota" /></div>
      <ol className="movement-stops" aria-label="Paradas da rota">
        {shipment.stops.map((stop, index) => <li key={stop.id}><button type="button" aria-pressed={stopId === stop.id}
          onClick={() => setStopId(stopId === stop.id ? undefined : stop.id)} title={stop.confirmedAt ? shipmentDate(stop.confirmedAt) : "Planejada"}>
          <PartyIcon name={stop.confirmedAt ? "check" : "pin"} />{stop.name}
          {full && <small>{index === 0 ? "Origem" : index === shipment.stops.length - 1 ? "Destino" : "Parada"} · {stop.confirmedAt ? shipmentDate(stop.confirmedAt) : "Planejada"}</small>}
        </button></li>)}
      </ol>
    </> : <p className="movement-empty">Nenhum ponto de rota registrado.</p>}
  </section>;
}

export default function MovementDetails({ shipment, workspace, revision, saving, register, introduction, sessionOnly, onBack, onEdit, onPassport, onSave }: {
  shipment: Shipment; workspace: Workspace; revision?: number; saving: boolean; register: boolean; introduction: boolean; sessionOnly: boolean;
  onBack: () => void; onEdit: () => void; onPassport: () => void;
  onSave: (apply: (draft: Workspace) => void) => Promise<boolean>;
}) {
  const [view, setView] = useState<DetailView>("overview");
  const [sharing, setSharing] = useState(false);
  const notify = useNotify();
  const heading = useRef<HTMLHeadingElement>(null);
  const workflow = useRef<HTMLElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const { publishedUrl, availability } = usePublishedShipping(shipment.id, revision, true, sessionOnly);
  const nextAction = nextShipmentAction(shipment);
  const practiceStop = introduction ? shipment.stops.find((stop) => stop.id === guidedStopId) : undefined;
  const practiceConfirmed = practiceStop?.confirmedAt;
  const pointsConfirmed = shipment.stops.filter((stop) => stop.confirmedAt).length;
  const record = shippingRecord(workspace, shipment);
  const product = titleOf(record.product) || "Produto indisponível";
  const events = shippingEvents(shipment).reverse();
  const provenance = [
    ["building", "Empresa", record.company], ["cube", "Produto", product], ["stack", "Lote de origem", record.batch],
    ["truck", "Movimentação", shipment.code], ["file", "Passaporte", shipment.code],
  ] as const;

  useEffect(() => {
    const target = register ? workflow.current : heading.current;
    target?.focus();
  }, [register]);

  useEffect(() => {
    if (practiceConfirmed) confirmation.current?.focus({ preventScroll: true });
  }, [practiceConfirmed]);

  function moveTab(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = (index + views.length - 1) % views.length; break;
      case "ArrowRight": next = (index + 1) % views.length; break;
      case "Home": next = 0; break;
      case "End": next = views.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setView(views[next][0]);
    document.getElementById("movement-tab-" + views[next][0])?.focus();
  }

  async function sharePassport(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setSharing(false);
      notify("Link copiado.", "success");
    } catch {
      setSharing(true);
      notify("Não foi possível copiar automaticamente. Copie o link no campo exibido.");
    }
  }

  function openGuide() {
    if (view !== "overview") setView("overview");
    requestAnimationFrame(() => workflow.current?.focus());
  }

  const download = () => downloadShippingPassport(workspace, shipment);
  const info = <section className="movement-panel movement-info">
    <h2>Informações da movimentação</h2>
    <dl>
      {([["building", "Empresa responsável", record.company], ["cube", "Produto", product],
        ["partner", "Fornecedor", record.supplier || "Sem fornecedor vinculado"], ["stack", "Lote de fabricação", record.batch],
        ["clock", "Vínculo da remessa", shipmentDate(shipment.assignedAt)], ["truck", "Lote de envio", shipment.code]] as const)
        .map(([icon, label, value]) => <div key={label}><dt><PartyIcon name={icon} />{label}</dt><dd>{value}</dd></div>)}
    </dl>
  </section>;
  const passport = <section className="movement-panel movement-passport">
    <header><span className="movement-badge"><PartyIcon name="file" /></span><div><h2>Passaporte da Remessa</h2>
      <p>{sessionOnly ? "Consulta da sessão de teste." : "Rastreabilidade do produto e desta movimentação."}</p></div></header>
    <div className="movement-passport-content">
      {publishedUrl ? <a className="movement-qr" href={publishedUrl} aria-label="Abrir passaporte público">
        <QRCodeSVG value={publishedUrl} size={140} marginSize={3} title="QR Code do passaporte publicado" />
      </a> : <div className="movement-qr movement-qr--empty"><PartyIcon name="link" /><small>{availability}</small></div>}
      <div><h3>{shipment.code}</h3><dl>
        <div><dt>Produto</dt><dd>{product}</dd></div>
        <div><dt>Lote de fabricação</dt><dd>{record.batch}</dd></div>
        <div><dt>Remessa</dt><dd>{shipment.code}</dd></div>
        <div><dt>Vinculado em</dt><dd>{shipmentDate(shipment.assignedAt)}</dd></div>
      </dl></div>
    </div>
    <button className="movement-primary" type="button" onClick={onPassport}><PartyIcon name="link" />Abrir passaporte completo<PartyIcon name="arrow" /></button>
  </section>;
  const links = <section className="movement-panel movement-links">
    <h2><PartyIcon name="route" />Vínculos de rastreabilidade</h2>
    <ol>{provenance.map(([icon, label, value]) => <li key={label}>
      <span className="movement-link-icon"><PartyIcon name={icon} /></span><strong>{label}</strong><small>{value}</small>
    </li>)}</ol>
  </section>;

  return <div className="movement-detail">
    <header className="movement-detail-header">
      <div className="movement-heading">
        <p className="movement-eyebrow">{introduction ? "Demonstração guiada" : "Rastreabilidade operacional"}</p>
        <h1 ref={heading} tabIndex={-1}>{introduction ? "Acompanhe uma remessa" : "Movimentação – Detalhes"}</h1>
        <p>{introduction ? "Confirme a próxima parada e veja o que muda na rota e no histórico." : "Registro da movimentação com rota, eventos e passaporte vinculado."}</p>
      </div>
      {!introduction && <div className="movement-actions">
        <button type="button" disabled={!publishedUrl} title={!publishedUrl ? availability : undefined}
          onClick={() => { if (publishedUrl) void sharePassport(publishedUrl); }}><PartyIcon name="link" />Compartilhar</button>
        <button type="button" onClick={download}><PartyIcon name="download" />Baixar relatório</button>
        <button className="movement-primary" type="button" onClick={onPassport}><PartyIcon name="file" />Ver passaporte</button>
      </div>}
    </header>
    {sharing && publishedUrl && <div className="movement-share">
      <label>Link do passaporte publicado<input readOnly value={publishedUrl} onFocus={(event) => event.target.select()} /></label>
      <button type="button" onClick={() => setSharing(false)}>Fechar</button>
    </div>}
    <div className="movement-detail-toolbar" data-guided={introduction}>
      <button type="button" onClick={onBack}>{introduction ? "Explorar painel" : "← Voltar para Movimentações"}</button>
      {!introduction && <div className="movement-actions">
        <button type="button" onClick={onEdit}><PartyIcon name="edit" />Editar envio e trajetória</button>
      </div>}
    </div>
    <section className="movement-summary" aria-label="Resumo do envio">
      <span className="movement-badge"><PartyIcon name="truck" /></span>
      <div className="movement-summary-name"><small>Remessa</small><h2>{shipment.code}</h2><p>{product} · Lote de fabricação {record.batch}</p></div>
      <Status shipment={shipment} />
      <dl>
        {([["cube", "Quantidade", record.quantity], ["clock", "Saída", shipmentDate(shipment.stops[0]?.confirmedAt)],
          ["pin", "Destino", record.destination], ["check", "Chegada", shipmentDate(shipment.stops.at(-1)?.confirmedAt)]] as const)
          .map(([icon, label, value]) => <div key={label}><dt><PartyIcon name={icon} />{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </section>
    {introduction ? <section className="movement-introduction" aria-label="Demonstração da remessa">
      {practiceConfirmed ? <div className="movement-panel movement-demo-success" ref={confirmation} tabIndex={-1}>
        <div role="status">
          <h2><PartyIcon name="check" />Passagem por {practiceStop.name} confirmada</h2>
          <p>O evento foi registrado em {shipmentDate(practiceConfirmed)}. Agora a remessa tem <strong>{pointsConfirmed} de {shipment.stops.length} pontos confirmados</strong>.</p>
        </div>
        <div className="movement-actions">
          <button type="button" className="movement-primary" onClick={onPassport}>Ver passaporte da sessão<PartyIcon name="arrow" /></button>
          <button type="button" onClick={() => {
            setView("history");
            document.getElementById("movement-tab-history")?.focus();
          }}>Ver evento no histórico</button>
        </div>
      </div> : <ShipmentGuide shipment={shipment} saving={saving} onSave={onSave} compact />}
      <p className="movement-session-note">Dados de exemplo. Alterações valem somente nesta sessão.</p>
    </section> : <div className="movement-next-action">
      {nextAction && <button type="button" className="movement-primary" onClick={openGuide}><PartyIcon name="arrow" />{nextAction}</button>}
      <button type="button" onClick={openGuide}>Passo a passo do envio</button>
    </div>}
    <div className="movement-tabs" role="tablist" aria-label="Detalhes da movimentação">
      {views.map(([id, label, icon], index) => <button type="button" role="tab" key={id} id={"movement-tab-" + id}
        aria-selected={view === id} aria-controls={"movement-panel-" + id} tabIndex={view === id ? 0 : -1}
        onKeyDown={(event) => moveTab(event, index)} onClick={() => setView(id)}><PartyIcon name={icon} />{label}</button>)}
    </div>
    {views.map(([id]) => <div key={id} hidden={view !== id} role="tabpanel" id={"movement-panel-" + id}
      aria-labelledby={"movement-tab-" + id} className="movement-tab-panel">
      {view === id && <>
        {id === "overview" && <>
          <div className="movement-detail-columns">
            <MovementTimeline shipment={shipment} />
            <div className="movement-panel-stack"><MovementRoute shipment={shipment} full={false} />{info}</div>
            <div className="movement-panel-stack">{passport}{links}</div>
          </div>
          {!introduction && <section className="movement-workflow" ref={workflow} tabIndex={-1} aria-label="Passo a passo do envio">
            <ShipmentGuide shipment={shipment} saving={saving} onSave={onSave} />
          </section>}
        </>}
        {id === "timeline" && <MovementTimeline shipment={shipment} />}
        {id === "route" && <MovementRoute shipment={shipment} full />}
        {id === "documents" && <section className="movement-panel movement-documents"><h2>Documentos da remessa</h2>
          <p>O relatório reúne os dados, a trajetória e o histórico registrados para esta remessa.</p>
          <button type="button" onClick={download}><PartyIcon name="download" />Baixar relatório em HTML</button>
        </section>}
        {id === "passport" && <div className="movement-passport-tab">{passport}{links}</div>}
        {id === "history" && <section className="movement-panel movement-history"><h2>Histórico da movimentação ({events.length})</h2>
          {events.length ? <ol>{events.map((event, index) => <li key={event.at + index}><strong>{event.label}</strong>
            <time dateTime={event.at}>{shipmentDate(event.at)}</time></li>)}</ol> : <p>Nenhum evento registrado.</p>}
        </section>}
      </>}
    </div>)}
  </div>;
}
