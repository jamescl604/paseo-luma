import type { GL } from "./light-field";

// Semi-Lagrangian advection with a pressure projection. A small grid keeps the
// solver independent of monitor size. RGB stores the three palette weights.
export function fluidGrid(gl: GL) {
  const w = 128,
    h = 32,
    n = w * h;
  const field = () => new Float32Array(n);
  let src = Array.from({ length: 5 }, field),
    dst = src.map(field);
  let pressure = field(),
    next = field();
  const div = field(),
    pixels = new Uint8Array(n * 4);
  const texture = gl.createTexture();
  if (!texture) throw Error("Fluid texture unavailable");
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const param of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, param, gl.LINEAR);
  for (const param of [10242, 10243]) gl.texParameteri(gl.TEXTURE_2D, param, 33071);
  let lastX = -1,
    lastY = -1,
    lastTime = -1;
  function inject(x: number, y: number, u: number, v: number, color: number, amount: number) {
    for (let j = Math.max(1, Math.floor(y) - 6); j <= Math.min(h - 2, y + 6); j++)
      for (let i = Math.max(1, Math.floor(x) - 6); i <= Math.min(w - 2, x + 6); i++) {
        const k = i + j * w,
          dx = i - x,
          dy = j - y,
          weight = Math.exp(-0.15 * (dx * dx + dy * dy)) * amount;
        src[0][k] += (u - dy * 0.06) * weight;
        src[1][k] += (v + dx * 0.06) * weight;
        src[2 + color][k] = Math.min(1, src[2 + color][k] + weight * 0.4);
      }
  }
  for (let i = 0; i < 12; i++) inject(5 + i * 10, 14 + 3 * Math.sin(i), 0, -0.2, i % 3, 2);
  return {
    step(t: number, x: number, y: number, beat: number) {
      if (t === lastTime) return;
      // Normalize the integration step to the former 7s cycle at 30 fps.
      const dt = lastTime < 0 ? 1 : Math.min(2, ((t - lastTime) * 210) / (2 * Math.PI));
      const velocityDecay = Math.pow(0.96, dt),
        dyeDecay = Math.pow(0.976, dt);
      lastTime = t;
      for (let i = 0; i < 4; i++)
        inject(
          16 + i * 32 + 10 * Math.sin(t * 0.55 + i * 3),
          17 + 2 * Math.sin(i + t),
          0.22 * Math.cos(i + t),
          -0.24,
          i % 3,
          (0.62 + beat) * dt,
        );
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        const dx = lastX < 0 ? 0 : (x - lastX) * w,
          dy = lastX < 0 ? 0 : (y - lastY) * h;
        const m = Math.max(1, Math.hypot(dx, dy) / 3);
        inject(x * w, y * h, dx / m, dy / m - 0.2, Math.floor(t * 2) % 3, 1.4 * dt);
      }
      lastX = x;
      lastY = y;
      const [u, v] = src;
      for (let k = w + 1; k < n - w - 1; k++)
        div[k] = -0.5 * (u[k + 1] - u[k - 1] + v[k + w] - v[k - w]);
      for (let s = 0; s < 9; s++) {
        for (let k = w + 1; k < n - w - 1; k++)
          if (k % w !== 0 && k % w !== w - 1)
            next[k] =
              0.25 *
              (div[k] + pressure[k - 1] + pressure[k + 1] + pressure[k - w] + pressure[k + w]);
        [pressure, next] = [next, pressure];
      }
      for (let k = w + 1; k < n - w - 1; k++) {
        if (k % w === 0 || k % w === w - 1) continue;
        u[k] -= 0.5 * (pressure[k + 1] - pressure[k - 1]);
        v[k] -= 0.5 * (pressure[k + w] - pressure[k - w]);
      }
      for (let j = 1; j < h - 1; j++)
        for (let i = 1; i < w - 1; i++) {
          const k = j * w + i,
            a = Math.max(0, Math.min(w - 1.001, i - u[k] * dt)),
            b = Math.max(0, Math.min(h - 1.001, j - v[k] * dt));
          const l = Math.floor(a) + Math.floor(b) * w,
            f = a % 1,
            g = b % 1;
          for (let c = 0; c < 5; c++) {
            const z = src[c];
            dst[c][k] =
              ((1 - g) * ((1 - f) * z[l] + f * z[l + 1]) +
                g * ((1 - f) * z[l + w] + f * z[l + w + 1])) *
              (c < 2 ? velocityDecay : dyeDecay);
            if (c >= 2) pixels[4 * k + c - 2] = 255 * dst[c][k];
          }
        }
      [src, dst] = [dst, src];
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    },
    dispose() {
      gl.deleteTexture(texture);
    },
  };
}
