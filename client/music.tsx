import { useRef, useEffect, useState } from "react";
import { useSubscription, useTranslation } from "@getpaseo/plugin/client";
import { Text, View } from "react-native";
import { meter } from "../shared/music";
import type { Appearance, MusicSource } from "./appearance";
import { messages } from "./messages";

export function useMusicSource(settings?: Appearance) {
  const source = useRef<MusicSource["current"]>({ level: 0, bass: 0, high: 0, beat: 0, stamp: 0 });
  source.current.settings = settings;
  return source;
}
export function Listen({
  source,
  ink,
  accent,
}: {
  source: MusicSource;
  ink?: string;
  accent?: string;
}) {
  const { t } = useTranslation(messages);
  const [level, set] = useState(-1);
  const subscription = useSubscription(meter, {}, (data) => {
    Object.assign(source.current, data, { stamp: Date.now() });
    if (ink) set(data.error ? -2 : Math.round(Math.max(data.level, data.beat) * 100));
  });
  useEffect(
    () => () => {
      source.current.stamp = 0;
    },
    [source],
  );
  if (!ink) return null;
  const bad = level === -2 || subscription.status === "error" || subscription.status === "closed";
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: ink, fontSize: 13 }}>
        {t(bad ? "audioFailed" : level < 0 ? "connecting" : level === 0 ? "quiet" : "listening")}
        {!bad && level > 0 ? "  " + level + "%" : ""}
      </Text>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("levelMeter") + " " + (bad ? 0 : Math.max(0, level)) + "%"}
        style={{ height: 5, borderRadius: 3, backgroundColor: ink + "24", overflow: "hidden" }}
      >
        <View
          style={{ height: 5, backgroundColor: accent, width: `${bad ? 0 : Math.max(0, level)}%` }}
        />
      </View>
    </View>
  );
}
