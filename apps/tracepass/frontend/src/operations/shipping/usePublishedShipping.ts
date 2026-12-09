import { t } from "../../i18n";
import { useEffect, useState } from "react";
import { getDemoShipment, readPublishedShipment } from "../../services/portfolioDemo";
import { publishedDemoSeed } from "../../services/publishedDemoSeed";
import { publicShippingPath } from "./shippingData";

export function usePublishedShipping(id?: string, revision?: number, enabled = true, sessionOnly = false) {
  const [publication, setPublication] = useState<{ id: string; revision?: number; available: boolean; error?: boolean }>();
  const hosted = !sessionOnly && window.location.protocol !== "file:";
  const checked = !!id && publication?.id === id && publication.revision === revision;
  const available = checked && !publication?.error ? publication?.available
    : revision === publishedDemoSeed.revision && !!id && !!getDemoShipment(id);
  const publishedUrl = hosted && id && available
    ? new URL(publicShippingPath(id), window.location.origin).href : undefined;

  useEffect(() => {
    if (!id || !hosted || !enabled) return;
    let active = true;
    void readPublishedShipment(id).then((result) => {
      if (active) setPublication({ id, revision, available: !!result });
    }).catch(() => {
      if (active) setPublication({ id, revision, available: false, error: true });
    });
    return () => { active = false; };
  }, [id, hosted, enabled, revision]);

  const availability = sessionOnly ? t("Passaporte desta sessão de teste. A consulta pública requer uma remessa publicada.")
    : !hosted ? t("QR disponível na versão hospedada após a publicação.")
    : !checked ? t("Verificando publicação…") : publication?.error ? t("Consulta à publicação indisponível.")
      : t("Disponível quando o envio estiver publicado.");
  return { publishedUrl, availability };
}
