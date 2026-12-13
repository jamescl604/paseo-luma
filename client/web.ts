import { atlasColumns, atlasRows, createDraftField, glyphs } from "./draft-field";
import { composerPadding } from "./composer-field";
import { createLightField } from "./light-field";
import { Platform } from "react-native";
import type { View } from "react-native";
import {
  intensity,
  palettes,
  period,
  type Appearance,
  type ComposerAppearance,
} from "./appearance";

// This is the plugin's web adapter. Keep DOM types out of the native bundle and TS configuration.
interface Layer {
  parentElement: Layer | null;
  clientLeft: number;
  getBoundingClientRect(): {
    left: number;
    top: number;
    width: number;
    height: number;
    right: number;
  };
  addEventListener(
    name: "pointermove" | "pointerleave" | "click",
    fn: (sample: PointerSample) => void,
  ): void;
  removeEventListener(
    name: "pointermove" | "pointerleave" | "click",
    fn: (sample: PointerSample) => void,
  ): void;
  style: Record<string, string>;
  ownerDocument: {
    hidden: boolean;
    createElement(name: "canvas"): CanvasLayer;
    addEventListener(name: "visibilitychange", fn: () => void): void;
    removeEventListener(name: "visibilitychange", fn: () => void): void;
  };
  closest(selector: string): Layer | null;
  querySelector(selector: string): Layer | null;
  querySelectorAll(selector: string): ArrayLike<Layer>;
  contains(child: Layer): boolean;
  prepend(child: Layer): void;
  remove(): void;
  setAttribute(name: string, value: string): void;
}
declare const getComputedStyle: (node: Layer) => {
  backgroundColor: string;
  borderTopLeftRadius: string;
  borderTopWidth: string;
  position: string;
  zIndex: string;
};
declare const MutationObserver: new (fn: () => void) => {
  observe(node: Layer, options: object): void;
  disconnect(): void;
};
declare const IntersectionObserver: new (fn: (entries: { isIntersecting: boolean }[]) => void) => {
  observe(node: Layer): void;
  disconnect(): void;
};

