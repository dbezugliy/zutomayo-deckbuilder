// The decks tab: one deck case stands in the light with its best cards fanned behind it, the others wait in a row below.
// Move your finger to tilt the case, flick sideways for the next deck. Swipe up and the lid flips open under your finger,
// the cards rise out of the case and you are in the deck.
import { h, icon } from './ui.js'
import { buzz, byId, state } from './store.js'
import { full, still } from './foil.js'
import { check, DECK_SIZE } from './rules.js'
import { sfx } from './sound.js'

const glide = (ms, f, ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) => new Promise(done => { if (still()) { f(1); return done() } const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(ease(k)); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) })
const url = p => `url(${new URL(p, document.baseURI)})`

function tapeOf(name) {
  // Every strip of tape sits a little differently, always the same way for the same name.
  const seed = [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7), wide = [...name].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1.05 : .66), 0)
  return h('div', { class: 'tape', style: `--r:${((seed % 50) / 10 - 2.5).toFixed(1)}deg;--fs:${Math.max(.066, Math.min(.118, .76 / wide)).toFixed(3)}` }, h('b', {}, name))
}
/** The case. bend(0..1) opens it: first the flap comes away from the front, then flap and top swing back together. */
export function deckCase(cover, count, name) {
  const f = c => h('div', { class: 'dc-f ' + c }), cards = h('div', { class: 'dc-cards' }, Array.from({ length: Math.min(7, Math.ceil(count / 3)) }, (_, i) => h('i', { style: `--i:${i};${i ? '' : cover ? `background-image:${url(full(cover))}` : ''}` })))
  const front = f('front'); front.append(tapeOf(name)); const el = h('div', { class: 'dc' }, f('back'), f('left'), f('right'), f('floor'), f('in'), cards, front, h('div', { class: 'dc-top' }, h('i'), h('i'), h('div', { class: 'dc-flap' }, h('i'), h('i'))))
  el.bend = o => { const a = Math.min(1, o / .5), b = Math.max(0, (o - .42) / .58); el.style.setProperty('--flap', `${-90 + a * 104}deg`); el.style.setProperty('--top', `${-90 + b * 118}deg`) }; el.bend(0)
  return el
}

/** A closed case seen from one place only: just the three faces that show, each laid flat, so that a long row of them stays light. */
export const smallCase = name => h('div', { class: 'small-case' }, h('i', { class: 'r' }), h('i', { class: 't' }), h('i', { class: 'f' }, tapeOf(name)))
const REST = [-17, -30]

