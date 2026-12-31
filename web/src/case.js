// The decks tab: one ZUTOMAYO CARD deck case for every deck, its name on masking tape. Hold a case and move your finger
// to tilt it; swipe up and the velcro lets go, the flap swings back and you are in the deck.
import { h, icon } from './ui.js'
import { buzz, byId, state } from './store.js'
import { full, still } from './foil.js'
import { check, DECK_SIZE } from './rules.js'
import { sfx } from './sound.js'

const glide = (ms, f, ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) => new Promise(done => { if (still()) { f(1); return done() } const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(ease(k)); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) })
const url = p => `url(${new URL(p, document.baseURI)})`

/** The case. bend(0..1) opens it: first the flap comes away from the front, then flap and top swing back together. */
export function deckCase(cover, count, name) {
  const f = c => h('div', { class: 'dc-f ' + c }), cards = h('div', { class: 'dc-cards' }, Array.from({ length: Math.min(7, Math.ceil(count / 3)) }, (_, i) => h('i', { style: `--i:${i};${i ? '' : cover ? `background-image:${url(full(cover))}` : ''}` })))
  // Every strip of tape sits a little differently, always the same way for the same name.
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7), wide = [...name].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1.05 : .66), 0)
  const tape = h('div', { class: 'tape', style: `--r:${((seed % 50) / 10 - 2.5).toFixed(1)}deg;--fs:${Math.max(.066, Math.min(.118, .76 / wide)).toFixed(3)}` }, h('b', {}, name))
  const front = f('front'); front.append(tape); const el = h('div', { class: 'dc' }, f('back'), f('left'), f('right'), f('floor'), f('in'), cards, front, h('div', { class: 'dc-top' }, h('i'), h('i'), h('div', { class: 'dc-flap' }, h('i'), h('i'))))
  el.bend = o => { const a = Math.min(1, o / .5), b = Math.max(0, (o - .42) / .58); el.style.setProperty('--flap', `${-90 + a * 104}deg`); el.style.setProperty('--top', `${-90 + b * 118}deg`) }; el.bend(0)
  return el
}

/** All the cases, two in a row. open(d, back) shows the deck and calls back when it is closed; add() makes a new one. */
export function cases(list, coverOf, open, add) {
  const el = h('div', { class: 'cases' }); let busy = false
  for (const d of list) {
    const c = check(d, byId, state.owned), box = deckCase(coverOf(d), c.n, d.name), slot = h('div', { class: 'slot', role: 'button', tabindex: 0, 'aria-label': `${d.name}, ${c.n} of ${DECK_SIZE} cards. Open` }, box)
    const bay = h('div', { class: 'bay' }, slot, h('p', { class: c.legal ? '' : 'todo' }, c.legal ? `${c.n} cards` : c.n < DECK_SIZE ? `${c.n} of ${DECK_SIZE} cards` : 'Needs a look')); hold(bay, slot, box, d); el.append(bay)
  }
  el.append(h('div', { class: 'bay fresh' }, h('button', { class: 'slot new', onclick: add }, icon('plus', 26), h('span', {}, 'New deck'))))

  function hold(bay, slot, box, d) {
    // x and y are the tilt, X and Y where the finger wants it; the case follows softly and settles back when let go.
    let from = null, x = 0, y = 0, X = 0, Y = 0, run = 0, flap = 0, moved = false
    const show = () => { box.style.setProperty('--ry', `${x}deg`); box.style.setProperty('--rx', `${y}deg`) }, step = () => { x += (X - x) * .22; y += (Y - y) * .22; if (Math.abs(X - x) + Math.abs(Y - y) < .05) { x = X; y = Y; run = 0 } else run = requestAnimationFrame(step); show() }, go = () => { if (still()) { x = X; y = Y; show() } else run ||= requestAnimationFrame(step) }
    const soft = (v, most) => Math.tanh(v / 95) * most, rest = () => { X = Y = 0; go(); if (flap) { const o = flap; flap = 0; glide(200, k => { if (!busy) box.bend(o * (1 - k)) }); sfx.press() } }
    slot.onpointerdown = e => { if (busy || from) return; from = [e.clientX, e.clientY, e.timeStamp, e.pointerId]; moved = false; slot.setPointerCapture(e.pointerId) }
    slot.onpointermove = e => {
      if (!from || busy || e.pointerId !== from[3]) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true
      X = soft(dx, 30); Y = soft(-dy, 22); go()
      // Pulled up, the velcro holds the flap for a moment. Then it gives.
      const up = Math.abs(dx) < -dy ? Math.max(0, -dy - 34) : 0; if (up || flap) { flap = Math.min(.07, up * .0011); box.bend(flap) } if (up > 62) unfold()
    }
    slot.onpointerup = slot.onpointercancel = e => {
      if (!from || e.pointerId !== from[3]) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], ms = Math.max(16, e.timeStamp - from[2]); from = null; if (busy) return
      if (e.type === 'pointerup' && ((!moved && ms < 350) || (-dy > 26 && -dy > Math.abs(dx) * 1.2 && -dy / ms > .3))) unfold(); else rest()
    }
    slot.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); unfold() } }
    async function unfold() {
      if (busy) return; busy = true; from = null; const o = flap; flap = 0; X = 0; Y = -16; go(); bay.classList.add('open'); sfx.velcro(); buzz(35)
      await glide(480, k => box.bend(o + (1 - o) * k)); sfx.slide(); box.classList.add('up'); await new Promise(r => setTimeout(r, still() ? 0 : 260)); if (!el.isConnected) return
      open(d, () => { box.classList.remove('up'); X = Y = 0; go(); glide(360, k => box.bend(1 - k)).then(() => { sfx.press(); buzz(12); bay.classList.remove('open'); busy = false }) })
    }
  }
  return el
}
