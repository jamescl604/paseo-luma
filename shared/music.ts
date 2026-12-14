import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";
export const meter = defineSubscription({
  name: "luma-levels",
  input: z.object({}),
  event: z.object({
    level: z.number(),
    bass: z.number(),
    beat: z.number(),
    bands: z.array(z.number().min(0).max(1)).length(6),
    high: z.number(),
    error: z.boolean(),
  }),
});