interface Gradient {
  addColorStop(offset: number, color: string): void;
}
interface CanvasContext {
  fillStyle: string;
  font: string;
  textBaseline: string;
  textAlign: string;
  fillText(text: string, x: number, y: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  getImageData(x: number, y: number, width: number, height: number): { data: Uint8ClampedArray };
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  roundRect(x: number, y: number, w: number, h: number, r: number): void;
  stroke(): void;
  setLineDash(dashes: number[]): void;
  lineDashOffset: number;
  lineWidth: number;
  strokeStyle: string | Gradient;
  createLinearGradient(x: number, y: number, x1: number, y1: number): Gradient;
  createRadialGradient(
    x: number,
    y: number,
    r: number,
    x1: number,
    y1: number,
    r1: number,
  ): Gradient;
}
interface CanvasLayer extends Layer {
  width: number;
  height: number;
  clientWidth: number;
  clientHeight: number;
  getContext(name: "webgl2", options: object): Parameters<typeof createLightField>[0] | null;
  getContext(name: "2d"): CanvasContext | null;
  addEventListener(
    name: "pointermove" | "pointerleave" | "click",
    fn: (sample: PointerSample) => void,
  ): void;
  addEventListener(
    name: "webglcontextlost" | "webglcontextrestored",
    fn: (event: { preventDefault(): void }) => void,
  ): void;
  removeEventListener(
    name: "pointermove" | "pointerleave" | "click",
    fn: (sample: PointerSample) => void,
  ): void;
  removeEventListener(
    name: "webglcontextlost" | "webglcontextrestored",
    fn: (event: { preventDefault(): void }) => void,
  ): void;
}
interface PointerSample {
  target: Layer | null;
  pointerType?: string;
  detail?: number;
  clientX: number;
  clientY: number;
}
declare const ResizeObserver: new (cb: () => void) => {
  observe(el: Layer): void;
  disconnect(): void;
};
declare const window: {
  performance: { now(): number };
  devicePixelRatio: number;
  requestAnimationFrame(cb: (time: number) => void): number;
  cancelAnimationFrame(id: number): void;
};

function mountOptics(
  root: Layer,
  card: Layer,
  values: ComposerAppearance,
  moving: boolean,
  lane: Layer | null = null,
  pillLayer: Layer | null = null,
  pillBackdrop: Layer | null = null,
) {
  const doc = card.ownerDocument,
    colors = palettes[values.palette],
    power = intensity[values.strength];
  // Keep Luma's paint beneath the pill row, soften the halo immediately behind it, and give
  // each native pill surface the composer's opaque color so the shader cannot tint its label.
  const pillPosition = pillLayer?.style.position ?? "";
  const pillZIndex = pillLayer?.style.zIndex ?? "";
  const pillIsolation = pillLayer?.style.isolation ?? "";
  if (pillLayer) {
    if (getComputedStyle(pillLayer).position === "static")
      pillLayer.style.position = "relative";
    const currentZIndex = Number.parseInt(getComputedStyle(pillLayer).zIndex, 10);
    pillLayer.style.zIndex = String(Number.isFinite(currentZIndex) ? Math.max(currentZIndex, 2) : 2);
    pillLayer.style.isolation = "isolate";
  }
  const pillBackdropPosition = pillBackdrop?.style.position ?? "";
  const pillBackdropFilter = pillBackdrop?.style.backdropFilter ?? "";
  const pillWebkitBackdropFilter = pillBackdrop?.style.webkitBackdropFilter ?? "";
  if (pillBackdrop) {
    if (getComputedStyle(pillBackdrop).position === "static")
      pillBackdrop.style.position = "relative";
    pillBackdrop.style.backdropFilter = "blur(10px) saturate(0.68) brightness(0.62)";
    pillBackdrop.style.webkitBackdropFilter = "blur(10px) saturate(0.68) brightness(0.62)";
  }
  const composerSurface = solidColor(getComputedStyle(card).backgroundColor);
  const pillSurface =
    composerSurface === "rgba(0, 0, 0, 0)" || composerSurface === "transparent"
      ? "rgb(20, 23, 27)"
      : composerSurface;
  const pillSurfaceStyles = new Map<
    Layer,
    { backgroundColor: string; backgroundImage: string }
  >();
  function refreshPillSurfaces() {
    if (!pillBackdrop) return;
    const surfaces = new Set<Layer>();
    for (const control of Array.from(pillBackdrop.querySelectorAll('[role="button"]'))) {
      surfaces.add(control);
      for (const child of Array.from(control.querySelectorAll("*"))) {
        const style = getComputedStyle(child);
        const bounds = child.getBoundingClientRect();
        if (
          parseFloat(style.borderTopLeftRadius) >= 8 &&
          bounds.width >= 32 &&
          bounds.height >= 18
        )
          surfaces.add(child);
      }
    }
    for (const surface of surfaces) {
      if (!pillSurfaceStyles.has(surface))
        pillSurfaceStyles.set(surface, {
          backgroundColor: surface.style.backgroundColor ?? "",
          backgroundImage: surface.style.backgroundImage ?? "",
        });
      if (surface.style.backgroundColor !== pillSurface)
        surface.style.backgroundColor = pillSurface;
      if (surface.style.backgroundImage !== "none") surface.style.backgroundImage = "none";
    }
  }
  refreshPillSurfaces();
  function canvas(parent: Layer, layer: string, inset: string, width: string, height: string) {
    const el = doc.createElement("canvas");
    el.setAttribute("aria-hidden", "true");
    el.setAttribute("data-luma-layer", layer);
    Object.assign(el.style, {
      position: "absolute",
      pointerEvents: "none",
      inset,
      width,
      height,
      zIndex: layer === "surface" || layer === "glow" ? "0" : "1",
      opacity: layer === "surface" ? "1" : String(power),
    });
    parent.prepend(el);
    return el;
  }
  // The firefly field has a separate 2D rim. The other materials use a single transparent
  // WebGL surface with a rounded cutout, so rim and halo share a phase and a context.
  const firefly = values.effect === "firefly";
  const panoramic = Boolean(lane && values.glow);
  const padding = composerPadding(values.glow, panoramic);
  let surface: CanvasLayer | null = null;
  if (firefly && values.glow)
    surface = canvas(root, "glow", "-96px auto auto -13%", "126%", "calc(100% + 120px)");
  if (!firefly) {
    const { x, top, bottom } = padding;
    // Absolute children use the padding box; include the host's 1px border.
    surface = canvas(
      card,
      "surface",
      `${-top - 1}px auto auto ${-x - 1}px`,
      `calc(100% + ${2 * x + 2}px)`,
      `calc(100% + ${top + bottom + 2}px)`,
    );
  }
  const rim =
    firefly && values.rim
      ? canvas(card, "rim", "-1px auto auto -1px", "calc(100% + 2px)", "calc(100% + 2px)")
      : null;
  const ctx = rim?.getContext("2d");
  if (rim) {
    rim.style.borderRadius = "inherit";
    if (!ctx) rim.style.outline = `1px solid ${colors[1]}`;
  }
  const fallback = !firefly
    ? "none"
    : `radial-gradient(ellipse at 27% 80%, ${colors[0]}89, transparent 57%),radial-gradient(ellipse at 73% 80%, ${colors[2]}80, transparent 60%)`;
  let gl: Parameters<typeof createLightField>[0] | null = null;
  let field: ReturnType<typeof createLightField> = null;
  let tried = false,
    dirty = true,
    visible = false,
    disposed = false,
    frame = 0,
    last: number | null = null,
    phase = 0;
  let width = 0,
    height = 0,
    radius = 0,
    dpr = 1;
  let lightX = -10000,
    lightY = -10000,
    fieldX = -10000,
    fieldY = -10000;

  function drawRim() {
    if (!ctx || !rim || width < 3 || height < 3) return;
    ctx.setTransform(rim.width / width, 0, 0, rim.height / height, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.roundRect(1, 1, width - 2, height - 2, radius);
    const outline = ctx.createLinearGradient(0, height, width, 0);
    outline.addColorStop(0, colors[0] + "8c");
    outline.addColorStop(0.47, colors[1] + "62");
    outline.addColorStop(1, colors[2] + "91");
    ctx.lineWidth = 1;
    ctx.setLineDash([]);
    ctx.strokeStyle = outline;
    ctx.stroke();
    const perimeter = 2 * (width + height - 4 - 4 * radius) + 2 * Math.PI * radius;
    // A tapered glint follows the actual rounded path, including its short sides.
    const travel = (phase * 0.095 + 0.19) % 1;
    for (const [length, alpha] of [
      [0.105, "37"],
      [0.052, "79"],
      [0.013, "dd"],
    ] as const) {
      const span = perimeter * length;
      ctx.setLineDash([span, perimeter - span]);
      ctx.lineDashOffset = -perimeter * travel + span / 2;
      ctx.strokeStyle = "#f3f6ff" + alpha;
      ctx.stroke();
    }
    if (lightX < -160 || lightY < -160 || lightX > width + 160 || lightY > height + 160) return;
    ctx.setLineDash([]);
    const reach = Math.min(148, width * 0.36);
    const reflection = ctx.createRadialGradient(lightX, lightY, 0, lightX, lightY, reach);
    reflection.addColorStop(0, "#ffffff");
    reflection.addColorStop(0.23, colors[0]);
    reflection.addColorStop(0.62, colors[1] + "9c");
    reflection.addColorStop(1, colors[1] + "00");
    ctx.strokeStyle = reflection;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    let leftPad = padding.x,
      rightPad = padding.x;
    if (surface && lane && values.glow) {
      const bounds = lane.getBoundingClientRect();
      const owner = firefly ? root : card;
      const box = owner.getBoundingClientRect();
      leftPad = box.left - bounds.left;
      rightPad = bounds.right - box.right;
      surface.style.left = `${-leftPad - owner.clientLeft}px`;
      surface.style.width = `${bounds.width}px`;
    }
    for (const el of [surface, rim]) {
      if (!el) continue;
      const scale = el === surface && firefly ? Math.min(dpr, 1.4) : dpr;
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) continue;
      const px = Math.max(1, Math.round(w * scale)),
        py = Math.max(1, Math.round(h * scale));
      if (el.width !== px) el.width = px;
      if (el.height !== py) el.height = py;
      if (el === surface)
        field?.resize(
          px,
          py,
          w,
          h,
          parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0,
          leftPad,
          rightPad,
        );
      else {
        width = w;
        height = h;
        radius = Math.min(
          parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0,
          w / 2 - 1,
          h / 2 - 1,
        );
      }
    }
    dirty = false;
  }
  function draw(now: number) {
    frame = 0;
    if (!visible || doc.hidden || disposed) return;
    if (!tried && surface) {
      tried = true;
      gl = surface.getContext("webgl2", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        powerPreference: "low-power",
      });
      field = gl ? createLightField(gl, colors, values, panoramic) : null;
      surface.style.backgroundImage = field ? "none" : fallback;
      dirty = true;
    }
    if (dirty || last === null || now - last >= 1000 / 30 - 1) {
      if (last !== null && moving)
        phase += (Math.min(now - last, 160) * 6.28) / period[values.speed];
      last = now;
      if (dirty) resize();
      field?.draw(phase, fieldX, fieldY);
      drawRim();
    }
    if (moving && (field || ctx)) queue();
  }
  function queue() {
    if (!frame && visible && !doc.hidden && !disposed) frame = window.requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    queue();
  }
  function sync() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    last = null;
    queue();
  }
  function pointer(event: PointerSample) {
    const box = card.getBoundingClientRect();
    lightX = event.clientX - box.left;
    lightY = event.clientY - box.top;
    if (surface) {
      const rect = surface.getBoundingClientRect();
      fieldX = event.clientX - rect.left;
      fieldY = event.clientY - rect.top;
    }
  }
  function leave() {
    lightX = lightY = fieldX = fieldY = -10000;
  }
  function lost(event: { preventDefault(): void }) {
    event.preventDefault();
    field = null;
    if (surface) surface.style.backgroundImage = fallback;
  }
  function restored() {
    tried = false;
    refresh();
  }
  surface?.addEventListener("webglcontextlost", lost);
  surface?.addEventListener("webglcontextrestored", restored);
  const sizes = new ResizeObserver(refresh);
  sizes.observe(card);
  if (lane) sizes.observe(lane);
  if (surface) sizes.observe(surface);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  viewport.observe(card);
  doc.addEventListener("visibilitychange", sync);
  const pointerTarget = lane ?? root.parentElement;
  function setPointerTracking(enable: boolean) {
    if (enable) {
      pointerTarget?.addEventListener("pointermove", pointer);
      pointerTarget?.addEventListener("pointerleave", leave);
    } else {
      pointerTarget?.removeEventListener("pointermove", pointer);
      pointerTarget?.removeEventListener("pointerleave", leave);
    }
  }
  if (moving) setPointerTracking(true);
  function dispose() {
    disposed = true;
    sync();
    sizes.disconnect();
    viewport.disconnect();
    doc.removeEventListener("visibilitychange", sync);
    if (moving) setPointerTracking(false);
    surface?.removeEventListener("webglcontextlost", lost);
    surface?.removeEventListener("webglcontextrestored", restored);
    field?.dispose();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    surface?.remove();
    rim?.remove();
    if (pillLayer) {
      pillLayer.style.position = pillPosition;
      pillLayer.style.zIndex = pillZIndex;
      pillLayer.style.isolation = pillIsolation;
    }
    if (pillBackdrop) {
      pillBackdrop.style.position = pillBackdropPosition;
      pillBackdrop.style.backdropFilter = pillBackdropFilter;
      pillBackdrop.style.webkitBackdropFilter = pillWebkitBackdropFilter;
    }
    for (const [surface, styles] of pillSurfaceStyles) {
      surface.style.backgroundColor = styles.backgroundColor;
      surface.style.backgroundImage = styles.backgroundImage;
    }
  }
  return {
    dispose,
    refreshPillSurfaces,
    setMoving(next: boolean) {
      if (moving === next) return;
      moving = next;
      setPointerTracking(next);
      sync();
    },
  };
}

