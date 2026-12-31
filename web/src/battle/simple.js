// The simple view, laid out from the player's own sketch: the hours in an arc on top, the two Characters large in the
// middle, three zones above and below them, and the mat's HP tracks down the sides. Night and day light the whole screen.
import { h } from '../ui.js'
import { nightAt, SPACES } from './engine.js'
import { markSvg } from './marks.js'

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
  return { at, top, k, hp: [{ x: WIDE - 9 - h0 * TRACK, y: t0, w: h0 * TRACK, h: h0 }, { x: 9, y: t1, w: h1 * TRACK, h: h1 }], atk: [{ x: mid + char0 / 2 + 4, y: y3 + char0 * 1.397 * .5 }, { x: mid - char1 / 2 - 4, y: y2 + char1 * 1.397 * .5 }] }
}

/** The concrete view: two halves that mirror each other at a dotted line. Both attacks and both 100s meet at the line,
    both names and both 0s are at the far ends. Your row of zones is theirs turned half round, as across a real table. */
export function stonePlan(H) {
  const band = H < 500 ? 58 : 74, k = Math.max(.55, Math.min(1.16, (H - band - 80) / 486)), box = (x, y, w) => ({ x, y, w, h: w * 1.397, rot: 0 }), z = 46 * k, c1 = 122 * k, c0 = 134 * k, zh = z * 1.397
  const spare = Math.max(0, H - band - 80 - 486 * k) / 5, y1 = band + 10 + spare, y2 = y1 + zh + 17 + spare, line = y2 + c1 * 1.397 + 10, y3 = line + 10, y4 = y3 + c0 * 1.397 + 10 + spare
  const x = { pc: 8, a: 172 - z * 1.5 - 5, b: 172 - z / 2, c: 172 + z / 2 + 5, deck: WIDE - 8 - z, ab: WIDE - 8 - z * 2 - 18 }, at = [{ bz: box(WIDE / 2 - c0 / 2, y3, c0) }, { bz: box(WIDE / 2 - c1 / 2, y2, c1) }]
  for (const n in x) { at[0][n] = box(x[n], y4, z); at[1][n] = box(WIDE - x[n] - z, y1, z) }
  const side = WIDE / 2 + c0 / 2 + 5; return { at, top: band, k, line, side, spread: Math.max(12, x.a - 8 - x.pc - z), hp: [{ x: 18, y: y3 + 3, w: 44, h: c0 * 1.397 - 3 }, { x: 18, y: y2, w: 44, h: c1 * 1.397 - 3 }], atk: [{ x: side, y: line + 10 }, { x: side, y: line - 64 }], name: [y3 + c0 * 1.397, y2] }
}

/** The hours. The present one is large in the middle; those to come wait on the right and pass over to the left. */
export function hours() {
  const art = (cls, p) => { const n = h('div', { class: 'hr ' + cls }); n.innerHTML = markSvg(p); return n }, marks = Array.from({ length: SPACES }, (_, p) => art(nightAt(p) ? 'night' : 'day', p)), lines = [4.5, 13.5].map(p => { const l = h('div', { class: 'hr-line' }); l.p = p; return l }), sum = h('b', { class: 'hr-sum' }), arch = h('div', { class: 'hr-arch' }), el = h('div', { class: 'hours', 'aria-hidden': 'true' }, arch, lines, marks, sum)
  // All of them stand on one round arch, with the present hour at the top of it.
  const R = 430, TOP = 33, near = p => ((p - now + 9 + SPACES * 3) % SPACES) - 9, turn = o => Math.sign(o) * (Math.abs(o) <= 1 ? Math.abs(o) * 10.6 : 10.6 + (Math.abs(o) - 1) * 4.85), place = o => { const a = turn(o) * Math.PI / 180; return [WIDE / 2 + R * Math.sin(a), TOP + R * (1 - Math.cos(a))] }; let now = 0, run = 0, flat = false
  arch.innerHTML = `<svg viewBox="0 0 390 100" fill="none" stroke="currentColor"><circle cx="195" cy="${TOP + R}" r="${R + 25}" stroke-width="1.2"/><circle cx="195" cy="${TOP + R}" r="${R + 21.5}" stroke-width=".7"/><circle cx="195" cy="${TOP + R}" r="${R - 21}" stroke-width=".8" stroke-dasharray="1.5 5"/></svg>`
  function draw(t) {
    now = ((t % SPACES) + SPACES) % SPACES
    // On the concrete they stand in one straight row, the present hour large in the middle.
    if (flat) {
      const at = o => WIDE / 2 + Math.sign(o) * (Math.abs(o) <= 1 ? Math.abs(o) * 48 : 48 + (Math.abs(o) - 1) * 37)
      marks.forEach((m, p) => { const o = near(p), a = Math.abs(o); m.style.transform = `translate(${at(o)}px,${flat}px) translate(-50%,-50%) scale(${a >= 1 ? .35 : .82 - a * .47})`; m.style.opacity = a > 4.8 ? 0 : a > 4.1 ? (4.8 - a) / .7 : 1; m.classList.toggle('now', a < .5) })
      lines.forEach(l => { const o = near(l.p); l.style.transform = `translate(${at(o)}px,${flat}px) translate(-50%,-50%)`; l.style.opacity = Math.abs(o) > 4.4 ? 0 : 1 }); return
    }
    marks.forEach((m, p) => { const o = near(p), a = Math.abs(o), s = a >= 1 ? .46 : 1 - a * .54, [x, y] = place(o); m.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg) scale(${s})`; m.style.opacity = a > 4.8 ? 0 : a > 4.1 ? (4.8 - a) / .7 : 1; m.classList.toggle('now', a < .5) })
    lines.forEach(l => { const o = near(l.p), [x, y] = place(o); l.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg)`; l.style.opacity = Math.abs(o) > 4.4 ? 0 : 1 })
  }
  /** Moves on to space p, the short way round. */
  const go = (p, ms) => new Promise(done => {
    const from = now, d = ((p - from + SPACES * 1.5) % SPACES) - SPACES / 2, me = ++run, t0 = performance.now(); if (ms < 20) { draw(p); return done() }
    const step = t => { if (me !== run) return done(); const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; draw(from + d * e); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step)
  })
  draw(0); return { el, draw, go, sum, /** The height of the straight row, or false for the arch. */ row(y) { if (flat !== y) { flat = y; draw(now) } }, get now() { return now } }
}

