import { t } from "../i18n";
import ArchiveAction from "./ArchiveAction";
import PhotoField from "./PhotoField";
import { useRef, useState, type FormEvent } from "react";
import type { Workspace } from "../services/demoWorkspace";
import { activeRows, collectionLabels, dateInput, titleOf, valueOf, type CatalogRow } from "./model";

export type Collection = "companies" | "suppliers" | "products" | "batches";
export type CatalogContext = { companyId?: string; productId?: string; supplierId?: string; origin?: "own" | "partner" };
export type CatalogResult = CatalogContext & { id: string; batchId?: string };

function Options({ rows }: { rows: CatalogRow[] }) {
  return rows.map((row) => <option key={row.id} value={row.id}>{titleOf(row)}{row.sku ? " · " + valueOf(row.sku) : ""}</option>);
}

function BatchFields({ row }: { row?: CatalogRow }) {
  const today = dateInput().slice(0, 10);
  const [manufactureDate, setManufactureDate] = useState(valueOf(row?.manufactureDate));
  return <>
    <label>{t("Código de fabricação")}<input name="batchCode" required defaultValue={valueOf(row?.batchCode)} /></label>
    <div className="ops-date-field">
      <label>{t("Fabricação")}<input name="manufactureDate" type="date" max={today} required
        value={manufactureDate} onChange={(event) => setManufactureDate(event.target.value)} /></label>
      <button type="button" onClick={() => setManufactureDate(today)}>{t("Usar data de hoje")}</button>
    </div>
    <label>{t("Validade (opcional)")}<input name="expirationDate" type="date" defaultValue={valueOf(row?.expirationDate)} /></label>
    {!row && <label>{t("Quantidade original")}<input name="initialQuantity" type="number" min="0.001" step="0.001" required /></label>}
  </>;
}

function batchValues(fields: Record<string, string>, existing?: CatalogRow) {
  if (!fields.batchCode || !fields.manufactureDate) throw new Error(t("Preencha o código e a data de fabricação."));
  if (fields.expirationDate && fields.expirationDate < fields.manufactureDate) {
    throw new Error(t("A validade deve ser igual ou posterior à fabricação."));
  }
  const quantity = Number(fields.initialQuantity ?? existing?.initialQuantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || Math.abs(quantity * 1000 - Math.round(quantity * 1000)) > 1e-7) {
    throw new Error(t("Informe uma quantidade positiva com até três casas decimais."));
  }
  return {
    batchCode: fields.batchCode, manufactureDate: fields.manufactureDate,
    expirationDate: fields.expirationDate || null, initialQuantity: quantity,
    currentQuantity: existing?.currentQuantity ?? quantity, status: existing?.status ?? "REGISTERED",
  };
}

