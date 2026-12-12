import { z } from "zod";

import {
  exactTime,
  hazardTypeSchema,
  isTown,
  pickTypeSchema,
  priceItemSchema,
  roadStatusSchema,
  roleSchema,
  timingSchema,
  townSchema,
  villageStatusSchema,
  type TownSlug,
} from "./sot";

/** What a reporter's message may become: the AI's draft, the checks on it, and the card to confirm. */


export const REPORT_KINDS = [
  "departure",
  "road",
  "price",
  "pick",
  "village",
  "hazard",
  "cash",
] as const;
export const reportKindSchema = z.enum(REPORT_KINDS);
export type ReportKind = z.infer<typeof reportKindSchema>;
export const KIND_LABELS_SQ: Record<ReportKind, string> = {
  departure: "Nisje furgoni",
  road: "Gjendja e rrugës",
  price: "Çmim",
  pick: "Rekomandim",
  village: "Fshati sot",
  hazard: "Rrezik",
  cash: "Para në dorë",
};

const orNull = <Schema extends z.ZodType>(schema: Schema) => schema.nullable().catch(null);
/** One bad field becomes "not given" (and is asked back), it never sinks the whole draft. */
export const draftSchema = z.object({
  kind: z.enum([...REPORT_KINDS, "unclear"]),
  from_town: orNull(townSchema),
  to_town: orNull(townSchema),
  time: orNull(z.string().max(10)),
  time_quote: orNull(z.string().max(80)),
  day: orNull(z.enum(["today", "tomorrow"])),
  timing: orNull(timingSchema),
  point: orNull(z.string().trim().min(1).max(80)),
  seats: orNull(z.number().int().min(1).max(60)),
  seats_quote: orNull(z.string().max(80)),
  amount_lek: orNull(z.number().int().min(0).max(1_000_000)),
  amount_quote: orNull(z.string().max(80)),
  road_name: orNull(z.string().trim().min(1).max(80)),
  road_status: orNull(roadStatusSchema),
  price_item: orNull(priceItemSchema),
  place: orNull(z.string().trim().min(1).max(80)),
  pick_type: orNull(pickTypeSchema),
  note: orNull(z.string().trim().min(1).max(300)),
  best_time: orNull(z.string().trim().min(1).max(80)),
  village_status: orNull(villageStatusSchema),
  free_beds: orNull(z.number().int().min(0).max(500)),
  hazard_type: orNull(hazardTypeSchema),
  has_atm: orNull(z.boolean()),
  takes_cards: orNull(z.boolean()),
  takes_euro: orNull(z.boolean()),
});
export type Draft = z.infer<typeof draftSchema>;

