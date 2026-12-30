// How far the phone has turned from the way it is being held. The three angles a phone reports jump and swap
// meaning when it is held upright or upside down, so they are turned into a rotation first, and the turn is
// measured around the screen's own axes. That gives the same answer sitting, standing or lying down.
const D = Math.PI / 180
/** Rotation matrix for a deviceorientation event, rows first. Screen axes: x right, y up, z out of the glass. */
export function matrix(alpha, beta, gamma) {
  const cA = Math.cos(alpha * D), sA = Math.sin(alpha * D), cB = Math.cos(beta * D), sB = Math.sin(beta * D), cG = Math.cos(gamma * D), sG = Math.sin(gamma * D)
  return [cA * cG - sA * sB * sG, -cB * sA, cG * sA * sB + cA * sG, cG * sA + cA * sB * sG, cA * cB, sA * sG - cA * cG * sB, -cB * sG, sB, cB * cG]
}
/** The turn from one rotation to another, around the screen's x and y axes, in radians. */
export function turned(from, to) {
  const rel = (r, c) => from[r] * to[c] + from[3 + r] * to[3 + c] + from[6 + r] * to[6 + c]
  const x = (rel(2, 1) - rel(1, 2)) / 2, y = (rel(0, 2) - rel(2, 0)) / 2, z = (rel(1, 0) - rel(0, 1)) / 2, sin = Math.hypot(x, y, z), cos = (rel(0, 0) + rel(1, 1) + rel(2, 2) - 1) / 2
  const k = sin > 1e-6 ? Math.atan2(sin, cos) / sin : 1
  return [x * k, y * k]
}
const blend = (a, b, k) => {
  const m = a.map((v, i) => v + (b[i] - v) * k), len = v => Math.hypot(...v) || 1
  const X = [m[0], m[3], m[6]].map((v, _, q) => v / len(q)), d = m[1] * X[0] + m[4] * X[1] + m[7] * X[2]
  let Y = [m[1] - d * X[0], m[4] - d * X[1], m[7] - d * X[2]]; const l = len(Y); Y = Y.map(v => v / l)
  const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]]
  return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]]
}
export const GAIN = .42, MOST = .2, QUIET = .02
/** Keeps a gentle, smoothed lean. read(event, seconds since the last one, screen angle) updates x and y. */
export function leaner() {
  let base = null
  return {
    x: 0, y: 0, reset() { base = null; this.x = this.y = 0 },
    read(a, b, g, dt, screen = 0) {
      const now = matrix(a || 0, b, g); base ??= now
      const [rx, ry] = turned(base, now); if (Math.hypot(rx, ry) > 1) { base = now; return }
      // However the phone is held becomes level over a few seconds.
      base = blend(base, now, Math.min(1, dt / 4))
      const c = Math.cos(screen * D), s = Math.sin(screen * D), soft = v => Math.abs(v) < QUIET ? 0 : Math.tanh((Math.abs(v) - QUIET) * GAIN / MOST) * MOST * Math.sign(v)
      const tx = soft(rx * c - ry * s), ty = soft(rx * s + ry * c), k = 1 - Math.exp(-dt / .14)
      this.x += (tx - this.x) * k; this.y += (ty - this.y) * k
    },
  }
}
