import type { MusicSource } from "./appearance";
export function response() {
  let bass = 0,
    level = 0,
    high = 0,
    beat = 0;
  return function read(source: MusicSource, moving: boolean, demo: boolean, dt: number) {
    const s = source.current,
      v = s.settings;
    if (!moving || !v || (!demo && !v.reactive)) {
      bass = level = high = beat = 0;
      return { lift: 0, speed: 1, level, high, beat };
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
    return {
      lift: (bass * 0.7 + beat * 0.3) * v.bassLift * 0.72,
      speed: 1 + (level + high + beat) * v.motion * 0.018,
      level: level * v.pulse * 0.01,
      high: high * v.pulse * 0.01,
      beat: beat * v.pulse * 0.01,
    };
  };
}
