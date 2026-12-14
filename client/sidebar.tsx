import { Pressable, ScrollView, Text, View } from "react-native";
import {
  useSettings,
  useTranslation,
  type PluginSidebarItemProps,
  type PluginPopoverProps,
} from "@getpaseo/plugin/client";
import { SidebarRow, Icon } from "@getpaseo/plugin/client/ui";
import { appearance, effectIds, paletteColors, type Appearance } from "./appearance";
import { messages } from "./messages";
import { usePlayback } from "./motion";

const icons: Record<Appearance["effect"], string> = {
  firefly: "Sparkles",
  blend: "Blend",
  breathe: "Wind",
  wave: "Waves",
  curtain: "ChartNoAxesColumn",
  nebula: "Orbit",
  silk: "Ribbon",
  northern: "MountainSnow",
  ocean: "Waves",
  embers: "Flame",
  plasma: "Zap",
  bokeh: "Bubbles",
  beams: "Sun",
  smoke: "Cloud",
  fluid: "Droplets",
  snow: "Snowflake",
  cipher: "Binary",
  equalizer: "AudioLines",
  flames: "FlameKindling",
};

export function makeSidebarItem(openSettings: () => void) {
  function Quick({ theme: { colors: c }, host, close }: PluginPopoverProps) {
    const state = useSettings(appearance);
    const { t } = useTranslation(messages);
    const moving = usePlayback(state.status === "ready" ? state.values.playback : undefined);
    const muted = { color: c.foregroundMuted, fontSize: 12, lineHeight: 16 };
    const row = { flexDirection: "row", alignItems: "center", gap: 8 } as const;
    const footer = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("allSettings")}
        onPress={() => {
          close();
          openSettings();
        }}
        style={({ pressed }) => ({
          ...row,
          paddingHorizontal: 6,
          paddingVertical: 9,
          opacity: pressed ? 0.6 : 1,
          borderTopWidth: 1,
          borderColor: c.border,
        })}
      >
        <Icon name="SlidersHorizontal" size={15} color={c.foregroundMuted} />
        <Text style={{ color: c.foreground, fontSize: 13, flex: 1 }}>{t("allSettings")}</Text>
        <Icon name="ChevronRight" size={14} color={c.foregroundMuted} />
      </Pressable>
    );
    if (state.status !== "ready")
      return (
        <View style={{ padding: 12, gap: 10 }}>
          <Text style={muted}>{t(state.status === "loading" ? "loading" : "loadFailed")}</Text>
          {footer}
        </View>
      );
    const { values: v, saving } = state;
    function update(change: Partial<Pick<Appearance, "effect" | "reactive">>) {
      if (state.status === "ready" && !state.saving)
        void state.save({ ...state.values, ...change }, state.revision);
    }
    const choices = effectIds.filter((id) => id !== v.effect);
    return (
      <View
        style={{
          width: 344,
          maxWidth: "100%",
          padding: 12,
          paddingBottom: 4,
          gap: 9,
          flexShrink: 1,
        }}
      >
        <View style={{ ...row, paddingHorizontal: 4 }}>
          <Text style={{ fontWeight: "600", color: c.foreground, fontSize: 14, flex: 1 }}>
            Luma
          </Text>
          <View style={{ flexDirection: "row", gap: 3 }}>
            {paletteColors(v).map((color, i) => (
              <View
                key={i}
                style={{ backgroundColor: color, height: 10, width: 10, borderRadius: 5 }}
              />
            ))}
          </View>
        </View>
        <ScrollView
          style={{ maxHeight: 370, flexShrink: 1 }}
          contentContainerStyle={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}
        >
          {([...effectIds, "shuffle"] as const).map((id) => {
            const selected = id === v.effect;
            const label = id === "shuffle" ? t("shuffle") : t(`effect.${id}`);
            const ink = selected ? c.accentForeground : c.foreground;
            return (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected, disabled: saving }}
                disabled={saving}
                onPress={() => {
                  if (!selected)
                    update({
                      effect:
                        id === "shuffle" ? choices[Math.floor(Math.random() * choices.length)] : id,
                    });
                }}
                style={({ pressed }) => ({
                  ...row,
                  width: "48%",
                  flexGrow: 1,
                  minHeight: 32,
                  borderRadius: 7,
                  paddingHorizontal: 8,
                  paddingVertical: 5,
                  backgroundColor: selected ? c.accent : pressed ? c.border : c.surface2,
                })}
              >
                <Icon
                  name={selected ? "Check" : id === "shuffle" ? "Shuffle" : icons[id]}
                  size={14}
                  color={selected ? ink : c.foregroundMuted}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color: ink,
                    flexShrink: 1,
                    fontWeight: selected ? "600" : "400",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={t("reactive")}
          accessibilityState={{ checked: v.reactive, disabled: saving }}
          disabled={saving}
          onPress={() => update({ reactive: !v.reactive })}
          style={{ ...row, paddingHorizontal: 4, paddingVertical: 3 }}
        >
          <Icon name="AudioLines" size={17} color={v.reactive ? c.accent : c.foregroundMuted} />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontSize: 13, fontWeight: "500", color: c.foreground }}>
              {t("reactive")}
            </Text>
            <Text style={muted}>
              {!v.reactive
                ? t("quickMusic", { host: host.label })
                : v.playback === "running"
                  ? t("musicRunning")
                  : !moving
                    ? t("musicPaused")
                    : t("quickMusic", { host: host.label })}
            </Text>
          </View>
          <View
            style={{
              width: 34,
              borderRadius: 11,
              padding: 3,
              backgroundColor: v.reactive ? c.accent : c.border,
              alignItems: v.reactive ? "flex-end" : "flex-start",
            }}
          >
            <View
              style={{
                width: 14,
                height: 14,
                borderRadius: 7,
                backgroundColor: v.reactive ? c.accentForeground : c.foreground,
              }}
            />
          </View>
        </Pressable>
        {state.saveError && (
          <Text style={{ ...muted, color: c.statusDanger }}>{t("saveFailed")}</Text>
        )}
        {footer}
      </View>
    );
  }
  return function LumaSidebar({ openPopover }: PluginSidebarItemProps) {
    return <SidebarRow icon="Eclipse" onPress={() => openPopover(Quick)} />;
  };
}
