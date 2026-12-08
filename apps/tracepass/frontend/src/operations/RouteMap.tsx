import { locale, t } from "../i18n";
import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import "leaflet/dist/leaflet.css";
import TraceMapBase from "../components/TraceMapBase";
import type { Stop } from "./model";

function decodeShape(shape: string): LatLngTuple[] {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: LatLngTuple[] = [];
  function read() {
    let result = 0;
    let shift = 0;
    let chunk: number;
    do {
      if (index >= shape.length || shift > 30) throw new Error(t("Geometria inválida."));
      chunk = shape.charCodeAt(index++) - 63;
      result |= (chunk & 31) << shift;
      shift += 5;
    } while (chunk >= 32);
    return result & 1 ? ~(result >> 1) : result >> 1;
  }
  while (index < shape.length) {
    lat += read();
    lng += read();
    coordinates.push([lat / 1e6, lng / 1e6]);
  }
  return coordinates;
}

type RouteResult = { lines: LatLngTuple[][]; km?: number; seconds?: number };
const routes = new Map<string, Promise<RouteResult>>();

function loadRoute(key: string) {
  const cached = routes.get(key);
  if (cached) return cached;
  const url = new URL(import.meta.env.VITE_ROAD_ROUTER_URL || "https://valhalla1.openstreetmap.de/route");
  url.searchParams.set("json", JSON.stringify({
    locations: JSON.parse(key), costing: "auto", costing_options: { auto: { shortest: true } },
    units: "kilometers", shape_format: "polyline6",
  }));
  const result = fetch(url, { signal: AbortSignal.timeout(12000) }).then(async (response) => {
    if (!response.ok) throw new Error(t("Rota indisponível."));
    const { trip } = await response.json() as { trip: { legs: { shape: string }[]; summary?: { length: number; time?: number } } };
    return { lines: trip.legs.map((leg) => decodeShape(leg.shape)), km: trip.summary?.length, seconds: trip.summary?.time };
  }).catch((error) => { routes.delete(key); throw error; });
  if (routes.size >= 40) routes.delete(routes.keys().next().value!);
  routes.set(key, result);
  return result;
}

function MapControls({ stops, selected, onPick }: { stops: Stop[]; selected?: string; onPick?: (lat: number, lng: number) => void }) {
  const map = useMap();
  useMapEvents({ click: (event) => onPick?.(event.latlng.lat, event.latlng.lng) });
  useEffect(() => {
    const focus = stops.find((stop) => stop.id === selected);
    if (focus) map.setView([focus.lat, focus.lng], 13);
    else if (stops.length) map.fitBounds(stops.map((stop): LatLngTuple => [stop.lat, stop.lng]), { padding: [30, 30], maxZoom: 13 });
  }, [map, selected, stops]);
  return null;
}

export default function RouteMap({ stops, selected, onPick, preview = false, showPlannedConnection = false, showRouteMetrics = false }: {
  stops: Stop[]; selected?: string; onPick?: (lat: number, lng: number) => void; preview?: boolean; showPlannedConnection?: boolean; showRouteMetrics?: boolean;
}) {
  const key = JSON.stringify(stops.map((stop) => ({ lat: stop.lat, lon: stop.lng })));
  const [route, setRoute] = useState<{ key: string; data: RouteResult | null }>();
  const routeEnabled = !preview && stops.length > 1;
  useEffect(() => {
    if (!routeEnabled) return;
    let cancelled = false;
    void loadRoute(key).then((data) => { if (!cancelled) setRoute({ key, data }); })
      .catch(() => { if (!cancelled) setRoute({ key, data: null }); });
    return () => { cancelled = true; };
  }, [key, routeEnabled]);
  const result = route?.key === key ? route.data : undefined;

  const routeKm = result?.km == null ? undefined : result.km.toLocaleString(locale, { maximumFractionDigits: 1 }) + t(" km");
  const routeMinutes = result?.seconds == null ? undefined : Math.ceil(result.seconds / 60) + t(" min");

  return <section className="ops-map" aria-label={t("Mapa do envio")}>
    <MapContainer center={[-23.55, -46.63]} zoom={6} scrollWheelZoom={false}>
      <TraceMapBase />
      <MapControls stops={stops} selected={selected} onPick={onPick} />
      {stops.map((stop) => <CircleMarker key={stop.id} center={[stop.lat, stop.lng]} radius={selected === stop.id ? 10 : 7}
        pathOptions={{ color: stop.confirmedAt ? "#166141" : "#a71949", fillColor: stop.confirmedAt ? "#48c68b" : "#ffb4cd", fillOpacity: 1 }}>
        <Tooltip>{t(stop.name)} · {stop.confirmedAt ? t("Confirmado") : t("Planejado")}</Tooltip>
      </CircleMarker>)}
      {showPlannedConnection && !result && stops.length > 1 && <Polyline
        positions={stops.map((stop): LatLngTuple => [stop.lat, stop.lng])}
        pathOptions={{ color: "#f04b77", weight: 2, dashArray: "4 7", interactive: false }} />}
      {result?.lines.map((line, index) => {
        const confirmed = !!stops[index + 1]?.confirmedAt;
        return <Polyline key={index} positions={line} pathOptions={{ color: confirmed ? "#166141" : "#a71949", weight: 4, dashArray: confirmed ? undefined : "7 8" }} />;
      })}
    </MapContainer>
    {routeEnabled && <p aria-live="polite">
      {result === undefined && (showPlannedConnection && window.location.protocol === "file:" ? t("Ligação ilustrativa entre paradas.") : t("Calculando rota rodoviária…"))}
      {result === null && (showPlannedConnection ? t("Rota rodoviária indisponível. Linha pontilhada indica a ligação entre as paradas.") : t("Rota rodoviária indisponível para esses pontos. As paradas permanecem no mapa."))}
      {result && <>{t("Trajeto rodoviário estimado")}{routeKm ? " · " + routeKm : ""} {t("· Verde: pontos confirmados · Carmim: planejamento")}</>}
      {result && showRouteMetrics && routeMinutes && <> {t("· Tempo estimado ")}{routeMinutes}</>}
    </p>}
  </section>;
}
