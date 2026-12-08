import TracePassMark from "../../components/TracePassMark";
import { FeedbackToast } from "../../components/Notifications";
import { useNotify } from "../../components/notificationContext";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Workspace } from "../../services/demoWorkspace";
import { readPublishedShipment } from "../../services/portfolioDemo";
import { Photo, Status } from "../Catalog";
import { titleOf, type Shipment } from "../model";
import PartyIcon from "../parties/PartyIcon";
import RouteMap from "../RouteMap";
import { downloadShippingPassport, publicShippingPath, shipmentDate, shippingEvents, shippingRecord } from "./shippingData";
import "./shipping.css";

export function ShippingPassport({ shipment, workspace, publishedUrl, availability, sessionOnly, onEdit }: {
  shipment: Shipment; workspace: Workspace; publishedUrl?: string; availability?: string; sessionOnly?: boolean; onEdit?: () => void;
}) {
  const [stopId, setStopId] = useState<string>();
  const [sharing, setSharing] = useState(false);
  const notify = useNotify();
  const record = shippingRecord(workspace, shipment);
  const confirmed = shipment.stops.filter((stop) => stop.confirmedAt).length;
  const progress = shipment.stops.length ? Math.round(confirmed / shipment.stops.length * 100) : 0;
  const history = shippingEvents(shipment);
  const provenance = [
    ["building", "Empresa", record.company], ["cube", "Produto", titleOf(record.product) || "Produto indisponível"],
    ["stack", "Lote de fabricação", record.batch], ["truck", "Remessa", shipment.code],
  ] as const;

  async function share(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setSharing(false);
      notify("Link copiado.", "success");
    } catch {
      setSharing(true);
      notify("Não foi possível copiar automaticamente. Copie o link no campo exibido.");
    }
  }

  return <article className="shipping-passport" tabIndex={-1}>
    <header className="shipping-passport-heading">
      <span className="shipping-passport-icon"><PartyIcon name="truck" /></span>
      <div><h2>Passaporte da Remessa</h2><p>{shipment.archivedAt ? "Remessa arquivada" : sessionOnly ? "Consulta da sessão de teste" : "Detalhes e rastreabilidade da remessa."}</p></div>
      <div className="shipping-passport-actions">
        {onEdit && <button type="button" onClick={onEdit}><PartyIcon name="edit" />Editar envio</button>}
        <button type="button" disabled={!publishedUrl} title={!publishedUrl ? availability ?? "O envio precisa estar publicado." : undefined} onClick={() => { if (publishedUrl) void share(publishedUrl); }}><PartyIcon name="link" />Compartilhar</button>
        <button type="button" onClick={() => downloadShippingPassport(workspace, shipment)}><PartyIcon name="download" />Baixar passaporte</button>
      </div>
    </header>
    {sharing && publishedUrl && <div className="shipping-share">
      <label>Link do passaporte publicado<input readOnly value={publishedUrl} onFocus={(event) => event.target.select()} /></label>
      <button type="button" onClick={() => setSharing(false)}>Fechar</button>
    </div>}
    <div className="shipping-passport-body">
      <div className="shipping-profile">
        <Photo row={record.product} className="shipping-profile-photo" />
        <div>
          <div className="shipping-code"><div><small>Remessa</small><h3>{shipment.code}</h3></div><Status shipment={shipment} /></div>
          <dl className="shipping-facts">
            <div><PartyIcon name="cube" /><dt>Produto</dt><dd>{titleOf(record.product) || "Indisponível"}</dd></div>
            <div><PartyIcon name="stack" /><dt>Lote de fabricação</dt><dd>{record.batch}</dd></div>
            <div><PartyIcon name="building" /><dt>Empresa responsável</dt><dd>{record.company}</dd></div>
            <div><PartyIcon name="partner" /><dt>Fornecedor</dt><dd>{record.supplier || "Sem fornecedor vinculado"}</dd></div>
          </dl>
        </div>
        <dl className="shipping-facts shipping-facts--route">
          <div><PartyIcon name="pin" /><dt>Origem</dt><dd>{record.origin}</dd></div>
          <div><PartyIcon name="pin" /><dt>Destino</dt><dd>{record.destination}</dd></div>
          <div><PartyIcon name="cube" /><dt>Quantidade</dt><dd>{record.quantity}</dd></div>
          <div><PartyIcon name="clock" /><dt>Vínculo da remessa</dt><dd>{shipmentDate(shipment.assignedAt)}</dd></div>
          <div><PartyIcon name="truck" /><dt>Saída confirmada</dt><dd>{shipmentDate(shipment.stops[0]?.confirmedAt)}</dd></div>
          <div><PartyIcon name="clock" /><dt>Chegada confirmada</dt><dd>{shipmentDate(shipment.stops.at(-1)?.confirmedAt)}</dd></div>
        </dl>
      </div>
      <section className="shipping-provenance" aria-label="Proveniência da remessa">
        <h3>Proveniência da remessa</h3>
        <ol>{provenance.map(([icon, label, value], index) => <li key={label}>
          {index > 0 && <span className="shipping-provenance-arrow" aria-hidden="true">→</span>}
          <PartyIcon name={icon} /><strong>{label}</strong><span>{value}</span>
        </li>)}</ol>
      </section>
      <div className="shipping-tracking">
        <section className="shipping-route shipping-subpanel">
          <h3><PartyIcon name="pin" />Rota da Remessa</h3>
          {shipment.stops.length ? <>
            <RouteMap stops={shipment.stops} selected={stopId} showPlannedConnection />
            <ol className="shipping-stops" aria-label="Paradas da remessa">{shipment.stops.map((stop) => <li key={stop.id}>
              <button type="button" aria-pressed={stopId === stop.id} onClick={() => setStopId(stopId === stop.id ? undefined : stop.id)} title={stop.confirmedAt ? shipmentDate(stop.confirmedAt) : "Parada planejada"}>
                <span data-confirmed={!!stop.confirmedAt} />{stop.name}
              </button>
            </li>)}</ol>
          </> : <p className="shipping-empty">Nenhuma parada registrada.</p>}
          <div className="shipping-progress"><strong>{progress}%</strong><progress max={100} value={progress} aria-label="Progresso das paradas" /><span>{confirmed}/{shipment.stops.length} confirmadas</span></div>
        </section>
        <section className="shipping-timeline shipping-subpanel">
          <h3><PartyIcon name="stack" />Movimentações da Remessa ({history.length})</h3>
          {history.length ? <ol>{history.map((event, index) => <li key={event.at + index}>
            <span className="shipping-timeline-marker" aria-hidden="true" /><strong>{event.label}</strong><time dateTime={event.at}>{shipmentDate(event.at)}</time>
          </li>)}</ol> : <p className="shipping-empty">Ainda não há movimentações registradas.</p>}
        </section>
        <section className="shipping-qr shipping-subpanel" aria-label="Acesso ao passaporte">
          {publishedUrl ? <>
            <a href={publishedUrl} aria-label="Abrir passaporte publicado"><QRCodeSVG value={publishedUrl} size={132} marginSize={3} title="QR Code do passaporte publicado" /></a>
            <strong>Escaneie para abrir o passaporte</strong>
          </> : <>
            <PartyIcon name="link" /><strong>Acesso ao passaporte</strong><p>{availability ?? "Disponível quando o envio estiver publicado."}</p>
          </>}
        </section>
      </div>
    </div>
  </article>;
}

export function PublicShippingPassport({ id }: { id: string }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof readPublishedShipment>>>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void readPublishedShipment(id, controller.signal).then(setResult).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [id]);
  return <main className="ops shipping-public">
    <a className="ops-logo" href="/laboratorio"><TracePassMark /> TracePass</a>
    {result && <ShippingPassport shipment={result.shipment} workspace={result.workspace} publishedUrl={new URL(publicShippingPath(id), window.location.origin).href} />}
    {result === null && <p role="status">Este passaporte ainda não está disponível para consulta pública.</p>}
    {failed && <>
      <FeedbackToast message="Ocorreu um erro ao consultar o passaporte." tone="error" />
      <button type="button" onClick={() => window.location.reload()}>Tentar novamente</button>
    </>}
    {result === undefined && !failed && <p role="status">Carregando passaporte da remessa…</p>}
  </main>;
}
