import { locale, t } from "../i18n";
import { FeedbackToast } from "./Notifications";
import SelectionContext from "./SelectionContext";
import RecordActions from "./RecordActions";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { apiFetch } from "../services/api";

type CompanyOption = {
  id: string;
  tradeName: string;
};

type SupplierStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED";

type Supplier = {
  id: string;
  companyId: string;
  companyName: string;
  legalName: string;
  tradeName: string;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  state: string | null;
  country: string;
  status: SupplierStatus;
  createdAt: string;
  updatedAt: string;
};

type SupplierForm = {
  legalName: string;
  tradeName: string;
  taxId: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  country: string;
};

type SupplierPanelProps = {
  companies: CompanyOption[];
};

const initialSupplierForm: SupplierForm = {
  legalName: "",
  tradeName: "",
  taxId: "",
  email: "",
  phone: "",
  city: "",
  state: "",
  country: "Brasil",
};

const supplierStatusLabels: Record<
  SupplierStatus,
  string
> = {
  ACTIVE: t("Ativo"),
  INACTIVE: t("Inativo"),
  SUSPENDED: t("Suspenso"),
};

function SupplierPanel({
  companies,
}: SupplierPanelProps) {
  const [selectedCompanyId, setSelectedCompanyId] =
    useState("");
  const [suppliers, setSuppliers] =
    useState<Supplier[]>([]);
  const [form, setForm] =
    useState<SupplierForm>(
      initialSupplierForm,
    );
  const [loading, setLoading] =
    useState(false);
  const [submitting, setSubmitting] =
    useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error"
  >("success");

  useEffect(() => {
    if (companies.length === 0) {
      setSelectedCompanyId("");
      setSuppliers([]);
      return;
    }

    const companyExists = companies.some(
      (company) =>
        company.id === selectedCompanyId,
    );

    if (!companyExists) {
      setSelectedCompanyId(companies[0].id);
    }
  }, [companies, selectedCompanyId]);

  const loadSuppliers = useCallback(
    async () => {
      if (!selectedCompanyId) {
        setSuppliers([]);
        return;
      }

      setLoading(true);
      setMessage("");

      try {
        const response = await apiFetch(
          `/api/companies/${selectedCompanyId}/suppliers`,
        );

        if (!response.ok) {
          throw new Error();
        }

        const data: Supplier[] =
          await response.json();

        setSuppliers(data);
      } catch {
        setSuppliers([]);
        setMessageType("error");
        setMessage(
          t("Não foi possível carregar os fornecedores."),
        );
      } finally {
        setLoading(false);
      }
    },
    [selectedCompanyId],
  );

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!selectedCompanyId) {
      setMessageType("error");
      setMessage(
        t("Selecione uma empresa."),
      );
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const response = await apiFetch(
        `/api/companies/${selectedCompanyId}/suppliers`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            legalName: form.legalName,
            tradeName: form.tradeName,
            taxId: form.taxId || null,
            email: form.email || null,
            phone: form.phone || null,
            city: form.city || null,
            state: form.state || null,
            country:
              form.country || "Brasil",
          }),
        },
      );

      const responseData = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        throw new Error(
          responseData?.message ??
            t("Não foi possível cadastrar o fornecedor."),
        );
      }

      setSuppliers((currentSuppliers) =>
        [...currentSuppliers, responseData as Supplier]
          .sort((first, second) =>
            first.tradeName.localeCompare(
              second.tradeName,
              locale,
            ),
          ),
      );

      setForm(initialSupplierForm);
      setMessageType("success");
      setMessage(
        t("Fornecedor cadastrado com sucesso."),
      );
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : t("Não foi possível cadastrar o fornecedor."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function updateForm(
    field: keyof SupplierForm,
    value: string,
  ) {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  }

  const activeSuppliers = suppliers.filter(
    (supplier) =>
      supplier.status === "ACTIVE",
  ).length;

  const supplierLocations = new Set(
    suppliers
      .filter(
        (supplier) =>
          supplier.city && supplier.state,
      )
      .map(
        (supplier) =>
          `${supplier.city}-${supplier.state}`,
      ),
  ).size;

  return (
    <section className="supplier-module">
      <div className="supplier-module__heading">
        <div>
          <p>{t("REDE DE PROCEDÊNCIA")}</p>
          <h2>{t("Fornecedores conectados")}</h2>
          <span>
            {t("Registre a origem dos lotes e mantenha os parceiros centralizados.")}</span>
        </div>

        <SelectionContext title={t("Empresa dos fornecedores")} hint={companies.length === 0 ? t("Cadastre uma empresa na etapa Empresas para continuar.") : t("Os fornecedores cadastrados e a lista abaixo pertencem à empresa exibida.")}>
          <label>
            {t("Empresa")}<select
              value={selectedCompanyId}
              disabled={companies.length === 0}
              onChange={(event) => {
                setSelectedCompanyId(
                  event.target.value,
                );
                setSuppliers([]);
              }}
            >
              {companies.length === 0 && (
                <option value="">
                  {t("Nenhuma empresa cadastrada")}</option>
              )}

              {companies.map((company) => (
                <option
                  value={company.id}
                  key={company.id}
                >
                  {company.tradeName}
                </option>
              ))}
            </select>
          </label>
        </SelectionContext>
      </div>

      <section className="supplier-metrics">
        <article>
          <span>{t("Total de fornecedores")}</span>
          <strong>{suppliers.length}</strong>
          <p>{t("Parceiros cadastrados")}</p>
        </article>

        <article>
          <span>{t("Fornecedores ativos")}</span>
          <strong>{activeSuppliers}</strong>
          <p>{t("Disponíveis para novos lotes")}</p>
        </article>

        <article>
          <span>{t("Regiões de origem")}</span>
          <strong>{supplierLocations}</strong>
          <p>{t("Localizações registradas")}</p>
        </article>
      </section>

      <div className="supplier-workspace">
        <article className="panel supplier-form-panel">
          <div className="panel__header">
            <div>
              <span>{t("NOVO PARCEIRO")}</span>
              <h3>{t("Cadastrar fornecedor")}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <label>
              {t("Razão social")}<input
                value={form.legalName}
                onChange={(event) =>
                  updateForm(
                    "legalName",
                    event.target.value,
                  )
                }
                placeholder={t("Ex.: Componentes Industriais Ltda")}
                maxLength={160}
                required
              />
            </label>

            <label>
              {t("Nome fantasia")}<input
                value={form.tradeName}
                onChange={(event) =>
                  updateForm(
                    "tradeName",
                    event.target.value,
                  )
                }
                placeholder={t("Ex.: Componentes Tech")}
                maxLength={120}
                required
              />
            </label>

            <label>
              {t("Documento")}<input
                value={form.taxId}
                onChange={(event) =>
                  updateForm(
                    "taxId",
                    event.target.value,
                  )
                }
                placeholder={t("Ex.: 00.000.000/0001-00")}
                maxLength={32}
              />
            </label>

            <div className="supplier-form__row">
              <label>
                {t("E-mail")}<input
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    updateForm(
                      "email",
                      event.target.value,
                    )
                  }
                  placeholder={t("contato@empresa.com")}
                  maxLength={160}
                />
              </label>

              <label>
                {t("Telefone")}<input
                  value={form.phone}
                  onChange={(event) =>
                    updateForm(
                      "phone",
                      event.target.value,
                    )
                  }
                  placeholder="(00) 0000-0000"
                  maxLength={32}
                />
              </label>
            </div>

            <div className="supplier-form__row">
              <label>
                {t("Cidade")}<input
                  value={form.city}
                  onChange={(event) =>
                    updateForm(
                      "city",
                      event.target.value,
                    )
                  }
                  placeholder={t("Ex.: Joinville")}
                  maxLength={120}
                />
              </label>

              <label>
                {t("Estado")}<input
                  value={form.state}
                  onChange={(event) =>
                    updateForm(
                      "state",
                      event.target.value,
                    )
                  }
                  placeholder={t("Ex.: Santa Catarina")}
                  maxLength={80}
                />
              </label>
            </div>

            <label>
              {t("País")}<input
                value={form.country}
                onChange={(event) =>
                  updateForm(
                    "country",
                    event.target.value,
                  )
                }
                placeholder={t("Ex.: Brasil")}
                maxLength={80}
              />
            </label>

            <button
              className="primary-button"
              type="submit"
              disabled={
                submitting ||
                !selectedCompanyId
              }
            >
              {submitting
                ? t("Cadastrando...")
                : t("Cadastrar fornecedor")}
            </button>

            <FeedbackToast message={message} tone={messageType} />
          </form>
        </article>

        <article className="panel supplier-list-panel">
          <div className="panel__header">
            <div>
              <span>{t("BASE DE ORIGEM")}</span>
              <h3>{t("Parceiros cadastrados")}</h3>
            </div>

            <strong>{suppliers.length}</strong>
          </div>

          {loading && (
            <p className="empty-message">
              {t("Carregando fornecedores...")}</p>
          )}

          {!loading &&
            suppliers.length === 0 && (
              <p className="empty-message">
                {t("Nenhum fornecedor cadastrado nesta empresa.")}</p>
            )}

          {!loading && (
            <div className="supplier-list">
              {suppliers.map((supplier) => (
                <article
                  className="supplier-item"
                  key={supplier.id}
                >
                  <div className="supplier-item__top">
                    <div className="supplier-item__symbol">
                      {supplier.tradeName
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="supplier-item__identity">
                      <h4>{supplier.tradeName}</h4>
                      <p>{supplier.legalName}</p>
                    </div>

                    <span
                      className={`supplier-status supplier-status--${supplier.status.toLowerCase()}`}
                    >
                      {
                        supplierStatusLabels[
                          supplier.status
                        ]
                      }
                    </span>
                  </div>

                  <div className="supplier-item__details">
                    <span>
                      {t("Documento")}<strong>
                        {supplier.taxId ??
                          t("Não informado")}
                      </strong>
                    </span>

                    <span>
                      {t("Localização")}<strong>
                        {supplier.city &&
                        supplier.state
                          ? `${supplier.city}, ${supplier.state}`
                          : supplier.country}
                      </strong>
                    </span>

                    <span>
                      {t("Contato")}<strong>
                        {supplier.email ??
                          supplier.phone ??
                          t("Não informado")}
                      </strong>
                    </span>
                  </div>

                  <div className="supplier-item__footer">
                    <span>
                      {t("ORIGEM EMPRESARIAL VERIFICADA")}</span>

                    <small>
                      {t("Disponível para associação aos lotes")}</small>
                  </div>
                  <RecordActions entity="suppliers" record={supplier} name={supplier.tradeName}
                    editPath={`/api/companies/${selectedCompanyId}/suppliers/${supplier.id}`}
                    onSaved={loadSuppliers} />
                  </article>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

export default SupplierPanel;