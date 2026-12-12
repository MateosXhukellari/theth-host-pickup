import { z } from "zod";

import { tiraneClock } from "./ladder";
import { shiftDate, tiraneNow, touristLangSchema, type TouristLang } from "./pickup";

/** Live Albania ("Sot"): live, local reports for tourists in Albania. Shared rules for both views and the server. */

export const TOWN_SLUGS = [
  "tirana",
  "shkoder",
  "theth",
  "valbone",
  "berat",
  "gjirokaster",
  "sarande",
  "ksamil",
  "himare",
  "permet",
  "korce",
  "durres",
  "razem",
  "boge",
  "nikc",
] as const;
export const townSchema = z.enum(TOWN_SLUGS);
export type TownSlug = z.infer<typeof townSchema>;

export interface Town {
  slug: TownSlug;
  name: string;
  /** Name as used after "për në" in Albanian. */
  sq: string;
  lat: number;
  lng: number;
  /** A small village: on the map only when zoomed in, so the country view stays readable. */
  minor?: true;
}

const TIRANA: Town = { slug: "tirana", name: "Tirana", sq: "Tiranë", lat: 41.3275, lng: 19.8187 };
/** Real, approximate town-centre coordinates. Everything more precise than this is a demo location. */
export const TOWNS: readonly Town[] = [
  TIRANA,
  { slug: "shkoder", name: "Shkodër", sq: "Shkodër", lat: 42.0683, lng: 19.5126 },
  { slug: "theth", name: "Theth", sq: "Theth", lat: 42.3959, lng: 19.7742 },
  { slug: "valbone", name: "Valbonë", sq: "Valbonë", lat: 42.4536, lng: 19.8872 },
  { slug: "berat", name: "Berat", sq: "Berat", lat: 40.7058, lng: 19.9522 },
  { slug: "gjirokaster", name: "Gjirokastër", sq: "Gjirokastër", lat: 40.0758, lng: 20.1389 },
  { slug: "sarande", name: "Sarandë", sq: "Sarandë", lat: 39.8756, lng: 20.0053 },
  { slug: "ksamil", name: "Ksamil", sq: "Ksamil", lat: 39.7689, lng: 20.0003 },
  { slug: "himare", name: "Himarë", sq: "Himarë", lat: 40.1017, lng: 19.7447 },
  { slug: "permet", name: "Përmet", sq: "Përmet", lat: 40.2336, lng: 20.3517 },
  { slug: "korce", name: "Korçë", sq: "Korçë", lat: 40.6186, lng: 20.7808 },
  { slug: "durres", name: "Durrës", sq: "Durrës", lat: 41.3231, lng: 19.4414 },
  { slug: "razem", name: "Razëm", sq: "Razëm", lat: 42.3406, lng: 19.5631, minor: true },
  { slug: "boge", name: "Bogë", sq: "Bogë", lat: 42.3989, lng: 19.6336, minor: true },
  { slug: "nikc", name: "Nikç", sq: "Nikç", lat: 42.4764, lng: 19.6681, minor: true },
];
const TOWN_BY_SLUG = new Map<string, Town>(TOWNS.map((town) => [town.slug, town]));

export function townOf(slug: TownSlug): Town {
  return TOWN_BY_SLUG.get(slug) ?? TIRANA;
}
export function townName(slug: string | null, lang: "en" | "sq" = "en"): string {
  const town = slug === null ? undefined : TOWN_BY_SLUG.get(slug);
  if (!town) return slug ?? "";
  return lang === "sq" ? town.sq : town.name;
}
export function isTown(value: string | undefined): value is TownSlug {
  return value !== undefined && TOWN_BY_SLUG.has(value);
}

/** An approximate pin near the town centre for a place a reporter only named. Always shown as "Demo location". */
export function demoPoint(slug: TownSlug, name: string): { lat: number; lng: number } {
  let hash = 7;
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 10_007;
  const town = townOf(slug);
  return {
    lat: town.lat + ((hash % 17) - 8) * 0.0009,
    lng: town.lng + ((Math.floor(hash / 17) % 17) - 8) * 0.0011,
  };
}

