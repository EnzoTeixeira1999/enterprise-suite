import { t } from "../i18n";
import { useState, type FormEvent } from "react";
import type { Workspace } from "../services/demoWorkspace";
import { dateTime, shipmentActionLabel, nextShipmentAction, saveShipment, shipmentProgress, type Shipment, type Stop } from "./model";

const labels = [t("Planejamento"), t("Separação"), t("Embalagem"), t("Expedição"), t("Transporte"), t("Recebimento")];
const pointLabel = (stop: Stop) => stop.kind === "customs" ? "Aduana"
  : stop.kind === "delivery" ? "Saída para entrega" : "Transferência";

function timestampInput() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export default function ShipmentGuide({ shipment, saving, compact = false, onSave }: {
  shipment: Shipment;
  saving: boolean;
  compact?: boolean;
  onSave: (apply: (next: Workspace) => void) => Promise<boolean>;
}) {
  const [showIncident, setShowIncident] = useState(false);
  const { current, pendingIndex, pendingStop, legacy, times } = shipmentProgress(shipment);
  const title = nextShipmentAction(shipment);
  const instructions = [
    "",
    t("Separe a quantidade indicada do lote de fabricação e confira o código e a validade."),
    t("Confira os volumes e aplique a identificação do envio antes de liberar para coleta."),
    t("Registre a data e hora em que a carga saiu da origem ou foi entregue à transportadora."),
    pendingStop ? t("Confirme a passagem por ") + t(pendingStop.name) + t(" quando ela ocorrer.") : "",
    t("Confira a quantidade e a integridade da carga no destino. Em caso de divergência, registre uma ocorrência."),
  ];

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    await onSave((next) => {
      const item = next.shipments?.find((record) => record.id === shipment.id);
      if (!item || JSON.stringify(item) !== JSON.stringify(shipment)) {
        throw new Error(t("O envio mudou. Confira a próxima etapa antes de confirmar."));
      }
      const at = new Date(String(fields.get("time"))).toISOString();
      const workflow = { ...item.workflow };
      const stops = item.stops.slice();
      if (current === 1) workflow.pickedAt = at;
      if (current === 2) workflow.packedAt = at;
      if (current === 3 || current === 4) stops[pendingIndex] = { ...pendingStop, confirmedAt: at };
      if (current === 5) workflow.receivedAt = at;
      const isIntermediate = current === 4 && pendingIndex !== shipment.stops.length - 1;
      const eventTitle = isIntermediate ? "Registrar " + pointLabel(pendingStop).toLowerCase() : title ?? "Etapa confirmada";
      const summary = current === 3 || current === 4 ? eventTitle + " · " + pendingStop.name : eventTitle;
      const note = String(fields.get("note") ?? "").trim();
      saveShipment(next, { ...item, workflow: legacy ? undefined : workflow, stops,
        history: [...item.history, { at, label: note ? summary + " — " + note : summary }] });
    });
  }

  async function addIncident(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const kind = String(fields.get("kind"));
    const note = String(fields.get("description")).trim();
    if (await onSave((next) => {
      const item = next.shipments?.find((record) => record.id === shipment.id);
      if (!item || !note) throw new Error(t("Informe o que ocorreu antes de salvar."));
      item.history.push({ at: new Date().toISOString(), label: "Ocorrência · " + kind + " — " + note });
    })) setShowIncident(false);
  }

  return <section className="ops-card ops-card-body ops-guide" aria-labelledby="ops-guide-title">
    <h2 id="ops-guide-title">{compact ? t("Sua tarefa na demonstração") : t("Passo a passo do envio")}</h2>
    {!compact && <ol className="ops-steps" aria-label={t("Progresso do envio")}>
      {labels.map((label, index) => <li key={label} aria-current={index === current ? "step" : undefined}
        data-step={index < current ? "done" : index === current ? "current" : "pending"}>
        <span>{index + 1}. {label}</span>
        <small>{times[index] ? dateTime(times[index]!) : index === current ? t("Etapa atual")
          : legacy && index < current ? t("Registro anterior") : t("Pendente")}</small>
      </li>)}
    </ol>}
    {!title ? <p role="status">{t("Envio concluído. Consulte a trajetória e o histórico da remessa.")}</p>
      : <form className="ops-next-step" key={current + ":" + pendingIndex} onSubmit={confirm}>
        <div><h3>{shipmentActionLabel(title)}</h3><p>{instructions[current]}</p></div>
        <div className="ops-fields">
          <label>{t("Data e hora da operação")}<input type="datetime-local" name="time" step="1" defaultValue={timestampInput()} required /></label>
          {!compact && <label>{t("Observação")}{current === 5 && t(" ou comprovante (referência)")}<input name="note" maxLength={240} /></label>}
        </div>
        <button type="submit" className="ops-primary" disabled={saving}>{shipmentActionLabel(title)}</button>
      </form>}
    {!compact && <button type="button" aria-expanded={showIncident} onClick={() => setShowIncident(!showIncident)}>{t("Registrar ocorrência")}</button>}
    {!compact && showIncident && <form className="ops-next-step" onSubmit={addIncident}>
      <div className="ops-fields">
        <label>{t("Tipo de ocorrência")}<select name="kind">
          <option value="Atraso">{t("Atraso")}</option><option value="Avaria">{t("Avaria")}</option><option value="Recusa">{t("Recusa")}</option><option value="Tentativa de entrega sem sucesso">{t("Tentativa de entrega sem sucesso")}</option><option value="Outro">{t("Outro")}</option>
        </select></label>
        <label>{t("O que aconteceu?")}<input name="description" required maxLength={240} /></label>
      </div>
      <button type="submit" disabled={saving}>{t("Salvar ocorrência")}</button>
    </form>}
  </section>;
}
