// The simple view, laid out from the player's own sketch: the hours in an arc on top, the two Characters large in the
// middle, three zones above and below them, and the mat's HP tracks down the sides. Night and day light the whole screen.
import { h } from '../ui.js'
import { nightAt, SPACES } from './engine.js'

export const WIDE = 390
const TRACK = 84 / 792 // The HP track as it is printed on the mat, width to height.
/** Where everything goes on a field 390 wide and as high as the screen allows. */
export function plan(H) {
  const top = H < 470 ? 76 : 90, k = Math.max(.6, Math.min(1.16, (H - top - 4) / 536)), at = [], box = (x, y, w) => ({ x, y, w, h: w * 1.397, rot: 0 })
  const zone1 = 45 * k, char1 = 124 * k, char0 = 146 * k, zone0 = 50 * k, gap = 7 * k, y1 = top, y2 = y1 + zone1 * 1.397 + gap, y3 = y2 + char1 * 1.397 + gap * 1.2, y4 = y3 + char0 * 1.397 + gap, mid = WIDE / 2, step1 = zone1 + 7, step0 = zone0 + 7, low = 24 * k
  // The HP tracks run down the outer edges: theirs on the left, yours on the right, as on two mats that face each other.
  const t1 = y1 + low + 6, h1 = y4 - 12 - t1, t0 = y1 + low + zone1 * 1.397 + 26, h0 = H - 4 - t0, edge = Math.max(h1, h0) * TRACK + 16
  at[1] = { a: box(mid + step1 - zone1 / 2, y1, zone1), b: box(mid - zone1 / 2, y1, zone1), c: box(mid - step1 - zone1 / 2, y1, zone1), deck: box(edge + 3, y1 + low, zone1), pc: box(WIDE - 8 - zone1, y1 + low, zone1), bz: box(mid - char1 / 2, y2, char1), ab: box(WIDE - edge - 3 - zone1, y2 + char1 * .42, zone1) }
  at[0] = { a: box(mid - step0 - zone0 / 2, y4, zone0), b: box(mid - zone0 / 2, y4, zone0), c: box(mid + step0 - zone0 / 2, y4, zone0), deck: box(WIDE - edge - 3 - zone0, y4, zone0), pc: box(8, y4, zone0), bz: box(mid - char0 / 2, y3, char0), ab: box(edge + 3, y4 - gap - 8 - zone0 * 1.397, zone0) }
  return { at, top, k, hp: [{ x: WIDE - 9 - h0 * TRACK, y: t0, w: h0 * TRACK, h: h0 }, { x: 9, y: t1, w: h1 * TRACK, h: h1 }], atk: [{ x: mid + char0 / 2 + 2, y: y3 + char0 * 1.397 * .76 }, { x: mid + char1 / 2 + 2, y: y2 + char1 * 1.397 * .76 }] }
}

/** The hours. The present one is large in the middle; those to come wait on the right and pass over to the left. */
export function hours() {
  const art = (cls, p) => h('div', { class: 'hr ' + cls }, h('i', { style: `-webkit-mask-position:${p / 17 * 100}% 0;mask-position:${p / 17 * 100}% 0` })), marks = Array.from({ length: SPACES }, (_, p) => art(nightAt(p) ? 'night' : 'day', p)), lines = [4.5, 13.5].map(p => { const l = h('div', { class: 'hr-line' }); l.p = p; return l }), sum = h('b', { class: 'hr-sum' }), arch = h('div', { class: 'hr-arch' }), el = h('div', { class: 'hours', 'aria-hidden': 'true' }, arch, lines, marks, sum)
  // All of them stand on one round arch, with the present hour at the top of it.
  const R = 430, TOP = 33, near = p => ((p - now + 9 + SPACES * 3) % SPACES) - 9, turn = o => Math.sign(o) * (Math.abs(o) <= 1 ? Math.abs(o) * 10.6 : 10.6 + (Math.abs(o) - 1) * 4.85), place = o => { const a = turn(o) * Math.PI / 180; return [WIDE / 2 + R * Math.sin(a), TOP + R * (1 - Math.cos(a))] }; let now = 0, run = 0
  arch.innerHTML = `<svg viewBox="0 0 390 100" fill="none" stroke="currentColor"><circle cx="195" cy="${TOP + R}" r="${R + 25}" stroke-width="1.2"/><circle cx="195" cy="${TOP + R}" r="${R + 21.5}" stroke-width=".7"/><circle cx="195" cy="${TOP + R}" r="${R - 21}" stroke-width=".8" stroke-dasharray="1.5 5"/></svg>`
  function draw(t) {
    now = ((t % SPACES) + SPACES) % SPACES
    marks.forEach((m, p) => { const o = near(p), a = Math.abs(o), s = a >= 1 ? .46 : 1 - a * .54, [x, y] = place(o); m.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg) scale(${s})`; m.style.opacity = a > 4.8 ? 0 : a > 4.1 ? (4.8 - a) / .7 : 1; m.classList.toggle('now', a < .5) })
    lines.forEach(l => { const o = near(l.p), [x, y] = place(o); l.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg)`; l.style.opacity = Math.abs(o) > 4.4 ? 0 : 1 })
  }
  /** Moves on to space p, the short way round. */
  const go = (p, ms) => new Promise(done => {
    const from = now, d = ((p - from + SPACES * 1.5) % SPACES) - SPACES / 2, me = ++run, t0 = performance.now(); if (ms < 20) { draw(p); return done() }
    const step = t => { if (me !== run) return done(); const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; draw(from + d * e); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step)
  })
  draw(0); return { el, draw, go, sum, get now() { return now } }
}

/** HP as on the mat: the printed track from 100 down to 0, and the round counter that lies on it. */
export function hpBar(w) {
  const mag = h('div', { class: 'sp-mag' }), n = h('b'), who = h('span'), el = h('div', { class: 'sp-hp ' + (w ? 'them' : 'me') }, h('div', { class: 'sp-track' }), mag, n, who); let w_ = 30, h_ = 280, now = null
  const lay = () => { const m = Math.round(Math.max(w_ * 1.4, 42)), y = h_ * (.913 - Math.max(0, Math.min(100, now ?? 100)) / 100 * .853); el.style.setProperty('--m', m + 'px'); mag.style.transform = n.style.transform = `translate(${Math.round(w_ / 2 - m / 2)}px,${Math.round(y - m / 2)}px)` }
  return { el,
    /** The counter's place is worked out in whole pixels from the size plan() gave the track. */
    size(s) { w_ = s.w; h_ = s.h; el.classList.remove('moving'); lay() },
    set(hp, name, first) { if (hp !== now) { el.classList.toggle('moving', now !== null); now = hp; lay() } n.textContent = hp; who.textContent = name; el.classList.toggle('low', hp <= 30); el.classList.toggle('first', first) } }
}
