import { t } from "../i18n";
import { useState } from "react";

export default function ArchiveAction({ busy, onArchive }: { busy: boolean; onArchive: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  return confirming ? <div className="ops-archive-confirm">
    <p>{t("Arquivar este registro e retirá-lo das listas ativas?")}</p>
    <div className="ops-actions">
      <button className="ops-danger" type="button" disabled={busy} onClick={() => void onArchive()}>{t("Confirmar arquivamento")}</button>
      <button type="button" disabled={busy} onClick={() => setConfirming(false)}>{t("Manter registro")}</button>
    </div>
  </div> : <button className="ops-danger" type="button" disabled={busy} onClick={() => setConfirming(true)}>{t("Apagar registro")}</button>;
}
