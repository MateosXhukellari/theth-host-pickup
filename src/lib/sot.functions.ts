import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { touristLangSchema } from "./pickup";
import { helpInputSchema } from "./sos";
import { decideInputSchema, reserveInputSchema } from "./sot";
import { answerInputSchema, askInputSchema } from "./sot-ask";
import { answerQuestion, askLocals, fillTranslations } from "./sot-ask.server";
import { fetchSot } from "./sot-data.server";
import { extractInputSchema, publishInputSchema } from "./sot-draft";
import {
  cancelDeparture,
  cancelReservation,
  decideReservation,
  extractReport,
  publishHelp,
  publishReport,
  reserveSeats,
} from "./sot.server";

const idInput = z.object({ id: z.uuid() });

export const getSot = createServerFn({ method: "GET" }).handler(async () => fetchSot());

export const extractLocalReport = createServerFn({ method: "POST" })
  .inputValidator((data) => extractInputSchema.parse(data))
  .handler(async ({ data }) => extractReport(data));

export const publishLocalReport = createServerFn({ method: "POST" })
  .inputValidator((data) => publishInputSchema.parse(data))
  .handler(async ({ data }) => publishReport(data));

export const reserveSeat = createServerFn({ method: "POST" })
  .inputValidator((data) => reserveInputSchema.parse(data))
  .handler(async ({ data }) => reserveSeats(data));

export const decideSeat = createServerFn({ method: "POST" })
  .inputValidator((data) => decideInputSchema.parse(data))
  .handler(async ({ data }) => decideReservation(data));

export const cancelSeat = createServerFn({ method: "POST" })
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data }) => cancelReservation(data.id));

export const cancelFurgon = createServerFn({ method: "POST" })
  .inputValidator((data) => idInput.parse(data))
  .handler(async ({ data }) => cancelDeparture(data.id));

export const translateReports = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ lang: touristLangSchema }).parse(data))
  .handler(async ({ data }) => fillTranslations(data.lang));

export const askLocalPeople = createServerFn({ method: "POST" })
  .inputValidator((data) => askInputSchema.parse(data))
  .handler(async ({ data }) => askLocals(data));

export const answerLocalQuestion = createServerFn({ method: "POST" })
  .inputValidator((data) => answerInputSchema.parse(data))
  .handler(async ({ data }) => answerQuestion(data));

export const offerHelp = createServerFn({ method: "POST" })
  .inputValidator((data) => helpInputSchema.parse(data))
  .handler(async ({ data }) => publishHelp(data));
