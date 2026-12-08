import { t } from "../i18n";
import { useNotify } from "../components/notificationContext";
import { useRef, useState } from "react";
import { Photo } from "./Catalog";

async function preparePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error(t("Escolha uma foto JPG, PNG ou WebP."));
  }
  if (file.size > 12 * 1024 * 1024) throw new Error(t("Escolha uma foto de até 12 MB."));
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error(t("Não foi possível preparar a foto."));
    for (const size of [480, 320, 240]) {
      const scale = Math.min(1, size / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.fillStyle = "#f3eef3";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const source = canvas.toDataURL("image/jpeg", 0.76);
      if (source.length < 55_000) return source;
    }
    throw new Error(t("A foto ficou muito grande. Selecione uma imagem menor."));
  } finally {
    image.close();
  }
}

export default function PhotoField({ source, onChange, busy, onBusy }: {
  source: string; onChange: (source: string) => void; busy: boolean; onBusy: (busy: boolean) => void;
}) {
  const notify = useNotify();
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function select(file: File) {
    onBusy(true);
    try {
      onChange(await preparePhoto(file));
      setLinkOpen(false);
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : t("Não foi possível abrir a foto."), "error");
    } finally {
      onBusy(false);
    }
  }

  function applyLink() {
    try {
      const url = new URL(link.trim());
      if (url.protocol !== "https:" || url.username || url.password) throw new Error();
      onChange(url.href);
      setLinkOpen(false);
    } catch {
      notify(t("Informe um endereço HTTPS válido para a foto."), "error");
    }
  }

  return <div className="ops-wide ops-photo-field">
    <Photo row={source ? { id: "preview", photoUrl: source } : undefined} />
    <div>
      <strong>{t("Foto")}</strong>
      <p>{t("Adicione um arquivo JPG, PNG ou WebP, ou use um link HTTPS.")}</p>
      <input ref={input} type="file" aria-label={t("Arquivo da foto")} accept="image/jpeg,image/png,image/webp" hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void select(file);
        }} />
      <div className="ops-actions">
        <button type="button" disabled={busy} onClick={() => input.current?.click()}>{busy ? t("Preparando foto…") : source ? t("Trocar foto") : t("Adicionar foto")}</button>
        <button type="button" disabled={busy} aria-expanded={linkOpen} onClick={() => {
          setLink(/^https:\/\//i.test(source) ? source : "");
          setLinkOpen(!linkOpen);
        }}>{t("Usar link")}</button>
        {source && <button type="button" disabled={busy} onClick={() => onChange("")}>{t("Remover foto")}</button>}
      </div>
      {linkOpen && <div className="ops-photo-link">
        <label>{t("Link da foto")}<input type="text" inputMode="url" placeholder="https://" value={link}
          onChange={(event) => setLink(event.target.value)} onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); applyLink(); }
          }} /></label>
        <button type="button" onClick={applyLink}>{t("Aplicar link")}</button>
      </div>}
    </div>
  </div>;
}
