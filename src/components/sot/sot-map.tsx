import {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { useEffect, useRef, useState } from "react";

import { tiraneClock } from "@/lib/ladder";
import { formatLek } from "@/lib/pickup";
import {
  HAZARD_LABELS,
  latestOf,
  PICK_LABELS,
  ROAD_LABELS,
  TOWNS,
  townName,
  townOf,
  VILLAGE_LABELS,
  type Departure,
  type Layer,
  type Report,
  type TownSlug,
} from "@/lib/sot";

import { FlatMap } from "./flat-map";

setWorkerUrl(workerUrl);

const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const TERRAIN_TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const OVERVIEW = { pitch: 50, bearing: -6, padding: 24 } as const;
/** West-south and east-north corners of the area the twelve towns sit in. */
const ALBANIA: [[number, number], [number, number]] = [
  [19.3, 39.65],
  [20.95, 42.6],
];
/** Pixel nudges for towns that sit on top of each other when the whole country is in view. */
const NUDGE: Partial<Record<TownSlug, [number, number]>> = {
  valbone: [34, -16],
  theth: [-30, -2],
  shkoder: [-10, 16],
  durres: [-38, 4],
  tirana: [30, -4],
  ksamil: [6, 16],
  sarande: [-8, -8],
  permet: [26, 4],
  gjirokaster: [-12, -6],
};
const DETAIL_ZOOM = 10;
const ROAD_COLORS = { open: "#2f6b4a", slow: "#d39a2c", closed: "#b3432b" };

function pinElement(text: string, kind: string, detail: boolean, title: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = `sot-pin sot-pin-${kind}${detail ? " sot-pin-detail" : ""}`;
  wrap.title = title;
  const label = document.createElement("span");
  label.textContent = text;
  wrap.append(label);
  return wrap;
}
/** Popup content built from text nodes: reporter-written names are never treated as HTML. */
function popup(lines: readonly string[]): Popup {
  const box = document.createElement("div");
  for (const [index, line] of lines.entries()) {
    const row = document.createElement(index === 0 ? "strong" : "div");
    row.textContent = line;
    row.style.display = "block";
    box.append(row);
  }
  return new Popup({ offset: 14, closeButton: false }).setDOMContent(box);
}

/** Road reports as lines between town centres (not the real route), coloured by status. */
function roadLines(reports: readonly Report[], show: boolean) {
  const features = [];
  for (const road of show ? reports : []) {
    if (road.kind !== "road" || road.roadStatus === null || road.toTown === null) continue;
    const from = townOf(road.town);
    const to = townOf(road.toTown);
    features.push({
      type: "Feature" as const,
      properties: {
        status: road.roadStatus,
        name: road.roadName ?? "Road",
        label: ROAD_LABELS[road.roadStatus].en,
      },
      geometry: {
        type: "LineString" as const,
        coordinates: [
          [from.lng, from.lat],
          [to.lng, to.lat],
        ],
      },
    });
  }
  return { type: "FeatureCollection" as const, features };
}

/** Terrain, hillshade and sky on top of the base style; the base style already extrudes buildings. */
function addRelief(map: MapLibreMap) {
  const dem = {
    type: "raster-dem" as const,
    tiles: [TERRAIN_TILES],
    encoding: "terrarium" as const,
    tileSize: 256,
    maxzoom: 13,
    attribution: "Terrain: Mapzen, AWS Open Data",
  };
  map.addSource("sot-terrain", dem);
  map.addSource("sot-hillshade", dem);
  const firstLabel = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
  map.addLayer(
    {
      id: "sot-hills",
      type: "hillshade",
      source: "sot-hillshade",
      paint: { "hillshade-exaggeration": 0.45, "hillshade-shadow-color": "#3b4a3f" },
    },
    firstLabel,
  );
  map.setTerrain({ source: "sot-terrain", exaggeration: 1.4 });
  map.setSky({
    "sky-color": "#bcd8ea",
    "horizon-color": "#f3ead8",
    "fog-color": "#f3ead8",
    "sky-horizon-blend": 0.6,
    "horizon-fog-blend": 0.6,
    "fog-ground-blend": 0.2,
  });
  map.addSource("sot-roads", { type: "geojson", data: roadLines([], false) });
  map.addLayer({
    id: "sot-roads",
    type: "line",
    source: "sot-roads",
    layout: { "line-cap": "round" },
    paint: {
      "line-width": 6,
      "line-opacity": 0.85,
      "line-color": [
        "match",
        ["get", "status"],
        "open",
        ROAD_COLORS.open,
        "slow",
        ROAD_COLORS.slow,
        ROAD_COLORS.closed,
      ],
    },
  });
}

export default function SotMap({
  layers,
  departures,
  reports,
  focus,
  onTown,
}: {
  layers: readonly Layer[];
  departures: readonly Departure[];
  reports: readonly Report[];
  focus: TownSlug | null;
  onTown: (slug: TownSlug) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const openTown = useRef(onTown);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    openTown.current = onTown;
  });

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    let created: MapLibreMap;
    try {
      created = new MapLibreMap({
        container: element,
        style: STYLE,
        bounds: ALBANIA,
        fitBoundsOptions: OVERVIEW,
        pitch: OVERVIEW.pitch,
        bearing: OVERVIEW.bearing,
        maxPitch: 75,
        cooperativeGestures: true,
        attributionControl: { compact: true },
      });
    } catch (error) {
      console.error("3D map unavailable", error);
      setFailed(true);
      return;
    }
    created.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    const markZoom = () => {
      element.classList.toggle("sot-zoomed-out", created.getZoom() < DETAIL_ZOOM);
    };
    created.on("zoom", markZoom);
    markZoom();
    created.on("load", () => {
      try {
        addRelief(created);
      } catch (error) {
        console.error("Map relief failed", error);
      }
      created.on("click", "sot-roads", (event) => {
        const road = event.features?.[0]?.properties;
        if (!road) return;
        popup([String(road["name"]), String(road["label"]), "Line between town centres, not the real route"])
          .setLngLat(event.lngLat)
          .addTo(created);
      });
      setReady(true);
    });
    map.current = created;
    return () => {
      for (const marker of markers.current) marker.remove();
      markers.current = [];
      created.remove();
      map.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const current = map.current;
    if (!current || !ready) return;
    if (focus) {
      const town = townOf(focus);
      current.flyTo({
        center: [town.lng, town.lat],
        zoom: 12.6,
        pitch: flat ? 0 : 62,
        bearing: flat ? 0 : 24,
        duration: 2200,
      });
    } else {
      current.fitBounds(ALBANIA, {
        padding: OVERVIEW.padding,
        pitch: flat ? 0 : OVERVIEW.pitch,
        bearing: flat ? 0 : OVERVIEW.bearing,
        duration: 1600,
      });
    }
  }, [focus, ready, flat]);

  useEffect(() => {
    const current = map.current;
    if (!current || !ready) return;
    try {
      current.setTerrain(flat ? null : { source: "sot-terrain", exaggeration: 1.4 });
    } catch (error) {
      console.error("Terrain switch failed", error);
    }
  }, [flat, ready]);

  useEffect(() => {
    const current = map.current;
    if (!current || !ready) return;
    for (const marker of markers.current) marker.remove();
    const next: Marker[] = [];
    const place = (
      element: HTMLElement,
      lng: number,
      lat: number,
      lines?: readonly string[],
      offset: [number, number] = [0, 0],
    ) => {
      const marker = new Marker({ element, offset }).setLngLat([lng, lat]);
      if (lines) marker.setPopup(popup(lines));
      next.push(marker.addTo(current));
    };

    const source = current.getSource("sot-roads");
    if (source instanceof GeoJSONSource) {
      void source.setData(roadLines(reports, layers.includes("roads")));
    }
    if (layers.includes("roads")) {
      for (const road of reports) {
        if (road.kind !== "road" || road.roadStatus === null || road.toTown !== null) continue;
        const town = townOf(road.town);
        place(
          pinElement(`⚠ ${ROAD_LABELS[road.roadStatus].en}`, "road", true, road.roadName ?? "Road"),
          town.lng + 0.02,
          town.lat - 0.012,
          [road.roadName ?? "Road", ROAD_LABELS[road.roadStatus].en],
        );
      }
    }
    if (layers.includes("picks")) {
      for (const pick of reports) {
        if (pick.kind !== "pick" || pick.lat === null || pick.lng === null || !pick.pickType) continue;
        place(
          pinElement(PICK_LABELS[pick.pickType].icon, "pick", true, pick.place ?? "Local pick"),
          pick.lng,
          pick.lat,
          [pick.place ?? "", PICK_LABELS[pick.pickType].en, "Demo location"],
        );
      }
    }
    if (layers.includes("furgons")) {
      for (const departure of departures) {
        if (departure.status !== "active") continue;
        place(
          pinElement(
            `🚐 ${tiraneClock(departure.departsAt)}`,
            "furgon",
            true,
            `Furgon to ${townName(departure.to)}`,
          ),
          departure.lng,
          departure.lat,
          [
            `${townName(departure.from)} → ${townName(departure.to)}, ${tiraneClock(departure.departsAt)}`,
            `From ${departure.pointName} (Demo location)`,
            `${departure.seatsLeft} seats left · ${formatLek(departure.fareLek)}`,
          ],
        );
      }
    }
    for (const hazard of reports) {
      if (hazard.kind !== "hazard" || hazard.hazardType === null) continue;
      const town = townOf(hazard.town);
      place(
        pinElement(`⚠ ${HAZARD_LABELS[hazard.hazardType].en}`, "hazard", true, hazard.place ?? "Hazard"),
        hazard.lng ?? town.lng - 0.015,
        hazard.lat ?? town.lat + 0.012,
        [HAZARD_LABELS[hazard.hazardType].en, hazard.place ?? "", "Demo location"],
      );
    }
    for (const town of TOWNS) {
      if (focus === town.slug) continue;
      const status = latestOf(reports, "village", town.slug)?.villageStatus;
      const leaving = departures.filter(
        (item) => item.from === town.slug && item.status === "active",
      ).length;
      const label =
        (status ? `${VILLAGE_LABELS[status].dot} ` : "") +
        (layers.includes("furgons") && leaving > 0 ? `${town.name} · ${leaving} 🚐` : town.name);
      const element = pinElement(label, "town", town.minor === true, `Open ${town.name}`);
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        openTown.current(town.slug);
      });
      place(element, town.lng, town.lat, undefined, focus === null ? NUDGE[town.slug] : undefined);
    }
    markers.current = next;
  }, [layers, departures, reports, focus, ready]);

  if (failed) {
    return <FlatMap layers={layers} departures={departures} reports={reports} focus={focus} onTown={onTown} />;
  }
  return (
    <div className="relative size-full">
      <div ref={node} className="size-full" role="application" aria-label="3D map of Albania" />
      <button
        type="button"
        aria-pressed={flat}
        onClick={() => setFlat(!flat)}
        className="absolute top-2 left-2 z-10 min-h-11 rounded-full border-2 border-primary bg-card px-4 text-sm font-bold shadow-card focus-visible:outline-2 focus-visible:outline-ring"
      >
        {flat ? "3D view" : "2D view"}
      </button>
    </div>
  );
}
