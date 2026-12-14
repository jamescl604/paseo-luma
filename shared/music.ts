import { defineSubscription } from "@getpaseo/plugin";
import { z } from "zod";
export const meter = defineSubscription({
  name: "luma-levels",
  input: z.object({}),
  event: z.object({
    level: z.number(),
    bass: z.number(),
    beat: z.number(),
    high: z.number(),
    error: z.boolean(),
  }),
});
