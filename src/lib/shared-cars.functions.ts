import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { claimInputSchema } from "./shared-cars";
import {
  claimSharedCar,
  fetchSharedPlan,
  loadDemoBus,
  releaseSharedCar,
} from "./shared-cars.server";

export const getSharedPlan = createServerFn({ method: "GET" }).handler(async () =>
  fetchSharedPlan(),
);

export const claimCar = createServerFn({ method: "POST" })
  .inputValidator((data) => claimInputSchema.parse(data))
  .handler(async ({ data }) => claimSharedCar(data));

export const releaseCar = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ carId: z.uuid() }).parse(data))
  .handler(async ({ data }) => releaseSharedCar(data.carId));

export const startDemoBus = createServerFn({ method: "POST" }).handler(async () => loadDemoBus());
