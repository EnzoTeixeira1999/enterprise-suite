import snapshot from "../assets/published-demo/snapshot.json";
import ilhaSul from "../assets/published-demo/ilha-sul.jpg";
import ponteNorte from "../assets/published-demo/ponte-norte.jpg";
import valeTermico from "../assets/published-demo/vale-termico.jpg";
import cabo from "../assets/published-demo/cabo.jpg";
import conectores from "../assets/published-demo/conectores.jpg";
import sensor from "../assets/published-demo/sensor.jpg";
import type { Workspace } from "./demoWorkspace";

const photos: Record<string, string> = {
  "ilha-sul": ilhaSul, "ponte-norte": ponteNorte, "vale-termico": valeTermico,
  cabo, conectores, sensor,
};

const bundledPhotos = new Set(Object.values(photos));

export function isPublishedDemoPhoto(url: string) {
  return bundledPhotos.has(url);
}

function withPhotos(rows: Array<Workspace["products"][number] & { photoUrl: string }>) {
  return rows.map((row) => ({ ...row, photoUrl: photos[row.photoUrl] }));
}

// Only the three public portfolio examples are bundled. Live data wins once checked.
const workspace: Workspace = {
  ...snapshot.workspace,
  companies: withPhotos(snapshot.workspace.companies),
  suppliers: withPhotos(snapshot.workspace.suppliers),
  products: withPhotos(snapshot.workspace.products),
  shipments: snapshot.workspace.shipments.map((shipment) => ({
    ...shipment,
    stops: shipment.stops.map((stop) => {
      const kind = "kind" in stop ? stop.kind : undefined;
      return { ...stop, kind: kind === "transfer" || kind === "customs" || kind === "delivery" ? kind : undefined };
    }),
  })),
};

export const publishedDemoSeed = { revision: snapshot.revision, workspace };
