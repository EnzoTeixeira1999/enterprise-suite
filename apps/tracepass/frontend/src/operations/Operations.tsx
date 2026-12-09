import { languageHref, t } from "../i18n";
import TracePassMark from "../components/TracePassMark";
import { useNotify } from "../components/notificationContext";
import ShippingCatalog from "./shipping/ShippingCatalog";
import ProductCatalog from "./products/ProductCatalog";
import PartyCatalog from "./parties/PartyCatalog";
import PartyIcon from "./parties/PartyIcon";
import MovementsHub from "./movements/MovementsHub";
import MovementDetails from "./movements/MovementDetails";
import { useCallback, useEffect, useRef, useState } from "react";
import { loadOperations, publishOperations } from "../services/portfolioDemo";
import { publishedDemoSeed } from "../services/publishedDemoSeed";
import { guidedShipmentId, seedOperations } from "../services/operationsDemo";
import { demoWorkspacePath, requestDemoWorkspace, type Workspace } from "../services/demoWorkspace";
import { activeRows, valueOf, visibleShipments, type CatalogRow, type Shipment } from "./model";
import type { Profile } from "./Catalog";
import CatalogForm, { type CatalogContext, type CatalogResult, type Collection } from "./CatalogForm";
import ProductDetails from "./ProductDetails";
import ShipmentForm from "./ShipmentForm";
import WorkspaceResetDialog from "./WorkspaceResetDialog";
import "./operations.css";

type View = "companies" | "products" | "shipments" | "hub";
type Editor = { kind: "catalog"; collection: Collection; row?: CatalogRow; context?: CatalogContext; stayInProducts?: boolean }
  | { kind: "shipment"; shipment?: Shipment; batchId?: string };

const nav: { view: View; name: string }[] = [
  { view: "companies", name: t("Empresas e fornecedores") },
  { view: "products", name: t("Produtos") },
  { view: "shipments", name: t("Lotes de envio") },
  { view: "hub", name: t("Movimentações") },
];

type Snapshot = Awaited<ReturnType<typeof loadOperations>>;

