import { z } from "zod";

import { touristLangSchema } from "./pickup";
import { aiFailure, publicClient } from "./pickup.server";
import {
  hazardTypeSchema,
  pickTypeSchema,
  priceItemSchema,
  reservationStatusSchema,
  roadStatusSchema,
  roleSchema,
  storedKindSchema,
  textsSchema,
  timingSchema,
  townSchema,
  villageStatusSchema,
  type Departure,
  type Question,
  type Report,
  type Reservation,
  type SotData,
} from "./sot";

/** Reading Sot's data: rows are checked against the shapes the app understands. */

const departureRow = z
  .object({
    id: z.string(),
    from_town: townSchema,
    to_town: townSchema,
    timing: timingSchema,
    departs_at: z.string(),
    point_name: z.string(),
    point_lat: z.number(),
    point_lng: z.number(),
    seats_total: z.number(),
    seats_left: z.number(),
    fare_lek: z.number(),
    reporter_role: roleSchema,
    status: z.enum(["active", "cancelled"]),
    is_demo: z.boolean(),
    created_at: z.string(),
  })
  .transform(
    (row): Departure => ({
      id: row.id,
      from: row.from_town,
      to: row.to_town,
      timing: row.timing,
      departsAt: row.departs_at,
      pointName: row.point_name,
      lat: row.point_lat,
      lng: row.point_lng,
      seatsTotal: row.seats_total,
      seatsLeft: row.seats_left,
      fareLek: row.fare_lek,
      role: row.reporter_role,
      status: row.status,
      isDemo: row.is_demo,
      createdAt: row.created_at,
    }),
  );
const reservationRow = z
  .object({
    id: z.string(),
    departure_id: z.string(),
    seats: z.number(),
    tourist_lang: touristLangSchema.catch("en"),
    status: reservationStatusSchema,
    created_at: z.string(),
  })
  .transform(
    (row): Reservation => ({
      id: row.id,
      departureId: row.departure_id,
      seats: row.seats,
      touristLang: row.tourist_lang,
      status: row.status,
      createdAt: row.created_at,
    }),
  );
const reportRow = z
  .object({
    id: z.string(),
    kind: storedKindSchema,
    town: townSchema,
    to_town: townSchema.nullable().catch(null),
    reporter_role: roleSchema,
    road_name: z.string().nullable(),
    road_status: roadStatusSchema.nullable().catch(null),
    price_item: priceItemSchema.nullable().catch(null),
    amount_lek: z.number().nullable(),
    place: z.string().nullable(),
    pick_type: pickTypeSchema.nullable().catch(null),
    lat: z.number().nullable(),
    lng: z.number().nullable(),
    village_status: villageStatusSchema.nullable().catch(null),
    free_beds: z.number().nullable(),
    hazard_type: hazardTypeSchema.nullable().catch(null),
    has_atm: z.boolean().nullable(),
    takes_cards: z.boolean().nullable(),
    takes_euro: z.boolean().nullable(),
    help_car: z.boolean().nullable(),
    help_offroad: z.boolean().nullable(),
    help_first_aid: z.boolean().nullable(),
    texts: textsSchema.catch({}),
    is_demo: z.boolean(),
    created_at: z.string(),
    expires_at: z.string(),
  })
  .transform(
    (row): Report => ({
      id: row.id,
      kind: row.kind,
      town: row.town,
      toTown: row.to_town,
      role: row.reporter_role,
      roadName: row.road_name,
      roadStatus: row.road_status,
      priceItem: row.price_item,
      amountLek: row.amount_lek,
      place: row.place,
      pickType: row.pick_type,
      lat: row.lat,
      lng: row.lng,
      villageStatus: row.village_status,
      freeBeds: row.free_beds,
      hazardType: row.hazard_type,
      hasAtm: row.has_atm,
      takesCards: row.takes_cards,
      takesEuro: row.takes_euro,
      helpCar: row.help_car,
      helpOffroad: row.help_offroad,
      helpFirstAid: row.help_first_aid,
      texts: row.texts,
      isDemo: row.is_demo,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
    }),
  );
const questionRow = z
  .object({
    id: z.string(),
    tourist_lang: touristLangSchema.catch("en"),
    question: z.string(),
    question_sq: z.string(),
    status: z.enum(["open", "answered"]),
    answer_sq: z.string().nullable(),
    answer: z.string().nullable(),
    reporter_role: roleSchema.nullable().catch(null),
    is_demo: z.boolean(),
    created_at: z.string(),
    answered_at: z.string().nullable(),
  })
  .transform(
    (row): Question => ({
      id: row.id,
      touristLang: row.tourist_lang,
      question: row.question,
      questionSq: row.question_sq,
      status: row.status,
      answerSq: row.answer_sq,
      answer: row.answer,
      role: row.reporter_role,
      isDemo: row.is_demo,
      createdAt: row.created_at,
      answeredAt: row.answered_at,
    }),
  );

/** Keeps the rows that match the shape the app understands; a malformed row is skipped, not fatal. */
function parseRows<Out>(schema: z.ZodType<Out>, rows: readonly unknown[]): Out[] {
  const parsed: Out[] = [];
  for (const row of rows) {
    const result = schema.safeParse(row);
    if (result.success) parsed.push(result.data);
  }
  return parsed;
}

/** Everything both views show: departures from the last few hours on, unexpired reports, questions. */
export async function fetchSot(): Promise<SotData> {
  const client = publicClient();
  const now = Date.now();
  const [departures, reports, questions] = await Promise.all([
    client
      .from("departures")
      .select("*")
      .gte("departs_at", new Date(now - 3 * 3_600_000).toISOString())
      .order("departs_at")
      .limit(200),
    client
      .from("reports")
      .select("*")
      .gt("expires_at", new Date(now).toISOString())
      .order("created_at", { ascending: false })
      .limit(300),
    client.from("questions").select("*").order("created_at", { ascending: false }).limit(40),
  ]);
  if (departures.error) throw new Error(departures.error.message);
  if (reports.error) throw new Error(reports.error.message);
  if (questions.error) throw new Error(questions.error.message);
  const ids = departures.data.map((row) => row.id);
  const reservations =
    ids.length === 0
      ? { data: [], error: null }
      : await client
          .from("reservations")
          .select("*")
          .in("departure_id", ids)
          .order("created_at")
          .limit(500);
  if (reservations.error) throw new Error(reservations.error.message);
  return {
    departures: parseRows(departureRow, departures.data),
    reservations: parseRows(reservationRow, reservations.data),
    reports: parseRows(reportRow, reports.data),
    questions: parseRows(questionRow, questions.data),
    fetchedAt: now,
  };
}

export function failureSq(error: unknown): { ok: false; message: string } {
  const failure = aiFailure(error, "sq");
  return { ok: false, message: failure.ok ? "Provoni përsëri." : failure.message };
}
export function failureEn(error: unknown): { ok: false; message: string } {
  const failure = aiFailure(error, "en");
  return { ok: false, message: failure.ok ? "Please try again." : failure.message };
}

