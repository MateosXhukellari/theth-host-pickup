import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

import { tiraneClock } from "@/lib/ladder";
import { formatLek } from "@/lib/pickup";
import {
  PICK_LABELS,
  ROAD_LABELS,
  TOWNS,
  townName,
  townOf,
  type Departure,
  type Layer,
  type Report,
  type TownSlug,
} from "@/lib/sot";

function pin(text: string, kind: string, detail: boolean): L.DivIcon {
  const label = document.createElement("span");
  label.textContent = text;
  return L.divIcon({
    html: label,
    className: `sot-pin sot-pin-${kind}${detail ? " sot-pin-detail" : ""}`,
    iconSize: [0, 0],
  });
}
/** Popup content built from text nodes: reporter-written names are never treated as HTML. */
function popup(lines: readonly string[]): HTMLElement {
  const box = document.createElement("div");
  for (const [index, line] of lines.entries()) {
    const row = document.createElement(index === 0 ? "strong" : "div");
    row.textContent = line;
    row.style.display = "block";
    box.append(row);
  }
  return box;
}

const ALBANIA = L.latLngBounds(TOWNS.map((town) => [town.lat, town.lng]));
const DETAIL_ZOOM = 10;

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
  const map = useRef<L.Map | null>(null);
  const group = useRef<L.LayerGroup | null>(null);
  const openTown = useRef(onTown);
  useEffect(() => {
    openTown.current = onTown;
  });

  useEffect(() => {
    const element = node.current;
    if (!element) return;
    const created = L.map(element, { scrollWheelZoom: false, zoomSnap: 0.5 });
    created.fitBounds(ALBANIA, { padding: [28, 28] });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(created);
    group.current = L.layerGroup().addTo(created);
    map.current = created;
    const markZoom = () => {
      element.classList.toggle("sot-zoomed-out", created.getZoom() < DETAIL_ZOOM);
    };
    created.on("zoomend", markZoom);
    markZoom();
    const observer = new ResizeObserver(() => created.invalidateSize());
    observer.observe(element);
    return () => {
      observer.disconnect();
      created.remove();
      map.current = null;
      group.current = null;
    };
  }, []);

  useEffect(() => {
    const current = map.current;
    if (!current) return;
    if (focus) {
      const town = townOf(focus);
      current.setView([town.lat, town.lng], 12.5);
    } else {
      current.fitBounds(ALBANIA, { padding: [28, 28] });
    }
  }, [focus]);

  useEffect(() => {
    const target = group.current;
    if (!target) return;
    target.clearLayers();

    if (layers.includes("roads")) {
      for (const road of reports) {
        if (road.kind !== "road" || road.roadStatus === null) continue;
        const from = townOf(road.town);
        const lines = [
          road.roadName ?? "Road",
          ROAD_LABELS[road.roadStatus].en,
          "Line between town centres, not the real route",
        ];
        if (road.toTown) {
          const to = townOf(road.toTown);
          L.polyline(
            [
              [from.lat, from.lng],
              [to.lat, to.lng],
            ],
            { className: `sot-road-${road.roadStatus}`, weight: 7, opacity: 0.85 },
          )
            .bindPopup(popup(lines))
            .addTo(target);
        } else {
          L.marker([from.lat - 0.012, from.lng + 0.02], {
            icon: pin(`⚠ ${ROAD_LABELS[road.roadStatus].en}`, "road", true),
            title: road.roadName ?? "Road report",
          })
            .bindPopup(popup(lines.slice(0, 2)))
            .addTo(target);
        }
      }
    }
    if (layers.includes("picks")) {
      for (const pick of reports) {
        if (pick.kind !== "pick" || pick.lat === null || pick.lng === null || !pick.pickType) continue;
        L.marker([pick.lat, pick.lng], {
          icon: pin(PICK_LABELS[pick.pickType].icon, "pick", true),
          title: pick.place ?? "Local pick",
        })
          .bindPopup(popup([pick.place ?? "", PICK_LABELS[pick.pickType].en, "Demo location"]))
          .addTo(target);
      }
    }
    if (layers.includes("furgons")) {
      for (const departure of departures) {
        if (departure.status !== "active") continue;
        L.marker([departure.lat, departure.lng], {
          icon: pin(`🚐 ${tiraneClock(departure.departsAt)}`, "furgon", true),
          title: `Furgon to ${townName(departure.to)}`,
        })
          .bindPopup(
            popup([
              `${townName(departure.from)} → ${townName(departure.to)}, ${tiraneClock(departure.departsAt)}`,
              `From ${departure.pointName} (Demo location)`,
              `${departure.seatsLeft} seats left · ${formatLek(departure.fareLek)}`,
            ]),
          )
          .addTo(target);
      }
    }
    for (const town of TOWNS) {
      const leaving = departures.filter(
        (item) => item.from === town.slug && item.status === "active",
      ).length;
      const label =
        layers.includes("furgons") && leaving > 0 ? `${town.name} · ${leaving} 🚐` : town.name;
      L.marker([town.lat, town.lng], {
        icon: pin(label, "town", false),
        title: `Open ${town.name}`,
        zIndexOffset: focus === town.slug ? -500 : 500,
      })
        .on("click", () => openTown.current(town.slug))
        .addTo(target);
    }
  }, [layers, departures, reports, focus]);

  return <div ref={node} className="size-full" role="application" aria-label="Map of Albania" />;
}
