import { locale, t } from "../i18n";
import { FeedbackToast } from "./Notifications";
import { useEffect, useState } from "react";
import { batchPassportPath } from "../services/demoWorkspace";
import { apiFetch } from "../services/api";

export type BatchSelection = { id: string; companyId: string; productId: string };

const statuses = {
  REGISTERED: t("Registrado"), IN_STORAGE: t("Armazenado"), IN_TRANSIT: t("Em trânsito"),
  BLOCKED: t("Bloqueado"), COMPLETED: t("Concluído"), EXPIRED: t("Vencido"),
};

const eventDate = new Intl.DateTimeFormat(locale, { dateStyle: "short" });
const eventTime = new Intl.DateTimeFormat(locale, { timeStyle: "short" });

type BatchRow = BatchSelection & {
  batchCode: string;
  productName: string;
  sku: string;
  status: keyof typeof statuses;
  expirationDate: string | null;
  lastEvent: string | null;
  lastLocation: string | null;
  lastOccurredAt: string | null;
  openIncidents: number;
};

type Props = {
  companies: { id: string; tradeName: string }[];
  revision: number;
  onOpenArea: (batch: BatchSelection, area: "Movimentações" | "Ocorrências") => void;
};

export default function BatchOverview({ companies, onOpenArea, revision }: Props) {
  const [chosenCompany, setChosenCompany] = useState("");
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [validity, setValidity] = useState("");
  const [withIncidents, setWithIncidents] = useState(false);
  const [selected, setSelected] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const companyId = companies.some((company) => company.id === chosenCompany)
    ? chosenCompany : companies[0]?.id;

  useEffect(() => {
    if (!companyId) return;
    const controller = new AbortController();
    setRows([]);
    setSelected("");
    setLoading(true);
    setError("");
    apiFetch("/api/companies/" + companyId + "/batch-overview", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<BatchRow[]>;
      })
      .then((data) => { if (!controller.signal.aborted) setRows(data); })
      .catch(() => { if (!controller.signal.aborted) setError(t("Não foi possível carregar os lotes.")); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [companyId, attempt, revision]);

  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const term = query.trim().toLocaleLowerCase(locale);
  const visible = rows.filter((row) => {
    const isExpired = row.status === "EXPIRED" || (row.expirationDate !== null && row.expirationDate < today);
    return (!term || [row.batchCode, row.productName, row.sku].some((value) => value.toLocaleLowerCase(locale).includes(term)))
      && (!status || row.status === status)
      && (!validity || (validity === "missing" ? !row.expirationDate : validity === "expired" ? isExpired : Boolean(row.expirationDate) && !isExpired))
      && (!withIncidents || row.openIncidents > 0);
  });
  const batch = visible.find((row) => row.id === selected);

  return (
    <section className="batch-overview" aria-labelledby="batch-overview-title">
      <div className="batch-overview__heading">
        <h2 id="batch-overview-title">{t("Base de lotes")}</h2>
        {companyId && <button className="secondary-button" type="button" disabled={loading}
          onClick={() => setAttempt((current) => current + 1)}>{t("Atualizar lotes")}</button>}
      </div>
      {companies.length === 0 ? <p>{t("Cadastre uma empresa para acompanhar seus lotes.")}</p> : (
        <>
          <div className="batch-filters">
            <label className="batch-filters__search">{t("Pesquisar lote")}<input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder={t("Código do lote, produto ou SKU")} /></label>
            <label>{t("Empresa")}<select value={companyId} onChange={(event) => { setRows([]); setSelected(""); setChosenCompany(event.target.value); }}>
              {companies.map((company) => <option key={company.id} value={company.id}>{company.tradeName}</option>)}
            </select></label>
            <label>{t("Status")}<select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">{t("Todos")}</option>
              {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>{t("Validade")}<select value={validity} onChange={(event) => setValidity(event.target.value)}>
              <option value="">{t("Todas")}</option><option value="valid">{t("Dentro da validade")}</option>
              <option value="expired">{t("Vencidos")}</option><option value="missing">{t("Sem data")}</option>
            </select></label>
            <label className="batch-filters__check"><input type="checkbox" checked={withIncidents}
              onChange={(event) => setWithIncidents(event.target.checked)} /> {t("Com ocorrências ativas")}</label>
          </div>
          {loading && <p role="status">{t("Carregando lotes…")}</p>}
          {error && <>
            <FeedbackToast message={error} tone="error" />
            <button className="secondary-button" type="button" onClick={() => setAttempt((current) => current + 1)}>{t("Tentar novamente")}</button>
          </>}
          {!loading && !error && visible.length === 0 && <p>{rows.length ? t("Nenhum lote corresponde aos filtros.") : t("Nenhum lote cadastrado nesta empresa.")}</p>}
          {!loading && !error && visible.length > 0 && (
            <div className="batch-table" role="region" aria-label={t("Resultados da Base de lotes")} tabIndex={0}>
              <table>
                <thead><tr>{[t("Lote"), t("Produto"), t("Status"), t("Último evento"), t("Local"), t("Ocorrências ativas")].map((label) =>
                  <th key={label} scope="col">{label}</th>)}</tr></thead>
                <tbody>{visible.map((row) => <tr key={row.id}>
                  <td><button type="button" className="route-select" aria-expanded={selected === row.id}
                    onClick={() => setSelected(selected === row.id ? "" : row.id)}><code>{row.batchCode}</code></button></td>
                  <td><strong>{row.productName}</strong><small>SKU {row.sku}</small></td>
                  <td><span className="batch-table__status" data-status={row.status}>{statuses[row.status]}</span></td>
                  <td><strong>{row.lastEvent ?? t("Sem evento registrado")}</strong>{row.lastOccurredAt && <time dateTime={row.lastOccurredAt}>
                    {eventDate.format(new Date(row.lastOccurredAt))} {t("às ")}{eventTime.format(new Date(row.lastOccurredAt))}
                  </time>}</td>
                  <td>{row.lastLocation ?? t("Não informado")}</td>
                  <td><strong className="batch-table__count" data-attention={row.openIncidents > 0}>{row.openIncidents}</strong></td>
                </tr>)}</tbody>
              </table>
            </div>
          )}
          {batch && (
            <section className="batch-detail" aria-label={t("Ficha do lote ") + batch.batchCode}>
              <h3>{batch.batchCode}</h3>
              <dl>
                <div><dt>{t("Produto")}</dt><dd>{batch.productName}</dd></div>
                <div><dt>{t("Status")}</dt><dd>{statuses[batch.status]}</dd></div>
                <div><dt>{t("Validade")}</dt><dd>{batch.expirationDate
                  ? eventDate.format(new Date(batch.expirationDate + "T12:00:00")) : t("Não informada")}</dd></div>
              </dl>
              <div className="dashboard-nav">
                <button type="button" onClick={() => onOpenArea(batch, "Movimentações")}>{t("Movimentações")}</button>
                <button type="button" onClick={() => onOpenArea(batch, "Ocorrências")}>{t("Ocorrências")}</button>
                <a href={batchPassportPath(batch.id)} target="_blank" rel="noreferrer">{t("Abrir passaporte")}</a>
              </div>
            </section>
          )}
        </>
      )}
    </section>
  );
}