export const roleSchema = z.enum(["driver", "host", "local"]);
export type ReporterRole = z.infer<typeof roleSchema>;
export const ROLE_LABELS: Record<ReporterRole, { en: string; sq: string }> = {
  driver: { en: "Driver", sq: "Shofer" },
  host: { en: "Guesthouse host", sq: "Mikpritës" },
  local: { en: "Local", sq: "Vendas" },
};

export const timingSchema = z.enum(["scheduled", "when_full"]);
export type Timing = z.infer<typeof timingSchema>;
export const roadStatusSchema = z.enum(["open", "slow", "closed"]);
export type RoadStatus = z.infer<typeof roadStatusSchema>;
export const ROAD_LABELS: Record<RoadStatus, { en: string; sq: string }> = {
  open: { en: "Open", sq: "E hapur" },
  slow: { en: "Slow", sq: "Ngadalë" },
  closed: { en: "Closed", sq: "E mbyllur" },
};
export const priceItemSchema = z.enum([
  "furgon",
  "taxi_airport",
  "espresso",
  "byrek",
  "guesthouse_night",
  "boat",
]);
export type PriceItem = z.infer<typeof priceItemSchema>;
export const PRICE_LABELS: Record<PriceItem, { en: string; sq: string }> = {
  furgon: { en: "Furgon fare", sq: "Bileta e furgonit" },
  taxi_airport: { en: "Taxi, airport to centre", sq: "Taksi aeroport–qendër" },
  espresso: { en: "Espresso", sq: "Kafe ekspres" },
  byrek: { en: "Byrek", sq: "Byrek" },
  guesthouse_night: { en: "Guesthouse night", sq: "Një natë në bujtinë" },
  boat: { en: "Boat to a beach", sq: "Varkë për në plazh" },
};
export const pickTypeSchema = z.enum([
  "food",
  "viewpoint",
  "beach",
  "hike",
  "waterfall",
  "cave",
  "swim",
  "trail",
  "maker",
]);
export type PickType = z.infer<typeof pickTypeSchema>;
export const PICK_LABELS: Record<PickType, { en: string; sq: string; icon: string }> = {
  food: { en: "Food", sq: "Ushqim", icon: "🍽" },
  viewpoint: { en: "Viewpoint", sq: "Pamje", icon: "🔭" },
  beach: { en: "Beach", sq: "Plazh", icon: "🏖" },
  hike: { en: "Hike", sq: "Shëtitje në mal", icon: "🥾" },
  waterfall: { en: "Waterfall", sq: "Ujëvarë", icon: "💦" },
  cave: { en: "Cave", sq: "Shpellë", icon: "🕳" },
  swim: { en: "Swimming spot", sq: "Vend për not", icon: "🏊" },
  trail: { en: "Secret trail", sq: "Shteg i fshehtë", icon: "🧭" },
  maker: { en: "Local maker", sq: "Prodhues vendas", icon: "🍯" },
};

export const villageStatusSchema = z.enum(["quiet", "busy", "full"]);
export type VillageStatus = z.infer<typeof villageStatusSchema>;
export const VILLAGE_LABELS: Record<VillageStatus, { en: string; sq: string; dot: string }> = {
  quiet: { en: "Quiet", sq: "Qetë", dot: "🟢" },
  busy: { en: "Busy", sq: "Shumë njerëz", dot: "🟡" },
  full: { en: "Full", sq: "Plot", dot: "🔴" },
};
export const hazardTypeSchema = z.enum(["bridge", "flood", "water", "dog", "ice", "other"]);
export type HazardType = z.infer<typeof hazardTypeSchema>;
export const HAZARD_LABELS: Record<HazardType, { en: string; sq: string }> = {
  bridge: { en: "Broken bridge", sq: "Urë e dëmtuar" },
  flood: { en: "Flooded trail", sq: "Shteg i përmbytur" },
  water: { en: "Water cut", sq: "Pa ujë" },
  dog: { en: "Shepherd dog", sq: "Qen stani" },
  ice: { en: "Ice", sq: "Akull" },
  other: { en: "Hazard", sq: "Rrezik tjetër" },
};

