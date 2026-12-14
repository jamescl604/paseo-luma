import { pointerWake } from "../client/pointer.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appearance, effectIds, period } from "../client/appearance.ts";
import { glowBounds } from "../client/geometry.ts";
import { response } from "../client/response.ts";
import { effects } from "../client/effects.ts";
import { fluidGrid } from "../client/fluid.ts";

test("v7 keeps custom colors and leaves audio off", () => {
  const old = {
    effect: "blend",
    palette: "custom:Night",
    savedGradients: [{ name: "Night", colors: ["#223344", "#334455", "#445566"] }],
    strength: 42,
    glowHeight: 80,
  };
  const next = appearance.schema.parse(appearance.migrate(old, 7));
  assert.deepEqual(next, { ...appearance.schema.parse({}), ...old, reactive: false });
});
test("every effect has a label and new effects have materials", () => {
  assert.equal(new Set(effectIds).size, 19);
  assert.deepEqual(Object.keys(effects).sort(), effectIds.slice(5).sort());
  for (const locale of ["en", "zh-CN"]) {
    const labels = JSON.parse(
      readFileSync(new URL("../client/locales/" + locale + ".json", import.meta.url), "utf8"),
    );
    for (const effect of effectIds) assert.ok(labels.effect[effect]);
  }
});
test("response requires opt-in, decays on lost input and honors pause", () => {
  const read = response(),
    settings = appearance.schema.parse({ reaction: "bounce" });
  const source = { current: { settings, level: 1, high: 1, bass: 1, beat: 1, stamp: Date.now() } };
  const frame = () => read(source, true, false, 33);
  const quiet = {
    flow: 0,
    ripple: 0,
    prism: 0,
    age: 2,
    bands: [0, 0, 0, 0, 0, 0],
    speed: 1,
    lift: 0,
    level: 0,
    beat: 0,
    high: 0,
  };
  assert.deepEqual(frame(), quiet);
  assert.ok(read(source, true, true, 33).lift > 0);
  assert.deepEqual(frame(), quiet);
  settings.reactive = true;
  const live = frame();
  assert.ok(live.lift > 0 && live.beat > 0 && live.speed > 1);
  source.current.stamp = 0;
  assert.ok(frame().beat < live.beat);
  assert.deepEqual(read(source, false, false, 33), quiet);
  settings.sensitivity = 0;
  assert.deepEqual(frame(), quiet);
});
test("fluid texture evolves, reacts to the pointer and releases resources", () => {
  let deleted = 0;
  function simulate(pointer) {
    const frames = [];
    const grid = fluidGrid({
      createTexture: () => ({}),
      bindTexture() {},
      texParameteri() {},
      texImage2D(...args) {
        frames.push(args.at(-1).slice());
      },
      deleteTexture() {
        deleted++;
      },
    });
    grid.step(0, -1, -1, 0);
    grid.step(0.1, pointer, 0.5, 0.6);
    grid.dispose();
    assert.notDeepEqual(frames[0], frames[1]);
    return frames[1];
  }
  assert.notDeepEqual(simulate(-1), simulate(0.5));
  assert.equal(deleted, 2);
});
test("v8 defaults to steady Flow, and only Bounce moves the whole halo", () => {
  const old = { reactive: true, strength: 42, bassLift: 65, glowHeight: 80 };
  const settings = appearance.schema.parse(appearance.migrate(old, 8));
  assert.equal(settings.reaction, "flow");
  assert.equal(settings.glowHeight, 80);
  for (const reaction of ["flow", "prism", "ripple", "bounce"]) {
    const source = {
      current: {
        settings: { ...settings, reaction },
        stamp: Date.now(),
        bass: 1,
        high: 0.6,
        level: 0.4,
        beat: 0.9,
        bands: [0.2, 0.8, 0.1, 0, 0, 0],
      },
    };
    const frame = response()(source, true, false, 33);
    assert.ok(frame.bands[1] > frame.bands[0]);
    if (reaction === "bounce") {
      assert.ok(frame.lift > 0);
      continue;
    }
    assert.equal(frame.lift, 0);
    assert.equal(frame.speed, 1);
    assert.ok(frame[reaction] > 0);
  }
});

test("legacy speeds retain their exact cycle lengths and the slider is monotone", () => {
  for (const [speed, ms] of [
    ["slow", 11000],
    ["normal", 7000],
    ["fast", 3600],
  ]) {
    const next = appearance.schema.parse(appearance.migrate({ speed }, 10));
    assert.ok(Math.abs(period(next.speed) - ms) < 0.001);
  }
  for (let i = 2; i <= 100; i++) assert.ok(period(i) < period(i - 1));
  assert.ok(period(1) > 300000);
});
test("legacy offsets apply only when migrating an active equalizer", () => {
  for (const [effect, offset, position] of [
    ["equalizer", 85, 15],
    ["equalizer", -100, 150],
    ["snow", 85, 100],
  ]) {
    const old = { effect, equalizerPosition: offset, glowHeight: 68 };
    const next = appearance.schema.parse(appearance.migrate(old, 10));
    assert.equal(next.position, position);
    assert.equal(next.glowHeight, 68);
  }
});
test("height never moves the baseline in preview or chat", () => {
  for (const panoramic of [false, true]) {
    const unit = panoramic ? 208 : 96,
      top = 2 * unit,
      bottom = top + 160;
    for (const [position, base] of [
      [0, bottom],
      [50, top + 80],
      [100, top],
      [150, top - unit * 0.5],
    ])
      for (const height of [0, 25, 100, 150]) {
        const bounds = glowBounds(panoramic, bottom, position, height);
        assert.equal(bounds.base, base);
        assert.equal(bounds.span, (unit * height) / 100);
        assert.ok(bounds.base >= bounds.span);
      }
  }
});

test("mouse interaction defaults on when upgrading without changing saved controls", () => {
  const previous = { effect: "snow", speed: 15, position: 72, glowHeight: 46 };
  const next = appearance.schema.parse(appearance.migrate(previous, 11));
  assert.deepEqual(next, { ...appearance.schema.parse({}), ...previous, mouseInteraction: true });
  assert.equal(
    appearance.schema.parse({ ...next, mouseInteraction: false }).mouseInteraction,
    false,
  );
});
test("pointer follows a stroke, fades on exit and clears on pause or a jump", () => {
  const follow = pointerWake();
  assert.equal(follow(-10000, -10000, 0, true).strength, 0);
  assert.equal(follow(40, 80, 33, true).tailX, 40);
  const stroke = follow(100, 80, 66, true);
  assert.ok(stroke.tailX > 40 && stroke.tailX < 100);
  const fade = follow(-10000, -10000, 99, true);
  assert.ok(fade.strength > 0 && fade.strength < 1);
  assert.equal(follow(500, 80, 132, true).tailX, 500);
  assert.equal(follow(500, 80, 165, false).strength, 0);
  assert.equal(follow(-10000, -10000, 198, true).strength, 0);
});

test("only Northern Lights opts into the wider lower feather", () => {
  const shader = readFileSync(new URL("../client/composer-field.ts", import.meta.url), "utf8");
  assert.ok(shader.includes('effect === "northern" ?'));
  assert.ok(shader.includes("#define SOFT_BASE"));
  assert.ok(shader.includes("lowerFade=smoothstep(0.,clamp(reach*.28,18.,64.),edge)"));
});
