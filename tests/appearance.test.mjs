import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appearance, effectIds } from "../client/appearance.ts";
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

test("v9 preserves the original equalizer baseline and supports signed positions", () => {
  const previous = { effect: "equalizer", glowHeight: 80, strength: 42 };
  const migrated = appearance.schema.parse(appearance.migrate(previous, 9));
  assert.equal(migrated.equalizerPosition, 0);
  for (const equalizerPosition of [-100, -25, 50, 100]) {
    const next = appearance.schema.parse({ ...migrated, equalizerPosition });
    assert.deepEqual(next, { ...migrated, equalizerPosition });
  }
  for (const equalizerPosition of [-101, 101])
    assert.equal(appearance.schema.safeParse({ equalizerPosition }).success, false);
});
