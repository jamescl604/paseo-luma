import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const effectIds = ["firefly", "blend", "breathe", "wave", "curtain"] as const;
export const paletteIds = ["aurora", "dusk", "lagoon", "glacier", "gilded", "orchid"] as const;
export const strengthIds = ["soft", "medium", "bright"] as const;
export const playbackIds = ["system", "on", "running", "off"] as const;
const legacyHeights = { compact: 25, low: 50, standard: 100, tall: 150 } as const;
export const speedIds = ["slow", "normal", "fast"] as const;
const effectStyle = z.enum(effectIds);
export const migrationError = "Unsupported Luma appearance settings version";

export const gradientIds = ["linked", "neon", "amber", "grove", "moon"] as const;

export const appearance = defineSettings({
  id: "appearance",
  scope: "device",
  version: 6,
  migrate(values, fromVersion) {
    if (fromVersion === 5) {
      const old = z
        .object({ glowHeight: z.enum(["compact", "low", "standard", "tall"]).default("standard") })
        .passthrough()
        .parse(values);
      return { ...old, glowHeight: legacyHeights[old.glowHeight] };
    }
    if (fromVersion === 4 || fromVersion === 3) return values;
    if (fromVersion !== 1 && fromVersion !== 2) throw new Error(migrationError);
    // Both older versions had one retired default style. Keep the other named styles.
    const migrated = z
      .object({
        effect: z.string().pipe(effectStyle.catch("firefly")).default("firefly"),
      })
      .passthrough()
      .parse(values);
    if (fromVersion === 2) return migrated;
    const { motion, ...rest } = z
      .object({ motion: z.boolean().default(true) })
      .passthrough()
      .parse(migrated);
    return { ...rest, playback: motion ? "system" : "off" };
  },
  // Captured from paseo-luma appearance v4 on 2026-12-13 for the personal fork.
  schema: z.object({
    palette: z.enum(paletteIds).default("lagoon"),
    workspaceGradient: z.enum(gradientIds).default("linked"),
    draftBackground: z.boolean().default(true),
    showPill: z.boolean().default(false),
    glowHeight: z.number().int().min(0).max(150).default(100),
    glow: z.boolean().default(true),
    rim: z.boolean().default(true),
    playback: z.enum(playbackIds).default("on"),
    effect: effectStyle.default("curtain"),
    strength: z.enum(strengthIds).default("bright"),
    speed: z.enum(speedIds).default("normal"),
  }),
});
export type Appearance = z.output<typeof appearance.schema>;

export const palettes = {
  aurora: ["#37cfc1", "#8783f6", "#e986b3"],
  dusk: ["#faab70", "#ee789f", "#967bdb"],
  lagoon: ["#48c6a0", "#50afea", "#7295ea"],
  glacier: ["#4875d8", "#85c9ef", "#c5e9ee"],
  gilded: ["#af6a3c", "#e5ad51", "#e9d58d"],
  orchid: ["#8857c6", "#c777ce", "#edafc9"],
} as const;
export type ComposerAppearance = Omit<
  Appearance,
  "draftBackground" | "workspaceGradient" | "showPill"
>;

const workspaceColors = {
  neon: ["#45b8f6", "#8454ea", "#e971d4"],
  amber: ["#ffc067", "#e06e3b", "#a03c59"],
  grove: ["#5aa484", "#9ac990", "#d3db9a"],
  moon: ["#465da8", "#899bcf", "#c4d3ea"],
} as const;
export function gradientColors(
  gradient: Appearance["workspaceGradient"],
  palette: Appearance["palette"],
) {
  return gradient === "linked" ? palettes[palette] : workspaceColors[gradient];
}

export const intensity = { soft: 0.42, medium: 0.68, bright: 0.92 } as const;
export const period = { slow: 11000, normal: 7000, fast: 3600 } as const;
