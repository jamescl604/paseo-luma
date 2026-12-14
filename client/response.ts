import type { MusicSource } from "./appearance";
export function response() {
  const bands = Array<number>(6).fill(0);
  let current = 0;
  let ringAge = 2,
    lastBeat = 0,
    ringPower = 0;
  let bass = 0,
    level = 0,
    high = 0,
    beat = 0;
  return function read(source: MusicSource, moving: boolean, demo: boolean, dt: number) {
    const s = source.current,
      v = s.settings;
    if (!moving || !v || (!demo && !v.reactive)) {
      bass = level = high = beat = 0;
      bands.fill(0);
      current = 0;
      ringAge = 2;
      lastBeat = ringPower = 0;
      return { lift: 0, speed: 1, level, high, beat, flow: 0, ripple: 0, prism: 0, age: 2, bands };
    }
    const live = Date.now() - s.stamp < 400;
    const pulse = Math.exp(-(Date.now() % 500) / 100);
    const gain = v.sensitivity / 50;
    const mix = 1 - Math.exp(-dt / (25 + v.smoothing * 2.8));
    function smooth(prev: number, sample: number, test: number) {
      const goal = Math.min(1, gain * (demo ? test : live ? sample : 0));
      return prev + (goal - prev) * (goal > prev ? Math.sqrt(mix) : mix);
    }
    bass = smooth(bass, s.bass, pulse);
    beat = smooth(beat, s.beat, pulse);
    high = smooth(high, s.high, 0.3 + 0.25 * Math.sin(Date.now() * 0.025));
    level = smooth(level, s.level, 0.22 + pulse * 0.5);
    const bounce = v.reaction === "bounce";
    const depth = v.bassLift / 100,
      motion = v.motion / 100;
    const hit = gain * (demo ? pulse : live ? s.beat : 0);
    ringAge = Math.min(2, ringAge + dt * 0.001);
    if (hit > lastBeat + 0.06 && ringAge > 0.17) {
      ringAge = 0;
      ringPower = Math.min(1, hit);
    }
    lastBeat = hit;
    for (let i = 0; i < 6; i++) {
      const tick = (Date.now() + i * 97) % 500;
      bands[i] = smooth(bands[i], s.bands?.[i] ?? 0, 0.08 + 0.86 * Math.exp(-tick / 135));
    }
    const energy = depth * bass + motion * (level * 0.6 + high * 0.4);
    // A second, slower envelope carries the material between individual attacks.
    current += (energy - current) * (1 - Math.exp(-dt / (105 + v.smoothing * 2.5)));
    const brightness = (bounce ? 1 : 0.35) * v.pulse * 0.01;
    return {
      bands,
      age: ringAge,
      flow: v.reaction === "flow" ? current : 0,
      ripple: v.reaction === "ripple" ? ringPower * (depth + motion) * Math.max(0, 1 - ringAge) : 0,
      prism: v.reaction === "prism" ? current : 0,
      lift: bounce ? (bass * 0.7 + beat * 0.3) * v.bassLift * 0.72 : 0,
      speed: bounce ? 1 + (level + high + beat) * v.motion * 0.018 : 1,
      level: level * brightness,
      high: high * brightness,
      beat: beat * brightness,
    };
  };
}

export type ReactionFrame = ReturnType<ReturnType<typeof response>>;