export const LAYERS = ["furgons", "roads", "prices", "picks"] as const;
export type Layer = (typeof LAYERS)[number];
export const LAYER_LABELS: Record<Layer, string> = {
  furgons: "Furgons",
  roads: "Roads",
  prices: "Prices",
  picks: "Local picks",
};
/** Layers from the URL ("furgons,roads"); everything is on when nothing valid is given. */
export function layersOf(value: string | undefined): Layer[] {
  const wanted = (value ?? "").split(",");
  const chosen = LAYERS.filter((layer) => wanted.includes(layer));
  return chosen.length === 0 ? [...LAYERS] : chosen;
}
export function toggleLayer(current: readonly Layer[], layer: Layer): string {
  const next = current.includes(layer)
    ? current.filter((item) => item !== layer)
    : [...current, layer];
  return LAYERS.filter((item) => next.includes(item)).join(",");
}

export interface Departure {
  id: string;
  from: TownSlug;
  to: TownSlug;
  timing: Timing;
  departsAt: string;
  pointName: string;
  lat: number;
  lng: number;
  seatsTotal: number;
  seatsLeft: number;
  fareLek: number;
  role: ReporterRole;
  status: "active" | "cancelled";
  isDemo: boolean;
  createdAt: string;
}
export const reservationStatusSchema = z.enum(["pending", "accepted", "declined", "cancelled"]);
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;
export interface Reservation {
  id: string;
  departureId: string;
  seats: number;
  touristLang: TouristLang;
  status: ReservationStatus;
  createdAt: string;
}
export const textsSchema = z.record(z.string(), z.object({ note: z.string(), extra: z.string() }));
export type ReportTexts = z.infer<typeof textsSchema>;
export const storedKindSchema = z.enum([
  "road",
  "price",
  "pick",
  "village",
  "hazard",
  "cash",
  "helper",
  "signal",
]);
export type ReportKindStored = z.infer<typeof storedKindSchema>;
export interface Report {
  id: string;
  kind: ReportKindStored;
  town: TownSlug;
  toTown: TownSlug | null;
  role: ReporterRole;
  roadName: string | null;
  roadStatus: RoadStatus | null;
  priceItem: PriceItem | null;
  amountLek: number | null;
  place: string | null;
  pickType: PickType | null;
  lat: number | null;
  lng: number | null;
  villageStatus: VillageStatus | null;
  freeBeds: number | null;
  hazardType: HazardType | null;
  hasAtm: boolean | null;
  takesCards: boolean | null;
  takesEuro: boolean | null;
  /** A local who can help in an emergency: has a car, a 4x4, first-aid skills. */
  helpCar: boolean | null;
  helpOffroad: boolean | null;
  helpFirstAid: boolean | null;
  texts: ReportTexts;
  isDemo: boolean;
  createdAt: string;
  expiresAt: string;
}
export interface Question {
  id: string;
  touristLang: TouristLang;
  question: string;
  questionSq: string;
  status: "open" | "answered";
  answerSq: string | null;
  answer: string | null;
  role: ReporterRole | null;
  isDemo: boolean;
  createdAt: string;
  answeredAt: string | null;
}
export interface SotData {
  departures: Departure[];
  reservations: Reservation[];
  reports: Report[];
  questions: Question[];
  /** When the server read this; the clock both the server render and the first browser render use. */
  fetchedAt: number;
}

/* ---------- time ---------- */

/** "YYYY-MM-DDTHH:MM" in Albania → UTC ISO string, or null when it is not a real time. */
export function tiraneToIso(local: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!match) return null;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  const asUtc = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0);
  const shown = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(tiraneNow(new Date(asUtc)));
  if (!shown) return null;
  const [y, mo, d, h, mi] = shown.slice(1).map(Number);
  const offset = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0) - asUtc;
  return new Date(asUtc - offset).toISOString();
}