function squash(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}
/** True when the words the AI says it read are really in the reporter's message. */
export function grounded(source: string, quote: string | null): boolean {
  if (quote === null) return false;
  const words = squash(quote).replace(/^[\s"'.,;:]+|[\s"'.,;:]+$/g, "");
  return words !== "" && squash(source).includes(words);
}
const NUMBER_WORDS = [
  "një",
  "dy",
  "tre",
  "tri",
  "katër",
  "pesë",
  "gjashtë",
  "shtatë",
  "tetë",
  "nëntë",
  "dhjetë",
];
/** "pasdite", "në mbrëmje", "më vonë": a time of day with no number in it is not a departure time. */
export function isVagueTime(quote: string): boolean {
  const words = squash(quote);
  return !/\d/.test(words) && !NUMBER_WORDS.some((word) => words.includes(word));
}
function numberGrounded(source: string, value: number, quote: string | null): boolean {
  const digits = source.replace(/(\d)[.,\s](?=\d{3}(\D|$))/g, "$1");
  return new RegExp(`(^|\\D)${value}(\\D|$)`).test(digits) || grounded(source, quote);
}
/**
 * Drops every number or time the AI cannot point to in the message. A dropped field is asked
 * back to the reporter; the app never publishes a guessed time, seat count or price.
 */
export function groundDraft(draft: Draft, source: string): Draft {
  const time =
    draft.time !== null &&
    exactTime(draft.time) !== null &&
    draft.time_quote !== null &&
    grounded(source, draft.time_quote) &&
    !isVagueTime(draft.time_quote)
      ? exactTime(draft.time)
      : null;
  return {
    ...draft,
    time,
    seats:
      draft.seats !== null && numberGrounded(source, draft.seats, draft.seats_quote)
        ? draft.seats
        : null,
    amount_lek:
      draft.amount_lek !== null && numberGrounded(source, draft.amount_lek, draft.amount_quote)
        ? draft.amount_lek
        : null,
    free_beds:
      draft.free_beds !== null && numberGrounded(source, draft.free_beds, null)
        ? draft.free_beds
        : null,
  };
}

/** The card the reporter checks, edits and confirms. Every value is what they will publish. */
export const reportFormSchema = z.object({
  kind: reportKindSchema,
  fromTown: z.string().max(20),
  toTown: z.string().max(20),
  day: z.enum(["today", "tomorrow"]),
  time: z.string().max(10),
  timing: z.string().max(20),
  point: z.string().max(80),
  seats: z.string().max(4),
  amount: z.string().max(8),
  roadName: z.string().max(80),
  roadStatus: z.string().max(10),
  priceItem: z.string().max(20),
  place: z.string().max(80),
  pickType: z.string().max(10),
  note: z.string().max(300),
  bestTime: z.string().max(80),
  villageStatus: z.string().max(10),
  beds: z.string().max(4),
  hazardType: z.string().max(10),
  atm: z.string().max(3),
  cards: z.string().max(3),
  euro: z.string().max(3),
});
export type ReportForm = z.infer<typeof reportFormSchema>;
export type FieldKey = Exclude<keyof ReportForm, "kind" | "day">;

function yesNo(value: boolean | null): string {
  if (value === null) return "";
  return value ? "yes" : "no";
}
export function isYesNo(value: string): boolean {
  return value === "yes" || value === "no";
}

export function draftToForm(draft: Draft, homeTown: TownSlug): ReportForm | null {
  if (draft.kind === "unclear") return null;
  return {
    kind: draft.kind,
    fromTown: draft.from_town ?? homeTown,
    toTown: draft.to_town ?? "",
    day: draft.day ?? "today",
    time: draft.time ?? "",
    timing: draft.timing ?? "",
    point: draft.point ?? "",
    seats: draft.seats === null ? "" : String(draft.seats),
    amount: draft.amount_lek === null ? "" : String(draft.amount_lek),
    roadName: draft.road_name ?? "",
    roadStatus: draft.road_status ?? "",
    priceItem: draft.price_item ?? "",
    place: draft.place ?? "",
    pickType: draft.pick_type ?? "",
    note: draft.note ?? "",
    bestTime: draft.best_time ?? "",
    villageStatus: draft.village_status ?? "",
    beds: draft.free_beds === null ? "" : String(draft.free_beds),
    hazardType: draft.hazard_type ?? "",
    atm: yesNo(draft.has_atm),
    cards: yesNo(draft.takes_cards),
    euro: yesNo(draft.takes_euro),
  };
}

function wholeNumber(value: string, min: number, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const number = Number(value.trim());
  return number >= min && number <= max ? number : null;
}
export function formNumber(value: string): number {
  return wholeNumber(value, 0, 1_000_000) ?? 0;
}

/** Fields that still need an answer before the report can be published, in asking order. */
export function missingFields(form: ReportForm): FieldKey[] {
  const missing: FieldKey[] = [];
  const need = (key: FieldKey, ok: boolean) => {
    if (!ok) missing.push(key);
  };
  need("fromTown", isTown(form.fromTown));
  switch (form.kind) {
    case "departure":
      need("toTown", isTown(form.toTown) && form.toTown !== form.fromTown);
      need("time", exactTime(form.time) !== null);
      need("timing", timingSchema.safeParse(form.timing).success);
      need("point", form.point.trim() !== "");
      need("seats", wholeNumber(form.seats, 1, 60) !== null);
      need("amount", wholeNumber(form.amount, 0, 100_000) !== null);
      break;
    case "road":
      need("roadName", form.roadName.trim() !== "");
      need("roadStatus", roadStatusSchema.safeParse(form.roadStatus).success);
      need("note", form.note.trim() !== "");
      break;
    case "price":
      need("priceItem", priceItemSchema.safeParse(form.priceItem).success);
      if (form.priceItem === "furgon") {
        need("toTown", isTown(form.toTown) && form.toTown !== form.fromTown);
      }
      need("amount", wholeNumber(form.amount, 1, 1_000_000) !== null);
      break;
    case "pick":
      need("place", form.place.trim() !== "");
      need("pickType", pickTypeSchema.safeParse(form.pickType).success);
      need("note", form.note.trim() !== "");
      need("bestTime", form.bestTime.trim() !== "");
      break;
    case "village":
      need("villageStatus", villageStatusSchema.safeParse(form.villageStatus).success);
      need("beds", wholeNumber(form.beds, 0, 500) !== null);
      need("note", form.note.trim() !== "");
      break;
    case "hazard":
      need("hazardType", hazardTypeSchema.safeParse(form.hazardType).success);
      need("place", form.place.trim() !== "");
      need("note", form.note.trim() !== "");
      break;
    case "cash":
      need("atm", isYesNo(form.atm));
      need("cards", isYesNo(form.cards));
      need("euro", isYesNo(form.euro));
      if (form.atm === "no") need("place", form.place.trim() !== "");
      need("amount", wholeNumber(form.amount, 1, 1_000_000) !== null);
      break;
  }
  return missing;
}

/** What the reporter is asked, in Albanian, for each field that is missing or was too vague. */
export const FIELD_QUESTIONS_SQ: Record<FieldKey, string> = {
  fromTown: "Në cilin qytet?",
  toTown: "Për ku? Zgjidh qytetin.",
  time: "Në çfarë ore saktësisht? Shkruaj orën, p.sh. 10:30.",
  timing: "Nisesh me orar, apo kur të mbushet furgoni?",
  point: "Nga cili vend nisesh?",
  seats: "Sa vende të lira ke?",
  amount: "Sa lekë?",
  roadName: "Cila rrugë?",
  roadStatus: "Si është rruga: e hapur, ngadalë apo e mbyllur?",
  priceItem: "Çmimi i çfarë gjëje?",
  place: "Cili vend?",
  pickType: "Çfarë lloji është?",
  note: "Çfarë duhet të dijë turisti?",
  bestTime: "Kur është koha më e mirë?",
  villageStatus: "Si është fshati sonte: qetë, shumë njerëz apo plot?",
  beds: "Sa shtretër të lirë ka sonte?",
  hazardType: "Çfarë rreziku është?",
  atm: "A ka bankomat?",
  cards: "A pranohet karta?",
  euro: "A pranohet euro?",
};
export const PAST_DEPARTURE_SQ = "Kjo orë ka kaluar. Ndrysho orën ose zgjidh “Nesër”.";

export const extractInputSchema = z.object({
  text: z.string().trim().min(3).max(600),
  town: townSchema,
});
export const publishInputSchema = z.object({
  form: reportFormSchema,
  role: roleSchema,
  source: z.string().max(600),
});
export type PublishInput = z.infer<typeof publishInputSchema>;
export type ExtractResult =
  | { ok: true; form: ReportForm; source: string }
  | { ok: false; message: string };
