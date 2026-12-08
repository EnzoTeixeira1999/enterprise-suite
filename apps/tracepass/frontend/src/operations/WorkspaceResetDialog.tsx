import { useEffect, useRef, useState } from "react";
import type { Workspace } from "../services/demoWorkspace";

const format = "tracepass-portfolio-backup-v1";
const requiredCollections = ["companies", "suppliers", "products", "batches", "movements", "incidents"] as const;
const collections = [...requiredCollections, "audit", "shipments"] as const;
type Backup = { format: typeof format; revision: number; workspace: Workspace };

function readBackup(content: string): Backup {
  const parsed = JSON.parse(content) as Partial<Backup> | null;
  if (!parsed || parsed.format !== format || !Number.isSafeInteger(parsed.revision) || !parsed.workspace
    || requiredCollections.some((key) => !Array.isArray(parsed.workspace?.[key]))
    || collections.some((key) => parsed.workspace?.[key] !== undefined
      && !Array.isArray(parsed.workspace[key]))) throw new Error("Selecione uma cópia de segurança exportada pelo TracePass.");
  return parsed as Backup;
}

export default function WorkspaceResetDialog({ workspace, revision, busy, saveError, onClose, onReplace }: {
  workspace: Workspace; revision: number; busy: boolean; saveError: string; onClose: () => void;
  onReplace: (replacement: Workspace, action: "reset" | "restore") => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileSelection = useRef(0);
  const [action, setAction] = useState<"reset" | "restore">("reset");
  const [backup, setBackup] = useState<Backup>();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const current = !!backup && backup.revision === revision && JSON.stringify(backup.workspace) === JSON.stringify(workspace);
  const phrase = action === "reset" ? "ZERAR" : "RESTAURAR";
  const count = collections.reduce((total, key) => total + (workspace[key]?.length ?? 0), 0);
  const canProceed = confirmation.trim() === phrase && (action === "reset" ? current : !!backup);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  function download() {
    const payload: Backup = { format, revision, workspace };
    const file = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "TracePass-base-revisao-" + revision + ".json";
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function selectFile(file?: File) {
    const request = ++fileSelection.current;
    setBackup(undefined);
    setError("");
    if (!file) return;
    try {
      const candidate = readBackup(await file.text());
      if (request !== fileSelection.current) return;
      if (action === "reset" && (candidate.revision !== revision || JSON.stringify(candidate.workspace) !== JSON.stringify(workspace))) {
        throw new Error("A cópia selecionada pertence a outra revisão. Baixe a cópia atual e selecione o novo arquivo.");
      }
      setBackup(candidate);
    } catch (cause) {
      if (request !== fileSelection.current) return;
      setError(cause instanceof SyntaxError ? "O arquivo selecionado não é um JSON válido."
        : cause instanceof Error ? cause.message : "Não foi possível abrir a cópia.");
    }
  }

  function replace() {
    if (!canProceed || busy || !backup) return;
    const empty: Workspace = { companies: [], suppliers: [], products: [], batches: [], movements: [], incidents: [], shipments: [], audit: [] };
    void onReplace(action === "reset" ? empty : backup.workspace, action);
  }

  function switchAction(next: "reset" | "restore") {
    if (next === action) return;
    fileSelection.current += 1;
    setAction(next);
    setBackup(undefined);
    setConfirmation("");
    setError("");
  }

  return <dialog ref={dialog} className="ops-reset-dialog" aria-labelledby="ops-reset-title"
    onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
    <h2 id="ops-reset-title">Gerenciar base publicada</h2>
    <p>Esta base tem {count.toLocaleString("pt-BR")} registros, incluindo itens arquivados e entradas de histórico.</p>
    <div className="ops-actions">
      <button type="button" aria-pressed={action === "reset"} disabled={busy} onClick={() => switchAction("reset")}>Limpar base</button>
      <button type="button" aria-pressed={action === "restore"} disabled={busy} onClick={() => switchAction("restore")}>Restaurar cópia</button>
    </div>
    <p>{action === "reset"
      ? "A limpeza remove os cadastros, remessas e o histórico publicado. Os passaportes dessa base saem do ar. Baixe a cópia e selecione o mesmo arquivo para confirmar que ela foi guardada."
      : "A restauração substitui a base publicada pelo conteúdo da cópia. Baixe uma cópia da base atual se precisar guardá-la."}</p>
    <div><button type="button" disabled={busy} onClick={download}>Baixar cópia da base atual</button></div>
    <label>Cópia de segurança
      <input key={action} type="file" accept=".json,application/json" disabled={busy} onChange={(event) => void selectFile(event.target.files?.[0])} />
    </label>
    {backup && <p role="status">Cópia conferida. Revisão {backup.revision}.</p>}
    {error && <p className="ops-error" role="alert">{error}</p>}
    {saveError && <p className="ops-error" role="alert">{saveError}</p>}
    <label>Digite {phrase} para confirmar
      <input value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={busy} />
    </label>
    <div className="ops-actions">
      <button className="ops-danger" type="button" disabled={!canProceed || busy} onClick={replace}>
        {action === "reset" ? "Zerar base publicada" : "Restaurar base publicada"}
      </button>
      <button type="button" disabled={busy} onClick={onClose}>Cancelar</button>
    </div>
  </dialog>;
}
