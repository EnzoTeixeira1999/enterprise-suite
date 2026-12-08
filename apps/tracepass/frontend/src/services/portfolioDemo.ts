import { seedOperations } from "./operationsDemo";
import { apiBaseUrl as base } from "./apiBase";
import {
  emptyWorkspace, getWorkspace, requestDemoWorkspace, saveWorkspace, seedDemoWorkspace, type Workspace,
} from "./demoWorkspace";

const endpoint = "/api/portfolio-demo";
const publicEndpoint = "/api/public/portfolio-demo";
export type Snapshot = { revision: number; workspace: Workspace | null };

let publicSnapshot: Promise<Snapshot> | undefined;
let editorToken = "";
let mutations = Promise.resolve();

function readSnapshot(path: string, token?: string, signal = AbortSignal.timeout(22_000)): Promise<Snapshot> {
  return fetch(base + path, {
    headers: token ? { Authorization: "Bearer " + token } : undefined,
    cache: "no-store",
    signal,
  }).then((response) => {
    if (!response.ok) throw new Error("Não foi possível carregar a demonstração hospedada.");
    return response.json() as Promise<Snapshot>;
  });
}

export async function readPublishedShipment(id: string, signal: AbortSignal) {
  const { workspace } = await readSnapshot(publicEndpoint, undefined, AbortSignal.any([signal, AbortSignal.timeout(22_000)]));
  if (!workspace) return null;
  const shipment = workspace.shipments?.find((row) => row.id === id);
  return shipment ? { workspace, shipment } : null;
}

function readPublic() {
  return publicSnapshot ??= readSnapshot(publicEndpoint).catch(() => {
    publicSnapshot = undefined;
    return { revision: 0, workspace: null };
  });
}

export type PublishedPassport = {
  id: string;
  code: string;
  product: string;
  featured: boolean;
};

export function publishedPassportPath(id: string) {
  return "/laboratorio/publico/passport/" + encodeURIComponent(id);
}

export async function listPublishedPassports(): Promise<PublishedPassport[]> {
  const { workspace } = await readPublic();
  if (!workspace) throw new Error("Catálogo de passaportes indisponível.");
  const products = new Map(workspace.products.map((product) => [product.id, product.name]));
  return workspace.batches.flatMap((batch) => {
    const product = products.get(String(batch.productId));
    if (batch.archivedAt || typeof batch.batchCode !== "string" || typeof product !== "string") return [];
    return [{ id: batch.id, code: batch.batchCode, product, featured: batch.id === workspace.featuredBatchId }];
  });
}

export function setPortfolioEditor(token: string) {
  editorToken = token;
}

async function saveSnapshot(snapshot: Snapshot, token: string) {
  const response = await fetch(base + endpoint, {
    method: "PUT",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(snapshot),
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 409) {
    return Response.json({ message: "A demonstração mudou em outra sessão. Atualize os dados e tente novamente." }, { status: 409 });
  }
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    return Response.json({ message: detail?.message || detail?.detail || "Não foi possível salvar a demonstração hospedada." }, { status: response.status });
  }
  publicSnapshot = undefined;
  return null;
}

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const next = mutations.then(operation);
  mutations = next.then(() => undefined, () => undefined);
  return next;
}

export async function visitorRequest(path: string, options?: RequestInit, featured = false) {
  if (featured) {
    const snapshot = await readPublic();
    if (!snapshot.workspace && path !== "/api/public/passports/destaque") {
      return Response.json({ message: "O catálogo público está temporariamente indisponível." }, { status: 503 });
    }
    return requestDemoWorkspace(path, options, snapshot.workspace ?? seedDemoWorkspace());
  }
  const mutation = options?.method && options.method !== "GET";
  const operation = async () => {
    const local = getWorkspace(await readPublic().then(({ workspace }) => workspace ?? undefined));
    const workspace = mutation ? structuredClone(local) : local;
    const result = await requestDemoWorkspace(path, options, workspace);
    if (mutation && result.ok) saveWorkspace(workspace);
    return result;
  };
  return mutation ? enqueue(operation) : operation();
}

export async function editorRequest(path: string, options?: RequestInit) {
  const token = editorToken;
  const mutation = options?.method && options.method !== "GET";
  const operation = async () => {
    const snapshot = await readSnapshot(endpoint, token);
    const workspace = snapshot.workspace ?? seedDemoWorkspace();
    const result = await requestDemoWorkspace(path, options, workspace);
    if (!mutation || !result.ok) return result;
    return (await saveSnapshot({ ...snapshot, workspace }, token)) ?? result;
  };
  return mutation ? enqueue(operation) : operation();
}


export async function loadOperations(admin: boolean): Promise<Snapshot & { workspace: Workspace }> {
  if (!admin && window.location.protocol === "file:") {
    return { revision: -1, workspace: seedOperations() };
  }
  const snapshot = await readSnapshot(admin ? endpoint : publicEndpoint, admin ? editorToken : undefined);
  return { ...snapshot, workspace: snapshot.workspace ?? emptyWorkspace() };
}

export function publishOperations(snapshot: Snapshot) {
  const token = editorToken;
  return enqueue(async () => {
    const error = await saveSnapshot(snapshot, token);
    if (error) throw new Error((await error.json()).message);
  });
}