function solidColor(value: string) {
  const rgb = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)$/);
  return rgb ? `rgb(${rgb[1]}, ${rgb[2]}, ${rgb[3]})` : value;
}

// The settings preview owns both views, so it can mount the composer renderer directly.
export function decoratePreview(
  root: View | null,
  card: View | null,
  values: ComposerAppearance,
  moving: boolean,
) {
  if (Platform.OS === "web" && root && card && (values.glow || values.rim))
    return mountOptics(root as unknown as Layer, card as unknown as Layer, values, moving).dispose;
}

const inputSelector = '[data-testid="message-input-root"]';
const trackSelector = '[data-testid="composer-track-scroll"]';

function trackStackingLayer(track: Layer | null, boundary: Layer | null) {
  let layer: Layer | null = track;
  while (layer && layer !== boundary) {
    if (getComputedStyle(layer).position === "absolute") return layer;
    layer = layer.parentElement;
  }
  return track;
}

// Bind only the input sharing this particular pill's composer track. A split workspace can
// contain multiple conversations, including two views of one agent.
export function decorateComposer(view: View | null, values: ComposerAppearance) {
  if (Platform.OS !== "web" || !view || (!values.glow && !values.rim)) return;
  const anchor = view as unknown as Layer;
  const track = anchor.closest?.(trackSelector);
  if (!track) return;
  const pane = track.closest('[data-testid^="workspace-pane-"]');
  let scope = track.parentElement;
  while (scope && !scope.querySelector(inputSelector) && scope !== pane) {
    if (scope.querySelectorAll(trackSelector).length !== 1) return;
    scope = scope.parentElement;
  }
  if (!scope || scope.querySelectorAll(trackSelector).length !== 1) return;
  const region = scope;
  let current: Layer | null = null;
  let optics: ReturnType<typeof mountOptics> | undefined;
  let moving = false;
  function sync() {
    const roots = region.querySelectorAll(inputSelector);
    const root = roots.length === 1 ? roots[0] : null;
    let card: Layer | null = null;
    if (root && !root.querySelector('[data-testid="composer-fullscreen"]')) {
      const button = root.querySelector('[data-testid="message-input-attach-button"]');
      for (let el = button?.parentElement; el && el !== root; el = el.parentElement) {
        // The editor and the attach button share the rounded input surface.
        if (
          !el.querySelector(
            'textarea, [contenteditable="true"], [data-testid="composer-readonly-content"]',
          )
        )
          continue;
        const style = getComputedStyle(el);
        if (parseFloat(style.borderTopLeftRadius) > 0 && parseFloat(style.borderTopWidth) > 0) {
          card = el;
          break;
        }
      }
    }
    optics?.refreshPillSurfaces();
    if (current === card) return;
    optics?.dispose();
    current = card;
    optics =
      card && root
        ? mountOptics(
            root,
            card,
            values,
            moving,
            root.closest('[data-chat-rail-lane="true"]') ?? pane,
            trackStackingLayer(track, region),
            track,
          )
        : undefined;
  }
  const changes = new MutationObserver(sync);
  changes.observe(region, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["data-testid", "style"],
  });
  sync();
  return {
    setMoving(next: boolean) {
      moving = next;
      optics?.setMoving(next);
    },
    dispose() {
      changes.disconnect();
      optics?.dispose();
    },
  };
}

