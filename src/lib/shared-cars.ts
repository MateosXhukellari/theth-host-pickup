import { z } from "zod";

import type { TouristLang } from "./pickup";

/**
 * Shared cars: guests who arrive on the same bus for different guesthouses ride together in as
 * few cars as possible. Pure rules; the server writes what these functions plan.
 */

export const BUS_WINDOW_MINUTES = 30;
/** A neighbour's own car: never more than this many guests, and only as cost-sharing. */
export const NEIGHBOUR_SEATS = 4;
export const DEFAULT_CAR_SEATS = 8;

export const claimOptionSchema = z.enum(["host", "driver", "neighbour"]);
export type ClaimOption = z.infer<typeof claimOptionSchema>;

export interface Rider {
  id: string;
  guesthouseId: string;
  guesthouse: string;
  village: string;
  road: string;
  km: number;
  people: number;
  stop: string;
  /** Arrival in Albanian local time, "YYYY-MM-DDTHH:MM". */
  at: string;
}

export function stopKey(stop: string): string {
  return stop.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Minutes on a local clock, for comparing two arrivals. */
export function localMinutes(at: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(at);
  if (!match) return Number.NaN;
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour ?? 0, minute ?? 0) / 60_000;
}

export function sameBus(
  a: { stop: string; at: string },
  b: { stop: string; at: string },
): boolean {
  return (
    stopKey(a.stop) === stopKey(b.stop) &&
    Math.abs(localMinutes(a.at) - localMinutes(b.at)) <= BUS_WINDOW_MINUTES
  );
}

export interface BusGroup {
  village: string;
  stop: string;
  /** The first arrival of the group. */
  at: string;
  riders: Rider[];
}

/**
 * Guests on the same bus: same village, same stop, arriving within 30 minutes of the first of
 * them. One guest alone is not a group; they stay in the normal one-guest pickup.
 */
export function busGroups(riders: readonly Rider[]): BusGroup[] {
  const sorted = riders
    .filter((rider) => !Number.isNaN(localMinutes(rider.at)))
    .toSorted((a, b) => localMinutes(a.at) - localMinutes(b.at) || a.id.localeCompare(b.id));
  const groups: BusGroup[] = [];
  for (const rider of sorted) {
    const group = groups.find(
      (item) =>
        item.village === rider.village &&
        stopKey(item.stop) === stopKey(rider.stop) &&
        localMinutes(rider.at) - localMinutes(item.at) <= BUS_WINDOW_MINUTES,
    );
    if (group) group.riders.push(rider);
    else groups.push({ village: rider.village, stop: rider.stop, at: rider.at, riders: [rider] });
  }
  return groups.filter((group) => group.riders.length >= 2);
}

function alongRoad(a: Rider, b: Rider): number {
  return a.road.localeCompare(b.road) || a.km - b.km || a.id.localeCompare(b.id);
}
export function seatsUsed(riders: readonly { people: number }[]): number {
  return riders.reduce((sum, rider) => sum + rider.people, 0);
}

/**
 * Puts the guests of one bus into as few cars as possible. A party is never split. Guesthouses
 * on the same road fill a car together first; half-empty cars are then joined when they fit in
 * one. Each car's list is its drop-off order (nearest first along each road). A party bigger
 * than a car is left to the normal pickup and returned as unplaced.
 */
export function packCars(
  riders: readonly Rider[],
  capacity: number,
): { cars: Rider[][]; unplaced: Rider[] } {
  const sorted = riders.toSorted(alongRoad);
  const cars: Rider[][] = [];
  const unplaced: Rider[] = [];
  for (const rider of sorted) {
    if (rider.people > capacity) {
      unplaced.push(rider);
      continue;
    }
    const fits = cars.find(
      (car) => car[0]?.road === rider.road && seatsUsed(car) + rider.people <= capacity,
    );
    if (fits) fits.push(rider);
    else cars.push([rider]);
  }
  for (;;) {
    // If the two emptiest cars do not fit in one, no two cars do.
    const emptiest = cars
      .map((car, index) => ({ index, used: seatsUsed(car) }))
      .toSorted((a, b) => a.used - b.used);
    const [first, second] = emptiest;
    if (!first || !second || first.used + second.used > capacity) break;
    cars[second.index]?.push(...(cars[first.index] ?? []));
    cars.splice(first.index, 1);
  }
  return { cars: cars.map((car) => car.toSorted(alongRoad)), unplaced };
}

/** Each party's share of a car's price, by head count, rounded to 10 lek. No price, no share. */
export function costShares(
  priceLek: number | null,
  riders: readonly { id: string; people: number }[],
): Map<string, number | null> {
  const total = seatsUsed(riders);
  return new Map(
    riders.map((rider) => [
      rider.id,
      priceLek === null || total === 0
        ? null
        : Math.round((priceLek * rider.people) / total / 10) * 10,
    ]),
  );
}

/* ---------- taking a car ---------- */

export interface CarState {
  status: "open" | "claimed";
  people: number;
}
export type ClaimProblem = "taken" | "too_small" | "empty" | "no_vehicle" | "not_claimed";
export type ClaimPlan =
  | { ok: true; guard: { status: "open" }; next: { status: "claimed" } }
  | { ok: false; problem: ClaimProblem };

