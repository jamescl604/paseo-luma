// A short follower in CSS pixels, timed independently of the effect speed.
// The sentinel used by the renderer means there is no pointer in the pane.
export function pointerWake() {
  let x = 0,
    y = 0,
    tailX = 0,
    tailY = 0,
    strength = 0,
    last = -1;
  return (px: number, py: number, now: number, enabled: boolean) => {
    const dt = last < 0 ? 33 : Math.max(0, now - last);
    last = now;
    if (!enabled || dt > 300) strength = 0;
    if (enabled && px !== -10000 && py !== -10000) {
      if (!strength || Math.hypot(px - x, py - y) > 260) {
        tailX = px;
        tailY = py;
      }
      x = px;
      y = py;
      strength = 1;
    } else {
      strength *= Math.exp(-dt / 90);
      if (strength < 0.01) strength = 0;
    }
    const mix = 1 - Math.exp(-dt / 130);
    tailX += (x - tailX) * mix;
    tailY += (y - tailY) * mix;
    return { x: strength ? x : -10000, y: strength ? y : -10000, tailX, tailY, strength };
  };
}
