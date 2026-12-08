import { languageHref, locale, msg, t } from "./i18n";
import { FeedbackToast } from "./components/Notifications";
import TracePassMark from "./components/TracePassMark";
import EnterpriseHome from "./components/enterprise/EnterpriseHome";
import Operations from "./operations/Operations";
import { PublicShippingPassport } from "./operations/shipping/ShippingPassport";
import RecordActions from "./components/RecordActions";
import RecordAudit from "./components/RecordAudit";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import "./App.css";
import "./experience.css";
import { demoWorkspacePath, isDemoWorkspacePath } from "./services/demoWorkspace";
import { demoPath } from "./demoPassport";
import ProductPanel from "./components/ProductPanel";
import PassportPicker from "./components/PassportPicker";
import BatchOverview, { type BatchSelection } from "./components/BatchOverview";
import BatchPanel from "./components/BatchPanel";
import MovementTimeline from "./components/MovementTimeline";
import PublicPassport from "./components/PublicPassport";
import SupplierPanel from "./components/SupplierPanel";
import IncidentPanel from "./components/IncidentPanel";
import { apiFetch, setAdminToken, setEditingPortfolio } from "./services/api";
import { setPortfolioEditor } from "./services/portfolioDemo";

const localPreview = window.location.protocol === "file:";
const testHref = localPreview ? "#demonstracao" : demoWorkspacePath;

const demoGuide = [
  { title: t("Abra um lote"), description: t("Vá a Lotes para usar a remessa fictícia que já vem cadastrada. Também é possível cadastrar seu próprio produto, fornecedor e lote.") },
  { title: t("Registre um evento"), description: t("Em Movimentações, selecione o lote, informe o evento e marque o local no mapa. Salve para acrescentar o ponto à jornada.") },
  { title: t("Confira o passaporte"), description: t("Em Lotes, abra o passaporte do mesmo lote e compare o mapa com a linha do tempo. Use Ocorrências se precisar simular um desvio.") },
];

function DemoGuide() {
  return (
    <ol className="demo-guide-list">
      {demoGuide.map(({ title, description }, index) => (
        <li key={title}>
          <span aria-hidden="true">{index + 1}</span>
          <div><h3>{title}</h3><p>{description}</p></div>
        </li>
      ))}
    </ol>
  );
}

type View = "landing" | "dashboard";
const workflowSteps = ["Empresas", "Produtos", "Fornecedores", "Lotes", "Movimentações"] as const;
type Area = typeof workflowSteps[number] | "Ocorrências";

const areaHelp: Record<Area, string> = {
  Empresas: t("Use uma empresa existente ou cadastre a organização responsável pela operação. Selecione a mesma empresa nos cadastros de produtos, fornecedores e lotes para vincular os registros."),
  Produtos: t("Cadastre o nome, o SKU e a unidade de medida. O SKU identifica o produto no catálogo e pode ser usado em vários lotes. Você pode cadastrar produtos e fornecedores em qualquer ordem."),
  Fornecedores: t("Cadastre a empresa que fornece o produto. Ao criar o lote, selecione o fornecedor daquela remessa para que a origem apareça no passaporte. Se já estiver cadastrado, siga para Lotes."),
  Lotes: t("Selecione o produto e o fornecedor da mesma empresa. Informe o código do lote, a data de fabricação e a quantidade inicial. Depois de salvar, use Ver passaporte para consultar a ficha pública ou abra a jornada para registrar movimentações."),
  Movimentações: t("Registre cada evento conforme ele acontecer, como armazenamento, expedição ou recebimento. Selecione o lote, informe quando e onde aconteceu e marque o ponto no mapa quando houver coordenadas. Você pode voltar a esta etapa sempre que houver um novo evento."),
  Ocorrências: t("Abra esta área quando precisar consultar ou registrar um desvio, como avaria ou falha de qualidade. Selecione o lote, informe o que houve e registre a resolução após o tratamento. A gravidade alta ou crítica pode acionar bloqueio automático."),
};

const areaGoals: Record<Area, string> = {
  Empresas: t("Defina quem opera"),
  Produtos: t("Identifique o que será rastreado"),
  Fornecedores: t("Registre de onde vem"),
  Lotes: t("Vincule produto e fornecedor"),
  Movimentações: t("Registre o caminho do lote"),
  Ocorrências: t("Trate desvios e libere o lote"),
};
type CompanyStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