// Follow the toolbar copy of the plugin item. An overflow sheet can mount a second copy.
// Stay inside the draft dock; in split view the surrounding workspace can contain other chats.
function draftDock(anchor: Layer, context: "draft" | "new-workspace") {
  if (context === "draft" && !anchor.closest('[data-testid="plugin-toolbar-items"]')) return null;
  const boundary = context === "draft" ? anchor.closest("[data-chat-rail-active]") : null;
  if (context === "draft" && !boundary) return null;
  let inside: Layer = anchor;
  for (
    let child = anchor.parentElement;
    child?.parentElement && child !== boundary;
    child = child.parentElement
  ) {
    const parent = child.parentElement;
    if (parent.querySelector(':scope > [data-testid="file-drop-backdrop"]')) {
      // The desktop titlebar can insert drag and resize siblings before the dock.
      // Follow the branch carrying this plugin item and the actual input.
      const dock = context === "draft" ? child : inside;
      return dock.querySelector(inputSelector) ? dock : null;
    }
    inside = child;
  }
  return null;
}

interface FieldMark {
  x: number;
  y: number;
  time: number;
}
const controls =
  '[data-testid="message-input-root"],button,a,input,textarea,select,[contenteditable="true"],[role="button"],[role="switch"],[role="menu"],[role="dialog"],[role="combobox"],[role="tab"]';

