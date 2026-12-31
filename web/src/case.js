// The decks tab: a concrete shelf with one ZUTOMAYO CARD deck case for every deck. Pull a case down and it tilts out of
// the shelf and comes to you; pull its flap up and the velcro lets go.
import { h, iconButton, button, layer, icon } from './ui.js'
import { buzz, byId, state } from './store.js'
import { full, thumb, still } from './foil.js'
import { check, DECK_SIZE } from './rules.js'
import { sfx } from './sound.js'
import { relief, shine } from './relief.js'

const glide = (ms, f, ease = k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2) => new Promise(done => { if (still()) { f(1); return done() } const t0 = performance.now(), step = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(ease(k)); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step) })
const url = p => `url(${new URL(p, document.baseURI)})`

/** The case. bend(0..1) opens it: first the flap comes away from the front, then flap and top swing back together. */
export function deckCase(cover, count, near) {
  const f = c => h('div', { class: 'dc-f ' + c }, near && ['back', 'left', 'right'].includes(c) ? relief('case') : ''), cards = h('div', { class: 'dc-cards' }, Array.from({ length: Math.min(7, Math.ceil(count / 3)) }, (_, i, l) => h('i', { style: `--i:${i};${i ? '' : cover ? `background-image:${url(full(cover))}` : ''}` })))
  const el = h('div', { class: 'dc' }, f('back'), f('left'), f('right'), f('floor'), f('in'), cards, h('div', { class: 'dc-f front' }, near ? relief('case', new URL('case/front.webp', document.baseURI)) : ''), h('div', { class: 'dc-top' }, h('i'), h('i', {}, near ? relief('case') : ''), h('div', { class: 'dc-flap' }, h('i'), h('i', {}, near ? relief('flap', new URL('case/flap.webp', document.baseURI)) : ''))))
  /** Moves the light over the grooves for the way the case is turned. */
  const faces = [['.front', 0, 0], ['.back', 180, 0], ['.left', -90, 0], ['.right', 90, 0], ['.dc-top>i:nth-child(2)', 0, 90], ['.dc-flap>i:nth-child(2)', 0, 0]].map(([q, a, b]) => [el.querySelector(q), a, b]); el.light = (turn, tip) => { for (const [n, a, b] of faces) shine(n, turn, tip, a, b) }; if (near) el.light(0, -3)
  el.bend = o => { const a = Math.min(1, o / .5), b = Math.max(0, (o - .42) / .58); el.style.setProperty('--flap', `${-90 + a * 104}deg`); el.style.setProperty('--top', `${-90 + b * 118}deg`) }; el.bend(0)
  return el
}

