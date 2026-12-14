import { useEffect, useRef } from "react";
import { View, StyleSheet } from "react-native";
import { type PluginHostProps, useComposer, useSettings } from "@getpaseo/plugin/client";
import { appearance, gradientColors, paletteColors } from "./appearance";
import { usePlayback } from "./motion";
import { decorateDraft } from "./web";

const styles = StyleSheet.create({ anchor: { width: 0, height: 0, position: "absolute" } });
export function DraftBackground({ theme }: PluginHostProps) {
  const { context } = useComposer();
  return context === "draft" ? (
    <FieldAnchor foreground={theme.colors.foreground} context="draft" />
  ) : null;
}

export function NewWorkspaceBackground({ theme }: PluginHostProps) {
  return <FieldAnchor foreground={theme.colors.foreground} context="new-workspace" />;
}

function FieldAnchor({
  context,
  foreground,
}: {
  foreground: string;
  context: "draft" | "new-workspace";
}) {
  const settings = useSettings(appearance);
  const ref = useRef<View>(null);
  const values = settings.status === "ready" ? settings.values : undefined;
  const enabled = values?.draftBackground;
  const curtain = values?.effect === "curtain";
  const palette = values && paletteColors(values);
  const { strength, speed, playback } = values ?? {};
  const lamps =
    values &&
    gradientColors(context === "new-workspace" ? values.workspaceGradient : "linked", values);
  const moving = usePlayback(context === "new-workspace" ? "on" : playback);
  useEffect(() => {
    if (enabled && palette && lamps && strength !== undefined && speed)
      return decorateDraft(
        ref.current,
        context,
        palette,
        lamps,
        strength,
        speed,
        moving,
        curtain,
        foreground,
      );
  }, [enabled, context, palette, lamps, strength, speed, moving, curtain, foreground]);
  return enabled ? (
    <View ref={ref} collapsable={false} pointerEvents="none" style={styles.anchor} />
  ) : null;
}