function makeGlyphAtlas(doc: Layer["ownerDocument"], foreground: string) {
  const canvas = doc.createElement("canvas");
  const width = 32,
    height = 56;
  canvas.width = atlasColumns * width;
  canvas.height = atlasRows * height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = foreground;
  ctx.fillRect(0, 0, 1, 1);
  const ink = ctx.getImageData(0, 0, 1, 1).data;
  ctx.clearRect(0, 0, 1, 1);
  ctx.font = "400 39px Menlo, Consolas, monospace";
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (let i = 0; i < glyphs.length; i++) {
    ctx.fillText(
      glyphs[i],
      ((i % atlasColumns) + 0.5) * width,
      (Math.floor(i / atlasColumns) + 0.5) * height,
    );
  }
  return { canvas, ink };
}

export function decorateDraft(
  view: View | null,
  context: "draft" | "new-workspace",
  palette: Appearance["palette"],
  lamps: readonly string[],
  strength: Appearance["strength"],
  speed: Appearance["speed"],
  moving: boolean,
  curtain: boolean,
  foreground: string,
) {
  const field = mountDraftField(view, context, foreground);
  field?.update(palette, lamps, strength, speed, moving, curtain);
  return field?.dispose;
}

export function mountDraftField(
  view: View | null,
  context: "draft" | "new-workspace" | "preview",
  foreground: string,
  onAvailability?: (available: boolean) => void,
) {
  if (Platform.OS !== "web" || !view) return;
  const anchor = view as unknown as Layer;
  const host = context === "preview" ? anchor : draftDock(anchor, context);
  if (!host) return;
  const doc = host.ownerDocument,
    canvas = doc.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("data-luma-layer", "draft-field");
  Object.assign(canvas.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    pointerEvents: "none",
  });
  host.prepend(canvas);

  const trail: FieldMark[] = [],
    waves: FieldMark[] = [];
  const trailData = new Float32Array(18),
    waveData = new Float32Array(12);
  let pace = 1,
    moving = false;
  let lighting:
    | {
        palette: Appearance["palette"];
        lamps: readonly string[];
        strength: Appearance["strength"];
        curtain: boolean;
      }
    | undefined;
  let renderer: ReturnType<typeof createDraftField> = null;
  let gl: Parameters<typeof createDraftField>[0] | null = null;
  let tried = false,
    dirty = true,
    visible = false,
    last = -Infinity,
    frame = 0,
    enteredAt = 0;
  function writeMarks(marks: FieldMark[], data: Float32Array, now: number, duration: number) {
    while (marks.length && now - marks[0].time >= duration) marks.shift();
    data.fill(-1);
    marks.forEach((mark, i) => {
      data[i * 3] = mark.x;
      data[i * 3 + 1] = mark.y;
      data[i * 3 + 2] = Math.max(0, (now - mark.time) / duration);
    });
  }
  function queue() {
    if (!frame && visible && !doc.hidden) frame = window.requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (!lighting || !visible || doc.hidden) return;
    if (!tried) {
      tried = true;
      gl = canvas.getContext("webgl2", {
        alpha: true,
        depth: false,
        stencil: false,
        antialias: false,
        powerPreference: "low-power",
      });
      const atlas = gl && makeGlyphAtlas(doc, foreground);
      renderer = gl && atlas ? createDraftField(gl, atlas.canvas, atlas.ink) : null;
      renderer?.setColors(
        palettes[lighting.palette],
        lighting.lamps,
        intensity[lighting.strength],
        lighting.curtain,
      );
      onAvailability?.(Boolean(renderer));
    }
    if (!renderer) return;
    if (dirty || now - last >= 1000 / 30 - 1) {
      if (dirty) {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        if (!w || !h) return;
        const scale = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(2200000 / (w * h)));
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        renderer.resize(canvas.width, canvas.height, w, h);
        dirty = false;
      }
      writeMarks(trail, trailData, now, 520 * pace);
      writeMarks(waves, waveData, now, 1450 * pace);
      renderer.draw(
        trailData,
        waveData,
        moving ? (now / (4100 * pace)) % (2 * Math.PI) : 0,
        moving ? Math.min(1, Math.max(0, (now - enteredAt) / 2600)) : 1,
      );
      last = now;
    }
    if (moving) queue();
  }
  function record(event: PointerSample, click: boolean) {
    if (!visible || doc.hidden) return;
    if (context !== "preview" && event.target?.closest?.(controls)) {
      if (!click) leave();
      return;
    }
    if (click ? event.detail === 0 : event.pointerType === "touch") return;
    const now = window.performance.now(),
      marks = click ? waves : trail;
    const previous = marks[marks.length - 1];
    const box = canvas.getBoundingClientRect();
    if (!click && previous) {
      if (now - previous.time > 170) marks.length = 0;
      else if (
        now - previous.time < 20 ||
        Math.hypot(event.clientX - box.left - previous.x, event.clientY - box.top - previous.y) < 2
      )
        return;
    }
    marks.push({ x: event.clientX - box.left, y: event.clientY - box.top, time: now });
    if (marks.length > (click ? 4 : 6)) marks.shift();
    queue();
  }
  function leave() {
    trail.length = 0;
  }
  const move = (e: PointerSample) => record(e, false),
    click = (e: PointerSample) => record(e, true);
  function refresh() {
    dirty = true;
    queue();
  }
  function sync() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    if (visible && !doc.hidden) {
      enteredAt = window.performance.now();
      last = -Infinity;
    } else {
      trail.length = 0;
      waves.length = 0;
    }
    queue();
  }
  function lost(event: { preventDefault(): void }) {
    event.preventDefault();
    renderer = null;
  }
  function restored() {
    tried = false;
    refresh();
  }
  const resize = new ResizeObserver(refresh),
    intersection = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      sync();
    });
  resize.observe(host);
  intersection.observe(canvas);
  doc.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  return {
    update(
      palette: Appearance["palette"],
      lamps: readonly string[],
      strength: Appearance["strength"],
      speed: Appearance["speed"],
      animate: boolean,
      curtain: boolean,
    ) {
      if (
        !lighting ||
        lighting.palette !== palette ||
        lighting.lamps !== lamps ||
        lighting.strength !== strength ||
        lighting.curtain !== curtain
      ) {
        lighting = { palette, lamps, strength, curtain };
        renderer?.setColors(palettes[palette], lamps, intensity[strength], curtain);
      }
      pace = period[speed] / period.normal;
      if (animate !== moving) {
        moving = animate;
        if (context === "new-workspace") canvas.style.webkitAppRegion = moving ? "no-drag" : "";
        if (moving) {
          host.addEventListener("pointerleave", leave);
          host.addEventListener("pointermove", move);
          host.addEventListener("click", click);
        } else {
          host.removeEventListener("pointerleave", leave);
          host.removeEventListener("pointermove", move);
          host.removeEventListener("click", click);
          trail.length = 0;
          waves.length = 0;
        }
      }
      last = -Infinity;
      queue();
    },
    dispose() {
      visible = false;
      sync();
      intersection.disconnect();
      resize.disconnect();
      doc.removeEventListener("visibilitychange", sync);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("click", click);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      renderer?.dispose();
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
