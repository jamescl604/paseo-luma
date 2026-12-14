import { Listen, useMusicSource } from "./music";
import { ComposerPill } from "@getpaseo/plugin/client/ui";
import { messages } from "./messages";
import { usePlayback } from "./motion";
import { appearance, paletteColors, period } from "./appearance";
import { decorateComposer } from "./web";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import {
  useAgent,
  type PluginComposerPillItemProps,
  useSettings,
  useTranslation,
} from "@getpaseo/plugin/client";

export function makeLumaItem(openSettings: () => void) {
  return function LumaItem({ agentId, theme }: PluginComposerPillItemProps) {
    const { t } = useTranslation(messages);
    const settings = useSettings(appearance);
    const running = useAgent(agentId, (agent) => agent.status === "running") === true;
    const view = useRef<View>(null);
    const values = settings.status === "ready" ? settings.values : undefined;
    const music = useMusicSource(values);
    const palette = values && paletteColors(values);
    const { glow, mouseInteraction, glowHeight, position, rim, playback, effect, strength, speed } =
      values ?? {};
    const moving = usePlayback(playback, running);
    const composer = useMemo(() => {
      if (
        palette === undefined ||
        glow === undefined ||
        mouseInteraction === undefined ||
        glowHeight === undefined ||
        position === undefined ||
        rim === undefined ||
        playback === undefined ||
        effect === undefined ||
        strength === undefined ||
        speed === undefined
      )
        return;
      return {
        music,
        palette,
        glow,
        mouseInteraction,
        glowHeight,
        position,
        rim,
        playback,
        effect,
        strength,
        speed,
      };
    }, [
      palette,
      glow,
      mouseInteraction,
      glowHeight,
      position,
      rim,
      playback,
      effect,
      strength,
      speed,
    ]);
    const { foreground, surface1 } = theme.colors;
    const decoration = useRef<ReturnType<typeof decorateComposer>>(undefined);
    useEffect(() => {
      if (!composer) return;
      const field = decorateComposer(view.current, composer, { foreground, surface1 });
      decoration.current = field;
      return () => {
        field?.dispose();
        decoration.current = undefined;
      };
    }, [composer, foreground, surface1]);
    useEffect(() => {
      decoration.current?.setMoving(moving);
    }, [composer, moving]);

    const icon = useMemo(
      () =>
        function LumaIcon({ size }: { size: number }) {
          const [progress] = useState(() => new Animated.Value(1));
          useEffect(() => {
            if (!moving || !running || !speed) return;
            progress.setValue(0);
            const sweep = Animated.timing(progress, {
              toValue: 1,
              duration: period(speed) / 7,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: Platform.OS !== "web",
              isInteraction: false,
            });
            sweep.start();
            return () => {
              sweep.stop();
              progress.setValue(1);
            };
          }, [moving, running, speed, progress]);

          const edge = size * 0.68;
          const first = palette ? palette[0] : theme.colors.foregroundMuted;
          const second = palette ? palette[1] : theme.colors.accent;
          const styles = useMemo(
            () =>
              StyleSheet.create({
                frame: {
                  width: size,
                  height: size,
                  alignItems: "center",
                  justifyContent: "center",
                },
                gem: {
                  width: edge,
                  height: edge,
                  transform: [{ rotate: "45deg" }],
                  borderRadius: 2,
                  borderWidth: 1,
                  borderColor: first,
                  overflow: "hidden",
                  opacity: strength !== undefined ? 0.45 + (strength / 100) * 0.55 : 0.6,
                },
                facet: {
                  width: "55%",
                  height: "100%",
                  backgroundColor: second,
                  opacity: running ? 1 : 0.64,
                },
              }),
            [size, edge, first, second, strength, running],
          );
          const sweepStyle = useMemo(
            () => ({
              position: "absolute" as const,
              top: 0,
              bottom: 0,
              width: edge * 0.3,
              backgroundColor: first,
              opacity: progress.interpolate({
                inputRange: [0, 0.3, 0.75, 1],
                outputRange: [0, 1, 0.9, 0],
              }),
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-edge * 0.3, edge],
                  }),
                },
              ],
            }),
            [edge, first, progress],
          );
          return (
            <View pointerEvents="none" style={styles.frame}>
              <View style={styles.gem}>
                <View style={styles.facet} />
                {moving && <Animated.View style={sweepStyle} />}
              </View>
            </View>
          );
        },
      [moving, running, speed, palette, strength, theme],
    );

    // Keep the web anchor mounted independently of the optional shortcut.
    return (
      <>
        {Platform.OS === "web" && (
          <View ref={view} collapsable={false} pointerEvents="none" style={anchorStyle} />
        )}
        {Platform.OS === "web" && moving && values?.reactive && (glow || rim) && (
          <Listen source={music} />
        )}
        {values?.showPill && (
          <ComposerPill icon={icon} label="Luma" title={t("buttonTitle")} onPress={openSettings} />
        )}
      </>
    );
  };
}

const anchorStyle = { position: "absolute", width: 0, height: 0 } as const;