/** HP as on the mat: the printed track and the round counter that lies on it. Your 0 is at the bottom, theirs at the top,
    as it is for two players who face each other. The numbers are the mat's own, cut out one by one. */
export function hpBar(w) {
  const mag = h('div', { class: 'sp-mag' }), n = h('b'), who = h('span'), at = v => .06 + (100 - v) / 100 * .853, place = v => w ? 1 - at(v) : at(v)
  const cut = (y, to, wide) => h('i', { style: `top:${to * 100}%;--y:${y};--n:${wide}` }), track = h('div', { class: 'sp-track' }, Array.from({ length: 11 }, (_, i) => h('u', { style: `top:${place(i * 10) * 100}%` })), Array.from({ length: 11 }, (_, i) => cut(at(i * 10), place(i * 10), .62)), cut(.98, w ? .021 : .979, .7))
  const el = h('div', { class: 'sp-hp ' + (w ? 'them' : 'me') }, track, mag, n, who); let w_ = 30, h_ = 280, now = null
  const lay = () => { const m = Math.round(Math.max(w_ * 1.4, 42)), y = h_ * place(Math.max(0, Math.min(100, now ?? 100))); el.style.setProperty('--m', m + 'px'); mag.style.transform = n.style.transform = `translate(${Math.round(w_ / 2 - m / 2)}px,${Math.round(y - m / 2)}px)` }
  return { el,
    /** The counter's place is worked out in whole pixels from the size plan() gave the track. */
    size(s) { w_ = s.w; h_ = s.h; el.style.setProperty('--w', w_ + 'px'); el.style.setProperty('--h', h_ + 'px'); el.classList.remove('moving'); lay() },
    set(hp, name, first) { if (hp !== now) { el.classList.toggle('moving', now !== null); now = hp; lay() } n.textContent = hp; who.textContent = name; el.classList.toggle('low', hp <= 30); el.classList.toggle('first', first) } }
}
/** HP on the concrete: a dot for every ten and the present value in a large circle. The 0 is at your far end of the table. */
export function dotBar(w) {
  const dots = Array.from({ length: 11 }, () => h('i')), big = h('b'), zero = h('span', { class: 'z' }, '0'), el = h('div', { class: 'st-hp ' + (w ? 'them' : 'me') }, dots, big, zero); let h_ = 178, now = null
  const lay = () => {
    const cur = Math.max(0, Math.min(100, now ?? 100)), on = dots.map((d, i) => ({ d, v: i * 10, s: h_ < 150 ? 6 : 9 })).filter(q => q.v !== cur), all = [...on, { d: big, v: cur, s: 46 }].sort((a, b) => w ? a.v - b.v : b.v - a.v), gap = (h_ - all.reduce((n, q) => n + q.s, 0)) / (all.length - 1); let y = 0
    dots.forEach((d, i) => { d.hidden = i * 10 === cur; d.classList.toggle('off', i * 10 > cur) }); for (const q of all) { q.d.style.transform = `translate(-50%,-50%) translateY(${(y + q.s / 2).toFixed(1)}px)`; y += q.s + gap }
  }
  return { el, size(s) { h_ = s.h; el.classList.toggle('small', h_ < 150); el.classList.remove('moving'); lay() }, set(hp) { if (hp !== now) { el.classList.toggle('moving', now !== null); now = hp; lay() } big.textContent = hp; el.classList.toggle('low', hp <= 30) } }
}