export default function CatalogForm({ collection, row, context, workspace, onSave, onSaved, onCancel, onArchive, saving }: {
  collection: Collection; row?: CatalogRow; context?: CatalogContext; workspace: Workspace;
  onSave: (apply: (next: Workspace) => void) => Promise<boolean>;
  onSaved: (result: CatalogResult) => void; onCancel: () => void; onArchive?: () => Promise<void>; saving: boolean;
}) {
  const [companyId, setCompanyId] = useState(valueOf(row?.companyId) || context?.companyId || "");
  const productId = valueOf(row?.productId) || context?.productId || "";
  const product = workspace.products.find((item) => item.id === productId);
  const startingSupplier = row ? valueOf(row.supplierId) : context?.supplierId ?? valueOf(product?.supplierId);
  const [supplierId, setSupplierId] = useState(startingSupplier);
  const [external, setExternal] = useState(context?.origin === "partner" || !!startingSupplier);
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState(valueOf(row?.photoUrl));
  const [photoBusy, setPhotoBusy] = useState(false);
  const firstStep = useRef<HTMLDivElement>(null);
  const batchHeading = useRef<HTMLHeadingElement>(null);
  const isParty = collection === "companies" || collection === "suppliers";
  const firstBatch = collection === "products" && !row;
  const lockedCompany = !!row || !!context?.companyId;
  const company = workspace.companies.find((item) => item.id === companyId);
  const suppliers = activeRows(workspace.suppliers).filter((item) => item.companyId === companyId);
  const supplierOptions = suppliers.some((item) => item.id === supplierId) || !supplierId || supplierId === "new"
    ? suppliers : [...suppliers, ...workspace.suppliers.filter((item) => item.id === supplierId && item.companyId === companyId)];
  const field = (name: string, label: string, required = false, type = "text") =>
    <label>{label}<input name={name} type={type} required={required} defaultValue={String(row?.[name] ?? "")} /></label>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (photoBusy) return;
    if (firstBatch && step === 0) {
      setStep(1);
      requestAnimationFrame(() => batchHeading.current?.focus());
      return;
    }
    const fields = Object.fromEntries(Array.from(new FormData(event.currentTarget), ([key, value]) => [key, String(value).trim()]));
    const id = row?.id ?? crypto.randomUUID();
    const batchId = firstBatch ? crypto.randomUUID() : collection === "batches" ? id : undefined;
    const vendorId = external ? supplierId === "new" ? crypto.randomUUID() : supplierId : null;
    const now = new Date().toISOString();

    if (await onSave((next) => {
      const entries = next[collection];
      const existing = entries.find((entry) => entry.id === id);
      if (row && !existing) throw new Error(t("O cadastro foi removido. Reabra o catálogo."));
      if (collection !== "companies" && !activeRows(next.companies).some((item) => item.id === companyId)) {
        throw new Error(t("Escolha uma empresa ativa."));
      }
      const data: CatalogRow = { status: "ACTIVE", createdAt: now, ...existing, ...fields, id, updatedAt: now };
      for (const key of ["supplierTradeName", "supplierLegalName"]) delete data[key];
      if (collection !== "batches") data.photoUrl = photo || null;
      if (isParty && (!fields.tradeName || !fields.legalName)) throw new Error(t("Preencha o nome do perfil e a razão social."));
      if (collection === "products" || collection === "batches") {
        if (external && !vendorId) throw new Error(t("Selecione ou cadastre o fornecedor."));
        if (external && supplierId === "new") {
          if (!fields.supplierTradeName || !fields.supplierLegalName) throw new Error(t("Preencha o nome e a razão social do fornecedor."));
          next.suppliers.push({
            id: vendorId!, companyId, tradeName: fields.supplierTradeName, legalName: fields.supplierLegalName,
            status: "ACTIVE", createdAt: now, updatedAt: now,
          });
        } else if (vendorId && !activeRows(next.suppliers).some((item) => item.id === vendorId && item.companyId === companyId)
          && existing?.supplierId !== vendorId) {
          throw new Error(t("Escolha um fornecedor ativo ligado à empresa."));
        }
        data.supplierId = vendorId;
      }
      if (collection === "products") {
        if (!fields.name || !fields.sku) throw new Error(t("Preencha o nome e o SKU."));
        if (entries.some((item) => item.id !== id && item.companyId === companyId && valueOf(item.sku).toLowerCase() === fields.sku.toLowerCase())) {
          throw new Error(t("A empresa já tem um produto com esse SKU."));
        }
        if (batchId) {
          next.batches.push({
            ...batchValues(fields), id: batchId, companyId, productId: id, supplierId: vendorId, createdAt: now, updatedAt: now,
          });
          for (const key of ["batchCode", "manufactureDate", "expirationDate", "initialQuantity"]) delete data[key];
        }
      }
      if (collection === "batches") {
        if (!activeRows(next.products).some((item) => item.id === productId && item.companyId === companyId)) throw new Error(t("Escolha um produto ativo da empresa."));
        if (entries.some((item) => item.id !== id && item.productId === productId && valueOf(item.batchCode).toLowerCase() === fields.batchCode.toLowerCase())) {
          throw new Error(t("O produto já tem esse código de fabricação."));
        }
        Object.assign(data, batchValues(fields, existing), { productId });
      }
      if (existing) Object.assign(existing, data);
      else entries.push(data);
    })) {
      onSaved({
        id, batchId, companyId: collection === "companies" ? id : companyId,
        productId: collection === "products" ? id : productId || undefined,
        supplierId: collection === "suppliers" ? id : vendorId ?? undefined,
      });
    }
  }

  return <form className="ops-card ops-form" onSubmit={submit}>
    <h2>{row ? t("Editar") : t("Cadastrar")} {collectionLabels[collection].toLowerCase()}</h2>
    {firstBatch && <ol className="ops-steps ops-steps--catalog" aria-label={t("Cadastro do produto")}>
      {[t("Dados do produto"), t("Primeiro lote de fabricação")].map((label, index) => <li key={label}
        aria-current={index === step ? "step" : undefined} data-step={index === step ? "current" : index < step ? "done" : "pending"}>{label}</li>)}
    </ol>}
    <div className="ops-fields" hidden={firstBatch && step === 1} ref={firstStep}>
      {collection !== "companies" && (lockedCompany
        ? <div><strong>{t("Empresa")}</strong><p>{titleOf(company)}</p><input type="hidden" name="companyId" value={companyId} /></div>
        : <label>{t("Empresa")}<select name="companyId" required value={companyId} onChange={(event) => { setCompanyId(event.target.value); setSupplierId(""); }}>
          <option value="">{t("Selecione a empresa")}</option><Options rows={activeRows(workspace.companies)} />
        </select></label>)}
      {isParty && <>
        {field("tradeName", t("Nome do perfil"), true)}{field("legalName", t("Razão social"), true)}
        {field("city", t("Cidade"))}{field("state", t("Estado ou região"))}{field("country", t("País"))}
        {field("website", t("Site"), false, "url")}
        <label className="ops-wide">{t("Apresentação")}<textarea name="bio" defaultValue={valueOf(row?.bio)} /></label>
      </>}
      {collection === "products" && <>
        {field("name", t("Nome"), true)}{field("sku", "SKU", true)}{field("brand", t("Marca"))}{field("category", t("Categoria"))}
        <label>{t("Unidade")}<select name="unit" defaultValue={valueOf(row?.unit) || "UNIT"}>
          <option value="UNIT">{t("Unidade")}</option><option value="BOX">{t("Caixa")}</option><option value="KG">{t("Quilograma")}</option><option value="LITER">{t("Litro")}</option><option value="METER">{t("Metro")}</option>
        </select></label>
        <label className="ops-wide">{t("Descrição")}<textarea name="description" defaultValue={valueOf(row?.description)} /></label>
      </>}
      {collection === "batches" && <><div><strong>{t("Produto")}</strong><p>{titleOf(product)}</p></div><BatchFields row={row} /></>}
      {(collection === "products" || collection === "batches") && <>
        <label>{t("Origem")}<select value={external ? "partner" : "own"} onChange={(event) => setExternal(event.target.value === "partner")}>
          <option value="own">{t("Fabricação própria")}</option><option value="partner">{t("Fornecido por parceiro")}</option>
        </select></label>
        {external && <label>{t("Fornecedor")}<select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
          <option value="">{t("Selecione o fornecedor")}</option><Options rows={supplierOptions} />
          {companyId && <option value="new">{t("Cadastrar fornecedor")}</option>}
        </select></label>}
        {external && supplierId === "new" && <>
          {field("supplierTradeName", t("Nome do fornecedor"), true)}
          {field("supplierLegalName", t("Razão social do fornecedor"), true)}
        </>}
      </>}
      {collection !== "batches" && <PhotoField source={photo} onChange={setPhoto} busy={photoBusy} onBusy={setPhotoBusy} />}
    </div>
    {firstBatch && <section className="ops-planning-step" hidden={step === 0}>
      <h3 ref={batchHeading} tabIndex={-1}>{t("Primeiro lote de fabricação")}</h3>
      <p>{t("Os dados do produto e do primeiro lote são salvos juntos.")}</p>
      <div className="ops-fields"><fieldset className="ops-wide ops-batch-fields" disabled={step === 0}><BatchFields /></fieldset></div>
    </section>}
    <div className="ops-actions">
      {firstBatch && step === 1 && <button type="button" onClick={() => {
        setStep(0);
        requestAnimationFrame(() => firstStep.current?.querySelector<HTMLElement>("select:not([disabled]), input:not([type=hidden])")?.focus());
      }}>{t("Voltar aos dados do produto")}</button>}
      <button className="ops-primary" disabled={saving || photoBusy}>{firstBatch ? step === 0 ? t("Continuar para o primeiro lote") : t("Salvar produto e lote") : t("Salvar")}</button>
      <button type="button" onClick={onCancel}>{t("Cancelar")}</button>
      {onArchive && <ArchiveAction busy={saving || photoBusy} onArchive={onArchive} />}
    </div>
  </form>;
}
