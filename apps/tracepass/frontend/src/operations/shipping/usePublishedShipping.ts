import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { readPublishedShipment } from "../../services/portfolioDemo";
import { publicShippingPath } from "./shippingData";

export function usePublishedShipping(id?: string, revision?: number, enabled = true, sessionOnly = false) {
  const [publication, setPublication] = useState<{ id: string; revision?: number; available: boolean; error?: boolean }>();
  const hosted = !sessionOnly && window.location.protocol !== "file:";
  const checked = !!id && publication?.id === id && publication.revision === revision;
  const publishedUrl = hosted && id && checked && publication?.available
    ? new URL(publicShippingPath(id), window.location.origin).href : undefined;

  useEffect(() => {
    if (!id || !hosted || !enabled) return;
    const controller = new AbortController();
    void readPublishedShipment(id, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPublication({ id, revision, available: !!result });
    }).catch(() => {
      if (!controller.signal.aborted) setPublication({ id, revision, available: false, error: true });
    });
    return () => controller.abort();
  }, [id, hosted, enabled, revision]);

  const availability = sessionOnly ? t("Passaporte desta sessão de teste. A consulta pública requer uma remessa publicada.")
    : !hosted ? t("QR disponível na versão hospedada após a publicação.")
    : !checked ? t("Verificando publicação…") : publication?.error ? t("Consulta à publicação indisponível.")
      : t("Disponível quando o envio estiver publicado.");
  return { publishedUrl, availability };
}
