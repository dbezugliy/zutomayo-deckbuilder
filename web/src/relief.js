// Bumps and grooves on things that turn: the booster box, packs and the deck case. tools/build_relief.py bakes how
// steep the surface is to the right and down; here the light is worked out from how the thing is turned, so ridges
// catch it on one side and then the other, like a normal map in a game.
import { h } from './ui.js'

/** The layers for one face: lit from the left and right, from above and below. mask cuts them to a picture's shape. */
export const relief = (map, mask) => h('div', { class: `rel rel-${map}`, 'aria-hidden': 'true' }, ['xp', 'xn', 'yp', 'yn'].map(k => h('i', { class: k, style: mask ? `-webkit-mask-image:url(${mask});mask-image:url(${mask})` : '' })))
const SUN = [-.62, -.60, .50], rad = Math.PI / 180
/** Lights a face. turn and tip are the object's angles in degrees, yaw and pitch the face's own on the object. */
export function shine(face, turn, tip, yaw = 0, pitch = 0) {
  const rx = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)], ry = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]
  const to = v => { const w = rx(ry(rx(v, pitch * rad), (yaw + turn) * rad), tip * rad); return w[0] * SUN[0] + w[1] * SUN[1] + w[2] * SUN[2] }, x = to([1, 0, 0]) * 1.25, y = to([0, 1, 0]) * 1.25, s = face.style
  s.setProperty('--xp', Math.max(0, x).toFixed(3)); s.setProperty('--xn', Math.max(0, -x).toFixed(3)); s.setProperty('--yp', Math.max(0, y).toFixed(3)); s.setProperty('--yn', Math.max(0, -y).toFixed(3))
}
