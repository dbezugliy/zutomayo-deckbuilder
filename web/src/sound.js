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
  crackle: play(() => noise(.05, 5200, 2600, .16)), rip: play(() => { noise(.34, 6500, 900, .5); noise(.18, 2400, 500, .3, .05) }), slide: play(() => noise(.14, 1800, 4200, .09)), flip: play(() => noise(.09, 900, 2600, .16)),
  rare: play(r => { const n = r === 'SE' ? [523, 659, 784, 1047, 1319, 1568, 2093] : r === 'UR' ? [523, 659, 784, 1047, 1319] : [659, 880, 1109]; n.forEach((h, i) => { tone(h, 1.1, .1, i * .075); tone(h * 2.003, .8, .03, i * .075) }) }),
  ping: play(() => { for (const [f, g] of [[2380, .09], [3870, .05], [6120, .03]]) tone(f, 1.3, g) }), coin: play(() => { for (let i = 0; i < 6; i++) { const at = [0, .16, .28, .37, .44, .49][i]; noise(.04, 5200, 2800, .22 / (i + 1), at); tone(1950 + i * 60, .2, .07 / (i + 1), at) } }),
  tick: play(() => tone(1500, .05, .05, 0, 'square')), hit: play(n => { noise(.22, 420, 90, Math.min(.7, .25 + n / 160)); tone(82, .25, .28) }), good: play(() => { tone(784, .18, .07); tone(1175, .25, .07, .07) }), win: play(() => [523, 659, 784, 1047].forEach((h, i) => tone(h, .7, .12, i * .12))), lose: play(() => [392, 330, 262].forEach((h, i) => tone(h, .7, .12, i * .18))),
}