/** Seats of the vehicle behind each way of taking a car; null when there is no such vehicle. */
export function vehicleSeats(
  option: ClaimOption,
  fleet: { hostSeats: number | null; driverSeats: number | null },
): number | null {
  if (option === "host") return fleet.hostSeats;
  if (option === "driver") return fleet.driverSeats;
  return NEIGHBOUR_SEATS;
}

/** Plans one host taking a car. The plan only applies while the car is still open. */
export function planClaim(car: CarState, seats: number | null): ClaimPlan {
  if (car.status !== "open") return { ok: false, problem: "taken" };
  if (car.people <= 0) return { ok: false, problem: "empty" };
  if (seats === null) return { ok: false, problem: "no_vehicle" };
  if (seats < car.people) return { ok: false, problem: "too_small" };
  return { ok: true, guard: { status: "open" }, next: { status: "claimed" } };
}
/**
 * What the guarded UPDATE does: the claim is written only while the car is still open. The
 * second of two hosts who tap at the same moment gets null and plans again from the new state.
 */
export function commitClaim(car: CarState, plan: ClaimPlan): CarState | null {
  if (!plan.ok || car.status !== plan.guard.status) return null;
  return { ...car, status: plan.next.status };
}
export const CLAIM_PROBLEMS_SQ: Record<ClaimProblem, string> = {
  taken: "Këtë makinë sapo e mori dikush tjetër.",
  too_small: "Makina juaj nuk ka vende të mjaftueshme për këta mysafirë.",
  empty: "Në këtë makinë nuk ka më mysafirë në pritje.",
  no_vehicle: "Kjo bujtinë nuk ka makinë të regjistruar.",
  not_claimed: "Këtë makinë nuk e ka marrë askush.",
};

/* ---------- what both views read ---------- */

export interface SharedRider {
  requestId: string;
  guesthouseId: string;
  guesthouse: string;
  people: number;
  road: string;
  km: number;
  demo: boolean;
}
export interface SharedCar {
  id: string;
  seq: number;
  status: "open" | "claimed";
  option: ClaimOption | null;
  claimedById: string | null;
  claimedName: string | null;
  vehicle: string | null;
  priceLek: number | null;
  releasedAt: string | null;
  people: number;
  /** In drop-off order. */
  riders: SharedRider[];
}
export interface SharedBus {
  key: string;
  stop: string;
  at: string;
  people: number;
  guesthouses: number;
  cars: SharedCar[];
}
export interface SharedFleet {
  capacity: number;
  driver: { name: string; vehicle: string; seats: number; priceLek: number } | null;
  /** Seats of each host's own car, by guesthouse id. */
  hostSeats: Record<string, number | null>;
}
export interface SharedPlan {
  buses: SharedBus[];
  fleet: SharedFleet;
}

export const ROAD_LABELS_SQ: Record<string, string> = {
  north: "rruga e veriut",
  south: "rruga e luginës",
};

export const claimInputSchema = z.object({
  carId: z.uuid(),
  guesthouseId: z.uuid().nullable(),
  option: claimOptionSchema,
});
export type ClaimInput = z.infer<typeof claimInputSchema>;
export type SharedResult = { ok: true } | { ok: false; message: string };

/** Fixed wording, so every guest in a car reads the same thing. */
export function sharedReplySq(stop: string, time: string): string {
  return `Makinë e përbashkët me mysafirë të bujtinave fqinje. Ju pret te ${stop} në orën ${time}.`;
}
const SHARED_REPLY: Record<TouristLang, (stop: string, time: string) => string> = {
  en: (stop, time) =>
    `A shared car with guests of neighbouring guesthouses. It waits for you at ${stop} at ${time}.`,
  de: (stop, time) =>
    `Ein gemeinsames Auto mit Gästen benachbarter Gästehäuser. Es wartet um ${time} an: ${stop}.`,
  it: (stop, time) =>
    `Un'auto condivisa con ospiti delle guesthouse vicine. Vi aspetta alle ${time} qui: ${stop}.`,
  fr: (stop, time) =>
    `Une voiture partagée avec des hôtes des maisons voisines. Elle vous attend à ${time} ici : ${stop}.`,
  pl: (stop, time) =>
    `Wspólny samochód z gośćmi sąsiednich pensjonatów. Czeka o ${time} tutaj: ${stop}.`,
  cs: (stop, time) =>
    `Sdílené auto s hosty sousedních penzionů. Čeká v ${time} zde: ${stop}.`,
  he: (stop, time) => `רכב משותף עם אורחים מבתי הארחה שכנים. הוא ממתין לכם בשעה ${time} כאן: ${stop}.`,
};
export function sharedReply(lang: TouristLang, stop: string, time: string): string {
  return SHARED_REPLY[lang](stop, time);
}

/** The tourist-side name of the vehicle behind each way of taking a car. */
export const CLAIM_LABELS: Record<ClaimOption, { en: string; sq: string; vehicleSq: string }> = {
  host: { en: "A guesthouse host's own car", sq: "E marr unë me makinën time", vehicleSq: "Makina e bujtinës" },
  driver: { en: "Licensed local driver", sq: "Dërgoj shoferin e licencuar", vehicleSq: "Furgon" },
  neighbour: {
    en: "A neighbour already making the trip",
    sq: "Fqinji po shkon atje",
    vehicleSq: "Makina e fqinjit",
  },
};