/** One deck in the light. list: the decks, at: the id to start with, best(d): its cards, most beautiful first; open(d) shows the deck, add() makes a new one, chose(d) tells which one is on show. */
export function spotlight(list, at, { best, open, add, chose }) {
  let i = Math.max(0, list.findIndex(d => d.id === at)), busy = false, turn = 0, box, bend = 0
  const spot = h('div', { class: 'case-spot' }), stage = h('div', { class: 'case-stage', role: 'button', tabindex: 0 }, h('div', { class: 'case-beam' }), h('div', { class: 'floor-glow' }), spot), title = h('h2', {}), about = h('p', {})
  const minis = list.map((d, k) => h('button', { class: 'case-mini', 'aria-label': d.name, onclick: () => pick(k) }, smallCase(d.name))), row = h('div', { class: 'case-row' }, minis, h('button', { class: 'case-mini fresh', 'aria-label': 'New deck', onclick: add }, icon('plus', 22)))
  const el = h('div', { class: 'spotlight' }, stage, h('div', { class: 'spot-name', 'aria-live': 'polite' }, title, about), row)
  const lie = () => { box.style.setProperty('--rx', `${REST[0] + y}deg`); box.style.setProperty('--ry', `${REST[1] + x}deg`) }
  let x = 0, y = 0, X = 0, Y = 0, run = 0
  const step = () => { x += (X - x) * .22; y += (Y - y) * .22; if (Math.abs(X - x) + Math.abs(Y - y) < .05) { x = X; y = Y; run = 0 } else run = requestAnimationFrame(step); lie() }, go = () => { if (still()) { x = X; y = Y; lie() } else run ||= requestAnimationFrame(step) }

  /** Puts deck i on the stage. way: the side it comes from, 0 when it simply stands there. */
  function set(way) {
    const d = list[i]; turn++; minis.forEach((m, k) => m.setAttribute('aria-current', String(k === i))); const m = minis[i]; if (m) row.scrollTo({ left: m.offsetLeft - row.clientWidth / 2 + m.offsetWidth / 2, behavior: way && !still() ? 'smooth' : 'instant' })
    if (!d) { stage.setAttribute('aria-label', 'New deck'); spot.replaceChildren(h('div', { class: 'spot-new' }, icon('plus', 34))); title.textContent = 'Your first deck'; about.textContent = '20 cards, at most 2 of the same card'; return }
    chose(d); const c = check(d, byId, state.owned), ids = best(d), n = Math.min(5, ids.length)
    stage.setAttribute('aria-label', `${d.name}, ${c.n} of ${DECK_SIZE} cards. Open`)
    title.textContent = d.name; about.textContent = c.legal ? `${c.n} cards · swipe up to open` : c.n < DECK_SIZE ? `${c.n} of ${DECK_SIZE} cards` : 'Needs a look'; about.className = c.legal ? '' : 'todo'
    // The first card in the middle, the next ones beside it, left and right in turn.
    const fan = ids.slice(0, n).map((id, k) => { const side = (k + 1 >> 1) * (k % 2 ? -1 : 1), a = (side + (n % 2 ? 0 : .5)) * 27, r = a * Math.PI / 180; return h('div', { class: 'case-card', style: `--x:${(195 + Math.sin(r) * 168).toFixed(1)};--y:${(244 - Math.cos(r) * 176).toFixed(1)};--a:${(a * .8).toFixed(1)}deg;--k:${k};z-index:${5 - Math.abs(side)}` }, h('img', { src: full(id), alt: '', draggable: false })) })
    box = deckCase(ids[0], c.n, d.name); x = y = X = Y = 0; lie()
    const near = [-1, 1].map(s => list[i + s] && h('div', { class: 'case-near ' + (s < 0 ? 'l' : 'r') }, smallCase(list[i + s].name)))
    spot.replaceChildren(...[...near, ...fan, h('div', { class: 'main-case' }, box)].filter(Boolean))
    el.classList.remove('enter'); lid(0); if (!way) return
    spot.style.setProperty('--from', `${way * 70}px`); spot.classList.remove('come'); void spot.offsetWidth; spot.classList.add('come')
  }
  /** Opens the lid as far as o, 0 to 1; the cards behind it rise out of its way. */
  function lid(o) { bend = o; box.bend(o); spot.style.setProperty('--lid', o.toFixed(3)) }
  const drop = ms => { const o = bend, my = turn; if (o) glide(ms, k => { if (my === turn && !busy) lid(o * (1 - k)) }).then(() => { if (my === turn && !busy) sfx.press() }) }
  function pick(k) { if (busy || k === i || !list[k]) return; const way = k > i ? 1 : -1; i = k; buzz(8); sfx.slide(); set(way) }
  async function enter() {
    if (busy) return; if (!list[i]) return add(); busy = true; const d = list[i], o = bend, my = turn; X = 0; Y = -6; go(); if (o < .1) sfx.velcro(); buzz(30)
    await glide(Math.max(160, 430 * (1 - o)), k => { if (my === turn) lid(o + (1 - o) * k) }); box.classList.add('up'); sfx.slide(); await new Promise(r => setTimeout(r, still() ? 0 : 240)); el.classList.add('enter')
    await new Promise(r => setTimeout(r, still() ? 0 : 280)); busy = false; if (el.isConnected) open(d)
  }

  let from = null, moved = false; const soft = (v, most) => Math.tanh(v / 95) * most
  stage.onpointerdown = e => { if (busy || from || !list[i]) return; from = [e.clientX, e.clientY, e.timeStamp, e.pointerId]; moved = false; turn++; stage.setPointerCapture(e.pointerId) }
  stage.onpointermove = e => { if (!from || busy || e.pointerId !== from[3]) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!moved && Math.hypot(dx, dy) < 6) return; moved = true; X = soft(dx, 34); Y = soft(-dy, 20)
    // Pulled up, the velcro holds the lid for a moment, then it follows the finger.
    const pull = Math.abs(dx) < -dy ? Math.max(0, -dy - 26) : 0, o = Math.min(1, pull / 150); if (o || bend) { if (o >= .1 && bend < .1) { sfx.velcro(); buzz(18) } lid(o); X *= .3; Y = Math.min(Y, 8) } go(); if (o > .72) { from = null; enter() } }
  stage.onpointerup = stage.onpointercancel = e => {
    if (!from || e.pointerId !== from[3]) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], ms = Math.max(16, e.timeStamp - from[2]), side = Math.abs(dx) > Math.abs(dy) * 1.2; from = null; X = Y = 0; go(); if (busy) return; if (e.type !== 'pointerup') return drop(220)
    if ((!moved && ms < 350) || (-dy > 26 && -dy > Math.abs(dx) * 1.2 && -dy / ms > .3) || bend > .4) enter(); else if (bend) drop(260); else if (side && Math.abs(dx) > 34 && Math.abs(dx) / ms > .35) pick(i + (dx < 0 ? 1 : -1))
  }
  stage.onclick = () => { if (!list[i]) add() }
  stage.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enter() } else if (e.key === 'ArrowRight') pick(i + 1); else if (e.key === 'ArrowLeft') pick(i - 1) }
  /** back: the deck was just open, so its lid falls shut again. */
  el.start = back => { set(0); if (back && list[i] && !still()) { lid(1); setTimeout(() => drop(340), 160) } }; return el
}