const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)$/;
/** "9:05" → "09:05"; null when it is not an exact clock time. */
export function exactTime(value: string): string | null {
  const match = CLOCK.exec(value.trim());
  return match ? `${(match[1] ?? "").padStart(2, "0")}:${match[2] ?? ""}` : null;
}

/** When a departure entered as "today/tomorrow at HH:MM" (Albanian time) leaves, as UTC ISO. */
export function departureInstant(day: "today" | "tomorrow", time: string, now: Date): string | null {
  const clock = exactTime(time);
  if (!clock) return null;
  const today = tiraneNow(now).slice(0, 10);
  return tiraneToIso(`${day === "tomorrow" ? shiftDate(today, 1) : today}T${clock}`);
}

export function ageLabel(iso: string, nowMs: number, lang: "en" | "sq" = "en"): string {
  const minutes = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
  if (minutes < 1) return lang === "sq" ? "tani" : "just now";
  if (minutes < 60) return lang === "sq" ? `para ${minutes} min` : `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return lang === "sq" ? `para ${hours} orësh` : `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return lang === "sq" ? `para ${days} ditësh` : `${days} days ago`;
}

export function expiryLabel(iso: string, nowMs: number): string {
  const minutes = Math.floor((Date.parse(iso) - nowMs) / 60_000);
  if (minutes < 1) return "expired";
  if (minutes < 60) return `expires in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `expires in ${hours} h`;
  return `expires in ${Math.floor(hours / 24)} days`;
}

export function timingLabel(timing: Timing, departsAt: string, lang: "en" | "sq" = "en"): string {
  const clock = tiraneClock(departsAt);
  if (timing === "when_full") {
    return lang === "sq" ? `Niset kur mbushet, rreth ${clock}` : `Leaves when full, around ${clock}`;
  }
  return lang === "sq" ? `Me orar ${clock}` : `Scheduled ${clock}`;
}

/** Departures still worth showing: not left yet. Cancelled ones stay until their time so tourists see them. */
export function upcoming(departures: readonly Departure[], nowMs: number): Departure[] {
  return departures
    .filter((item) => Date.parse(item.departsAt) > nowMs)
    .toSorted((a, b) => Date.parse(a.departsAt) - Date.parse(b.departsAt));
}
export function current(reports: readonly Report[], nowMs: number): Report[] {
  return reports.filter((item) => Date.parse(item.expiresAt) > nowMs);
}

/** The next departure on the same route that still has a seat, for a tourist whose furgon was cancelled. */
export function nextOnRoute(
  departures: readonly Departure[],
  cancelled: Pick<Departure, "id" | "from" | "to">,
  seats: number,
  nowMs: number,
): Departure | null {
  return (
    upcoming(departures, nowMs).find(
      (item) =>
        item.id !== cancelled.id &&
        item.status === "active" &&
        item.from === cancelled.from &&
        item.to === cancelled.to &&
        item.seatsLeft >= seats,
    ) ?? null
  );
}

/* ---------- seats ---------- */

export interface SeatState {
  status: "active" | "cancelled";
  seatsLeft: number;
  seatsTotal: number;
  departsAt: string;
}
export type SeatProblem = "cancelled" | "departed" | "full" | "not_enough";
export type SeatPlan =
  | { ok: true; guard: { seatsLeft: number }; next: { seatsLeft: number } }
  | { ok: false; problem: SeatProblem };

/** Plans holding seats. The plan carries the seat count it was made for; the write checks it. */
export function planReserve(state: SeatState, seats: number, nowMs: number): SeatPlan {
  if (state.status !== "active") return { ok: false, problem: "cancelled" };
  if (Date.parse(state.departsAt) <= nowMs) return { ok: false, problem: "departed" };
  if (state.seatsLeft <= 0) return { ok: false, problem: "full" };
  if (state.seatsLeft < seats) return { ok: false, problem: "not_enough" };
  return {
    ok: true,
    guard: { seatsLeft: state.seatsLeft },
    next: { seatsLeft: state.seatsLeft - seats },
  };
}
/** Plans giving seats back after a decline or a tourist's cancellation. */
export function planRelease(state: SeatState, seats: number): Extract<SeatPlan, { ok: true }> {
  return {
    ok: true,
    guard: { seatsLeft: state.seatsLeft },
    next: { seatsLeft: Math.min(state.seatsTotal, state.seatsLeft + seats) },
  };
}
/**
 * What the guarded UPDATE does: the plan is written only when the seat count is still the one it
 * was planned for. Otherwise nothing changes and the caller plans again from the new state.
 */
export function commitSeats(state: SeatState, plan: SeatPlan): SeatState | null {
  if (!plan.ok || state.seatsLeft !== plan.guard.seatsLeft) return null;
  return { ...state, seatsLeft: plan.next.seatsLeft };
}
export const SEAT_PROBLEMS: Record<SeatProblem, string> = {
  cancelled: "This departure was cancelled by the driver.",
  departed: "This furgon has already left.",
  full: "Sorry, the last seat was just taken.",
  not_enough: "There are not that many seats left any more.",
};

export function seatsWord(seats: number, lang: "en" | "sq" = "en"): string {
  if (lang === "sq") return seats === 1 ? "1 vend" : `${seats} vende`;
  return seats === 1 ? "1 seat" : `${seats} seats`;
}

/** The sentence a tourist shows the driver. A fixed template: it must be the same every time. */
export function ticketPhraseSq(seats: number, to: TownSlug, departsAt: string): string {
  return `Përshëndetje! Kam rezervuar ${seatsWord(seats, "sq")} me Mikpritësi për në ${townName(to, "sq")}, nisja në orën ${tiraneClock(departsAt)}.`;
}
export function ticketPhraseEn(seats: number, to: TownSlug, departsAt: string): string {
  return `Hello! I reserved ${seatsWord(seats)} with Mikpritësi to ${townName(to)}, leaving at ${tiraneClock(departsAt)}.`;
}

export type TicketState =
  | "pending"
  | "confirmed"
  | "declined"
  | "you_cancelled"
  | "departure_cancelled"
  | "departed";
/** One honest status for a ticket; a cancelled departure wins over everything else. */
export function ticketState(
  reservation: Pick<Reservation, "status">,
  departure: Pick<Departure, "status" | "departsAt">,
  nowMs: number,
): TicketState {
  if (reservation.status === "cancelled") return "you_cancelled";
  if (reservation.status === "declined") return "declined";
  if (departure.status === "cancelled") return "departure_cancelled";
  if (Date.parse(departure.departsAt) <= nowMs) return "departed";
  return reservation.status === "accepted" ? "confirmed" : "pending";
}

/* ---------- prices ---------- */

export interface PriceStats {
  median: number;
  min: number;
  max: number;
  count: number;
}
export function priceStats(amounts: readonly number[]): PriceStats | null {
  if (amounts.length === 0) return null;
  const sorted = amounts.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  const median = sorted.length % 2 === 1 ? upper : Math.round(((sorted[middle - 1] ?? 0) + upper) / 2);
  return { median, min: sorted[0] ?? 0, max: sorted.at(-1) ?? 0, count: sorted.length };
}
export interface PriceGroup extends PriceStats {
  key: string;
  town: TownSlug;
  toTown: TownSlug | null;
  item: PriceItem;
  latest: string;
  expires: string;
  roles: ReporterRole[];
}
export function priceGroups(reports: readonly Report[]): PriceGroup[] {
  const groups = new Map<string, Report[]>();
  for (const report of reports) {
    if (report.kind !== "price" || report.priceItem === null || report.amountLek === null) continue;
    const key = `${report.town}:${report.priceItem}:${report.toTown ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }
  const result: PriceGroup[] = [];
  for (const [key, rows] of groups) {
    const stats = priceStats(rows.map((row) => row.amountLek ?? 0));
    const newest = rows.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
    if (!stats || !newest || newest.priceItem === null) continue;
    result.push({
      ...stats,
      key,
      town: newest.town,
      toTown: newest.toTown,
      item: newest.priceItem,
      latest: newest.createdAt,
      expires: newest.expiresAt,
      roles: [...new Set(rows.map((row) => row.role))],
    });
  }
  return result;
}
export function priceTitle(group: Pick<PriceGroup, "item" | "town" | "toTown">): string {
  if (group.item === "furgon" && group.toTown) {
    return `Furgon ${townName(group.town)} → ${townName(group.toTown)}`;
  }
  return PRICE_LABELS[group.item].en;
}

