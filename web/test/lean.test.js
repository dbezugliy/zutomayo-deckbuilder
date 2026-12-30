import test from 'node:test'
import assert from 'node:assert/strict'
import { matrix, leaner, MOST } from '../src/lean.js'
const D = Math.PI / 180
const mul = (a, b) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]))
const spin = (axis, d) => { const c = Math.cos(d * D), s = Math.sin(d * D); return axis === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : [c, 0, s, 0, 1, 0, -s, 0, c] }
/** What a phone reports for a rotation: beta -180..180, gamma -90..90, as in the W3C spec. */
const angles = m => {
  let a, b, g
  if (m[8] > 0) { a = Math.atan2(-m[1], m[4]); b = Math.asin(m[7]); g = Math.atan2(-m[6], m[8]) }
  else { a = Math.atan2(m[1], -m[4]); b = -Math.asin(m[7]); b += b >= 0 ? -Math.PI : Math.PI; g = Math.atan2(m[6], -m[8]) }
  return [a / D, b / D, g / D]
}
const holds = { flat: [10, 0, 0], sitting: [200, 40, 5], upright: [30, 90, 0], 'past upright': [30, 105, -8], 'lying on your back, phone overhead': [120, 170, 4], 'on its side': [77, 20, 70] }
for (const [name, h] of Object.entries(holds)) test(`the card leans the way the phone does: ${name}`, () => {
  const base = matrix(...h)
  for (const [axis, by] of [['x', 15], ['x', -15], ['y', 15], ['y', -15]]) {
    const l = leaner(); l.read(...h, .016)
    for (let i = 1; i <= 20; i++) l.read(...angles(mul(base, spin(axis, by * i / 20))), .016)
    const [main, other] = axis === 'x' ? [l.x, l.y] : [l.y, l.x]
    assert.ok(Math.sign(main) === Math.sign(by) && Math.abs(main) > .03, `${axis} ${by}: ${main}`)
    assert.ok(Math.abs(other) < .012, `stays off the other axis: ${other}`)
    assert.ok(Math.abs(main) < Math.abs(by) * D * .6, 'never as far as the phone itself')
  }
})
test('a shaky hand does not move the card, and big turns stop at a limit', () => {
  const l = leaner(); for (let i = 0; i < 200; i++) l.read(0, 45 + Math.sin(i) * .9, Math.cos(i * 1.7) * .9, .016)
  assert.ok(Math.hypot(l.x, l.y) < .002)
  for (let i = 0; i < 60; i++) l.read(0, 45 + i * .8, 0, .016)
  assert.ok(l.x > .05 && l.x <= MOST)
})
test('a new way of holding the phone becomes level', () => {
  const l = leaner(); l.read(0, 30, 0, .016); for (let i = 0; i < 1200; i++) l.read(0, 50, 0, .016)
  assert.ok(Math.abs(l.x) < .01)
})
