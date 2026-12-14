import type { PluginText } from "@getpaseo/plugin";
import { messages } from "./messages";
import { usePlayback } from "./motion";
import { appearance, intensity, palettes, period } from "./appearance";
import { decorateComposer } from "./web";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import {
  useAgent,
  type PluginButton,
  useSettings,
  type PluginButtonIconProps,
} from "@getpaseo/plugin/client";

export function makeLumaButton(
  agentId: string,
  openSettings: () => void,
): PluginButton<PluginText> {
  function LumaIcon({ size, theme }: PluginButtonIconProps) {
    const settings = useSettings(appearance);
    const running = useAgent(agentId, (agent) => agent.status === "running") === true;
    const view = useRef<View>(null);
    const [progress] = useState(() => new Animated.Value(1));
    const values = settings.status === "ready" ? settings.values : undefined;
    const { palette, glow, rim, playback, effect, strength, speed } = values ?? {};
    const moving = usePlayback(playback, running);
    const composer = useMemo(() => {
      if (
        palette === undefined ||
        glow === undefined ||
        rim === undefined ||
        playback === undefined ||
        effect === undefined ||
        strength === undefined ||
        speed === undefined
      )
        return;
      return { palette, glow, rim, playback, effect, strength, speed };
    }, [palette, glow, rim, playback, effect, strength, speed]);
    const { foreground, surface0 } = theme.colors;
    const decoration = useRef<ReturnType<typeof decorateComposer>>(undefined);
    useEffect(() => {
      if (!composer) return;
      const field = decorateComposer(view.current, composer, { foreground, surface0 });
      decoration.current = field;
      return () => {
        field?.dispose();
        decoration.current = undefined;
      };
    }, [composer, foreground, surface0]);
    useEffect(() => {
      decoration.current?.setMoving(moving);
    }, [composer, moving]);

    useEffect(() => {
      if (!moving || !running || !speed) return;
      progress.setValue(0);
      const sweep = Animated.timing(progress, {
        toValue: 1,
        duration: period[speed] / 7,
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
    const first = palette ? palettes[palette][0] : theme.colors.foregroundMuted;
    const second = palette ? palettes[palette][1] : theme.colors.accent;
    const styles = useMemo(
      () =>
        StyleSheet.create({
          frame: { width: size, height: size, alignItems: "center", justifyContent: "center" },
          gem: {
            width: edge,
            height: edge,
            transform: [{ rotate: "45deg" }],
            borderRadius: 2,
            borderWidth: 1,
            borderColor: first,
            overflow: "hidden",
            opacity: strength ? 0.45 + intensity[strength] * 0.55 : 0.6,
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
      <View ref={view} collapsable={false} pointerEvents="none" style={styles.frame}>
        <View style={styles.gem}>
          <View style={styles.facet} />
          {moving && <Animated.View style={sweepStyle} />}
        </View>
      </View>
    );
  }
  return {
    label: "Luma",
    title: messages.message("buttonTitle"),
    icon: LumaIcon,
    behavior: { kind: "action", onPress: openSettings },
  };
}