/** A report's text in the tourist's language; until it is translated, English or the Albanian original. */
export function reportText(
  report: Pick<Report, "texts">,
  lang: TouristLang,
): { note: string; extra: string; lang: TouristLang | "sq"; pending: boolean } {
  const own = report.texts[lang];
  if (own) return { ...own, lang, pending: false };
  const english = report.texts["en"];
  if (english) return { ...english, lang: "en", pending: true };
  const original = report.texts["sq"];
  return { note: original?.note ?? "", extra: original?.extra ?? "", lang: "sq", pending: true };
}

export type SotResult = { ok: true; id: string } | { ok: false; message: string };

export const reserveInputSchema = z.object({
  departureId: z.uuid(),
  seats: z.number().int().min(1).max(6),
  lang: touristLangSchema,
});
export const decideInputSchema = z.object({ id: z.uuid(), action: z.enum(["accept", "decline"]) });


/* ---------- villages: how it is tonight, and where it is quieter ---------- */

/** The newest report of one kind for a town, or null. */
export function latestOf(
  reports: readonly Report[],
  kind: ReportKindStored,
  town: TownSlug,
): Report | null {
  return (
    reports
      .filter((item) => item.kind === kind && item.town === town)
      .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null
  );
}

export function distanceKm(a: TownSlug, b: TownSlug): number {
  const from = townOf(a);
  const to = townOf(b);
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(h)));
}

