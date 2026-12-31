// Small sounds made on the spot, so there are no audio files.
import { state } from './store.js'
let ac
const ctx = () => { ac ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac }
function noise(len, from, to, gain, at = 0) {
  const a = ctx(), t = a.currentTime + at, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = .9; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(a.destination); s.start(t)
}
function tone(hz, len, gain, at = 0, type = 'sine') { const a = ctx(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len) }
const play = f => (...x) => { if (state.sound) try { f(...x) } catch {} }
export const sfx = {
  press: play(() => noise(.06, 1500, 3200, .07)), crackle: play(() => noise(.05, 5200, 2600, .16)), rip: play(() => { noise(.34, 6500, 900, .5); noise(.18, 2400, 500, .3, .05) }), slide: play(() => noise(.14, 1800, 4200, .09)), flip: play(() => noise(.09, 900, 2600, .16)),
  rare: play(r => { const n = r === 'SE' ? [523, 659, 784, 1047, 1319, 1568, 2093] : r === 'UR' ? [523, 659, 784, 1047, 1319] : [659, 880, 1109]; n.forEach((h, i) => { tone(h, 1.1, .1, i * .075); tone(h * 2.003, .8, .03, i * .075) }) }),
  ping: play(() => { noise(.05, 3200, 1500, .3); tone(1240, .09, .08); noise(.5, 700, 1500, .05, .05) }),
  velcro: play(() => { for (let i = 0; i < 26; i++) noise(.022, 2400 + Math.random() * 2600, 1500, .16 + Math.random() * .16, i * .0125) }), hop: play(() => { noise(.025, 2600, 1200, .2); tone(980, .05, .07, 0, 'triangle') }), clack: play(v => { noise(.035, 3000, 1100, .5 * v); tone(860, .08, .17 * v, 0, 'triangle'); tone(190, .09, .12 * v) }),
  coin: play(() => { [0, .15, .27, .36, .43, .48, .52].forEach((at, i) => { noise(.03, 3000, 1300, .42 / (i + 1), at); tone(980 + i * 45, .07, .16 / (i + 1), at, 'triangle') }) }),
  tick: play(() => tone(1500, .05, .05, 0, 'square')), hit: play(n => { noise(.22, 420, 90, Math.min(.7, .25 + n / 160)); tone(82, .25, .28) }), good: play(() => { tone(784, .18, .07); tone(1175, .25, .07, .07) }), win: play(() => [523, 659, 784, 1047].forEach((h, i) => tone(h, .7, .12, i * .12))), lose: play(() => [392, 330, 262].forEach((h, i) => tone(h, .7, .12, i * .18))),
}