/** Dust in the light that falls across the shelf: slow, soft, some of it close and out of focus. */
function dust() {
  const c = h('canvas', { class: 'dust', 'aria-hidden': 'true' }); if (still()) return c; const x = c.getContext('2d'), R = Math.random, make = () => ({ x: R(), y: R(), z: R() ** 2, a: R() * 7, v: .006 + R() * .012, t: R() * 9 }), bits = Array.from({ length: 46 }, make); let last = 0
  const frame = t => {
    if (!c.isConnected && last) return; requestAnimationFrame(frame); if (t - last < 32 || !c.offsetParent) return; const dt = Math.min(.1, (t - last) / 1000); last = t; const w = c.clientWidth, hh = c.clientHeight, r = Math.min(devicePixelRatio || 1, 2); if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(hh * r) }
    x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, hh); x.globalCompositeOperation = 'lighter'
    for (const b of bits) {
      b.t += dt; b.x += (Math.sin(b.t * .31 + b.a) * .010 + .005) * dt * (1 + b.z); b.y += (Math.cos(b.t * .23 + b.a) * .009 + b.v * .6) * dt * (1 + b.z); if (b.y > 1.03) { b.y = -.03; b.x = R() } if (b.x > 1.03) b.x = -.03; if (b.x < -.03) b.x = 1.03
      // Bright only inside the beam, and each speck glints as it turns.
      const beam = Math.max(0, 1 - Math.abs(b.x + b.y * .42 - .62) / .46), size = .8 + b.z * 5.5, glow = (.16 + beam * .85) * (.55 + .45 * Math.sin(b.t * 1.7 + b.a * 3)) * (1 - b.z * .72), px = b.x * w, py = b.y * hh, g = x.createRadialGradient(px, py, 0, px, py, size); g.addColorStop(0, `rgba(246,246,255,${glow})`); g.addColorStop(b.z > .3 ? .7 : .35, `rgba(232,234,255,${glow * .55})`); g.addColorStop(1, 'rgba(232,234,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, size, 0, 7); x.fill()
    }
  }; requestAnimationFrame(frame); return c
}
/** Rows of cases on boards. open(d, back) shows the deck; add() makes a new one. */
export function shelf(list, coverOf, open, add) {
  const el = h('div', { class: 'shelf' }), PER = 3, spots = [...list, null], rows = Math.max(3, Math.ceil(spots.length / PER))
  for (let r = 0; r < rows; r++) {
    const row = h('div', { class: 'shelf-row' })
    for (let k = 0; k < PER; k++) {
      const n = r * PER + k, d = spots[n]
      if (d) { const c = check(d, byId, state.owned), box = deckCase(coverOf(d), c.n), slot = h('div', { class: 'slot', role: 'button', tabindex: 0, 'aria-label': `${d.name}, ${c.n} of ${DECK_SIZE} cards. Pull out` }, box); pull(slot, box, d); row.append(h('div', { class: 'bay' }, slot, h('div', { class: 'plate' + (c.legal ? '' : ' todo') }, h('b', {}, d.name), h('span', {}, c.legal ? `${c.n} cards` : c.n < DECK_SIZE ? `${c.n} of ${DECK_SIZE}` : 'Needs a look')))) }
      else row.append(h('div', { class: 'bay' }, d === null ? h('button', { class: 'slot new', onclick: add }, icon('plus', 26), h('span', {}, 'New deck')) : h('div', { class: 'slot' })))
    }
    el.append(row)
  }
  el.append(dust())
  const tab = () => el.closest('.tab'), scrolls = () => { const t = tab(); return t && t.scrollHeight > t.clientHeight + 6 }
  /** A case leans whichever way it is pulled: down tips it over the edge of the board, sideways turns and swings it
      out, and any slant between does a bit of each. Straight up scrolls, when there is more shelf to see. */
  function pull(slot, box, d) {
    let from = null, way = ''
    const lean = (dx = 0, dy = 0) => { const f = 1 / Math.max(1, Math.hypot(dx, dy) / 125), x = dx * f / 105, y = dy * f / 105, k = Math.min(1.1, Math.hypot(x, y)); slot.style.transform = k ? `translate3d(${x * 46}px,${y * 22}px,${k * 80}px) rotateX(${-y * 28}deg) rotateY(${x * 42}deg) rotateZ(${x * (y >= -.1 ? 11 : -7)}deg)` : ''; slot.pulled = [x, y] }
    slot.onpointerdown = e => { e.stopPropagation(); from = [e.clientX, e.clientY, e.timeStamp, tab().scrollTop]; way = ''; slot.setPointerCapture(e.pointerId); slot.classList.add('now') }
    slot.onpointermove = e => {
      if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!way) { if (Math.hypot(dx, dy) < 8) return; way = dy < -Math.abs(dx) * 1.2 && scrolls() ? 'scroll' : 'out'; if (way === 'out') { sfx.slide(); buzz(8) } }
      if (way === 'scroll') tab().scrollTop = from[3] - dy; else lean(dx, dy)
    }
    slot.onpointerup = slot.onpointercancel = e => {
      if (!from) return; const far = Math.hypot(e.clientX - from[0], e.clientY - from[1]), v = far / Math.max(20, e.timeStamp - from[2]), w = way; from = null; slot.classList.remove('now')
      if (e.type === 'pointerup' && (!w || (w === 'out' && (far > 58 || (far > 22 && v > .5))))) { if (!w) { sfx.slide(); lean(0, 84) } setTimeout(() => out(slot, box, d, () => lean()), w ? 0 : 190) } else if (w === 'out') { lean(); sfx.press() }
    }
    slot.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); out(slot, box, d, () => lean()) } }
  }
  // The shelf itself can be nudged a little, to look at it from slightly above, below or the side. It settles back.
  {
    let from = null, x = 0, y = 0, X = 0, Y = 0, run = 0; const M = 1
    const show = () => { el.style.transform = `perspective(1200px) rotateY(${x * 7}deg) rotateX(${-y * 6}deg)`; el.style.setProperty('--px', `${50 - x * 46}%`); el.style.setProperty('--py', `${34 - y * 62}%`) }
    const step = () => { x += (X - x) * .16; y += (Y - y) * .16; if (Math.abs(X - x) + Math.abs(Y - y) < .002) { x = X; y = Y; run = 0; show(); return } show(); run = requestAnimationFrame(step) }, go = () => { if (still()) { x = X; y = Y; show() } else run ||= requestAnimationFrame(step) }
    el.onpointerdown = e => { if (e.target.closest('button')) return; from = [e.clientX, e.clientY, tab().scrollTop]; el.setPointerCapture(e.pointerId) }
    el.onpointermove = e => { if (!from) return; const dx = e.clientX - from[0], dy = e.clientY - from[1], soft = v => Math.tanh(v / 130) * M; X = soft(dx); Y = soft(dy); if (scrolls() && Math.abs(dy) > 8) tab().scrollTop = from[2] - dy; go() }
    el.onpointerup = el.onpointercancel = () => { if (!from) return; from = null; X = Y = 0; go() }
  }
  /** The case in front of you, on its own. */
  function out(slot, small, d, home) {
    if (slot.taken) return; slot.taken = true; const c = check(d, byId, state.owned), box = deckCase(coverOf(d), c.n, true); const [px, py] = slot.pulled || [0, 1]; let over = false, busy = true, from = null, way = '', turn = 0, tip = -8, open_ = 0
    const hold = h('div', { class: 'dc-hold' }, box), hint = h('p', { class: 'hint' }, 'Pull the flap up to open. Drag sideways to turn it.'), foot = h('div', { class: 'row case-foot' }, button('Put back', () => back()), button('Open', () => unfold(), 'main'))
    const stage = h('div', { class: 'opening case-stage' }, h('div', { class: 'case-name' }, h('h2', {}, d.name), h('p', { class: c.legal ? 'ok' : 'todo' }, c.legal ? 'Ready to play' : c.errors[0])), hold, hint, foot), close = layer(stage, 'full dark through', () => { over = true; slot.taken = false; slot.style.visibility = ''; home() })
    stage.parentNode.back = () => { back(); return true }
    const pose = () => { box.style.setProperty('--ry', `${turn}deg`); box.style.setProperty('--rx', `${tip}deg`); box.light(turn, tip) }; pose()
    const a = small.getBoundingClientRect(), q = box.getBoundingClientRect(), start = `translate(${a.left + a.width / 2 - q.left - q.width / 2}px,${a.top + a.height / 2 - q.top - q.height / 2}px) scale(${a.width / q.width})`
    slot.style.visibility = 'hidden'; stage.animate([{ backgroundColor: '#0d0a1600' }, { backgroundColor: '#0d0a16e6' }], { duration: 380, fill: 'forwards' }); buzz(18)
    const fly = rev => still() ? Promise.resolve() : (box.animate([{ transform: `rotateX(${-py * 26 - 8}deg) rotateY(${px * 44}deg) rotateZ(${px * 11}deg)` }, { transform: `rotateX(${-py * 14 - 8}deg) rotateY(${px * -16}deg) rotateZ(${px * -3}deg)`, offset: .6 }, { transform: 'rotateX(-8deg) rotateY(0deg) rotateZ(0deg)' }], { duration: rev ? 340 : 560, direction: rev ? 'reverse' : 'normal', easing: 'cubic-bezier(.3,.7,.4,1)' }), hold.animate([{ transform: start }, { transform: `translate(${px * 58}px,${py * 34 - 18}px) scale(1.07)`, offset: .62 }, { transform: 'none' }], { duration: rev ? 340 : 560, direction: rev ? 'reverse' : 'normal', fill: 'both', easing: 'cubic-bezier(.3,.8,.4,1)' }).finished.catch(() => {}))
    fly().then(() => { busy = false; stage.classList.add('here') })
    stage.onpointerdown = e => { if (busy || e.target.closest('button')) return; from = [e.clientX, e.clientY, turn, tip]; way = '' }
    stage.onpointermove = e => {
      if (!from || busy) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!way) { if (Math.hypot(dx, dy) < 9) return; way = -dy > Math.abs(dx) * 1.3 ? 'open' : 'turn'; hint.classList.add('gone') }
      if (way === 'turn') { turn = from[2] + dx * .6; tip = Math.max(-70, Math.min(70, from[3] - dy * .4)); return pose() }
      // The velcro holds the flap for a moment before it gives.
      const k = Math.max(0, (-dy - 10) / 230), was = open_; open_ = k < .22 ? k * .16 : .035 + (k - .22) * 1.1; if (k >= .22 && was < .036) rip(); box.bend(Math.min(.62, open_)); if (open_ > .42) unfold()
    }
    stage.onpointerup = stage.onpointercancel = () => { if (!from) return; from = null; if (busy) return; if (open_) { const o = open_; open_ = 0; glide(220, k => box.bend(o * (1 - k))); sfx.press() } hint.classList.remove('gone') }
    let ripped = false; const rip = () => { if (ripped) return; ripped = true; sfx.velcro(); buzz(35) }
    async function unfold() {
      if (busy) return; busy = true; from = null; hint.classList.add('gone'); foot.classList.add('gone'); const o = open_, t = turn, p = tip, to = Math.round(turn / 360) * 360; rip()
      await glide(560, k => { box.bend(o + (1 - o) * k); turn = t + (to - t) * k; tip = p + (-20 - p) * k; pose() }); if (over) return; sfx.slide(); box.classList.add('up'); await new Promise(r => setTimeout(r, still() ? 0 : 330)); if (over) return
      open(d, () => { box.classList.remove('up'); glide(380, k => box.bend(1 - k)).then(() => { sfx.press(); back() }) })
    }
    async function back() { if (over || (busy && !stage.classList.contains('here'))) return; busy = true; foot.classList.add('gone'); hint.classList.add('gone'); turn = Math.round(turn / 360) * 360; tip = -8; pose(); box.bend(0); stage.animate([{ backgroundColor: '#0d0a16e6' }, { backgroundColor: '#0d0a1600' }], { duration: 330, fill: 'forwards' }); await fly(true); if (over) return; sfx.press(); buzz(12); close() }
  }
  return el
}