type Company = {
  id: string;
  legalName: string;
  tradeName: string;
  taxId: string;
  status: CompanyStatus;
  createdAt: string;
  updatedAt: string;
};

type CompanyForm = {
  legalName: string;
  tradeName: string;
  taxId: string;
};

type Feedback = {
  type: "success" | "error";
  message: string;
};

const initialForm: CompanyForm = {
  legalName: "",
  tradeName: "",
  taxId: "",
};

const statusLabels: Record<CompanyStatus, string> = {
  ACTIVE: t("Ativa"),
  INACTIVE: t("Inativa"),
  SUSPENDED: t("Suspensa"),
};

function getPassportIdFromPath() {
  const match = window.location.pathname.match(
    /^(?:\/laboratorio(?:\/publico)?)?\/passport\/([0-9a-f-]{36})\/?$/i,
  );

  return match?.[1] ?? null;
}

if (localPreview) window.addEventListener("hashchange", () => window.location.reload());

function App() {
  const isWorkshop = localPreview ? ["#teste", "#demonstracao"].includes(window.location.hash) : window.location.pathname.replace(/\/$/, "") === demoWorkspacePath;
  const guided = localPreview ? window.location.hash === "#demonstracao"
    : import.meta.env.DEV && new URLSearchParams(window.location.search).get("guiado") === "1";
  const [view, setView] = useState<View>(isWorkshop ? "dashboard" : "landing");
  const [showAudit, setShowAudit] = useState(false);
  const [portfolioMode, setPortfolioMode] = useState(false);
  const [manageSimulation, setManageSimulation] = useState(false);
  const [area, setArea] = useState<Area>(isWorkshop ? "Empresas" : "Lotes");
  const [batchRevision, setBatchRevision] = useState(0);
  const [selectedBatch, setSelectedBatch] = useState<BatchSelection>();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [companiesError, setCompaniesError] = useState("");
  const [form, setForm] = useState<CompanyForm>(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const adminDialog = useRef<HTMLDialogElement>(null);
  const [adminError, setAdminError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoadingCompanies(true);
    setCompaniesError("");

    try {
      const response = await apiFetch("/api/companies");

      if (!response.ok) {
        throw new Error(t("Não foi possível carregar as empresas"));
      }

      const data: Company[] = await response.json();
      setCompanies(data);
    } catch {
      setCompaniesError(
        t("Não foi possível consultar as empresas. Verifique se a API está ligada."),
      );
    } finally {
      setLoadingCompanies(false);
    }
  }, []);

  useEffect(() => {
    if (isWorkshop && new URLSearchParams(window.location.search).has("classico")) void loadCompanies();
  }, [isWorkshop, loadCompanies]);

  async function handleAdminAccess(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const accessForm = event.currentTarget;
    const token = String(new FormData(accessForm).get("adminToken") ?? "").trim();
    if (!token || signingIn) return;

    setSigningIn(true);
    setAdminError("");
    setAdminToken(token);
    try {
      const response = await apiFetch("/api/companies", {
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 401) {
        throw new Error(t("Chave inválida ou acesso administrativo indisponível."));
      }
      const data: unknown = response.ok ? await response.json() : null;
      if (!Array.isArray(data)) {
        throw new Error(t("Não foi possível verificar o acesso. O servidor pode estar iniciando."));
      }
      setCompanies(data);
      setPortfolioEditor(token);
      setManageSimulation(true);
      accessForm.reset();
      adminDialog.current?.close();
      setView("dashboard");
    } catch (error) {
      setAdminToken("");
      setAdminError(error instanceof DOMException && error.name === "TimeoutError"
        ? t("O servidor está demorando. Tente novamente em instantes.")
        : error instanceof Error ? error.message : t("Falha ao acessar o painel."));
    } finally {
      setSigningIn(false);
    }
  }

  function switchPortfolioMode(enabled: boolean) {
    setEditingPortfolio(enabled);
    setPortfolioMode(enabled);
    setShowAudit(false);
    setSelectedBatch(undefined);
    setCompanies([]);
    setForm(initialForm);
    setFeedback(null);
    setArea("Empresas");
    void loadCompanies();
  }

  function leaveDashboard() {
    setManageSimulation(false);
    setEditingPortfolio(false);
    setPortfolioEditor("");
    setPortfolioMode(false);
    setAdminToken("");
    setShowAudit(false);
    setCompanies([]);
    setForm(initialForm);
    setFeedback(null);
    setSelectedBatch(undefined);
    setArea("Lotes");
    setView("landing");
  }

  async function handleCreateCompany(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await apiFetch("/api/companies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const responseData = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          responseData?.message ?? t("Não foi possível cadastrar a empresa"),
        );
      }

      const createdCompany = responseData as Company;

      setCompanies((currentCompanies) => [
        ...currentCompanies,
        createdCompany,
      ]);

      setForm(initialForm);
      setFeedback({
        type: "success",
        message: t("Empresa cadastrada com sucesso."),
      });
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : t("Não foi possível cadastrar a empresa."),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function updateForm(field: keyof CompanyForm, value: string) {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  }

  function formatDate(date: string) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(date));
  }

  const activeCompanies = companies.filter(
    (company) => company.status === "ACTIVE",
  ).length;

  const attentionCompanies = companies.filter(
    (company) => company.status !== "ACTIVE",
  ).length;

  if (window.location.pathname.replace(/\/$/, "") === demoPath) {
    return <PublicPassport passportId="destaque" featured />;
  }

  const isIncidentArea = area === "Ocorrências";
  const step = isIncidentArea ? -1 : workflowSteps.indexOf(area);
  const previousArea = step > 0 ? workflowSteps[step - 1] : undefined;
  const nextArea = step >= 0 ? workflowSteps[step + 1] : undefined;

  function goToArea(target: Area) {
    setSelectedBatch(undefined);
    setArea(target);
  }

  const passportId = getPassportIdFromPath();

  if (passportId) {
    return <PublicPassport passportId={passportId} workspace={isDemoWorkspacePath() && !window.location.pathname.startsWith("/laboratorio/publico/")} featured={window.location.pathname.startsWith("/laboratorio/publico/")} />;
  }

  const shippingId = !localPreview && isWorkshop ? new URLSearchParams(window.location.search).get("envio") : null;
  if (shippingId) return <PublicShippingPassport key={shippingId} id={shippingId} />;

  if (isWorkshop && !new URLSearchParams(window.location.search).has("classico")) {
    return <Operations admin={false} guided={guided} onExit={() => localPreview ? window.location.assign("#inicio") : window.location.assign(languageHref("/"))} />;
  }
  if (manageSimulation) {
    return <Operations admin onExit={leaveDashboard} onClassic={() => { setManageSimulation(false); switchPortfolioMode(true); }} />;
  }

  if (view === "landing") {
    return <EnterpriseHome testHref={testHref} onAdmin={() => {
      setAdminError("");
      adminDialog.current?.showModal();
    }}>
      <dialog id="admin-access" ref={adminDialog} className="trace-admin-dialog" aria-labelledby="admin-title"
        onCancel={(event) => { if (signingIn) event.preventDefault(); }}>
        <h2 id="admin-title">{t("Acesso administrativo")}</h2>
        {localPreview ? <div className="trace-admin-form">
          <p>{t("O painel administrativo conecta à API na versão hospedada. Nesta prévia local, use o ambiente de teste para experimentar os envios.")}</p>
          <button className="secondary-button" type="button" onClick={() => adminDialog.current?.close()}>{t("Voltar")}</button>
        </div> : <form className="trace-admin-form" onSubmit={handleAdminAccess}>
          <label htmlFor="admin-token">{t("Chave administrativa")}</label>
          <input id="admin-token" name="adminToken" type="password" autoComplete="off" required />
          <FeedbackToast message={adminError} tone="error" />
          <div className="trace-admin-actions">
            <button className="primary-button" type="submit" disabled={signingIn}>
              {signingIn ? t("Conectando…") : t("Entrar")}
            </button>
            <button className="secondary-button" type="button" disabled={signingIn}
              onClick={() => adminDialog.current?.close()}>{t("Voltar")}</button>
          </div>
        </form>}
      </dialog>
    </EnterpriseHome>;
  }

  return (
    <main className="app app--dashboard">
      <header className="header">
        <div className="brand">
          <TracePassMark />

          <div>
            <strong className="brand__name">TracePass</strong>
          </div>
        </div>

        <div className="header__actions">
          {view === "dashboard" && !showAudit && <button className="secondary-button" type="button"
            onClick={() => setShowAudit(true)}>{t("Histórico de alterações")}</button>}
          {view === "dashboard" && !isWorkshop && <button className="secondary-button" type="button"
            disabled={loadingCompanies} onClick={() => { if (portfolioMode) switchPortfolioMode(false); else setManageSimulation(true); }}>
            {portfolioMode ? t("Voltar à base administrativa") : t("Demonstração do portfólio")}
          </button>}
          {isWorkshop ? <a className="secondary-button" href={languageHref("/")}>{t("Voltar ao TracePass")}</a> : view === "dashboard" && (
            <button
              className="secondary-button"
              type="button"
              onClick={leaveDashboard}
            >
              {t("Sair do painel")}</button>
          )}

        </div>
      </header>

        <section className="dashboard">
          {showAudit ? <RecordAudit onClose={() => setShowAudit(false)} /> : <>
          {portfolioMode && <section className="workspace-intro">
            <div>
              <h1>{t("Demonstração do portfólio")}</h1>
              <p>{t("Use dados fictícios. Os cadastros salvos aqui ficam disponíveis aos visitantes.")}</p>
            </div>
            <PassportPicker newTab />
          </section>}
          <header className="workspace-intro">
            <div>
              <h1>{isWorkshop ? t("Demonstração interativa") : portfolioMode ? t("Cadastros da demonstração") : t("Painel de rastreabilidade")}</h1>
              <p>{isWorkshop
                ? t("Experimente o fluxo completo com dados fictícios. As alterações duram até você sair ou recarregar.")
                : t("Cadastre, acompanhe e compartilhe os registros dos seus lotes.")}</p>
            </div>
            {isWorkshop && <PassportPicker />}
          </header>
          {isWorkshop && (
            <details className="workspace-quickstart">
              <summary>{t("Como testar com o lote pronto")}</summary>
              <DemoGuide />
            </details>
          )}
          <section className="workspace-flow" aria-labelledby="workspace-flow-title">
            <div className="workspace-flow__heading">
              <h2 id="workspace-flow-title">{t("Fluxo de rastreabilidade")}</h2>
              <span>{isIncidentArea ? t("Tratamento de desvios") : msg`Etapa ${step + 1} de ${workflowSteps.length}`}</span>
            </div>
            <nav aria-label={t("Etapas da rastreabilidade")}>
              <ol className="workspace-steps">
                {workflowSteps.map((item, index) => (
                  <li key={item}>
                    <button type="button" aria-current={area === item ? "step" : undefined}
                      onClick={() => goToArea(item)}>
                      <span className="workspace-step-number" aria-hidden="true">{index + 1}</span>
                      <strong>{t(item)}</strong>
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="workspace-flow__guide">
              <div aria-live="polite"><strong>{areaGoals[area]}</strong><p>{areaHelp[area]}</p></div>
              <div className="workspace-flow__actions">
                {previousArea && <button className="secondary-button" type="button"
                  onClick={() => goToArea(previousArea)}>← {previousArea}</button>}
                {nextArea && <button className="primary-button" type="button"
                  onClick={() => goToArea(nextArea)}>{t("Próxima: ")}{nextArea} →</button>}
                {isIncidentArea && <button className="secondary-button" type="button"
                  onClick={() => goToArea("Lotes")}>{t("← Voltar aos lotes")}</button>}
              </div>
            </div>
            <div className="workspace-flow__exception">
              <p>{t("Registre uma ocorrência se houver um desvio no lote.")}</p>
              <button className="secondary-button" type="button" aria-current={isIncidentArea ? "true" : undefined}
                onClick={() => setArea("Ocorrências")}>{t("Ocorrências ")}<span>{t("Opcional")}</span></button>
            </div>
          </section>
          {companiesError && (
            <>
              <FeedbackToast message={companiesError} tone="error" />
              <button type="button" className="secondary-button" onClick={() => void loadCompanies()}>{t("Tentar novamente")}</button>
            </>
          )}
          {loadingCompanies && area !== "Empresas" && <p role="status">{t("Carregando empresas…")}</p>}
          {area === "Empresas" && <>
          <div className="dashboard__heading">
            <div>
              <p className="dashboard__eyebrow">{t("PAINEL ADMINISTRATIVO")}</p>
              <h2>{t("Empresas conectadas")}</h2>
              <p>
                {t("Gerencie as organizações que utilizam a infraestrutura do TracePass.")}</p>
            </div>

            <button
              className="secondary-button"
              type="button"
              onClick={() => void loadCompanies()}
            >
              {t("Atualizar dados")}</button>
          </div>

          <section className="metrics">
            <article className="metric-card">
              <span>{t("Total de empresas")}</span>
              <strong>{companies.length}</strong>
              <p>{t("Organizações cadastradas")}</p>
            </article>

            <article className="metric-card">
              <span>{t("Empresas ativas")}</span>
              <strong>{activeCompanies}</strong>
              <p>{t("Operando normalmente")}</p>
            </article>

            <article className="metric-card">
              <span>{t("Exigem atenção")}</span>
              <strong data-metric-tone={attentionCompanies > 0 ? "attention" : undefined}>{attentionCompanies}</strong>
              <p>{t("Inativas ou suspensas")}</p>
            </article>
          </section>

          <section className="workspace" key={portfolioMode ? "portfolio" : "regular"}>
            <article className="panel form-panel">
              <div className="panel__header">
                <div>
                  <span>{t("NOVO CADASTRO")}</span>
                  <h3>{t("Adicionar empresa")}</h3>
                </div>
              </div>

              <form onSubmit={handleCreateCompany}>
                <label>
                  {t("Razão social")}<input
                    type="text"
                    value={form.legalName}
                    onChange={(event) =>
                      updateForm("legalName", event.target.value)
                    }
                    placeholder={t("Ex.: Empresa Tecnologia Ltda")}
                    maxLength={160}
                    required
                  />
                </label>

                <label>
                  {t("Nome fantasia")}<input
                    type="text"
                    value={form.tradeName}
                    onChange={(event) =>
                      updateForm("tradeName", event.target.value)
                    }
                    placeholder={t("Ex.: Empresa Tech")}
                    maxLength={120}
                    required
                  />
                </label>

                <label>
                  {t("Documento")}<input
                    type="text"
                    value={form.taxId}
                    onChange={(event) =>
                      updateForm("taxId", event.target.value)
                    }
                    placeholder={t("Ex.: 00.000.000/0001-00")}
                    maxLength={32}
                    required
                  />
                </label>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={submitting}
                >
                  {submitting ? t("Cadastrando...") : t("Cadastrar empresa")}
                </button>

                {feedback && <FeedbackToast message={feedback.message} tone={feedback.type} />}
              </form>
            </article>

            <article className="panel companies-panel">
              <div className="panel__header">
                <div>
                  <span>{t("BASE EMPRESARIAL")}</span>
                  <h3>{t("Empresas cadastradas")}</h3>
                </div>

                <strong>{companies.length}</strong>
              </div>

              {loadingCompanies && (
                <p className="empty-message">{t("Carregando empresas...")}</p>
              )}

              {!loadingCompanies &&
                !companiesError &&
                companies.length === 0 && (
                  <p className="empty-message">
                    {t("Nenhuma empresa cadastrada.")}</p>
                )}

              {!loadingCompanies && !companiesError && (
                <div className="company-list">
                  {companies.map((company) => (
                    <article className="company-item" key={company.id}>
                      <div className="company-item__symbol">
                        {company.tradeName.charAt(0).toUpperCase()}
                      </div>

                      <div className="company-item__content">
                        <h4>{company.tradeName}</h4>
                        <p>{company.legalName}</p>
                        <small>
                          {t("Cadastrada em ")}{formatDate(company.createdAt)}
                        </small>
                      </div>

                      <div className="company-item__document">
                        <span>{t("DOCUMENTO")}</span>
                        <strong>{company.taxId}</strong>
                      </div>

                      <span
                        className={`company-status company-status--${company.status.toLowerCase()}`}
                      >
                        {statusLabels[company.status]}
                      </span>
                      <RecordActions entity="companies" record={company} name={company.tradeName}
                        editPath={`/api/companies/${company.id}`} onSaved={loadCompanies} />
                    </article>
                  ))}
                </div>
              )}
            </article>
          </section>

          </>}
          {area === "Produtos" && <ProductPanel companies={companies} />}
          {area === "Fornecedores" && <SupplierPanel companies={companies} />}
          {area === "Lotes" && (
            <>
              <BatchPanel companies={companies} onCreated={() => setBatchRevision((current) => current + 1)} />
              <BatchOverview revision={batchRevision} companies={companies} onOpenArea={(batch, target) => {
                setSelectedBatch(batch);
                setArea(target);
              }} />
            </>
          )}
          {area === "Movimentações" && <MovementTimeline companies={companies} initialBatch={selectedBatch} />}
          {area === "Ocorrências" && <IncidentPanel companies={companies} initialBatch={selectedBatch} />}
          </>}
        </section>
    </main>
  );
}

export default App;
