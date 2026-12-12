import { z } from "zod";

import { current, roleSchema, townName, townSchema, type Report, type SotData, type TownSlug } from "./sot";

/**
 * SOS: what a tourist needs with no signal. Everything here works from the page itself plus the
 * last reports saved in the browser, so it opens offline.
 */

export interface Clinic {
  /** A description, never a business name. */
  name: string;
  km: number;
  minutes: number;
}
const TOWN_CLINIC: Clinic = { name: "Health centre in the town", km: 2, minutes: 10 };
/** Demo locations: roughly how far the nearest clinic and hospital are by road. */
export const CLINICS: Record<TownSlug, { nearest: Clinic; hospital: Clinic | null }> = {
  theth: {
    nearest: { name: "Village health post, Theth centre", km: 1, minutes: 5 },
    hospital: { name: "Hospital in Shkodër", km: 75, minutes: 150 },
  },
  valbone: {
    nearest: { name: "Village health post, Valbonë", km: 2, minutes: 10 },
    hospital: { name: "Hospital in Bajram Curri", km: 25, minutes: 45 },
  },
  boge: {
    nearest: { name: "Health centre in Koplik", km: 30, minutes: 50 },
    hospital: { name: "Hospital in Shkodër", km: 48, minutes: 80 },
  },
  razem: {
    nearest: { name: "Health centre in Koplik", km: 22, minutes: 40 },
    hospital: { name: "Hospital in Shkodër", km: 40, minutes: 70 },
  },
  nikc: {
    nearest: { name: "Health centre in Koplik", km: 45, minutes: 90 },
    hospital: { name: "Hospital in Shkodër", km: 63, minutes: 120 },
  },
  permet: { nearest: TOWN_CLINIC, hospital: { name: "Hospital in Gjirokastër", km: 60, minutes: 70 } },
  ksamil: { nearest: TOWN_CLINIC, hospital: { name: "Hospital in Sarandë", km: 15, minutes: 25 } },
  himare: { nearest: TOWN_CLINIC, hospital: { name: "Hospital in Vlorë", km: 75, minutes: 110 } },
  tirana: { nearest: TOWN_CLINIC, hospital: null },
  shkoder: { nearest: TOWN_CLINIC, hospital: null },
  berat: { nearest: TOWN_CLINIC, hospital: null },
  gjirokaster: { nearest: TOWN_CLINIC, hospital: null },
  sarande: { nearest: TOWN_CLINIC, hospital: null },
  korce: { nearest: TOWN_CLINIC, hospital: null },
  durres: { nearest: TOWN_CLINIC, hospital: null },
};

export function driveTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const INJURIES = [
  { key: "fall", label: "Fell, hurt", sq: "Një person ka rënë dhe është lënduar.", en: "One person fell and is hurt." },
  { key: "leg", label: "Cannot walk", sq: "Një person nuk mund të ecë.", en: "One person cannot walk." },
  { key: "bleeding", label: "Bleeding", sq: "Një person ka gjakderdhje të fortë.", en: "One person is bleeding heavily." },
  { key: "unconscious", label: "Not responding", sq: "Një person nuk përgjigjet.", en: "One person is not responding." },
  {
    key: "chest",
    label: "Chest pain, breathing",
    sq: "Një person ka dhimbje gjoksi ose nuk merr frymë mirë.",
    en: "One person has chest pain or trouble breathing.",
  },
  { key: "cold", label: "Cold, exhausted", sq: "Jemi shumë të ftohur dhe të rraskapitur.", en: "We are very cold and exhausted." },
  { key: "lost", label: "Lost", sq: "Kemi humbur rrugën.", en: "We have lost the way." },
] as const;
export type InjuryKey = (typeof INJURIES)[number]["key"];

export const PLACES = [
  { key: "here", label: "Close to here", sq: "këtu afër", en: "close to here" },
  { key: "trail", label: "On the trail", sq: "në shteg, mbi fshat", en: "on the trail above the village" },
  { key: "river", label: "By the river", sq: "pranë lumit", en: "by the river" },
  { key: "road", label: "On the road", sq: "në rrugë", en: "on the road" },
] as const;
export type PlaceKey = (typeof PLACES)[number]["key"];

export const PEOPLE_CHOICES = [1, 2, 3, 4] as const;

export interface SosChoice {
  injury: InjuryKey;
  place: PlaceKey;
  /** 4 means "4 or more". */
  people: number;
  town: TownSlug;
}

/** The message to show or send to a local. Fixed sentences: it must read the same every time. */
export function sosMessage(choice: SosChoice): { sq: string; en: string } {
  const injury = INJURIES.find((item) => item.key === choice.injury) ?? INJURIES[0];
  const place = PLACES.find((item) => item.key === choice.place) ?? PLACES[0];
  const many = choice.people >= 4;
  const peopleSq =
    choice.people === 1 ? "1 person" : many ? "4 ose më shumë persona" : `${choice.people} persona`;
  const peopleEn =
    choice.people === 1 ? "1 person" : many ? "4 or more people" : `${choice.people} people`;
  return {
    sq: `NDIHMË! ${injury.sq} Ndodhemi ${place.sq}, në zonën e ${townName(choice.town, "sq")}. Gjithsej: ${peopleSq}. Ju lutem na ndihmoni: thirrni mjekun ose na çoni me makinë.`,
    en: `HELP! ${injury.en} We are ${place.en}, in the ${townName(choice.town)} area. In total: ${peopleEn}. Please help us: call the doctor or drive us there.`,
  };
}

export function smsLink(body: string): string {
  return `sms:?&body=${encodeURIComponent(body)}`;
}

/** What locals in one village reported that matters in an emergency. */
export function sosReports(reports: readonly Report[], town: TownSlug, nowMs: number) {
  const here = current(reports, nowMs).filter((item) => item.town === town);
  const helpers = here.filter((item) => item.kind === "helper");
  return {
    helpers,
    withCar: helpers.filter((item) => item.helpCar).length,
    withOffroad: helpers.filter((item) => item.helpOffroad).length,
    withFirstAid: helpers.filter((item) => item.helpFirstAid).length,
    signal: here
      .filter((item) => item.kind === "signal")
      .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0] ?? null,
  };
}

/* ---------- the copy kept in the browser for when there is no signal ---------- */

const STORAGE_KEY = "mikpritesi-sos";
const snapshotSchema = z.object({
  savedAt: z.number(),
  reports: z.array(z.custom<Report>((value) => typeof value === "object" && value !== null)),
});
export type SosSnapshot = z.infer<typeof snapshotSchema>;

export function saveSosSnapshot(data: Pick<SotData, "reports" | "fetchedAt">): void {
  try {
    const snapshot: SosSnapshot = {
      savedAt: data.fetchedAt,
      reports: data.reports.filter((item) => item.kind === "helper" || item.kind === "signal"),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage can be blocked; the SOS page then shows only what is built into it.
  }
}
export function readSosSnapshot(): SosSnapshot | null {
  try {
    const parsed = snapshotSchema.safeParse(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null"),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export const helpInputSchema = z
  .object({
    town: townSchema,
    role: roleSchema,
    car: z.boolean(),
    offroad: z.boolean(),
    firstAid: z.boolean(),
    signalPlace: z.string().trim().max(120),
  })
  .refine((value) => value.car || value.offroad || value.firstAid || value.signalPlace.length >= 3, {
    message: "Nothing to publish",
  });
export type HelpInput = z.infer<typeof helpInputSchema>;
