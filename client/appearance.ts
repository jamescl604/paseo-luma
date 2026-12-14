import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const effectIds = [
  "firefly",
  "blend",
  "breathe",
  "wave",
  "curtain",
  "nebula",
  "silk",
  "northern",
  "ocean",
  "embers",
  "plasma",
  "bokeh",
  "beams",
  "smoke",
  "fluid",
  "snow",
  "cipher",
  "equalizer",
  "flames",
] as const;
export const paletteIds = ["aurora", "dusk", "lagoon", "glacier", "gilded", "orchid"] as const;
const legacyStrength = { soft: 42, medium: 68, bright: 92 };
const customKey = z.templateLiteral(["custom:", z.string().min(1).max(48)]);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const savedGradient = z.object({
  name: z.string().trim().min(1).max(48),
  colors: z.tuple([hex, hex, hex]),
});
export type SavedGradient = z.output<typeof savedGradient>;
export function gradientKey(name: string): `custom:${string}` {
  return `custom:${name}`;
}

export const reactionIds = ["flow", "ripple", "prism", "bounce"] as const;
export const playbackIds = ["system", "on", "running", "off"] as const;
const legacyHeights = { compact: 25, low: 50, standard: 100, tall: 150 } as const;
const oldSpeed = { slow: 33, normal: 51, fast: 100 } as const;
const effectStyle = z.enum(effectIds);
export const migrationError = "Unsupported Luma appearance settings version";

export const gradientIds = ["linked", "neon", "amber", "grove", "moon"] as const;

export const appearance = defineSettings({
  id: "appearance",
  scope: "device",
  version: 12,
  migrate(values, fromVersion) {
    if (fromVersion === 11) return values;
    // Convert preset speeds before the older schema migrations run.
    if (fromVersion >= 1 && fromVersion <= 10) {
      const { speed, equalizerPosition, ...rest } = z
        .object({
          speed: z.enum(["slow", "normal", "fast"]).default("normal"),
          equalizerPosition: z.number().default(0),
          effect: z.string().optional(),
        })
        .passthrough()
        .parse(values);
      values = {
        ...rest,
        speed: oldSpeed[speed],
        position: rest.effect === "equalizer" ? Math.min(150, 100 - equalizerPosition) : 100,
      };
    }
    if (fromVersion === 10 || fromVersion === 9 || fromVersion === 8 || fromVersion === 7)
      return values;
    if (fromVersion >= 1 && fromVersion <= 6) {
      const old = z
        .object({ strength: z.enum(["soft", "medium", "bright"]).default("bright") })
        .passthrough()
        .parse(values);
      values = { ...old, strength: legacyStrength[old.strength] };
    }
    if (fromVersion === 6) return values;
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
    reaction: z.enum(reactionIds).default("flow"),
    reactive: z.boolean().default(false),
    sensitivity: z.number().min(0).max(100).default(55),
    bassLift: z.number().min(0).max(100).default(45),
    pulse: z.number().min(0).max(100).default(40),
    motion: z.number().min(0).max(100).default(40),
    smoothing: z.number().min(0).max(100).default(55),
    savedGradients: z.array(savedGradient).default([]),
    palette: z.union([z.enum(paletteIds), customKey]).default("lagoon"),
    workspaceGradient: z.union([z.enum(gradientIds), customKey]).default("linked"),
    draftBackground: z.boolean().default(true),
    showPill: z.boolean().default(false),
    position: z.number().int().min(0).max(150).default(100),
    glowHeight: z.number().int().min(0).max(150).default(100),
    mouseInteraction: z.boolean().default(true),
    glow: z.boolean().default(true),
    rim: z.boolean().default(true),
    playback: z.enum(playbackIds).default("on"),
    effect: effectStyle.default("curtain"),
    strength: z.number().int().min(0).max(100).default(92),
    speed: z.number().int().min(1).max(100).default(oldSpeed.normal),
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
export type ComposerAppearance = Pick<
  Appearance,
  | "glow"
  | "mouseInteraction"
  | "position"
  | "glowHeight"
  | "rim"
  | "playback"
  | "effect"
  | "strength"
  | "speed"
> & { palette: readonly string[]; demo?: boolean; music: MusicSource };
export type MusicSource = {
  current: {
    level: number;
    bass: number;
    beat: number;
    high: number;
    bands?: number[];
    stamp: number;
    settings?: Appearance;
  };
};

const workspaceColors = {
  neon: ["#45b8f6", "#8454ea", "#e971d4"],
  amber: ["#ffc067", "#e06e3b", "#a03c59"],
  grove: ["#5aa484", "#9ac990", "#d3db9a"],
  moon: ["#465da8", "#899bcf", "#c4d3ea"],
} as const;
export function isCustom(key: string): key is `custom:${string}` {
  return key.startsWith("custom:");
}
function savedColors(key: string, values: Appearance) {
  return values.savedGradients.find((g) => gradientKey(g.name) === key)?.colors ?? palettes.lagoon;
}
export function paletteColors(values: Appearance) {
  return isCustom(values.palette) ? savedColors(values.palette, values) : palettes[values.palette];
}
export function gradientColors(gradient: Appearance["workspaceGradient"], values: Appearance) {
  if (isCustom(gradient)) return savedColors(gradient, values);
  return gradient === "linked" ? paletteColors(values) : workspaceColors[gradient];
}
export function savedOptions(values: Appearance) {
  return values.savedGradients.map(({ name, colors }) => ({
    value: gradientKey(name),
    label: name,
    colors,
  }));
}

// Interpolate frequency so each saved preset keeps its exact original timing.
export function period(speed: number) {
  if (speed <= 33) return (11000 * 33) / speed;
  const [start, end, lo, hi] = speed <= 51 ? [33, 51, 11000, 7000] : [51, 100, 7000, 3600];
  const fraction = (speed - start) / (end - start);
  return 1 / ((1 - fraction) / lo + fraction / hi);
}
