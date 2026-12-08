import { t } from "../i18n";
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

type ProductUnit = "UNIT" | "KG" | "LITER" | "BOX" | "METER";
type ProductStatus = "ACTIVE" | "INACTIVE" | "DISCONTINUED";

type Product = {
  id: string;
  companyId: string;
  companyName: string;
  sku: string;
  name: string;
  description: string | null;
  category: string | null;
  unit: ProductUnit;
  status: ProductStatus;
  createdAt: string;
  updatedAt: string;
};

type ProductForm = {
  sku: string;
  name: string;
  description: string;
  category: string;
  unit: ProductUnit;
};

type ProductPanelProps = {
  companies: CompanyOption[];
};

const initialForm: ProductForm = {
  sku: "",
  name: "",
  description: "",
  category: "",
  unit: "UNIT",
};

const unitLabels: Record<ProductUnit, string> = {
  UNIT: t("Unidade"),
  KG: t("Quilograma"),
  LITER: t("Litro"),
  BOX: t("Caixa"),
  METER: t("Metro"),
};

function ProductPanel({ companies }: ProductPanelProps) {
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState<ProductForm>(initialForm);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error"
  >("success");

  useEffect(() => {
    if (companies.length === 0) {
      setSelectedCompanyId("");
      setProducts([]);
      return;
    }

    const selectedCompanyStillExists = companies.some(
      (company) => company.id === selectedCompanyId,
    );

    if (!selectedCompanyStillExists) {
      setSelectedCompanyId(companies[0].id);
    }
  }, [companies, selectedCompanyId]);

  const loadProducts = useCallback(async () => {
    if (!selectedCompanyId) {
      setProducts([]);
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await apiFetch(
        `/api/companies/${selectedCompanyId}/products`,
      );

      if (!response.ok) {
        throw new Error(t("Não foi possível carregar os produtos"));
      }

      const data: Product[] = await response.json();
      setProducts(data);
    } catch {
      setMessageType("error");
      setMessage(
        t("Não foi possível consultar os produtos da empresa."),
      );
    } finally {
      setLoading(false);
    }
  }, [selectedCompanyId]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedCompanyId) {
      setMessageType("error");
      setMessage(t("Selecione uma empresa antes de cadastrar."));
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      const response = await apiFetch(
        `/api/companies/${selectedCompanyId}/products`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(form),
        },
      );

      const responseData = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          responseData?.message ??
            t("Não foi possível cadastrar o produto"),
        );
      }

      setProducts((currentProducts) => [
        responseData as Product,
        ...currentProducts,
      ]);

      setForm(initialForm);
      setMessageType("success");
      setMessage(t("Produto cadastrado com sucesso."));
    } catch (error) {
      setMessageType("error");
      setMessage(
        error instanceof Error
          ? error.message
          : t("Não foi possível cadastrar o produto."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function updateForm(
    field: keyof ProductForm,
    value: string,
  ) {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  }

  return (
    <section className="product-module">
      <div className="product-module__heading">
        <div>
          <p>{t("CATÁLOGO RASTREÁVEL")}</p>
          <h2>{t("Produtos")}</h2>
          <span>
            {t("Cadastre os itens que receberão lotes e histórico de movimentações.")}</span>
        </div>

        <SelectionContext title={t("Empresa do catálogo")} hint={companies.length === 0 ? t("Cadastre uma empresa na etapa Empresas para continuar.") : t("Os produtos cadastrados e a lista abaixo pertencem à empresa exibida.")}>
          <label>
            {t("Empresa")}<select
              value={selectedCompanyId}
              disabled={companies.length === 0}
              onChange={(event) =>
                setSelectedCompanyId(event.target.value)
              }
            >
              {companies.length === 0 && (
                <option value="">{t("Nenhuma empresa cadastrada")}</option>
              )}

              {companies.map((company) => (
                <option value={company.id} key={company.id}>
                  {company.tradeName}
                </option>
              ))}
            </select>
          </label>
        </SelectionContext>
      </div>

      <div className="product-workspace">
        <article className="panel product-form-panel">
          <div className="panel__header">
            <div>
              <span>{t("NOVO PRODUTO")}</span>
              <h3>{t("Adicionar ao catálogo")}</h3>
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <label>
              SKU
              <input
                type="text"
                value={form.sku}
                onChange={(event) =>
                  updateForm("sku", event.target.value)
                }
                placeholder={t("Ex.: SENSOR-TEMP-001")}
                maxLength={64}
                required
              />
            </label>

            <label>
              {t("Nome do produto")}<input
                type="text"
                value={form.name}
                onChange={(event) =>
                  updateForm("name", event.target.value)
                }
                placeholder={t("Ex.: Sensor de temperatura")}
                maxLength={160}
                required
              />
            </label>

            <label>
              {t("Categoria")}<input
                type="text"
                value={form.category}
                onChange={(event) =>
                  updateForm("category", event.target.value)
                }
                placeholder={t("Ex.: Monitoramento")}
                maxLength={100}
              />
            </label>

            <label>
              {t("Unidade")}<select
                value={form.unit}
                onChange={(event) =>
                  updateForm("unit", event.target.value)
                }
              >
                {Object.entries(unitLabels).map(
                  ([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              {t("Descrição")}<textarea
                value={form.description}
                onChange={(event) =>
                  updateForm("description", event.target.value)
                }
                placeholder={t("Descreva a finalidade do produto")}
                maxLength={500}
                rows={4}
              />
            </label>

            <button
              className="primary-button"
              type="submit"
              disabled={submitting || !selectedCompanyId}
            >
              {submitting ? t("Cadastrando...") : t("Cadastrar produto")}
            </button>

            <FeedbackToast message={message} tone={messageType} />
          </form>
        </article>

        <article className="panel product-list-panel">
          <div className="panel__header">
            <div>
              <span>{t("PRODUTOS RASTREADOS")}</span>
              <h3>{t("Catálogo da empresa")}</h3>
            </div>

            <strong>{products.length}</strong>
          </div>

          {loading && (
            <p className="empty-message">{t("Carregando produtos...")}</p>
          )}

          {!loading && products.length === 0 && !message && (
            <p className="empty-message">
              {t("Nenhum produto cadastrado nesta empresa.")}</p>
          )}

          {!loading && (
            <div className="product-list">
              {products.map((product) => (
                <article className="product-item" key={product.id}>
                  <div className="product-item__top">
                    <div>
                      <span>{product.category ?? t("Sem categoria")}</span>
                      <h4>{product.name}</h4>
                    </div>

                    <span className={"company-status company-status--" + (product.status === "ACTIVE" ? "active" : "inactive")}>
                      {{ ACTIVE: t("Ativo"), INACTIVE: t("Inativo"), DISCONTINUED: t("Descontinuado") }[product.status]}
                    </span>
                  </div>

                  <p>
                    {product.description ??
                      t("Produto sem descrição cadastrada.")}
                  </p>

                  <div className="product-item__details">
                    <span>
                      SKU
                      <strong>{product.sku}</strong>
                    </span>

                    <span>
                      {t("Unidade")}<strong>{unitLabels[product.unit]}</strong>
                    </span>

                    <span>
                      {t("Empresa")}<strong>{product.companyName}</strong>
                    </span>
                  </div>
                  <RecordActions entity="products" record={product} name={product.name}
                    editPath={`/api/companies/${selectedCompanyId}/products/${product.id}`}
                    onSaved={loadProducts} />
                  </article>
              ))}
            </div>
          )}
        </article>
      </div>
    </section>
  );
}

export default ProductPanel;