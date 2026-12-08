import { t } from "../i18n";
import { useRef, useState, type FormEvent } from "react";
import type { Workspace } from "../services/demoWorkspace";
import RouteMap from "./RouteMap";
import ArchiveAction from "./ArchiveAction";
import { activeRows, batchBalance, dateInput, saveShipment, valueOf, type Shipment, type Stop } from "./model";

type Draft = Omit<Stop, "lat" | "lng"> & { lat: string; lng: string };
const blank = (): Draft => ({ id: crypto.randomUUID(), name: "", lat: "", lng: "" });

export default function ShipmentForm({ shipment, initialBatchId, workspace, saving, onSave, onClose, onArchive }: {
  shipment?: Shipment; initialBatchId?: string; workspace: Workspace; saving: boolean;
  onSave: (apply: (next: Workspace) => void) => Promise<boolean>; onClose: (id?: string) => void; onArchive?: () => Promise<void>;
}) {
  const [stops, setStops] = useState<Draft[]>(() => shipment?.stops.map((stop) => ({
    ...stop, lat: String(stop.lat), lng: String(stop.lng),
    confirmedAt: stop.confirmedAt ? dateInput(stop.confirmedAt) : "",
  })) ?? [blank(), blank()]);
  const [step, setStep] = useState(0);
  const [quantity, setQuantity] = useState(shipment ? String(shipment.quantity) : "");
  const formRef = useRef<HTMLFormElement>(null);
  const [picking, setPicking] = useState("");
  const [batchId, setBatchId] = useState(shipment?.batchId ?? initialBatchId ?? "");
  const batches = activeRows(workspace.batches).filter((item) => shipment || item.status !== "BLOCKED");
  const batch = batches.find((item) => item.id === batchId);
  const available = batch ? batchBalance(batch, workspace.shipments ?? [], shipment?.id).available : undefined;
  const readyStops = stops.filter((stop) => stop.lat !== "" && stop.lng !== "" && Math.abs(Number(stop.lat)) <= 90 && Math.abs(Number(stop.lng)) <= 180)
    .map((stop) => ({ ...stop, lat: Number(stop.lat), lng: Number(stop.lng) }));

  function edit(id: string, fields: Partial<Draft>) {
    setStops((current) => current.map((stop) => stop.id === id ? { ...stop, ...fields } : stop));
  }

  function shift(index: number) {
    setStops((current) => current.map((stop, i) => i === index ? current[i - 1] : i === index - 1 ? current[i + 1] : stop));
  }

  function goToStep(target: number) {
    if (target > step) {
      const controls = formRef.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-planning-step='" + step + "'] input, [data-planning-step='" + step + "'] select");
      for (const control of controls ?? []) {
        if (!control.reportValidity()) return;
      }
    }
    setStep(target);
    requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[data-planning-step='" + target + "'] h3")?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 2) { goToStep(step + 1); return; }
    const fields = new FormData(event.currentTarget);
    const id = shipment?.id ?? crypto.randomUUID();
    if (await onSave((next) => {
      const scheduled = valueOf(fields.get("assignedAt"));
      const assignedAt = shipment && scheduled === dateInput(shipment.assignedAt) ? shipment.assignedAt : new Date(scheduled).toISOString();
      const nextStops = stops.map((stop) => {
        const original = shipment?.stops.find((item) => item.id === stop.id)?.confirmedAt;
        return { ...stop, name: stop.name.trim(), lat: stop.lat === "" ? NaN : Number(stop.lat), lng: stop.lng === "" ? NaN : Number(stop.lng),
          confirmedAt: stop.confirmedAt ? original && stop.confirmedAt === dateInput(original) ? original : new Date(stop.confirmedAt).toISOString() : undefined };
      });
      const confirmed = nextStops.filter((stop) => stop.confirmedAt).length;
      saveShipment(next, {
        id, batchId, assignedAt, code: valueOf(fields.get("code")).trim(), quantity: Number(fields.get("quantity")),
        stops: nextStops,
        workflow: shipment ? shipment.workflow : {},
        history: [...(shipment?.history ?? []), { at: new Date().toISOString(), label: shipment
          ? t("Envio atualizado · ") + confirmed + t(" de ") + nextStops.length + t(" paradas confirmadas")
          : t("Lote de envio registrado") }],
      });
    })) onClose(id);
  }

  return <form className="ops-card ops-form" ref={formRef} onSubmit={submit} noValidate>
    <h2>{shipment ? t("Editar envio") : t("Novo lote de envio")}</h2>
    <ol className="ops-steps ops-steps--planning" aria-label={t("Planejamento do envio")}>
      {[t("Dados da remessa"), t("Trajetória"), t("Revisão")].map((label, index) => <li key={label}
        aria-current={step === index ? "step" : undefined} data-step={index < step ? "done" : index === step ? "current" : "pending"}>
        <span>{index + 1}. {label}</span>
      </li>)}
    </ol>
    <section className="ops-planning-step" hidden={step !== 0} data-planning-step="0">
    <h3 tabIndex={-1}>{t("Dados da remessa")}</h3>
    <p>{t("Escolha de onde saem os itens e a quantidade que será reservada para este envio.")}</p>
    <div className="ops-fields">
      <label>{t("Lote de fabricação")}<select value={batchId} onChange={(event) => setBatchId(event.target.value)} required disabled={!!shipment}>
        <option value="">{t("Selecione o lote de origem")}</option>
        {batches.map((item) => <option key={item.id} value={item.id}>{valueOf(item.batchCode)} · {valueOf(workspace.products.find((product) => product.id === item.productId)?.name)}</option>)}
      </select></label>
      <label>{t("Código de envio")}<input name="code" defaultValue={shipment?.code} required /></label>
      <label>{t("Quantidade")}{batch && <small>{t("Saldo disponível: ")}{available}</small>}
        <input name="quantity" type="number" min="0.001" max={available} step="0.001" value={quantity} onChange={(event) => setQuantity(event.target.value)} required /></label>
      <label>{t("Data e hora da vinculação")}<input type="datetime-local" name="assignedAt" defaultValue={dateInput(shipment?.assignedAt)} required /></label>
    </div>
    </section>
    <section className="ops-planning-step" hidden={step !== 1} data-planning-step="1">
    <h3 tabIndex={-1}>{t("Origem, paradas e destino")}</h3>
    <p>{t("Informe a origem e o destino. Se houver um centro de distribuição, aduana ou saída para entrega, adicione uma parada.")}</p>
    {step === 1 && <RouteMap preview stops={readyStops} onPick={picking ? (lat, lng) => {
      edit(picking, { lat: lat.toFixed(6), lng: lng.toFixed(6) }); setPicking("");
    } : undefined} />}
    {stops.map((stop, index) => <fieldset className="ops-stop" key={stop.id}>
      <legend>{index === 0 ? t("Origem") : index === stops.length - 1 ? t("Destino") : t("Parada ") + index}</legend>
      <div className="ops-fields">
        <label>{t("Local")}<input value={stop.name} onChange={(event) => edit(stop.id, { name: event.target.value })} required /></label>
        {stop.confirmedAt && <label>{t("Corrigir horário registrado")}<input type="datetime-local" required value={stop.confirmedAt}
          onChange={(event) => edit(stop.id, { confirmedAt: event.target.value })} /></label>}
        {index > 0 && index < stops.length - 1 && <label>{t("Tipo de parada")}<select value={stop.kind ?? "transfer"} onChange={(event) => edit(stop.id, { kind: event.target.value as Stop["kind"] })}>
            <option value="transfer">{t("Transferência")}</option><option value="customs">{t("Aduana")}</option><option value="delivery">{t("Saída para entrega")}</option>
          </select>
        </label>}
        <label>{t("Latitude")}<input type="number" min="-90" max="90" step="any" value={stop.lat} onChange={(event) => edit(stop.id, { lat: event.target.value })} required /></label>
        <label>{t("Longitude")}<input type="number" min="-180" max="180" step="any" value={stop.lng} onChange={(event) => edit(stop.id, { lng: event.target.value })} required /></label>
      </div>
      <div className="ops-actions">
        <button type="button" aria-pressed={picking === stop.id} onClick={() => setPicking(picking === stop.id ? "" : stop.id)}>{picking === stop.id ? t("Clique no mapa para marcar") : t("Marcar no mapa")}</button>
        {!stop.confirmedAt && index > 1 && !stops[index - 1].confirmedAt && index < stops.length - 1 && <button type="button" onClick={() => shift(index)}>{t("Mover para cima")}</button>}
        {!stop.confirmedAt && index > 0 && index < stops.length - 1 && <button type="button" onClick={() => setStops(stops.filter((item) => item.id !== stop.id))}>{t("Remover parada")}</button>}
      </div>
    </fieldset>)}
      {!stops.at(-1)?.confirmedAt && <button type="button" onClick={() => setStops([...stops.slice(0, -1), blank(), stops.at(-1)!])}>{t("Adicionar parada")}</button>}
    </section>
    <section className="ops-planning-step" hidden={step !== 2} data-planning-step="2">
      <h3 tabIndex={-1}>{t("Revise antes de salvar")}</h3>
      <p>{t("Lote de fabricação: ")}{valueOf(batch?.batchCode)}</p>
      <p>{t("Quantidade reservada: ")}{quantity}</p>
      <p>{t("Trajeto: ")}{stops.map((stop) => stop.name).join(" → ")}</p>
      <p>{shipment ? t("Confira as mudanças no roteiro.") : t("Ao salvar, a próxima tarefa será separar e conferir os itens no estoque.")}</p>
    </section>
    <div className="ops-actions">
      {step > 0 && <button type="button" onClick={() => goToStep(step - 1)}>{t("Etapa anterior")}</button>}
      <button className="ops-primary" disabled={saving}>{step === 2 ? t("Salvar envio") : t("Continuar")}</button>
      <button type="button" onClick={() => onClose()}>{t("Cancelar")}</button>
      {onArchive && <ArchiveAction busy={saving} onArchive={onArchive} />}
    </div>
  </form>;
}
