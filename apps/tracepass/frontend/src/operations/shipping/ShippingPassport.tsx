import { languageHref, t } from "../../i18n";
import TracePassMark from "../../components/TracePassMark";
import { FeedbackToast } from "../../components/Notifications";
import { useNotify } from "../../components/notificationContext";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Workspace } from "../../services/demoWorkspace";
import { getDemoShipment, readPublishedShipment } from "../../services/portfolioDemo";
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
    ["building", t("Empresa"), record.company], ["cube", t("Produto"), titleOf(record.product) || t("Produto indisponível")],
    ["stack", t("Lote de fabricação"), record.batch], ["truck", t("Remessa"), shipment.code],
  ] as const;

  async function share(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setSharing(false);
      notify(t("Link copiado."), "success");
    } catch {
      setSharing(true);
      notify(t("Não foi possível copiar automaticamente. Copie o link no campo exibido."));
    }
  }

  return <article className="shipping-passport" tabIndex={-1}>
    <header className="shipping-passport-heading">
      <span className="shipping-passport-icon"><PartyIcon name="truck" /></span>
      <div><h2>{t("Passaporte da Remessa")}</h2><p>{shipment.archivedAt ? t("Remessa arquivada") : sessionOnly ? t("Consulta da sessão de teste") : t("Detalhes e rastreabilidade da remessa.")}</p></div>
      <div className="shipping-passport-actions">
        {onEdit && <button type="button" onClick={onEdit}><PartyIcon name="edit" />{t("Editar envio")}</button>}
        <button type="button" disabled={!publishedUrl} title={!publishedUrl ? availability ?? t("O envio precisa estar publicado.") : undefined} onClick={() => { if (publishedUrl) void share(publishedUrl); }}><PartyIcon name="link" />{t("Compartilhar")}</button>
        <button type="button" onClick={() => downloadShippingPassport(workspace, shipment)}><PartyIcon name="download" />{t("Baixar passaporte")}</button>
      </div>
    </header>
    {sharing && publishedUrl && <div className="shipping-share">
      <label>{t("Link do passaporte publicado")}<input readOnly value={publishedUrl} onFocus={(event) => event.target.select()} /></label>
      <button type="button" onClick={() => setSharing(false)}>{t("Fechar")}</button>
    </div>}
    <div className="shipping-passport-body">
      <div className="shipping-profile">
        <Photo row={record.product} className="shipping-profile-photo" />
        <div>
          <div className="shipping-code"><div><small>{t("Remessa")}</small><h3>{shipment.code}</h3></div><Status shipment={shipment} /></div>
          <dl className="shipping-facts">
            <div><PartyIcon name="cube" /><dt>{t("Produto")}</dt><dd>{titleOf(record.product) || t("Indisponível")}</dd></div>
            <div><PartyIcon name="stack" /><dt>{t("Lote de fabricação")}</dt><dd>{record.batch}</dd></div>
            <div><PartyIcon name="building" /><dt>{t("Empresa responsável")}</dt><dd>{record.company}</dd></div>
            <div><PartyIcon name="partner" /><dt>{t("Fornecedor")}</dt><dd>{record.supplier || t("Sem fornecedor vinculado")}</dd></div>
          </dl>
        </div>
        <dl className="shipping-facts shipping-facts--route">
          <div><PartyIcon name="pin" /><dt>{t("Origem")}</dt><dd>{record.origin}</dd></div>
          <div><PartyIcon name="pin" /><dt>{t("Destino")}</dt><dd>{record.destination}</dd></div>
          <div><PartyIcon name="cube" /><dt>{t("Quantidade")}</dt><dd>{record.quantity}</dd></div>
          <div><PartyIcon name="clock" /><dt>{t("Vínculo da remessa")}</dt><dd>{shipmentDate(shipment.assignedAt)}</dd></div>
          <div><PartyIcon name="truck" /><dt>{t("Saída confirmada")}</dt><dd>{shipmentDate(shipment.stops[0]?.confirmedAt)}</dd></div>
          <div><PartyIcon name="clock" /><dt>{t("Chegada confirmada")}</dt><dd>{shipmentDate(shipment.stops.at(-1)?.confirmedAt)}</dd></div>
        </dl>
      </div>
      <section className="shipping-provenance" aria-label={t("Proveniência da remessa")}>
        <h3>{t("Proveniência da remessa")}</h3>
        <ol>{provenance.map(([icon, label, value], index) => <li key={label}>
          {index > 0 && <span className="shipping-provenance-arrow" aria-hidden="true">→</span>}
          <PartyIcon name={icon} /><strong>{label}</strong><span>{value}</span>
        </li>)}</ol>
      </section>
      <div className="shipping-tracking">
        <section className="shipping-route shipping-subpanel">
          <h3><PartyIcon name="pin" />{t("Rota da Remessa")}</h3>
          {shipment.stops.length ? <>
            <RouteMap stops={shipment.stops} selected={stopId} showPlannedConnection />
            <ol className="shipping-stops" aria-label={t("Paradas da remessa")}>{shipment.stops.map((stop) => <li key={stop.id}>
              <button type="button" aria-pressed={stopId === stop.id} onClick={() => setStopId(stopId === stop.id ? undefined : stop.id)} title={stop.confirmedAt ? shipmentDate(stop.confirmedAt) : t("Parada planejada")}>
                <span data-confirmed={!!stop.confirmedAt} />{t(stop.name)}
              </button>
            </li>)}</ol>
          </> : <p className="shipping-empty">{t("Nenhuma parada registrada.")}</p>}
          <div className="shipping-progress"><strong>{progress}%</strong><progress max={100} value={progress} aria-label={t("Progresso das paradas")} /><span>{confirmed}/{shipment.stops.length}{t(" confirmadas")}</span></div>
        </section>
        <section className="shipping-timeline shipping-subpanel">
          <h3><PartyIcon name="stack" />{t("Movimentações da Remessa (")}{history.length})</h3>
          {history.length ? <ol>{history.map((event, index) => <li key={event.at + index}>
            <span className="shipping-timeline-marker" aria-hidden="true" /><strong>{event.label}</strong><time dateTime={event.at}>{shipmentDate(event.at)}</time>
          </li>)}</ol> : <p className="shipping-empty">{t("Ainda não há movimentações registradas.")}</p>}
        </section>
        <section className="shipping-qr shipping-subpanel" aria-label={t("Acesso ao passaporte")}>
          {publishedUrl ? <>
            <a href={publishedUrl} aria-label={t("Abrir passaporte publicado")}><QRCodeSVG value={publishedUrl} size={132} marginSize={3} title={t("QR Code do passaporte publicado")} /></a>
            <strong>{t("Escaneie para abrir o passaporte")}</strong>
          </> : <>
            <PartyIcon name="link" /><strong>{t("Acesso ao passaporte")}</strong><p>{availability ?? t("Disponível quando o envio estiver publicado.")}</p>
          </>}
        </section>
      </div>
    </div>
  </article>;
}

export function PublicShippingPassport({ id }: { id: string }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof readPublishedShipment>> | undefined>(
    () => getDemoShipment(id) ?? undefined,
  );
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    void readPublishedShipment(id).then((next) => {
      if (active) setResult(next);
    }).catch(() => {
      if (active && !getDemoShipment(id)) setFailed(true);
    });
    return () => { active = false; };
  }, [id]);
  return <main className="ops shipping-public">
    <a className="ops-logo" href={languageHref("/laboratorio")}><TracePassMark /> TracePass</a>
    {result && <ShippingPassport shipment={result.shipment} workspace={result.workspace} publishedUrl={new URL(publicShippingPath(id), window.location.origin).href} />}
    {result === null && <p role="status">{t("Este passaporte ainda não está disponível para consulta pública.")}</p>}
    {failed && <>
      <FeedbackToast message={t("Ocorreu um erro ao consultar o passaporte.")} tone="error" />
      <button type="button" onClick={() => window.location.reload()}>{t("Tentar novamente")}</button>
    </>}
    {result === undefined && !failed && <p role="status">{t("Carregando passaporte da remessa…")}</p>}
  </main>;
}
