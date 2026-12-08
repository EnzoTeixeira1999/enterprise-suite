import { t } from "../i18n";
import { FeedbackToast } from "./Notifications";
import {
  useState,
  type FormEvent,
} from "react";
import LocationPicker from "./LocationPicker";
import { getPosition } from "../services/mapPosition";
import { apiFetch } from "../services/api";

type BatchStatus =
  | "REGISTERED"
  | "IN_STORAGE"
  | "IN_TRANSIT"
  | "BLOCKED"
  | "COMPLETED"
  | "EXPIRED";

type BatchReleaseCardProps = {
  companyId: string;
  productId: string;
  batchId: string;
  batchCode: string;
  batchStatus: BatchStatus;
  unresolvedIncidents: number;
  onReleased: () => void;
};

function BatchReleaseCard({
  companyId,
  productId,
  batchId,
  batchCode,
  batchStatus,
  unresolvedIncidents,
  onReleased,
}: BatchReleaseCardProps) {
  const [releasedBy, setReleasedBy] =
    useState("");

  const [releaseNotes, setReleaseNotes] =
    useState("");

  const [locationName, setLocationName] =
    useState("");

  const [latitude, setLatitude] =
    useState("");

  const [longitude, setLongitude] =
    useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [messageType, setMessageType] =
    useState<"success" | "error">(
      "success",
    );

  async function handleRelease(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (
      !companyId ||
      !productId ||
      !batchId
    ) {
      setMessageType("error");
      setMessage(
        t("Selecione um lote antes de realizar a liberação."),
      );
      return;
    }

    if ((latitude || longitude) && !getPosition(latitude, longitude)) {
      setMessageType("error");
      setMessage(t("Informe uma latitude e uma longitude válidas."));
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const response = await apiFetch(
        `/api/companies/${companyId}/products/${productId}/batches/${batchId}/release`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            releasedBy,
            releaseNotes,
            locationName:
              locationName.trim() || null,
            latitude: latitude
              ? Number(latitude)
              : null,
            longitude: longitude
              ? Number(longitude)
              : null,
          }),
        },
      );

      const responseData = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        throw new Error(
          responseData?.message ??
            t("Não foi possível liberar o lote."),
        );
      }

      setReleasedBy("");
      setReleaseNotes("");
      setLocationName("");
      setLatitude("");
      setLongitude("");

      setMessageType("success");
      setMessage(
        t("Lote liberado e evento registrado na linha do tempo."),
      );

      onReleased();
    } catch (requestError) {
      setMessageType("error");
      setMessage(
        requestError instanceof Error
          ? requestError.message
          : t("Não foi possível liberar o lote."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (batchStatus !== "BLOCKED") {
    return (
      <section className="batch-release-card batch-release-card--normal">
        <span className="batch-release-card__symbol">
          ✓
        </span>

        <div>
          <p>{t("CONTROLE DE LIBERAÇÃO")}</p>

          <h3>{t("Lote em operação")}</h3>

          <span>
            {t("O lote ")}{batchCode} {t("não possui uma liberação pendente.")}</span>
        </div>

        <strong>{t("Operação normal")}</strong>
      </section>
    );
  }

  if (unresolvedIncidents > 0) {
    return (
      <section className="batch-release-card batch-release-card--locked">
        <span className="batch-release-card__symbol">
          !
        </span>

        <div>
          <p>{t("LIBERAÇÃO INDISPONÍVEL")}</p>

          <h3>
            {t("Tratamento de ocorrências pendente")}</h3>

          <span>
            {t("Resolva todas as ocorrências do lote")}{" "}
            {batchCode} {t("antes de solicitar a liberação.")}</span>
        </div>

        <strong>
          {unresolvedIncidents}{" "}
          {unresolvedIncidents === 1
            ? t("pendência")
            : t("pendências")}
        </strong>
      </section>
    );
  }

  return (
    <section className="batch-release-workspace">
      <div className="batch-release-workspace__heading">
        <div>
          <p>{t("LIBERAÇÃO CONTROLADA")}</p>

          <h3>
            {t("Autorizar retorno à operação")}</h3>

          <span>
            {t("Todas as ocorrências do lote")}{" "}
            <strong>{batchCode}</strong> {t("foram resolvidas. Registre a autorização final.")}</span>
        </div>

        <span>{t("Aguardando autorização")}</span>
      </div>

      <form
        className="batch-release-form"
        onSubmit={handleRelease}
      >
        <div className="batch-release-form__fields">
          <label>
            {t("Responsável pela liberação")}<input
              type="text"
              value={releasedBy}
              onChange={(event) =>
                setReleasedBy(
                  event.target.value,
                )
              }
              placeholder={t("Ex.: Equipe de Qualidade")}
              maxLength={120}
              required
            />
          </label>

          <label>
            {t("Local da liberação")}<input
              type="text"
              value={locationName}
              onChange={(event) =>
                setLocationName(
                  event.target.value,
                )
              }
              placeholder={t("Ex.: Centro de distribuição")}
              maxLength={160}
            />
          </label>

          <label className="batch-release-form__notes">
            {t("Justificativa e ações realizadas")}<textarea
              value={releaseNotes}
              onChange={(event) =>
                setReleaseNotes(
                  event.target.value,
                )
              }
              placeholder={t("Descreva a inspeção e as ações que permitiram liberar o lote")}
              maxLength={500}
              rows={5}
              required
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
          >
            {submitting
              ? t("Registrando liberação...")
              : t("Autorizar liberação do lote")}
          </button>

          <FeedbackToast message={message} tone={messageType} />
        </div>

        <div className="batch-release-form__location">
          <div>
            <p>{t("LOCALIZAÇÃO DO EVENTO")}</p>

            <span>
              {t("Opcional: marque no mapa onde a liberação foi autorizada.")}</span>
          </div>

          <LocationPicker
            latitude={latitude}
            longitude={longitude}
            onSelect={(
              selectedLatitude,
              selectedLongitude,
            ) => {
              setLatitude(
                selectedLatitude,
              );

              setLongitude(
                selectedLongitude,
              );
            }}
          />
        </div>
      </form>
    </section>
  );
}

export default BatchReleaseCard;