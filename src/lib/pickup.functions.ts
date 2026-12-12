import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { afterDemoReset, replanQuietly } from "./shared-cars.server";
import { cancelPickupRequest, replyToPickupRequest, withdrawPickupRequest } from "./ladder.server";
import {
  createRequestSchema,
  replySchema,
  resetSchema,
  voiceNoteSchema,
  withdrawSchema,
} from "./pickup";
import {
  createPickupRequest,
  fetchGuesthouses,
  fetchInbox,
  fetchRequest,
  remindHost,
  resetDemoRequests,
  transcribeVoiceNote,
} from "./pickup.server";

export const getGuesthouses = createServerFn({ method: "GET" }).handler(async () =>
  fetchGuesthouses(),
);

export const getPickupRequest = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data }) => fetchRequest(data.id));

export const getInbox = createServerFn({ method: "GET" }).handler(async () => fetchInbox());

export const askHost = createServerFn({ method: "POST" })
  .inputValidator((data) => createRequestSchema.parse(data))
  .handler(async ({ data }) => {
    const result = await createPickupRequest(data);
    // The shared-car plan follows every change to a request.
    await replanQuietly();
    return result;
  });

export const sendHostReply = createServerFn({ method: "POST" })
  .inputValidator((data) => replySchema.parse(data))
  .handler(async ({ data }) => {
    const result = await replyToPickupRequest(data);
    // The shared-car plan follows every change to a request.
    await replanQuietly();
    return result;
  });

export const cancelPickup = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data }) => {
    const result = await cancelPickupRequest(data.id);
    // The shared-car plan follows every change to a request.
    await replanQuietly();
    return result;
  });

export const withdrawPickup = createServerFn({ method: "POST" })
  .inputValidator((data) => withdrawSchema.parse(data))
  .handler(async ({ data }) => {
    const result = await withdrawPickupRequest(data);
    // The shared-car plan follows every change to a request.
    await replanQuietly();
    return result;
  });

export const sendReminder = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.uuid() }).parse(data))
  .handler(async ({ data }) => remindHost(data.id));

export const resetDemo = createServerFn({ method: "POST" })
  .inputValidator((data) => resetSchema.parse(data))
  .handler(async ({ data }) => {
    const result = await resetDemoRequests(data.passcode);
    if (result.ok) await afterDemoReset();
    return result;
  });

export const transcribeVoice = createServerFn({ method: "POST" })
  .inputValidator((data) => {
    if (!(data instanceof FormData)) throw new Error("Expected a voice note upload");
    return {
      ...voiceNoteSchema.parse({ audio: data.get("audio") }),
      context: z.enum(["host", "report"]).catch("host").parse(data.get("context")),
    };
  })
  .handler(async ({ data }) => transcribeVoiceNote(data.audio, data.context));
