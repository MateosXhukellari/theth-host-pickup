import { z } from "zod";

import { touristLangSchema } from "./pickup";
import { roleSchema, type ReporterRole } from "./sot";

/** Ask locals: answers come only from reports we hold, and say which. */


export const askInputSchema = z.object({
  question: z.string().trim().min(3).max(300),
  lang: touristLangSchema,
});
export const askOutputSchema = z.object({
  answerable: z.boolean(),
  answer: z.string().trim().max(900),
  cited: z.array(z.string().max(8)).max(8),
  question_sq: z.string().trim().max(400),
});
export interface Citation {
  ref: string;
  label: string;
  role: ReporterRole;
  reportedAt: string;
}
/**
 * An answer counts only when it cites at least one report we actually gave the model.
 * Anything else is treated as "No local report yet".
 */
export function checkAnswer(
  output: z.infer<typeof askOutputSchema>,
  known: readonly Citation[],
): { answer: string; cited: Citation[] } | null {
  const cited = known.filter((item) => output.cited.includes(item.ref));
  if (!output.answerable || output.answer === "" || cited.length === 0) return null;
  return { answer: output.answer, cited };
}
export type AskResult =
  | { ok: true; answered: true; answer: string; cited: Citation[] }
  | { ok: true; answered: false; questionId: string }
  | { ok: false; message: string };
export const NO_REPORT = "No local report yet";

export const answerInputSchema = z.object({
  id: z.uuid(),
  answerSq: z.string().trim().min(2).max(600),
  role: roleSchema,
});
export const answerOutputSchema = z.object({ translation: z.string().trim().min(1).max(1200) });
export const fillOutputSchema = z.object({
  items: z
    .array(z.object({ ref: z.string().max(8), note: z.string().max(600), extra: z.string().max(200) }))
    .max(40),
});
