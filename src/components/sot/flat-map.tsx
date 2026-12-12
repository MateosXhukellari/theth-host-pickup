import { ROAD_LABELS, TOWNS, townOf, type Departure, type Layer, type Report, type TownSlug } from "@/lib/sot";
import { cn } from "@/lib/utils";

const WEST = 19.2;
const EAST = 21.0;
const NORTH = 42.7;
const SOUTH = 39.55;
const x = (lng: number) => ((lng - WEST) / (EAST - WEST)) * 100;
const y = (lat: number) => ((NORTH - lat) / (NORTH - SOUTH)) * 100;
const ROAD_STROKE = { open: "stroke-primary", slow: "stroke-demo", closed: "stroke-destructive" };

/** A plain schematic map for browsers without WebGL: towns you can tap, roads by status. */
export function FlatMap({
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
  return (
    <div className="relative size-full bg-secondary" role="group" aria-label="Simple map of Albania">
      <p className="absolute top-2 left-2 rounded-full bg-card px-3 py-1 text-xs font-semibold">
        Simple map: 3D is not available in this browser
      </p>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        {layers.includes("roads") &&
          reports.map((road) => {
            if (road.kind !== "road" || road.roadStatus === null || road.toTown === null) return null;
            const from = townOf(road.town);
            const to = townOf(road.toTown);
            return (
              <line
                key={road.id}
                x1={x(from.lng)}
                y1={y(from.lat)}
                x2={x(to.lng)}
                y2={y(to.lat)}
                strokeWidth={1.4}
                strokeLinecap="round"
                className={ROAD_STROKE[road.roadStatus]}
              >
                <title>{`${road.roadName ?? "Road"}: ${ROAD_LABELS[road.roadStatus].en}`}</title>
              </line>
            );
          })}
      </svg>
      {TOWNS.map((town) => {
        const leaving = departures.filter(
          (item) => item.from === town.slug && item.status === "active",
        ).length;
        return (
          <button
            key={town.slug}
            type="button"
            onClick={() => onTown(town.slug)}
            style={{ left: `${x(town.lng)}%`, top: `${y(town.lat)}%` }}
            className={cn(
              "absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card px-2 py-1 text-sm font-bold whitespace-nowrap shadow-card focus-visible:outline-2 focus-visible:outline-ring",
              focus === town.slug ? "bg-demo text-demo-foreground" : "bg-primary text-primary-foreground",
            )}
          >
            {town.name}
            {layers.includes("furgons") && leaving > 0 ? ` · ${leaving} 🚐` : ""}
          </button>
        );
      })}
    </div>
  );
}
