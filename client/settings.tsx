import { usePlayback } from "./motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation, useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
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
  paletteIds,
  playbackIds,
  speedIds,
  strengthIds,
  migrationError,
  palettes,
  type Appearance,
} from "./appearance";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { decoratePreview, mountDraftField, mountGlowSlider } from "./web";

import { messages } from "./messages";

type Theme = PluginSurfaceProps["theme"];

type PanelStyles = ReturnType<typeof createStyles>;

function ComposerPreview({
  styles,
  values,
  moving,
  disabled,
  accent,
  onChange,
}: {
  styles: PanelStyles;
  values: Appearance;
  moving: boolean;
  disabled: boolean;
  accent: string;
  onChange: (height: number) => void;
}) {
  const { t } = useTranslation(messages);
  const root = useRef<View>(null);
  const card = useRef<View>(null);
  const {
    palette: paletteId,
    effect: effectId,
    speed,
    strength,
    glow,
    glowHeight,
    rim,
    playback,
  } = values;
  const host = useRef<View>(null);
  const [height, setHeight] = useState(glowHeight);
  const slider = useRef<ReturnType<typeof mountGlowSlider>>(undefined);
  const preview = useRef<ReturnType<typeof decoratePreview>>(undefined);
  const commit = useRef(onChange);
  commit.current = onChange;
  const label = t("glowHeightLabel");
  useEffect(() => {
    const field = decoratePreview(
      root.current,
      card.current,
      { palette: paletteId, effect: effectId, speed, strength, glow, glowHeight, rim, playback },
      moving,
    );
    preview.current = field;
    return () => field?.dispose();
  }, [paletteId, effectId, speed, strength, glow, glowHeight, rim, playback, moving]);
  useEffect(() => {
    const control = mountGlowSlider(
      host.current,
      label,
      accent,
      (next) => {
        setHeight(next);
        preview.current?.setHeight(next);
      },
      (next) => commit.current(next),
    );
    slider.current = control;
    return () => control?.dispose();
  }, [label, accent]);
  useEffect(() => {
    setHeight(glowHeight);
    slider.current?.update(glowHeight, disabled || !glow);
    preview.current?.setHeight(glowHeight);
  }, [glowHeight, disabled, glow, label, accent]);
  const effect = t(`effect.${values.effect}`);
  const palette = t(`palette.${values.palette}`);
  const swatches = useMemo(
    () =>
      palettes[values.palette].map((color) => ({
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: color,
      })),
    [values.palette],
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
              {swatches.map((swatch) => (
                <View key={swatch.backgroundColor} style={swatch} />
              ))}
            </View>
          </View>
        </View>
      </View>
      <View style={{ gap: 4, opacity: glow ? 1 : 0.5 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={styles.effectName}>{label}</Text>
          <Text style={styles.effectName}>{height}%</Text>
        </View>
        <View ref={host} collapsable={false} style={{ height: 32 }} />
      </View>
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
  const { draftBackground, palette, workspaceGradient, strength, speed } = values;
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
      gradientColors(workspaceGradient, palette),
      strength,
      speed,
      true,
      curtain,
    );
  }, [draftBackground, foreground, palette, workspaceGradient, strength, speed, curtain]);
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
    () =>
      gradientIds.map((value) => ({
        value,
        label: t(`gradient.${value}`),
        colors: gradientColors(value, values.palette),
      })),
    [values.palette, t],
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

export function AppearanceSettings({ theme }: PluginSurfaceProps) {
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
      strength: strengthIds.map((value) => ({ value, label: t(`strength.${value}`) })),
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
      palette: field("palette"),
      workspaceGradient: field("workspaceGradient"),
      draftBackground: field("draftBackground"),
      showPill: field("showPill"),
      glowHeight: field("glowHeight"),
      glow: field("glow"),
      rim: field("rim"),
      strength: field("strength"),
      playback: field("playback"),
      effect: field("effect"),
      speed: field("speed"),
    };
  }, [state]);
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
  const web = Platform.OS === "web";
  const nativeHint = moving ? undefined : t("staticHint");
  return (
    <View style={styles.panel}>
      {web && (
        <ComposerPreview
          styles={styles}
          values={values}
          moving={moving}
          disabled={saving}
          accent={theme.colors.accent}
          onChange={controls.glowHeight}
        />
      )}
      {web && (
        <SettingsSection title={t("agentPalette")}>
          <ColorCards
            styles={styles}
            value={values.palette}
            options={options.palette}
            disabled={saving}
            onChange={controls.palette}
          />
        </SettingsSection>
      )}
      <SettingsSection title={t("speedTitle")}>
        <SpeedControl
          styles={styles}
          value={values.speed}
          disabled={saving}
          onChange={controls.speed}
        />
      </SettingsSection>
      <SettingsSection title={web ? t("lighting") : t("buttonAppearance")}>
        <SettingsCard>
          {web && (
            <SettingsSelect
              label={t("effectLabel")}
              options={options.effect}
              value={values.effect}
              disabled={saving}
              onValueChange={controls.effect}
            />
          )}
          {!web && (
            <SettingsSelect
              label={t("paletteLabel")}
              options={options.palette}
              value={values.palette}
              disabled={saving}
              onValueChange={controls.palette}
            />
          )}
          <SettingsSelect
            label={t("strengthLabel")}
            options={options.strength}
            value={values.strength}
            disabled={saving}
            onValueChange={controls.strength}
          />
          {web && (
            <SettingsSwitch
              label={t("draft")}
              hint={t("draftHint")}
              value={values.draftBackground}
              disabled={saving}
              onValueChange={controls.draftBackground}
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
      {web && (
        <WorkspaceAppearance
          styles={styles}
          values={values}
          foreground={theme.colors.foreground}
          disabled={saving}
          onChange={controls.workspaceGradient}
        />
      )}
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
            onPress={state.reset}
          />
        </SettingsCard>
      </SettingsSection>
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