export const NEARBY_KM = 60;
/**
 * When hosts report a village as busy or full: nearby villages whose own hosts report them
 * quiet with free beds, nearest first. Nothing is suggested without such a report.
 */
export function quieterNearby(
  town: TownSlug,
  reports: readonly Report[],
): { town: TownSlug; km: number; report: Report }[] {
  const own = latestOf(reports, "village", town);
  if (!own || own.villageStatus === "quiet" || own.villageStatus === null) return [];
  const options = [];
  for (const other of TOWNS) {
    if (other.slug === town) continue;
    const report = latestOf(reports, "village", other.slug);
    const km = distanceKm(town, other.slug);
    if (report?.villageStatus === "quiet" && (report.freeBeds ?? 0) > 0 && km <= NEARBY_KM) {
      options.push({ town: other.slug, km, report });
    }
  }
  return options.toSorted((a, b) => a.km - b.km).slice(0, 3);
}

/* ---------- host workload ---------- */

/** Rough minutes a phone call or a walk to the bus stop would have taken. Shown as an estimate. */
export const MINUTES_SAVED = { reservation: 2, question: 3, pickup: 5 } as const;
export interface Handled {
  reservations: number;
  questions: number;
  pickups: number;
  minutes: number;
}
/** What reporters handled through the app in the last 7 days, and the estimated time it saved. */
export function handledThisWeek(
  data: Pick<SotData, "reservations" | "questions">,
  confirmedPickupTimes: readonly string[],
  nowMs: number,
): Handled {
  const since = nowMs - 7 * 24 * 3_600_000;
  const recent = (iso: string | null) => iso !== null && Date.parse(iso) >= since;
  const reservations = data.reservations.filter(
    (item) => item.status === "accepted" && recent(item.createdAt),
  ).length;
  const questions = data.questions.filter(
    (item) => item.status === "answered" && !item.isDemo && recent(item.answeredAt),
  ).length;
  const pickups = confirmedPickupTimes.filter((iso) => recent(iso)).length;
  return {
    reservations,
    questions,
    pickups,
    minutes:
      reservations * MINUTES_SAVED.reservation +
      questions * MINUTES_SAVED.question +
      pickups * MINUTES_SAVED.pickup,
  };
}