export default function Operations({ admin, guided = false, onExit, onClassic }: {
  admin: boolean; guided?: boolean; onExit: () => void; onClassic?: () => void;
}) {
  const [snapshot, setSnapshot] = useState<Snapshot | undefined>(() => {
    if (guided) return { workspace: seedOperations(true), revision: -1 };
    if (!admin && window.location.protocol !== "file:") return publishedDemoSeed;
    return undefined;
  });
  const [view, setView] = useState<View>("hub");
  const [profile, setProfile] = useState<Profile>();
  const [partyTab, setPartyTab] = useState<Profile["collection"]>("companies");
  const [productId, setProductId] = useState("");
  const [productReviewId, setProductReviewId] = useState("");
  const [recentBatch, setRecentBatch] = useState("");
  const [shippingReviewId, setShippingReviewId] = useState("");
  const [selected, setSelected] = useState(guided ? guidedShipmentId : "");
  const [showIntroduction, setShowIntroduction] = useState(guided);
  const [mobileNav, setMobileNav] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  const [registerMovement, setRegisterMovement] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const lastPublicationNotice = useRef<number | undefined>(undefined);
  const firstLoadWarning = useRef(false);
  const notify = useNotify();
  const localEdits = useRef(false);
  const pending = useRef(false);
  const latest = useRef(snapshot?.revision);
  const loadSequence = useRef(0);
  const refreshing = useRef(false);

  const refresh = useCallback(async (reset = false) => {
    if (guided) {
      if (!reset) return;
      localEdits.current = false;
      setSnapshot({ workspace: seedOperations(true), revision: -1 });
      notify(t("Demonstração reiniciada."), "success");
      return;
    }
    if (refreshing.current && !reset) return;
    refreshing.current = true;
    const seq = ++loadSequence.current;
    try {
      const next = await loadOperations(admin);
      if (seq !== loadSequence.current || pending.current) return;
      if (localEdits.current && !reset) {
        if (next.revision >= 0 && next.revision !== latest.current && next.revision !== lastPublicationNotice.current) {
          lastPublicationNotice.current = next.revision;
          notify(t("Há uma nova versão publicada. Recarregue quando terminar seu teste."));
        }
        return;
      }
      if (!reset && (next.revision === latest.current || (next.revision < 0 && latest.current !== undefined))) return;
      if (latest.current === undefined || (!admin && latest.current === publishedDemoSeed.revision)) {
        setLoadFailed(false);
        firstLoadWarning.current = false;
        if (!visibleShipments(next.workspace).length) setView(activeRows(next.workspace.companies).length ? "products" : "companies");
      }
      latest.current = next.revision;
      setSnapshot(next);
      lastPublicationNotice.current = undefined;
      if (reset) {
        localEdits.current = false;
        notify(t("Dados recarregados."), "success");
      }
    } catch (err) {
      if (seq !== loadSequence.current) return;
      const initialLoad = latest.current === undefined;
      if (initialLoad) setLoadFailed(true);
      if (reset || (initialLoad && !firstLoadWarning.current)) {
        firstLoadWarning.current = true;
        notify(err instanceof Error ? err.message : t("Falha ao carregar os dados."), "error");
      }
    } finally {
      if (seq === loadSequence.current) refreshing.current = false;
    }
  }, [admin, guided, notify]);

  useEffect(() => {
    void refresh();
    if (editor || guided) return;
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 15000);
    return () => window.clearInterval(timer);
  }, [editor, guided, refresh]);

  function navigate(next: View) {
    setShowIntroduction(false);
    setMobileNav(false);
    setPartyTab("companies"); setProductId(""); setProductReviewId(""); setRecentBatch("");
    setView(next); setEditor(undefined); setProfile(undefined); setSelected(""); setRegisterMovement(false);
  }

  function openProduct(id: string) {
    navigate("products");
    setProductId(id);
  }

  function openShipment(id: string, register = false) {
    navigate("hub");
    setSelected(id);
    setRegisterMovement(register);
  }

  function openShippingPassport(id: string) {
    navigate("shipments");
    setShippingReviewId(id);
  }

  function backToMovements() {
    if (showIntroduction && window.location.protocol !== "file:") {
      window.location.assign(languageHref(demoWorkspacePath));
      return;
    }
    setShowIntroduction(false);
    setSelected("");
    setRegisterMovement(false);
  }

  function startProduct(companyId: string, supplierId?: string, origin?: CatalogContext["origin"]) {
    setEditor({ kind: "catalog", collection: "products", context: { companyId, supplierId, origin } });
  }

  function catalogSaved(result: CatalogResult) {
    if (result.productId && editor?.kind === "catalog" && editor.stayInProducts) {
      setProductReviewId(result.productId);
      setEditor(undefined);
      return;
    }
    if (result.productId) {
      openProduct(result.productId);
      setRecentBatch(result.batchId ?? "");
      return;
    }
    if (editor?.kind !== "catalog") return;
    const collection = editor.collection === "suppliers" ? "suppliers" : "companies";
    setEditor(undefined);
    setPartyTab(collection);
    setProfile({ collection, id: result.id });
  }

  async function save(apply: (draft: Workspace) => void | Workspace | Promise<void | Workspace>, successMessage?: string) {
    if (!snapshot || pending.current) return false;
    pending.current = true;
    setSaving(true);
    try {
      const original = structuredClone(snapshot.workspace);
      const draft = (await apply(original)) ?? original;
      const revision = snapshot.revision;
      if (admin) await publishOperations({ revision, workspace: draft });
      else localEdits.current = true;
      latest.current = admin ? revision + 1 : revision;
      setSnapshot({ revision: latest.current, workspace: draft });
      notify(successMessage ?? (admin ? t("Alteração publicada na demonstração.") : t("Alteração aplicada nesta sessão.")), "success");
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : t("Falha ao salvar."), "error");
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const workspace = snapshot?.workspace;
  async function archiveCatalog(collection: Collection, row: CatalogRow) {
    if (await save(async (draft) => {
      const response = await requestDemoWorkspace("/api/audit/" + collection + "/" + encodeURIComponent(row.id), { method: "DELETE" }, draft);
      if (!response.ok) throw new Error((await response.json()).message);
    })) {
      setEditor(undefined);
      setProfile(undefined);
      setProductReviewId("");
      if (collection === "products") setProductId("");
    }
  }

  async function archiveShipment(id: string) {
    if (await save((draft) => {
      const row = visibleShipments(draft).find((item) => item.id === id);
      if (!row) throw new Error(t("Remessa ativa não encontrada."));
      const at = new Date().toISOString();
      row.archivedAt = at;
      row.history.push({ at, label: "Remessa arquivada" });
    })) {
      setEditor(undefined);
      setSelected("");
      setShippingReviewId("");
      setRegisterMovement(false);
    }
  }

  const shipments = visibleShipments(workspace);
  const shipment = shipments.find((item) => item.id === selected);
  const selectedProduct = workspace?.products.find((item) => item.id === productId);
  const hasCompany = !!workspace && activeRows(workspace.companies).length > 0;
  const hasBatch = !!workspace && activeRows(workspace.batches).some((item) => item.status !== "BLOCKED");
  const partyPage = view === "companies";
  const productPage = view === "products" && !productId;
  const shippingPage = view === "shipments";
  const movementPage = view === "hub";
  const catalogPage = partyPage || productPage || shippingPage || movementPage;
  const partyIcons = { companies: "building", products: "cube", shipments: "stack", hub: "truck" } as const;
  return <main className={productPage ? "ops ops--parties ops--products" : shippingPage ? "ops ops--parties ops--shipping" : movementPage ? "ops ops--parties ops--movements" : partyPage ? "ops ops--parties" : "ops"}>
    <aside className="ops-sidebar" data-menu-open={mobileNav}>
      <div className="ops-sidebar-header">
        <a className="ops-logo" href={window.location.protocol === "file:" ? "#inicio" : languageHref("/")}><TracePassMark /> TracePass</a>
        <button className="ops-mobile-menu" type="button" aria-expanded={mobileNav} aria-controls="tracepass-sections"
          onClick={() => setMobileNav(!mobileNav)}>{t("Menu")}</button>
      </div>
      <p className="ops-meta">{t("Central operacional")}</p>
      <nav id="tracepass-sections" aria-label={t("Áreas do TracePass")}>
        {nav.map((item) => <button type="button" key={item.view} aria-current={view === item.view ? "page" : undefined} onClick={() => navigate(item.view)}>{catalogPage && <PartyIcon name={partyIcons[item.view]} />}{item.name}</button>)}
      </nav>
      <div className="ops-sidebar-foot">
        {admin && <button type="button" disabled={!workspace || saving} onClick={() => setShowReset(true)}>{t("Gerenciar base publicada")}</button>}
        {onClassic && <button type="button" onClick={onClassic}>{t("Ocorrências e auditoria")}</button>}
        <button type="button" onClick={onExit}>{catalogPage && <PartyIcon name="exit" />}{t("Sair para o início")}</button>
      </div>
    </aside>
    {admin && showReset && snapshot && <WorkspaceResetDialog
      workspace={snapshot.workspace} revision={snapshot.revision} busy={saving} onClose={() => setShowReset(false)}
      onReplace={async (replacement, action) => {
        if (!await save(() => replacement, action === "reset" ? t("Base publicada zerada.") : t("Base publicada restaurada."))) return false;
        setShowReset(false);
        navigate("companies");
        return true;
      }} />}
    <div className="ops-main">
      {!catalogPage && <div className="ops-topline">
        <span>{admin ? t("O que você salvar fica disponível na demonstração pública.") : t("Alterações de teste duram até você sair ou recarregar.")}</span>
        <button type="button" disabled={saving} onClick={() => void refresh(true)}>{localEdits.current ? t("Descartar teste e recarregar") : t("Atualizar dados")}</button>
      </div>}
      {!workspace && !loadFailed && <p role="status">{t("Carregando os dados…")}</p>}
      {partyPage && <PartyCatalog workspace={workspace} admin={admin} saving={saving} dirty={localEdits.current}
        hidden={!!editor} tab={partyTab} selection={profile} onSelect={setProfile} onTab={setPartyTab} onRefresh={() => void refresh(true)}
        onCreate={() => setEditor({ kind: "catalog", collection: hasCompany ? partyTab : "companies" })}
        onEdit={(row, collection) => setEditor({ kind: "catalog", collection, row })}
        onProduct={startProduct} onSupplier={(companyId) => setEditor({ kind: "catalog", collection: "suppliers", context: { companyId } })}
        onOpenProduct={openProduct} onShipment={openShipment} onCatalog={() => navigate("products")} />}
      {view === "products" && <ProductCatalog workspace={workspace} admin={admin} dirty={localEdits.current}
        saving={saving} hidden={!!editor || !!productId} selected={productReviewId} onSelect={setProductReviewId}
        onRefresh={() => void refresh(true)} onCreate={() => {
          if (!hasCompany) { navigate("companies"); setEditor({ kind: "catalog", collection: "companies" }); return; }
          setEditor({ kind: "catalog", collection: "products", stayInProducts: true });
        }} onOpen={openProduct} onShipment={openShipment}
        onEdit={(row) => setEditor({ kind: "catalog", collection: "products", row, stayInProducts: true })}
        onBatch={(product) => setEditor({ kind: "catalog", collection: "batches", stayInProducts: true,
          context: { companyId: valueOf(product.companyId), productId: product.id } })} />}
      {shippingPage && <ShippingCatalog workspace={workspace} selected={shippingReviewId} hidden={!!editor} sessionOnly={guided}
        dirty={localEdits.current} saving={saving} revision={snapshot?.revision} onSelect={setShippingReviewId}
        onRefresh={() => void refresh(true)} onMovement={(id) => openShipment(id, true)}
        onCreate={() => {
          if (hasBatch) setEditor({ kind: "shipment" });
          else navigate(hasCompany ? "products" : "companies");
        }}
        onEdit={(shipment) => setEditor({ kind: "shipment", shipment })} />}
      {movementPage && <MovementsHub workspace={workspace} hidden={!!shipment || !!editor}
        dirty={localEdits.current} saving={saving} hasBatch={hasBatch} hasCompany={hasCompany}
        onRefresh={() => void refresh(true)} onOpen={openShipment}
        onCreate={() => {
          if (hasBatch) setEditor({ kind: "shipment" });
          else navigate(hasCompany ? "products" : "companies");
        }} />}
      {workspace && <>
        {(productId || editor) && <button type="button" onClick={() => {
          if (editor) setEditor(undefined);
          else { setProfile(undefined); setSelected(""); if (productId) setProductReviewId(productId); setProductId(""); setRecentBatch(""); }
        }}>{t("← Voltar")}</button>}
        {editor?.kind === "catalog" && <CatalogForm key={editor.collection + (editor.row?.id ?? "")} collection={editor.collection}
          row={editor.row} context={editor.context} workspace={workspace} onSave={save} onSaved={catalogSaved} onCancel={() => setEditor(undefined)} saving={saving}
          onArchive={editor.row ? () => archiveCatalog(editor.collection, editor.row!) : undefined} />}
        {editor?.kind === "shipment" && <ShipmentForm key={editor.shipment?.id ?? editor.batchId ?? "new"} shipment={editor.shipment} initialBatchId={editor.batchId} workspace={workspace} saving={saving}
          onSave={save} onArchive={editor.shipment ? () => archiveShipment(editor.shipment!.id) : undefined} onClose={(id) => {
            if (id && shippingPage && editor.shipment) {
              setShippingReviewId(id);
              setEditor(undefined);
            } else if (id && movementPage && editor.shipment) setEditor(undefined);
            else if (id) openShipment(id, true);
            else setEditor(undefined);
          }} />}
        {!editor && movementPage && shipment && <MovementDetails key={shipment.id} shipment={shipment} workspace={workspace}
          introduction={showIntroduction} sessionOnly={guided}
          revision={snapshot?.revision} onSave={save} saving={saving} register={registerMovement}
          onBack={backToMovements} onPassport={() => openShippingPassport(shipment.id)}
          onEdit={() => { setRegisterMovement(false); setEditor({ kind: "shipment", shipment }); }} />}
        {!editor && selectedProduct && !selected && <ProductDetails product={selectedProduct} workspace={workspace} recentBatch={recentBatch}
          onEdit={() => setEditor({ kind: "catalog", collection: "products", row: selectedProduct })}
          onBatch={(row) => setEditor({ kind: "catalog", collection: "batches", row,
            context: { companyId: valueOf(selectedProduct.companyId), productId: selectedProduct.id } })}
          onShip={(batchId) => setEditor({ kind: "shipment", batchId })}
          onOpenShipment={openShipment} />}
      </>}
    </div>
  </main>;
}
