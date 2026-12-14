import { Listen, useMusicSource } from "./music";
import type { MusicSource } from "./appearance";
import { usePlayback } from "./motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation, useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  TextInput,
  SettingsAction,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  SettingsSelect,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import {
  appearance,
  gradientColors,
  gradientIds,
  effectIds,
  reactionIds,
  paletteIds,
  playbackIds,
  speedIds,
  savedOptions,
  gradientKey,
  isCustom,
  paletteColors,
  type SavedGradient,
  migrationError,
  palettes,
  type Appearance,
} from "./appearance";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import {
  decoratePreview,
  mountDraftField,
  mountSlider,
  mountColorPicker,
  chooseImage,
} from "./web";

import { messages } from "./messages";

type Theme = PluginSurfaceProps["theme"];

type PanelStyles = ReturnType<typeof createStyles>;

function PercentSlider({
  label,
  accent,
  min = 0,
  max,
  value,
  disabled,
  preview,
  onChange,
  styles,
}: {
  label: string;
  accent: string;
  min?: number;
  max: number;
  value: number;
  disabled: boolean;
  preview?: (n: number) => void;
  onChange: (n: number) => void;
  styles: PanelStyles;
}) {
  const host = useRef<View>(null);
  const slider = useRef<ReturnType<typeof mountSlider>>(undefined);
  const [percent, setPercent] = useState(value);
  const callbacks = useRef({ preview, onChange });
  callbacks.current = { preview, onChange };
  useEffect(() => {
    const control = mountSlider(
      host.current,
      label,
      accent,
      min,
      max,
      (n) => {
        setPercent(n);
        callbacks.current.preview?.(n);
      },
      (n) => callbacks.current.onChange(n),
    );
    slider.current = control;
    return () => control?.dispose();
  }, [label, accent, min, max]);
  useEffect(() => {
    if (!disabled) {
      setPercent(value);
      callbacks.current.preview?.(value);
    }
    slider.current?.update(value, disabled);
  }, [value, disabled, label, accent, min, max]);
  return (
    <View style={{ gap: 4, opacity: disabled ? 0.6 : 1 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={styles.effectName}>{label}</Text>
        <Text style={styles.effectName}>{percent}%</Text>
      </View>
      <View ref={host} collapsable={false} style={{ height: 32 }} />
    </View>
  );
}

function ColorStop({
  hex,
  label,
  theme,
  onChange,
}: {
  hex: string;
  label: string;
  theme: Theme;
  onChange: (v: string) => void;
}) {
  const host = useRef<View>(null);
  const picker = useRef<ReturnType<typeof mountColorPicker>>(undefined);
  const callback = useRef(onChange);
  callback.current = onChange;
  useEffect(() => {
    const control = mountColorPicker(host.current, label, (v) => callback.current(v));
    picker.current = control;
    return () => control?.dispose();
  }, [label]);
  useEffect(() => {
    if (validHex(hex)) picker.current?.update(hex);
  }, [hex, label]);
  return (
    <View style={{ flex: 1, minWidth: 82, gap: 4 }}>
      <View ref={host} collapsable={false} style={{ height: 36 }} />
      <TextInput
        accessibilityLabel={label + " HEX"}
        value={hex}
        maxLength={7}
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={(text) => onChange(text && !text.startsWith("#") ? "#" + text : text)}
        style={{
          textAlign: "center",
          fontSize: 13,
          padding: 6,
          borderRadius: 6,
          borderWidth: 1,
          borderColor: validHex(hex) ? theme.colors.border : theme.colors.statusDanger,
          color: theme.colors.foreground,
        }}
      />
    </View>
  );
}
const validHex = (s: string) => /^#[0-9a-f]{6}$/i.test(s);

function GradientEditor({
  values,
  theme,
  styles,
  disabled,
  save,
}: {
  values: Appearance;
  theme: Theme;
  styles: PanelStyles;
  disabled: boolean;
  save: (next: Appearance) => Promise<boolean>;
}) {
  const { t } = useTranslation(messages);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [colors, setColors] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const host = useRef<View>(null);
  const request = useRef(0);
  function open(selected: string | null) {
    request.current++;
    setEditing(selected);
    setConfirm(false);
    setFailed(false);
    setName(selected ?? "");
    setColors([...paletteColors(values)]);
  }
  const trimmed = name.trim();
  const duplicate = values.savedGradients.some(
    (g) => g.name !== editing && g.name.toLowerCase() === trimmed.toLowerCase(),
  );
  const valid = colors.every(validHex);
  const allowed = !!trimmed && !duplicate && valid && !disabled;
  async function apply(remove = false) {
    if (disabled || (!remove && !allowed)) return;
    const old = gradientKey(editing ?? "");
    const replacement = { name: trimmed, colors: colors as SavedGradient["colors"] };
    const savedGradients = values.savedGradients.filter((g) => g.name !== editing);
    if (!remove) savedGradients.push(replacement);
    const next: Appearance = {
      ...values,
      savedGradients,
      palette: remove ? (values.palette === old ? "lagoon" : values.palette) : gradientKey(trimmed),
    };
    if (values.workspaceGradient === old)
      next.workspaceGradient = remove ? "linked" : gradientKey(trimmed);
    if (await save(next)) open(null);
  }
  function button(label: string, action: () => void, blocked = false, primary = false) {
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled || blocked}
        onPress={action}
        style={{
          paddingHorizontal: 12,
          paddingVertical: 9,
          borderRadius: 8,
          backgroundColor: primary ? theme.colors.accent : theme.colors.surface2,
          opacity: disabled || blocked ? 0.5 : 1,
        }}
      >
        <Text
          style={{
            fontSize: 13,
            color: primary ? theme.colors.accentForeground : theme.colors.foreground,
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
  const strip = {
    height: 32,
    borderRadius: 8,
    backgroundImage:
      "linear-gradient(105deg, " +
      colors.map((c) => (validHex(c) ? c : theme.colors.surface2)).join(", ") +
      ")",
  };
  if (editing === null)
    return (
      <View style={styles.gradients}>
        {button(t("newGradient"), () => open(""))}
        {isCustom(values.palette) && button(t("editGradient"), () => open(values.palette.slice(7)))}
      </View>
    );
  return (
    <View
      ref={host}
      collapsable={false}
      style={{ gap: 12, padding: 14, borderRadius: 12, backgroundColor: theme.colors.surface1 }}
    >
      <Text style={styles.effectName}>{editing ? t("editGradient") : t("newGradient")}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        maxLength={48}
        placeholder={t("gradientName")}
        accessibilityLabel={t("gradientName")}
        placeholderTextColor={theme.colors.foregroundMuted}
        style={{
          color: theme.colors.foreground,
          padding: 10,
          borderWidth: 1,
          borderColor: theme.colors.border,
          borderRadius: 8,
        }}
      />
      <View style={strip} />
      <View style={styles.gradients}>
        {colors.map((hex, i) => (
          <ColorStop
            key={i}
            hex={hex}
            label={t("stop") + " " + (i + 1)}
            theme={theme}
            onChange={(v) => {
              request.current++;
              setColors((prev) => prev.map((c, j) => (i === j ? v : c)));
            }}
          />
        ))}
      </View>
      <View style={styles.gradients}>
        {button(t("fromImage"), () => {
          const id = ++request.current;
          chooseImage(host.current, (result) => {
            if (request.current !== id) return;
            setFailed(!result);
            if (result) setColors(result);
          });
        })}
        {button(t("reverse"), () => {
          request.current++;
          setColors([...colors].reverse());
        })}
      </View>
      <Text style={styles.caption}>
        {failed
          ? t("imageFailed")
          : duplicate
            ? t("duplicate")
            : !valid
              ? t("invalidHex")
              : t("imageHint")}
      </Text>
      <View style={styles.gradients}>
        {button(t("saveGradient"), () => void apply(), !allowed, true)}
        {button(t("cancel"), () => open(null))}
        {!!editing &&
          button(confirm ? t("confirmDelete") : t("deleteGradient"), () =>
            confirm ? void apply(true) : setConfirm(true),
          )}
      </View>
    </View>
  );
}

function ComposerPreview({
  styles,
  values,
  moving,
  disabled,
  accent,
  music,
  demo,
  onPosition,
  onIntensity,
  onChange,
}: {
  styles: PanelStyles;
  values: Appearance;
  moving: boolean;
  disabled: boolean;
  accent: string;
  music: MusicSource;
  demo: boolean;
  onPosition: (value: number) => void;
  onIntensity: (value: number) => void;
  onChange: (height: number) => void;
}) {
  const { t } = useTranslation(messages);
  const root = useRef<View>(null);
  const card = useRef<View>(null);
  const {
    effect: effectId,
    speed,
    strength,
    glow,
    glowHeight,
    equalizerPosition,
    rim,
    playback,
  } = values;
  const paletteId = paletteColors(values);
  const preview = useRef<ReturnType<typeof decoratePreview>>(undefined);
  useEffect(() => {
    const field = decoratePreview(
      root.current,
      card.current,
      {
        music,
        demo,
        palette: paletteId,
        effect: effectId,
        speed,
        strength,
        glow,
        glowHeight,
        equalizerPosition,
        rim,
        playback,
      },
      moving,
    );
    preview.current = field;
    return () => field?.dispose();
  }, [
    music,
    demo,
    paletteId,
    effectId,
    speed,
    strength,
    glow,
    glowHeight,
    equalizerPosition,
    rim,
    playback,
    moving,
  ]);
  const effect = t(`effect.${values.effect}`);
  const palette = isCustom(values.palette)
    ? values.palette.slice(7)
    : t(`palette.${values.palette}`);
  const swatches = useMemo(
    () =>
      paletteId.map((color) => ({
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: color,
      })),
    [paletteId],
  );
  return (
    <>
      <View
        testID="luma-preview"
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("previewLabel", { effect, palette })}
        style={styles.preview}
      >
        <Text style={styles.caption}>{t("preview")}</Text>
        <View ref={root} style={styles.previewRoot}>
          <View ref={card} style={styles.previewCard}>
            <View style={styles.previewTitle}>
              <Text style={styles.effectName}>{effect}</Text>
              <Text style={styles.caption}>{palette}</Text>
            </View>
            <View style={styles.swatches}>
              {swatches.map((swatch, i) => (
                <View key={i} style={swatch} />
              ))}
            </View>
          </View>
        </View>
      </View>
      <PercentSlider
        label={t("glowHeightLabel")}
        accent={accent}
        max={150}
        value={glowHeight}
        disabled={disabled || !glow}
        preview={(v) => preview.current?.setHeight(v)}
        onChange={onChange}
        styles={styles}
      />
      {effectId === "equalizer" && (
        <View style={{ gap: 2 }}>
          <PercentSlider
            label={t("equalizerPosition")}
            accent={accent}
            min={-100}
            max={100}
            value={equalizerPosition}
            disabled={disabled || !glow}
            preview={(v) => preview.current?.setPosition(v)}
            onChange={onPosition}
            styles={styles}
          />
          <Text style={styles.caption}>{t("positionHint")}</Text>
        </View>
      )}
      <PercentSlider
        label={t("strengthLabel")}
        accent={accent}
        max={100}
        value={strength}
        disabled={disabled}
        preview={(v) => preview.current?.setIntensity(v)}
        onChange={onIntensity}
        styles={styles}
      />
    </>
  );
}

function SpeedControl({
  styles,
  value,
  disabled,
  onChange,
}: {
  styles: PanelStyles;
  value: Appearance["speed"];
  disabled: boolean;
  onChange: (speed: Appearance["speed"]) => void;
}) {
  const { t } = useTranslation(messages);
  const buttons = useMemo(
    () =>
      speedIds.map((id) => {
        const selected = value === id;
        return {
          label: t(`speed.${id}`),
          value: id,
          state: { selected, disabled },
          press: () => onChange(id),
          style: ({ pressed }: { pressed: boolean }) => [
            styles.segment,
            selected && styles.selected,
            (pressed || disabled) && styles.dimmed,
          ],
          labelStyle: selected ? styles.selectedLabel : styles.segmentLabel,
        };
      }),
    [value, disabled, onChange, styles, t],
  );
  return (
    <View style={styles.speedTrack}>
      {buttons.map((button) => (
        <Pressable
          key={button.value}
          accessibilityRole="button"
          accessibilityLabel={t("speedLabel", { speed: button.label })}
          accessibilityState={button.state}
          disabled={disabled}
          onPress={button.press}
          style={button.style}
        >
          <Text style={button.labelStyle}>{button.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function WorkspacePreview({
  styles,
  values,
  foreground,
}: {
  styles: PanelStyles;
  values: Appearance;
  foreground: string;
}) {
  const { t } = useTranslation(messages);
  const ref = useRef<View>(null);
  const field = useRef<ReturnType<typeof mountDraftField>>(undefined);
  const [available, setAvailable] = useState(true);
  const palette = paletteColors(values);
  const { draftBackground, workspaceGradient, strength, speed } = values;
  const curtain = values.effect === "curtain";
  useEffect(() => {
    if (!draftBackground) return;
    const renderer = mountDraftField(ref.current, "preview", foreground, setAvailable);
    field.current = renderer;
    return () => {
      renderer?.dispose();
      field.current = undefined;
    };
  }, [draftBackground, foreground]);
  useEffect(() => {
    field.current?.update(
      palette,
      gradientColors(workspaceGradient, values),
      strength,
      speed,
      true,
      curtain,
    );
  }, [
    values.savedGradients,
    draftBackground,
    foreground,
    palette,
    workspaceGradient,
    strength,
    speed,
    curtain,
  ]);
  return (
    <View
      ref={ref}
      collapsable={false}
      testID="luma-workspace-preview"
      accessibilityRole="image"
      accessibilityLabel={t("workspacePreview")}
      style={styles.workspacePreview}
    >
      <Text pointerEvents="none" style={styles.caption}>
        {t("workspacePreview")}
      </Text>
      {(!draftBackground || !available) && (
        <Text pointerEvents="none" style={styles.previewStatus}>
          {t(draftBackground ? "webglUnavailable" : "workspaceOff")}
        </Text>
      )}
    </View>
  );
}

interface ColorOption<Id extends string> {
  value: Id;
  label: string;
  colors: readonly string[];
}
function ColorCards<Id extends string>({
  styles,
  options,
  value,
  disabled,
  onChange,
}: {
  styles: PanelStyles;
  options: readonly ColorOption<Id>[];
  value: Id;
  disabled: boolean;
  onChange: (id: Id) => void;
}) {
  const choices = useMemo(
    () =>
      options.map(({ value: id, label, colors }) => {
        const selected = value === id;
        const strip = {
          backgroundColor: colors[0],
          backgroundImage: `linear-gradient(105deg, ${colors.join(", ")})`,
        };
        return {
          id,
          label,
          selected,
          state: { selected, disabled },
          strip: [styles.gradientStrip, strip],
          choose: () => onChange(id),
          style: ({ pressed }: { pressed: boolean }) => [
            styles.gradientChoice,
            selected && styles.chosenGradient,
            pressed && styles.dimmed,
          ],
        };
      }),
    [value, options, styles, disabled, onChange],
  );
  return (
    <View style={styles.gradients}>
      {choices.map((choice) => (
        <Pressable
          key={choice.id}
          accessibilityRole="button"
          accessibilityLabel={choice.label}
          accessibilityState={choice.state}
          disabled={disabled}
          onPress={choice.choose}
          style={choice.style}
        >
          <View style={choice.strip} />
          <View style={styles.gradientLabel}>
            <Text style={styles.gradientName}>{choice.label}</Text>
            {choice.selected && <Text style={styles.gradientName}>✓</Text>}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

function WorkspaceAppearance({
  styles,
  values,
  foreground,
  disabled,
  onChange,
}: {
  styles: PanelStyles;
  values: Appearance;
  foreground: string;
  disabled: boolean;
  onChange: (id: Appearance["workspaceGradient"]) => void;
}) {
  const { t } = useTranslation(messages);
  const gradientOptions = useMemo(
    () => [
      ...gradientIds.map((value) => ({
        value,
        label: t(`gradient.${value}`),
        colors: gradientColors(value, values),
      })),
      ...savedOptions(values),
    ],
    [values.palette, values.savedGradients, t],
  );
  return (
    <SettingsSection title={t("workspaceGradients")}>
      <WorkspacePreview styles={styles} values={values} foreground={foreground} />
      <ColorCards
        styles={styles}
        options={gradientOptions}
        value={values.workspaceGradient}
        disabled={disabled}
        onChange={onChange}
      />
    </SettingsSection>
  );
}

function createStyles({ colors }: Theme) {
  return StyleSheet.create({
    panel: { gap: 20 },
    preview: {
      backgroundColor: colors.surface0,
      borderColor: colors.border,
      overflow: "hidden",
      borderWidth: 1,
      borderRadius: 16,
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 20,
      gap: 82,
    },
    workspacePreview: {
      height: 158,
      backgroundColor: colors.surface0,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 14,
      overflow: "hidden",
      paddingHorizontal: 16,
      paddingVertical: 12,
      marginBottom: 8,
    },
    previewStatus: {
      color: colors.foregroundMuted,
      alignSelf: "center",
      marginVertical: "auto",
      fontSize: 13,
    },
    previewRoot: { width: "100%", maxWidth: 420, alignSelf: "center" },
    previewCard: {
      backgroundColor: colors.surface1,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      minHeight: 66,
      paddingHorizontal: 16,
      paddingVertical: 10,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    previewTitle: { gap: 3, flexShrink: 1 },
    effectName: { color: colors.foreground, fontSize: 18, fontWeight: "600" },
    caption: { color: colors.foregroundMuted, fontSize: 12, lineHeight: 18 },
    swatches: { flexDirection: "row", gap: 3 },

    gradients: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    gradientChoice: {
      minWidth: 96,
      flexBasis: 100,
      flexGrow: 1,
      gap: 6,
      padding: 8,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface1,
    },
    chosenGradient: { borderColor: colors.foreground },
    gradientStrip: { height: 14, borderRadius: 4 },
    gradientLabel: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 4,
    },
    gradientName: { flexShrink: 1, color: colors.foreground, fontSize: 12 },
    speedTrack: {
      backgroundColor: colors.surface2,
      flexDirection: "row",
      padding: 3,
      borderRadius: 12,
      gap: 3,
    },
    segment: {
      flex: 1,
      minHeight: 44,
      paddingHorizontal: 4,
      justifyContent: "center",
      alignItems: "center",
      borderRadius: 9,
    },
    segmentLabel: { color: colors.foreground, fontSize: 14, fontWeight: "600" },
    selectedLabel: { color: colors.surface0, fontSize: 14, fontWeight: "600" },
    selected: { backgroundColor: colors.foreground },
    dimmed: { opacity: 0.55 },
  });
}

export function AppearanceSettings({ theme, host }: PluginSurfaceProps) {
  const [section, setSection] = useState("effectsTab");
  const [demo, setDemo] = useState(false);
  const styles = useMemo(() => createStyles(theme), [theme]);
  const state = useSettings(appearance);
  const { t } = useTranslation(messages);
  const options = useMemo(
    () => ({
      effect: effectIds.map((value) => ({ value, label: t(`effect.${value}`) })),
      palette: paletteIds.map((value) => ({
        value,
        label: t(`palette.${value}`),
        colors: palettes[value],
      })),
      playback: playbackIds.map((value) => ({ value, label: t(`playback.${value}`) })),
    }),
    [t],
  );
  const controls = useMemo(() => {
    function field<K extends keyof Appearance>(key: K) {
      return (value: Appearance[K]) => {
        if (state.status === "ready" && !state.saving)
          void state.save({ ...state.values, [key]: value }, state.revision);
      };
    }
    return {
      reaction: field("reaction"),
      reactive: field("reactive"),
      sensitivity: field("sensitivity"),
      motion: field("motion"),
      pulse: field("pulse"),
      bassLift: field("bassLift"),
      smoothing: field("smoothing"),
      palette: field("palette"),
      workspaceGradient: field("workspaceGradient"),
      draftBackground: field("draftBackground"),
      showPill: field("showPill"),
      equalizerPosition: field("equalizerPosition"),
      glowHeight: field("glowHeight"),
      glow: field("glow"),
      rim: field("rim"),
      strength: field("strength"),
      playback: field("playback"),
      effect: field("effect"),
      speed: field("speed"),
    };
  }, [state]);
  const music = useMusicSource(state.status === "ready" ? state.values : undefined);
  const moving = usePlayback(state.status === "ready" ? state.values.playback : undefined);
  if (state.status === "loading") return <SettingsRow label={t("loading")} />;
  if (state.status !== "ready")
    return (
      <SettingsSection title={t("settingsTitle")}>
        <SettingsRow
          label={t("loadFailed")}
          error={state.error === migrationError ? t("migrationFailed") : state.error}
        />
        <SettingsAction label={t("reload")} actionLabel={t("retry")} onPress={state.reload} />
        {state.status === "invalid" && (
          <SettingsAction label={t("resetLabel")} actionLabel={t("reset")} onPress={state.reset} />
        )}
      </SettingsSection>
    );
  const { values, saving } = state;
  const paletteOptions = [...options.palette, ...savedOptions(values)];
  const web = Platform.OS === "web";
  const nativeHint = moving ? undefined : t("staticHint");
  return (
    <View style={styles.panel}>
      {web && (
        <ComposerPreview
          styles={styles}
          values={values}
          music={music}
          demo={demo}
          moving={demo || moving}
          disabled={saving}
          accent={theme.colors.accent}
          onPosition={controls.equalizerPosition}
          onIntensity={controls.strength}
          onChange={controls.glowHeight}
        />
      )}
      {web && values.reactive && moving && !demo && (
        <Listen
          source={music}
          ink={section === "musicTab" ? theme.colors.foreground : undefined}
          accent={theme.colors.accent}
        />
      )}
      {web && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {(["effectsTab", "colorsTab", "musicTab", "workspaceTab"] as const).map((id) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: section === id }}
              onPress={() => {
                setSection(id);
                setDemo(false);
              }}
              style={{
                flexGrow: 1,
                paddingVertical: 9,
                paddingHorizontal: 10,
                borderRadius: 9,
                backgroundColor: section === id ? theme.colors.accent : theme.colors.surface2,
              }}
            >
              <Text
                style={{
                  textAlign: "center",
                  fontSize: 13,
                  color: section === id ? theme.colors.accentForeground : theme.colors.foreground,
                }}
              >
                {t(id)}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {web && section === "musicTab" && (
        <>
          <SettingsCard>
            <SettingsSwitch
              label={t("reactive")}
              hint={t("reactiveHint", { host: host.label })}
              disabled={saving}
              value={values.reactive}
              onValueChange={controls.reactive}
            />
            <SettingsSwitch
              label={t("demo")}
              hint={t("demoHint")}
              value={demo}
              onValueChange={setDemo}
            />
          </SettingsCard>
          {!moving && !demo && <Text style={styles.caption}>{t("paused")}</Text>}
          <SettingsSection title={t("response")}>
            <SettingsCard>
              <SettingsSelect
                label={t("reactionLabel")}
                hint={t(`reactionHint.${values.reaction}`)}
                options={reactionIds.map((value) => ({ value, label: t(`reaction.${value}`) }))}
                value={values.reaction}
                disabled={saving}
                onValueChange={controls.reaction}
              />
            </SettingsCard>
            <View style={{ gap: 12 }}>
              {(["sensitivity", "bassLift", "pulse", "motion", "smoothing"] as const).map((id) => (
                <PercentSlider
                  key={id}
                  label={t(id === "bassLift" && values.reaction !== "bounce" ? "bassDepth" : id)}
                  max={100}
                  value={values[id]}
                  disabled={saving}
                  accent={theme.colors.accent}
                  styles={styles}
                  onChange={controls[id]}
                />
              ))}
            </View>
          </SettingsSection>
          <SettingsSection title={t("pairings")}>
            <Text style={styles.caption}>{t("pairHint")}</Text>
            <View style={styles.gradients}>
              {(
                [
                  ["ambient", "nebula", 32, 22, 20, 85],
                  ["jazz", "silk", 28, 32, 35, 72],
                  ["dance", "plasma", 86, 78, 76, 22],
                  ["rock", "embers", 60, 82, 65, 35],
                  ["lofi", "bokeh", 30, 30, 25, 80],
                  ["electronic", "fluid", 72, 62, 70, 48],
                ] as const
              ).map(([genre, effect, bassLift, pulse, motion, smoothing]) => (
                <Pressable
                  key={genre}
                  accessibilityRole="button"
                  disabled={saving}
                  onPress={() =>
                    void state.save(
                      { ...values, effect, bassLift, pulse, motion, smoothing },
                      state.revision,
                    )
                  }
                  style={[styles.gradientChoice, values.effect === effect && styles.chosenGradient]}
                >
                  <Text style={styles.effectName}>{t(genre)}</Text>
                  <Text style={styles.caption}>{t(`effect.${effect}`)}</Text>
                </Pressable>
              ))}
            </View>
          </SettingsSection>
        </>
      )}
      {section === "colorsTab" && (
        <>
          {" "}
          {web && (
            <SettingsSection title={t("agentPalette")}>
              <ColorCards
                styles={styles}
                value={values.palette}
                options={paletteOptions}
                disabled={saving}
                onChange={controls.palette}
              />
              <GradientEditor
                values={values}
                theme={theme}
                styles={styles}
                disabled={saving}
                save={(next) => state.save(next, state.revision)}
              />
            </SettingsSection>
          )}
        </>
      )}
      {(!web || section === "effectsTab") && (
        <>
          {" "}
          <SettingsSection title={web ? t("lighting") : t("buttonAppearance")}>
            <SettingsCard>
              {web && (
                <SettingsSelect
                  label={t("effectLabel")}
                  hint={
                    values.effect === "fluid"
                      ? t("fluidHint")
                      : values.effect === "equalizer"
                        ? t("eqHint")
                        : undefined
                  }
                  options={options.effect}
                  value={values.effect}
                  disabled={saving}
                  onValueChange={controls.effect}
                />
              )}
              {!web && (
                <SettingsSelect
                  label={t("paletteLabel")}
                  options={paletteOptions}
                  value={values.palette}
                  disabled={saving}
                  onValueChange={controls.palette}
                />
              )}
              {!web && (
                <SettingsSelect
                  label={t("strengthLabel")}
                  options={Array.from(new Set([0, 25, 50, 75, 100, values.strength]))
                    .sort((a, b) => a - b)
                    .map((n) => ({ value: String(n), label: n + "%" }))}
                  value={String(values.strength)}
                  disabled={saving}
                  onValueChange={(s) => controls.strength(Number(s))}
                />
              )}
              {web && (
                <SettingsSwitch
                  label={t("glow")}
                  value={values.glow}
                  disabled={saving}
                  onValueChange={controls.glow}
                />
              )}
              <SettingsSwitch
                label={t("showPill")}
                hint={t("showPillHint")}
                value={values.showPill}
                disabled={saving}
                onValueChange={controls.showPill}
              />
              {web && (
                <SettingsSwitch
                  label={t("rim")}
                  value={values.rim}
                  disabled={saving}
                  onValueChange={controls.rim}
                />
              )}
            </SettingsCard>
          </SettingsSection>
          <SettingsSection title={t("speedTitle")}>
            <SpeedControl
              styles={styles}
              value={values.speed}
              disabled={saving}
              onChange={controls.speed}
            />
          </SettingsSection>
          <SettingsSection title={t("playbackTitle")}>
            <SettingsCard>
              <SettingsSelect
                label={t("playbackLabel")}
                hint={web ? t("workspacePlaybackHint") : nativeHint}
                options={options.playback}
                value={values.playback}
                disabled={saving}
                onValueChange={controls.playback}
              />
              <SettingsAction
                label={t("resetLabel")}
                actionLabel={t("reset")}
                disabled={saving}
                onPress={() => {
                  void state.save(
                    { ...appearance.schema.parse({}), savedGradients: values.savedGradients },
                    state.revision,
                  );
                }}
              />
            </SettingsCard>
          </SettingsSection>
        </>
      )}
      {section === "workspaceTab" && (
        <>
          {" "}
          <SettingsCard>
            {" "}
            {web && (
              <SettingsSwitch
                label={t("draft")}
                hint={t("draftHint")}
                value={values.draftBackground}
                disabled={saving}
                onValueChange={controls.draftBackground}
              />
            )}
          </SettingsCard>{" "}
          {web && (
            <WorkspaceAppearance
              styles={styles}
              values={values}
              foreground={theme.colors.foreground}
              disabled={saving}
              onChange={controls.workspaceGradient}
            />
          )}
        </>
      )}{" "}
      {state.saveError && (
        <SettingsAction
          label={t("saveFailed")}
          hint={state.saveError}
          actionLabel={t("reload")}
          onPress={state.reload}
        />
      )}
    </View>
  );
}
