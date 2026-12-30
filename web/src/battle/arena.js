// The match screen, seen from your side of the mat. The engine says what happens; this shows it and asks you.
import { cards, byId, state, save, newDeck, buzz, copy } from '../store.js'
import { h, icon, iconButton, button, layer, sheet, ask, toast, attr, stars } from '../ui.js'
import { thumb, still } from '../foil.js'
import { view } from '../viewer.js'
import { sfx } from '../sound.js'
import { byName } from '../filter.js'
import { newMatch, checksum, playTurn, card, attack, power, costOf, isNight, nightAt, priority, areaOn, SPACES } from './engine.js'
import { answer, think, buildDeck, mustPay, THEMES } from './ai.js'
import { cpuDeck } from './lobby.js'
import { tidy } from './net.js'
import { flipCoin } from './coin.js'
import { rulebook } from '../rulebook.js'

const ME = 0, W = 100, H = 139.7
const name = i => card(i).name
/** The clock's own marks from the official mat: moons for night, suns for day. */
const phase = p => h('i', { class: 'mark', style: `background-position:${p / 17 * 100}% 0` })
export const spaceName = p => p === 0 ? 'midnight' : p === 9 ? 'noon' : nightAt(p) ? 'night' : 'day'

// The mat is drawn 390 by 446 units, laid out like the official one: your half below, theirs turned to face them.
const MW = 390, MH = 446, CX = 195, CY = 223, RING = 122
const SPOT = { bz: [161.5, 226, 67], ab: [6, 288.5, 47], pc: [6.5, 372.5, 47], a: [121, 372.5, 47], b: [172, 372.5, 47], c: [223, 372.5, 47], deck: [284.5, 373.5, 47] }
const spot = (w, k) => { const [x, y, sz] = SPOT[k], hh = sz * H / W; return w ? { x: MW - x - sz, y: MH - y - hh, w: sz, h: hh, rot: 180 } : { x, y, w: sz, h: hh, rot: 0 } }
/** Where the HP counter sits: 100 at the middle of the mat, 0 at the player's own edge. */
const track = (w, hp) => { const y = 421.8 - hp * 1.843; return w ? [MW - 369.6, MH - y] : [369.6, y] }

export function arena(match, done) {
  let g = match.g, gone = false, chosen = [], picking = null, fast = false, lookDecks = Array.from({ length: 14 }, (_, i) => buildDeck(cards, THEMES[i % THEMES.length]))
  // Against a friend, room carries the answers between the phones. Otherwise the computer plays the other side.
  const room = match.room, foe = room ? room.foe : 'CPU', the = room ? foe : 'the CPU', The = room ? foe : 'The CPU'
  const log = [], els = new Map(), hands = new Map()
  const status = w => h('div', { class: 'status ' + (w ? 'them' : 'me') }, h('b', { class: 'who' }), h('span', { class: 'hp' }), h('span', { class: 'pow' }), h('span', { class: 'left' }))
  const disc = cls => h('div', { class: 'disc ' + cls }, [0, 1, 2, 3, 4].map(z => h('i', { style: `transform:translateZ(${z}px)` })))
  const st = [status(0), status(1)], medal = disc('medal'), ghost = h('div', { class: 'ghost', hidden: true }), hps = [disc('hpc'), disc('hpc')], atks = [0, 1].map(w => h('div', { class: 'atk ' + (w ? 'them' : 'me') }, h('b'), h('span')))
  const dialArt = h('div', { class: 'dial-art' }), zone = (w, k, label) => { const s = spot(w, k), wide = k === 'pc' ? 104 : s.w; return h('button', { class: 'zone', 'data-w': w, 'data-k': k, 'aria-label': `${w ? `${foe}'s` : 'Your'} ${label}`, style: `left:${w && k === 'pc' ? MW - 6.5 - 104 : s.x}px;top:${s.y}px;width:${wide}px;height:${s.h}px`, onclick: () => !cam.moved && (k === 'ab' || k === 'pc') && pile(w, k) }) }
  const glow = h('div', { class: 'glow-spot', hidden: true })
  const mat = h('div', { class: 'mat' }, h('div', { class: 'mat-under' }), h('div', { class: 'mat-face' }), dialArt, [0, 1].map(w => [zone(w, 'ab', 'Abyss'), zone(w, 'pc', 'Power Charger'), zone(w, 'deck', 'deck')]), glow, atks, ghost, medal, hps)
  const table = h('div', { class: 'table' }, mat), say = h('div', { class: 'say' }), acts = h('div', { class: 'acts' }), scrim = h('div', { class: 'scrim' }), hand = h('div', { class: 'hand' }, scrim), banner = h('div', { class: 'banner', 'aria-live': 'polite' })
  const speed = h('button', { class: 'ib text', 'aria-label': 'Fast animations', 'aria-pressed': 'false', onclick: () => { fast = !fast; speed.setAttribute('aria-pressed', String(fast)) } }, '2×')
  const flat = h('button', { class: 'ib text', 'aria-label': 'Switch between flat and 3D view', onclick: () => { state.view = state.view === '3d' ? '2d' : '3d'; save(); cam.home(); place() } })
  const el = h('div', { class: 'arena' }, h('div', { class: 'top' }, iconButton('more', 'Match menu', () => menu()), st[1], flat, speed), table, h('div', { class: 'low' }, st[0], say), hand, acts, banner)
  const close = layer(el, 'full arena-layer', () => { gone = true; removeEventListener('resize', place); globalThis.Native?.awake?.(false); room?.end(); done() }); el.parentNode.back = () => { menu(); return true }
  addEventListener('resize', place)
  let hurry; const wait = ms => still() ? new Promise(r => setTimeout(r, Math.min(ms, 250))) : new Promise(r => { const t = setTimeout(r, fast ? ms * .42 : ms); hurry = () => { clearTimeout(t); r() } })
  banner.onclick = () => hurry?.()

  // The camera. In 3D the mat lies on a table and can be turned by dragging; a double tap puts it back.
  const cam = { tilt: 37, yaw: 0, moved: false, last: 0,
    home() { this.tilt = 37; this.yaw = 0; this.aim() },
    aim() {
      const deep = state.view === '3d', W_ = table.clientWidth, H_ = table.clientHeight, s = deep ? Math.min(W_ / MW * .93, H_ / 330) : Math.min((W_ - 4) / MW, (H_ - 6) / (MH + 34)); el.classList.toggle('deep', deep); flat.textContent = deep ? '2D' : '3D'
      this.s = s; mat.style.transform = deep ? `translate(-50%,-50%) translateY(${H_ * .02}px) rotateX(${this.tilt}deg) rotateZ(${this.yaw}deg) scale3d(${s},${s},${s})` : `translate(-50%,-50%) translateY(${17 * s}px) scale3d(${s},${s},${s})`
    } }
  { let from = null
    // The mat goes where the finger takes it: the near half turns the opposite way from the far half.
    table.onpointerdown = e => { const m = mat.getBoundingClientRect(); from = [e.clientX, e.clientY, cam.yaw, cam.tilt, e.clientY > m.top + m.height * .42 ? -1 : 1]; cam.moved = false }
    addEventListener('pointermove', table.drag = e => { if (!from || gone) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!cam.moved && Math.hypot(dx, dy) < 9) return; cam.moved = true; if (state.view !== '3d') return; mat.classList.add('now'); cam.yaw = Math.max(-75, Math.min(75, from[2] + dx * .3 * from[4])); cam.tilt = Math.max(8, Math.min(64, from[3] + dy * .2 * from[4])); cam.aim() })
    addEventListener('pointerup', table.drop = e => { if (gone) { removeEventListener('pointermove', table.drag); removeEventListener('pointerup', table.drop); return } if (!from) return; from = null; mat.classList.remove('now'); if (!cam.moved) { if (e.timeStamp - cam.last < 320) cam.home(); cam.last = e.timeStamp; if (!e.target.closest?.('.bc,.zone')) hurry?.() } })
  }
  /** A place on the glass as mat units, close enough to start a glide from. */
  const onMat = r => { const m = mat.getBoundingClientRect(); return { x: (r.left - m.left) / m.width * MW, y: (r.top - m.top) / m.height * MH, w: r.width / m.width * MW } }

  function node(i, w) {
    let n = els.get(i.u); if (n) return n
    n = h('div', { class: 'bc' }, h('div', { class: 'in' }, h('img', { src: thumb(i.id), alt: '', draggable: 'false' }), h('div', { class: 'bk' })), h('div', { class: 'tag' })); n.i = i; n.onclick = e => { e.stopPropagation(); if (!cam.moved) tap(i) }
    const from = hands.get(i.u), r = from ? onMat(from.getBoundingClientRect()) : null
    n.style.transform = r ? pose({ ...r, rot: 0 }, 60) : pose(spot(w, 'deck'), 6); els.set(i.u, n); mat.append(n); void n.offsetWidth; return n
  }
  const pose = (r, z, lift = 0) => { const s = r.w / W, hh = r.w * H / W; return lift ? `translate3d(${r.x}px,${r.y + hh}px,${z}px) rotateX(${-lift}deg) translateY(${-hh}px) scale(${s})` : `translate3d(${r.x + r.w / 2}px,${r.y + hh / 2}px,${z}px) rotate(${r.rot || 0}deg) scale(${s}) translate(-50px,${-H / 2}px)` }
  function put(i, w, r, { up = true, z = 1, dim, lift } = {}) { const n = node(i, w); n.style.transform = pose(r, z, lift); n.classList.toggle('down', !up); n.classList.toggle('dim', !!dim); n.seen = true; n.up = up }
  let clash = 0
  function place() {
    if (gone) return; cam.aim(); for (const n of els.values()) n.seen = false; const deep = state.view === '3d'
    for (const w of [0, 1]) {
      const p = g.p[w], sign = w ? 1 : -1, high = deep ? 1.5 : .3, stack = (list, k, up, most) => list.slice(-most).forEach((i, n) => put(i, w, spot(w, k), { up, z: 1 + n * high }))
      stack([...p.deck].reverse(), 'deck', false, deep ? 12 : 3); stack(p.ab, 'ab', true, deep ? 8 : 3)
      const pr = spot(w, 'pc'), step = p.pc.length > 1 ? Math.min(15, 57 / (p.pc.length - 1)) : 0; p.pc.forEach((i, n) => put(i, w, { ...pr, x: pr.x - sign * n * step }, { z: 1 + n * .6 }))
      for (const k of ['a', 'b', 'c']) if (p[k]) put(p[k], w, spot(w, k), { z: 3, up: !p[k].hiddenNow })
      if (p.bz) { const r = spot(w, 'bz'), show = !p.bz.hiddenNow, stand = deep && show; put(p.bz, w, { ...r, y: r.y + sign * clash * 16, rot: w && !stand ? 180 : 0 }, { z: 4 + clash * 46, up: show, lift: stand ? 20 : 0 }) }
      for (const i of p.extra || []) put(i, w, spot(w, 'b'), { z: 9 })
      if (w) p.hand.forEach((i, n) => put(i, w, { x: MW / 2 + (n - p.hand.length / 2) * 21, y: -36, w: 27, rot: 180 }, { up: false, z: deep ? 4 + n * .4 : 1 + n * .3, lift: 0 }))
    }
    if (picking && picking.kind !== 'mulligan') chosen.forEach((u, n) => { const i = g.p[ME].hand.find(x => x.u === u); if (i) put(i, ME, spot(ME, picking.kind === 'first' ? 'bz' : n ? 'b' : 'a'), { z: 6 }) })
    deal(); cam.aim(); for (const [u, n] of els) if (!n.seen) { n.remove(); els.delete(u) }
    paint()
  }
  function paint() {
    for (const w of [0, 1]) {
      const p = g.p[w], s = st[w], v = attack(g, w), pow = power(g, w), poor = p.bz && pow < costOf(g, w, p.bz), [x, y] = track(w, p.hp)
      hps[w].style.transform = `translate3d(${x}px,${y}px,1px)`; hps[w].classList.toggle('low', p.hp <= 30); s.querySelector('.hp').textContent = `${p.hp} HP`; s.querySelector('.hp').classList.toggle('low', p.hp <= 30)
      s.querySelector('.pow').textContent = `✦ ${pow}`; s.querySelector('.pow').setAttribute('aria-label', `${pow} Power`); s.querySelector('.left').textContent = `Deck ${p.deck.length}`; s.classList.toggle('first', g.turn > 0 && priority(g) === w); s.querySelector('.who').textContent = `${w ? foe : 'You'} ${g.night === w ? '☾' : '☀'}`
      const a = atks[w], shut = g.p.some(x => x.bz?.hiddenNow); a.querySelector('b').textContent = g.turn && !shut ? v : ''; a.querySelector('span').textContent = !g.turn || shut ? '' : !p.bz ? 'Empty' : poor ? `Needs ✦${costOf(g, w, p.bz)}` : 'Attack'; a.classList.toggle('zero', !v); a.hidden = !g.turn || shut || !g.p.some(x => x.bz)
      if (p.c) node(p.c, w).classList.toggle('dim', !areaOn(g, w))
    }
    // The side of the clock you play for is the one nearest to you.
    dialArt.style.transform = `translate(-50%,-50%) rotate(${g.night === ME ? 180 : 0}deg)`; clockAt(medal, g.pos); mat.setAttribute('aria-label', `Turn ${Math.max(1, g.turn)}, ${spaceName(g.pos)}`); el.classList.toggle('day', !isNight(g))
    const mv = picking && ['set', 'first'].includes(picking.kind) ? chosen.reduce((a, u) => a + card(g.p[ME].hand.find(i => i.u === u)).clock, 0) : 0; ghost.hidden = !mv; clockAt(ghost, g.pos + mv)
  }
  const clockAt = (n, p) => { const a = (p * 20 + (g.night === ME ? 180 : 0)) * Math.PI / 180; n.style.transform = `translate3d(${CX + RING * Math.sin(a)}px,${CY - RING * Math.cos(a)}px,2px)` }

  // Your hand. Down, it peeks out at the bottom. Up, it is large: swipe sideways to look through it, up to play the
  // card in the middle, down to put it away.
  let up = false, focus = 0, pull = null
  const mine = () => g.p[ME].hand.filter(i => !chosen.includes(i.u) || picking?.kind === 'mulligan')
  const canPlay = () => picking && picking.kind !== 'done'
  function deal(now) {
    const list = mine(), Wd = hand.clientWidth, foot = acts.offsetHeight + 4, B = hand.clientHeight - foot, n = list.length; focus = Math.max(0, Math.min(n - 1, focus)); el.classList.toggle('up', up && n > 0)
    const big = Math.min(Wd * .56, (hand.clientHeight * .43) / 1.397), small = Math.min(94, Wd * .235, hand.clientHeight * .125), seen = new Set()
    list.forEach((i, k) => {
      let c = hands.get(i.u)
      if (!c) { c = h('div', { class: 'hc', role: 'button', 'aria-label': name(i) }, h('img', { src: thumb(i.id), alt: '', draggable: 'false' }), h('span', { class: 'redraw' }, 'Redraw'), h('span', { class: 'more', 'aria-hidden': 'true' }, icon('info', 26))); c.i = i; const from = (els.get(i.u) || mat.querySelector('.zone[data-w="0"][data-k="deck"]')).getBoundingClientRect(), hb = hand.getBoundingClientRect(); c.style.transform = `translate(${from.left - hb.left}px,${from.top - hb.top}px) scale(${Math.max(20, from.width) / W})`; hands.set(i.u, c); hand.append(c); void c.offsetWidth }
      let x, y, w, rot, z
      if (up) { const d = k - focus; w = big * (1 - Math.min(.26, Math.abs(d) * .17)); x = Wd / 2 + d * big * .82 - w / 2; y = B - 8 - (big * 1.397 + w * 1.397) / 2 + Math.min(3, Math.abs(d)) * 7; rot = Math.max(-3, Math.min(3, d)) * 3; z = 60 - Math.round(Math.abs(d) * 4) }
      else { const m = k - (n - 1) / 2, gap = n > 1 ? Math.min(small * .96, (Wd - 24 - small) / (n - 1)) : 0; w = small; x = Wd / 2 + m * gap - w / 2; y = B - w * 1.397 * .80 + m * m * 1.6; rot = m * 2.4; z = 40 + k }
      const marked = picking?.kind === 'mulligan' && chosen.includes(i.u); if (marked) y -= up ? 26 : 16
      if (pull?.u === i.u) { const k2 = Math.max(0, Math.min(1, -pull.dy / (hand.clientHeight * .3))); x += pull.dx; y += pull.dy; const nw = w * (1 - k2 * .5); x += (w - nw) / 2; y += (w - nw) * .9; w = nw; rot = 0; z = 90 }
      c.classList.toggle('now', !!now); c.classList.toggle('marked', marked); c.classList.toggle('mid', up && k === Math.round(focus) && pull?.u !== i.u); c.classList.toggle('dim', !!(picking && ['set', 'first'].includes(picking.kind) && card(i).cost > power(g, ME))); c.style.zIndex = z; c.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg) scale(${w / W})`; seen.add(i.u)
    })
    for (const [u, c] of hands) if (!seen.has(u)) { c.remove(); hands.delete(u) }
    el.classList.toggle('pulling', !!pull); el.style.setProperty('--peek', `${small * 1.12}px`); el.style.setProperty('--over', `${foot + big * 1.397 + 20}px`)
    const ready = pull && canPlay() && picking.kind !== 'mulligan' && pull.dy < -reach(); glow.hidden = !(pull && canPlay() && picking.kind !== 'mulligan'); if (!glow.hidden) { const s = spot(ME, picking.kind === 'first' ? 'bz' : chosen.length && chosen.length < picking.max ? 'b' : 'a'); Object.assign(glow.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); glow.classList.toggle('on', !!ready) }
  }
  const reach = () => Math.min(130, hand.clientHeight * .15)
  const raise = v => { if (up === v) return; up = v; if (v) { sfx.slide(); tellFocus() } else if (canPlay()) say.replaceChildren(picking.tip()); deal() }
  const tellFocus = () => { const i = mine()[Math.round(focus)]; if (i) tell(i) }
  function choose(i) {
    if (!canPlay()) return; if (picking.kind === 'mulligan') { chosen = chosen.includes(i.u) ? chosen.filter(u => u !== i.u) : [...chosen, i.u] }
    else { if (chosen.length >= picking.max) chosen.pop(); chosen.push(i.u); if (chosen.length >= picking.max) { up = false; say.replaceChildren(picking.tip()) } }
    buzz(14); sfx.flip(); picking.draw(); place(); if (up) tellFocus()
  }
  {
    let on = null
    hand.onpointerdown = e => { const c = e.target.closest('.hc'); if (!c && e.target !== scrim) return; hand.setPointerCapture(e.pointerId); on = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, c, way: '', f: focus, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, lt: e.timeStamp } }
    hand.onpointermove = e => {
      if (!on || on.id !== e.pointerId) return; const dx = e.clientX - on.x, dy = e.clientY - on.y, dt = Math.max(1, e.timeStamp - on.lt); on.vx = on.vx * .6 + (e.clientX - on.lx) / dt * .4; on.vy = on.vy * .6 + (e.clientY - on.ly) / dt * .4; on.lx = e.clientX; on.ly = e.clientY; on.lt = e.timeStamp
      if (!on.way) { if (Math.hypot(dx, dy) < 9) return; on.way = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'side' : dy > 0 ? 'down' : 'up'; if (on.way === 'side' && !up) { raise(true); on.f = focus } if (on.way === 'up' && !up) { on.way = 'done'; const k = mine().indexOf(on.c?.i); if (k >= 0) focus = k; raise(true) } if (on.way === 'up' && !canPlay()) on.way = 'done' }
      if (on.way === 'side') { const w = Math.min(hand.clientWidth * .56, hand.clientHeight * .43 / 1.397) * .82, was = Math.round(focus); focus = Math.max(-.35, Math.min(mine().length - .65, on.f - dx / w)); const f = focus; deal(true); focus = f; if (Math.round(f) !== was) { sfx.tick(); buzz(4); tellFocus() } }
      if (on.way === 'up') { const i = mine()[Math.round(focus)]; if (i) { pull = { u: i.u, dx, dy: Math.min(30, dy) }; deal(true) } }
    }
    hand.onpointerup = hand.onpointercancel = e => {
      if (!on || on.id !== e.pointerId) return; const o = on; on = null; const dy = e.clientY - o.y
      if (o.way === 'side') { focus = Math.round(focus - Math.max(-.6, Math.min(.6, o.vx * .8))); deal(); tellFocus() }
      else if (o.way === 'down') { if (up && (dy > 45 || o.vy > .35)) raise(false); else deal() }
      else if (o.way === 'up') { const i = pull && mine().find(x => x.u === pull.u), go = i && e.type === 'pointerup' && (dy < -reach() || o.vy < -.55); pull = null; go ? choose(i) : deal() }
      else if (!o.way && e.type === 'pointerup') { if (!o.c) return raise(false); const k = mine().indexOf(o.c.i); if (!up) { focus = Math.max(0, k); raise(true) } else if (k !== Math.round(focus)) { focus = k; deal(); tellFocus() } else view(card(o.c.i), mine().map(card)) }
    }
  }
  // Reading a card.
  function tell(i) {
    const c = card(i), w = g.p[ME].hand.includes(i) ? ME : null, need = w === ME ? mustPay(i) : 0, have = g.p[ME].ab.length
    say.replaceChildren(h('button', { class: 'about', onclick: () => view(c) }, attr(c.attr, 22), h('div', {}, h('b', {}, c.name), h('p', {}, [c.kind === 'Character' ? `Night ${c.night}, Day ${c.day}. ` : c.kind + '. ', `Cost ${c.cost ? '✦' + c.cost : 0}, clock ${c.clock}${c.power ? `, gives ✦${c.power}` : ''}.`]), c.effect && h('p', { class: 'fx' }, c.effect.replace('\n', ' ')), w === ME && c.cost > power(g, ME) && h('p', { class: 'warn' }, `You have ✦${power(g, ME)}, so ${c.kind === 'Character' ? 'it would have 0 Attack and no effect' : 'its effect would not work'}.`), need > have && h('p', { class: 'warn' }, `You would lose: it needs ${need} cards in your Abyss, and you have ${have}.`))))
  }
  function tap(i) {
    const n = els.get(i.u); if (!n) return
    if (canPlay() && chosen.includes(i.u)) { chosen = chosen.filter(u => u !== i.u); sfx.slide(); picking.draw(); up = true; focus = mine().findIndex(x => x.u === i.u); place(); return tellFocus() }
    if (n.up) view(card(i)); else if (g.p[0].deck.includes(i) || g.p[1].deck.includes(i)) toast('Decks are face down')
  }
  const pile = (w, k) => { const l = g.p[w][k]; if (l.length) sheet(`${w ? `${foe}'s` : 'Your'} ${k === 'ab' ? 'Abyss' : 'Power Charger'}`, () => h('div', { class: 'grid scroll' }, [...l].reverse().map(i => h('button', { class: 'pic', 'aria-label': name(i), onclick: () => view(card(i), l.map(card)) }, h('img', { src: thumb(i.id), alt: '' }))))) }

  // Questions. Each returns a promise with the answer.
  const tipBox = t => () => h('p', { class: 'tip' }, t)
  const setAsk = a => new Promise(r => {
    const first = a.kind === 'first', p = g.p[ME], max = first ? 1 : a.max; chosen = []
    const zero = p.hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    const tip = first ? zero ? 'Swipe a card up to play it. A Character with Power Cost 0 can attack right away.' : 'You have no Character with Power Cost 0. You still have to set 1 card, and your Attack is 0 this turn, so ' + the + ' hits you with full Attack. A card with Send to Power (✦) is a good pick: an Enchant goes straight to your Power Charger.'
      : max > 1 ? 'You lost the last battle, so you may set 1 or 2 cards. The first goes in A.' : 'Swipe a card up to set it.'
    const ok = h('button', { class: 'btn main', onclick: () => { if (!chosen.length) { const i = up && mine()[Math.round(focus)]; return i ? choose(i) : raise(true) } go() } }, 'Set'), hint = button('Hint', () => { const u = think(g, ME, max, 1, lookDecks); chosen = u; up = false; tell(p.hand.find(i => i.u === u[0])); picking.draw(); place() })
    picking = { kind: a.kind, max, tip: tipBox(tip), draw: () => { ok.textContent = chosen.length ? chosen.length < max ? 'Play just this one' : 'Ready' : 'Play this card' } }
    acts.replaceChildren(...(room ? [ok] : [hint, ok])); picking.draw(); say.replaceChildren(picking.tip()); focus = Math.max(0, p.hand.findIndex(i => card(i).cost <= power(g, ME))); up = true; place(); first && !zero ? 0 : setTimeout(() => up && picking && tellFocus(), 1500)
    function go() {
      const bad = chosen.map(u => p.hand.find(i => i.u === u)).find(i => mustPay(i) > p.ab.length && card(i).cost <= power(g, ME) && !(chosen.length > 1 && card(i).kind === 'Character' && i.u !== chosen[0] && card(p.hand.find(x => x.u === chosen[0])).kind === 'Character'))
      const send = () => { const c = chosen; chosen = []; picking = null; up = false; acts.replaceChildren(); say.replaceChildren(); r(first ? c[0] : c) }
      bad ? ask('This card loses the game', `${name(bad)} needs ${mustPay(bad)} cards in your Abyss, and you have ${p.ab.length}. If you can't pay, you lose.`, 'Set it anyway', send) : send()
    }
  })
  const mulligan = () => new Promise(r => {
    const ok = h('button', { class: 'btn main', onclick: () => { const c = chosen; chosen = []; picking = null; up = false; acts.replaceChildren(); say.replaceChildren(); r(c) } }); chosen = []
    const zero = g.p[ME].hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    picking = { kind: 'mulligan', tip: tipBox(`You are the ${g.night === ME ? 'night ☾' : 'day ☀'} side: your effects go first while it is ${g.night === ME ? 'night' : 'day'}. Swipe up any cards you want to redraw. You can do this once.${zero ? '' : ' You have no Character with Power Cost 0, so redrawing is a good idea.'}`), draw: () => { ok.textContent = chosen.length ? `Redraw ${chosen.length}` : 'Keep this hand' } }; picking.draw()
    acts.replaceChildren(ok); say.replaceChildren(picking.tip()); focus = 0; up = true; place()
  })
  /** A panel that must be answered. It can be folded down to look at the mat. */
  const panel = (title, fill) => new Promise(r => { const box = h('div', { class: 'panel', role: 'dialog', 'aria-label': title }), end = v => { box.remove(); r(v) }; const fold = h('button', { class: 'fold', onclick: () => { box.classList.toggle('low'); fold.textContent = box.classList.contains('low') ? 'Show' : 'See the mat' } }, 'See the mat'); box.append(h('header', {}, h('h2', {}, title), fold), h('div', { class: 'panel-body' }, fill(end))); el.append(box) })
  const TITLES = { pay: a => `Pay with ${a.min === a.max ? a.min : a.min + ' or more'} Abyss ${a.max === 1 ? 'card' : 'cards'}`, copy: () => 'Use which Enchant from your Abyss?', 'copy-shade': a => `Use the effect of ${a.max > 1 ? '1 or 2 of these' : 'which card'}?`, 'hand-abyss': () => 'Put into your Abyss', 'hand-bottom': () => 'Put on the bottom of your deck', 'swap-out': () => 'Give up which card from your hand?', 'swap-in': () => 'Take which card from your Abyss?', 'charger-back': () => `Remove which card from ${the}'s Power Charger?`, 'abyss-back': () => `Return which card from ${the}'s Abyss?`, extra: () => 'Use an extra Enchant?', charge: () => 'Put a card into your Power Charger?', force: () => `Which Character must ${the} fight with?` }
  const pick = a => panel(TITLES[a.why]?.(a) || 'Choose', end => {
    let got = []; const ok = h('button', { class: 'btn main', onclick: () => end(got) }), draw = () => { ok.disabled = got.length < a.min; ok.textContent = got.length ? `Choose ${got.length}` : a.min ? `Choose ${a.min}` : 'None'; tiles.forEach(t => { const k = got.indexOf(t.u); t.classList.toggle('on', k >= 0) }) }
    const about = h('p', { class: 'quiet' }), tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : a.max === 1 ? [i.u] : got.length < a.max ? [...got, i.u] : got; about.textContent = `${name(i)}. ${card(i).effect || (card(i).kind === 'Character' ? `Night ${card(i).night}, Day ${card(i).day}.` : '')}`; draw() } }, h('img', { src: thumb(i.id), alt: '' })); t.u = i.u; return t }); draw()
    return [h('div', { class: 'grid' }, tiles), about, h('div', { class: 'row end' }, ok)]
  })
  const orderAsk = a => autoOrder ? Promise.resolve(answer(a, g)) : panel('Which effect first?', end => [h('div', { class: 'rows' }, a.from.map(i => h('button', { class: 'pick-row', onclick: () => end(i.u) }, h('img', { src: thumb(i.id), alt: '' }), h('div', {}, h('b', {}, name(i)), h('span', {}, card(i).effect.replace('\n', ' ')))))), h('div', { class: 'row end' }, button('Decide for me this turn', () => { autoOrder = true; end(answer(a, g)) }))])
  let autoOrder = false
  const number = a => panel('Advance the clock by', end => h('div', { class: 'chips big' }, Array.from({ length: a.max + 1 }, (_, n) => h('button', { class: 'chip', onclick: () => end(n) }, phase((g.pos + n) % SPACES), `${n}, ${spaceName((g.pos + n) % SPACES)}`))))
  const time = () => panel('Set the clock to', end => h('div', { class: 'chips big' }, Array.from({ length: SPACES }, (_, p) => h('button', { class: 'chip', 'aria-label': `Space ${p}, ${spaceName(p)}`, onclick: () => end(p) }, phase(p)))))
  const nameAsk = a => panel(`Name a card for Attack +${a.n}`, end => { const rows = h('div', { class: 'rows short' }), q = h('input', { type: 'search', placeholder: 'Card name', 'aria-label': 'Card name' }), draw = () => { const seen = new Set(), l = (q.value.trim() ? byName(cards, q.value) : [...g.p[1].pc, ...g.p[1].ab, g.p[1].bz].filter(Boolean).map(card)).filter(c => !seen.has(c.ja) && seen.add(c.ja)).slice(0, 25); rows.replaceChildren(...(l.length ? l.map(c => h('button', { class: 'pick-row', onclick: () => end(c.id) }, h('img', { src: thumb(c.id), alt: '' }), h('div', {}, h('b', {}, c.name)))) : [h('p', { class: 'quiet' }, 'Type a name to search.')])) }; q.oninput = draw; draw(); return [h('p', { class: 'quiet' }, '1 random card from ' + the + '\'s hand is revealed. The whole name has to match, with the song.'), q, rows] })
  const keep = a => panel('Keep your Character?', end => [h('p', {}, `Moon reflected on the water lets you leave ${name(a.i)} out and keep the Character you have.`), h('div', { class: 'row end' }, button('Keep the old one', () => end(true)), button('Swap in the new one', () => end(false), 'main'))])
  const sort = a => panel('Put these back on top of their deck', end => { let got = []; const tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : [...got, i.u]; draw() } }, h('img', { src: thumb(i.id), alt: '' }), h('span', { class: 'own' })); t.u = i.u; return t }), ok = h('button', { class: 'btn main', onclick: () => end(got) }, 'Done'), draw = () => { ok.disabled = got.length < a.from.length; tiles.forEach(t => { const k = got.indexOf(t.u); t.lastChild.textContent = k < 0 ? '' : k ? k + 1 : 'Top'; t.lastChild.hidden = k < 0 }) }; draw(); return [h('p', { class: 'quiet' }, 'Tap them in order. The first is what ' + the + ' draws next.'), h('div', { class: 'grid' }, tiles), h('div', { class: 'row end' }, ok)] })
  /** A Character is out and a new one was set: drag it to the middle to swap, or to the pile it belongs in. */
  const swapAsk = a => new Promise(r => {
    const c = card(a.i), old = card(a.out), pile_ = i => i.power ? 'pc' : 'ab', to = pile_(c), label = { pc: 'Power Charger', ab: 'Abyss' }
    const mark = (k, text) => { const s = spot(ME, k), wide = k === 'pc' ? 104 : s.w; const m = h('div', { class: 'drop-spot', style: `left:${s.x}px;top:${s.y}px;width:${wide}px;height:${s.h}px` }, h('b', {}, text)); mat.append(m); return m }
    const spots = [[mark('bz', 'Swap'), true], [mark(to, to === 'pc' ? 'Send to Power' : 'Send to Abyss'), false]], n = node(a.i, ME); n.classList.add('ask'); let held = null, lifted = null
    const end = v => { spots.forEach(([m]) => m.remove()); lifted?.remove(); n.classList.remove('ask', 'away'); n.onpointerdown = n.onpointermove = n.onpointerup = n.onpointercancel = null; acts.replaceChildren(); say.replaceChildren(); r(v) }
    /** The marked place under the finger, or the nearest one close by. */
    const near = e => { let best = null, d = 46; for (const [m, v] of spots) { const b = m.getBoundingClientRect(), x = Math.max(b.left - e.clientX, 0, e.clientX - b.right), y = Math.max(b.top - e.clientY, 0, e.clientY - b.bottom), q = Math.hypot(x, y); if (q < d) { d = q; best = [m, v] } } return best }
    n.onpointerdown = e => { e.stopPropagation(); n.setPointerCapture(e.pointerId); held = [e.clientX, e.clientY]; cam.moved = false }
    n.onpointermove = e => {
      if (!held) return; if (!lifted) { if (Math.hypot(e.clientX - held[0], e.clientY - held[1]) < 8) return; cam.moved = true; lifted = h('img', { class: 'lifted', src: thumb(a.i.id), alt: '' }); el.append(lifted); n.classList.add('away'); sfx.slide(); buzz(8) }
      const b = el.getBoundingClientRect(); lifted.style.transform = `translate(${e.clientX - b.left - 42}px,${e.clientY - b.top - 74}px)`; const over = near(e); spots.forEach(([m]) => m.classList.toggle('on', m === over?.[0]))
    }
    n.onpointerup = n.onpointercancel = e => { if (!held) return; held = null; if (!lifted) return; const over = e.type === 'pointerup' && near(e); if (over) { buzz(16); sfx.flip(); return end(over[1]) } lifted.remove(); lifted = null; n.classList.remove('away'); spots.forEach(([m]) => m.classList.remove('on')) }
    say.replaceChildren(h('p', { class: 'tip' }, `Drag ${c.name} to the middle to swap, or to your ${label[to]}. If you swap, ${old.name} goes to your ${label[pile_(old)]}.`))
    acts.replaceChildren(button(to === 'pc' ? 'Send to Power' : 'Send to Abyss', () => end(false)), button('Swap', () => end(true), 'main'))
  })
  const reply = a => ({ swap: swapAsk, set: setAsk, first: setAsk, mulligan, pick, order: orderAsk, number, time, name: nameAsk, keep, sort })[a.kind](a)
  /** The other phone's answer. While they think, say so. */
  const friend = async a => { if (!picking && !el.querySelector('.panel')) waiting(); const v = tidy(a.kind, await room.theirs(heard++), byId); say.querySelector('.waiting')?.remove(); return v }
  let heard = 0, early = null
  const waiting = () => { if (!say.childElementCount) say.append(h('p', { class: 'tip waiting' }, `Waiting for ${foe}…`)) }
  /** Both players choose their cards at the same time, so nobody has to wait for the other to finish first. */
  const SAME = ['mulligan', 'first', 'set'], begin = v => { if (early || !room || !SAME.includes(v.kind) || v.who === ME || !g.seat || !g.p[ME].hand.length) return; early = reply({ ...v, who: ME, max: Math.min(g.p[ME].limit, g.p[ME].hand.length) }).then(x => { room.mine(x); if (!gone) waiting(); return x }) }
  const mineNow = async v => { if (early) { const x = await early; early = null; return x } const x = await reply(v); room?.mine(x); return x }
  const cpu = async a => { if (room) { begin(a); return friend(a) } if (a.kind !== 'set' && a.kind !== 'first') return answer(a, g); await wait(260); const u = think(g, 1, a.kind === 'set' ? a.max : 1, match.level, lookDecks); return a.kind === 'set' ? u : u[0] }

  // What happened.
  const line = t => { log.push(`Turn ${g.turn}: ${t}`) }, who = w => w ? foe : 'You'
  async function say1(title, text, ms = 1100, cls = '') { banner.className = 'banner in ' + cls; banner.replaceChildren(h('b', {}, title), text ? h('p', {}, text) : ''); await wait(ms); banner.classList.remove('in') }
  const pop = (n, text, cls) => { const t = n.querySelector('.tag'); t.textContent = text; t.className = 'tag ' + cls; void t.offsetWidth; t.classList.add('go') }
  function float(w, text, cls) { const f = h('div', { class: 'float ' + cls, style: `left:${CX}px;top:${w ? 150 : 272}px` }, text); mat.append(f); setTimeout(() => f.remove(), 1200) }
  const show = {
    async redraw(e) { line(`${who(e.w)} redrew ${e.n}`); place(); if (e.w) await say1(`${foe} redraws ${e.n}`, '', 700) },
    async reveal(e) { for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k] && (e.first || k !== 'bz')) p[k].hiddenNow = true; place(); await wait(520); await say1('Yaa!', '', 380, 'shout'); for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k]) delete p[k].hiddenNow; sfx.flip(); buzz(14); place()
      for (const w of [0, 1]) line(`${who(w)} set ${(e.first ? [g.p[w].bz] : [g.p[w].a, g.p[w].b]).filter(Boolean).map(name).join(' and ')}`); await wait(850) },
    async clock(e) { const was = nightAt(e.from); for (const p of e.path) { clockAt(medal, p); sfx.tick(); await wait(e.path.length > 9 ? 55 : 95) } paint(); line(`Clock moves to ${spaceName(e.to)}`); if (was !== nightAt(e.to)) await say1(nightAt(e.to) ? 'Night falls' : 'Day breaks', '', 620, 'shout'); else await wait(150) },
    async enter(e) { place(); await wait(280) }, async area(e) { place(); await wait(280) }, async move(e) { place(); await wait(190) }, async gone(e) { place(); await wait(220) }, async return() { place(); await wait(300) },
    async draw(e) { place(); sfx.slide(); await wait(150) }, async sent(e) { line(`${who(e.w)} sent ${name(e.i)} away without swapping`); if (e.w) await say1(`${foe} keeps the old Character`, `${name(e.i)} goes to ${card(e.i).power ? 'Power' : 'the Abyss'}`, 900, 'them') }, async kept(e) { line(`${who(e.w)} kept the old Character`) },
    async ends(e) { pop(node(e.i), 'Ends', 'bad'); line(`${name(e.i)} ends`); await wait(420) },
    async weak(e) { pop(node(e.i), `Needs ✦${e.need}`, 'bad'); line(`${name(e.i)} has too little Power`); await wait(650) }, async negated(e) { pop(node(e.i), 'Negated', 'bad'); line(`${name(e.i)} is negated`); await wait(650) }, async negate(e) { await say1(`${e.w ? `${The}'s` : 'Your'} Enchants are negated`, '', 800) },
    async fx(e) { const n = node(e.i, e.w); n.classList.add('glow'); line(`${who(e.w)}: ${name(e.i)}`); await say1(name(e.i), card(e.i).effect.split('\n')[0], 1250, e.w ? 'them' : 'me'); n.classList.remove('glow') },
    async after(e) { paint(); for (const w of [0, 1]) { const d = e.now[w] - e.before[w]; if (d && g.p[w].bz) { pop(node(g.p[w].bz), (d > 0 ? '+' : '') + d, d > 0 ? 'good' : 'bad'); if (d > 0) sfx.good(); await wait(420) } } },
    async copy(e) { await say1(`Copies ${name(e.x)}`, card(e.x).effect.split('\n')[0], 1100, e.w ? 'them' : 'me') }, async use(e) { place(); await say1(`Extra Enchant: ${name(e.i)}`, card(e.i).effect, 1100, e.w ? 'them' : 'me') },
    async force(e) { place(); await say1(`${who(e.w)} must fight with ${name(e.i)}`, '', 900) }, async attr(e) { await say1(`${e.w ? `${foe}'s` : 'Your'} Character is now ${e.a}`, '', 700) }, async cannot(e) { await say1(`${who(e.w)} can't pay`, '', 900) }, async late(e) { await say1(e.k === 'burst' ? 'Miserable liberation' : 'Location of the bomb', '', 700) },
    async top(e) { await say1(`${e.w ? `${foe}'s` : 'Your'} top card: ${name(e.i)}`, `Cost ${stars(card(e.i).cost)}, Send to Power ${card(e.i).power ? stars(card(e.i).power) : 'none'}`, 1200) },
    async guess(e) { await say1(`${who(e.w)} named ${byId[e.name].name}`, `Revealed: ${name(e.i)}. ${e.hit ? 'A match!' : 'No match.'}`, 1500) },
    async hand(e) { if (e.w === ME) return e.by === ME ? say1('You reveal your cards', '', 600) : say1(`${The} sees your hand`, '', 800); await panel(`${The}'s cards`, end => [h('div', { class: 'grid' }, e.cards.map(i => h('button', { class: 'pic', 'aria-label': name(i), onclick: () => view(card(i)) }, h('img', { src: thumb(i.id), alt: '' })))), h('div', { class: 'row end' }, button('Continue', () => end(), 'main'))]) },
    async hp(e) { paint(); if (!e.n) return; float(e.w, (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'good' : 'bad'); line(`${who(e.w)} ${e.n > 0 ? 'recover' : 'lose'}${e.w ? 's' : ''} ${Math.abs(e.n)} HP`); if (e.n < 0) { sfx.hit(-e.n); buzz(Math.min(120, 20 - e.n)); el.classList.remove('shake'); void el.offsetWidth; if (!still()) el.classList.add('shake') } await wait(700) },
    async battle(e) { paint(); line(`Battle: you ${e.a[0]}, ${foe} ${e.a[1]}`); el.classList.add('clash'); await say1(`${e.a[0]} : ${e.a[1]}`, `You : ${foe}`, 850, 'score'); if (g.p.every(p => p.bz)) { clash = 1; place(); await wait(210); sfx.hit(30); clash = -.25; place(); await wait(130) } clash = 0; place(); el.classList.remove('clash') },
    async tie() { await say1('A draw', 'Both sides may set 1 card next turn.', 900) }, async lost(e) { await say1(e.w ? 'You win this battle' : `${foe} wins this battle`, e.cut ? `Damage ${e.raw}, reduced by ${e.cut}` : `Damage ${e.raw}`, 750, e.w ? 'me' : 'them') },
    async over() { place() }, async turn() { place() },
  }
  async function play() {
    if (!room) { match.g = g; state.match = match; save() } globalThis.Native?.awake?.(true); place(); await wait(200)
    if (!g.turn && !match.flipped) { const now = g; await flipCoin(el, g.night === ME, () => fast); if (gone || g !== now) return; match.flipped = true; save() }
    while (!gone && g.over === null) {
      g.free = room ? room.free : state.free; const now = g, it = playTurn(g); autoOrder = false; let s = it.next()
      while (!s.done) {
        const v = s.value; let a; if (v.t === 'ask') a = await (v.who === ME ? mineNow(v) : cpu(v)); else await show[v.e](v)
        if (gone || g !== now) return; s = it.next(a)
      }
      place(); if (room) room.sum(g.turn, checksum(g)); else if (g.over === null) { match.g = g; save() }
    }
    if (!gone) result()
  }
  const clear = () => { el.querySelectorAll('.panel,.result,.coin,.drop-spot,.lifted').forEach(x => x.remove()); for (const n of [...els.values(), ...hands.values()]) n.remove(); els.clear(); hands.clear(); up = false; pull = null; log.length = 0; chosen = []; picking = null; acts.replaceChildren(); say.replaceChildren(); banner.classList.remove('in') }
  const dealt = () => newMatch([match.mine.ids, room.foeIds], room.seed, undefined, room.seat)
  const fresh = cpuToo => { if (cpuToo) match.cpu = cpuDeck(match.level); match.flipped = false; g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0); clear(); play() }
  function result() {
    if (!room) { state.match = null; save() } const won = g.over === ME; won ? sfx.win() : sfx.lose(); buzz(won ? 120 : 40)
    const why = { hp: won ? `${The} has no HP left.` : 'You have no HP left.', deck: g.over === 'draw' ? 'Neither deck has enough cards to draw.' : won ? `${The} ran out of cards.` : 'You ran out of cards.', pay: won ? `${The} couldn't pay for a card.` : "You couldn't pay for your card.", quit: won ? `${The} gave up.` : 'You gave up.', left: `${The} left the match.` }[g.why]
    el.append(h('div', { class: 'result ' + (won ? 'won' : '') }, h('div', {}, h('h2', {}, g.over === 'draw' ? 'Draw' : won ? 'You win' : 'You lose'), h('p', {}, `${why} ${g.turn} ${g.turn === 1 ? 'turn' : 'turns'}, ${g.p[0].hp} HP to ${g.p[1].hp}.`),
      room ? again() : [button('Rematch, same decks', () => fresh(false), 'main big'), button('Play a new CPU deck', () => fresh(true), 'big')], button(`See ${the}'s deck`, theirDeck, 'big'), button('Quit', () => close(), 'big'))))
  }
  /** Both players have to want a rematch. */
  function again() {
    const b = button('Rematch', () => { room.want(); b.disabled = true; b.textContent = `Waiting for ${foe}…` }, 'main big'), note = h('p', { class: 'again-note', hidden: !room.again[1] }, `${foe} wants a rematch.`); b.disabled = room.ended; return [note, b]
  }
  const strip = h('div', { class: 'net-strip', role: 'status', hidden: true })
  if (room) {
    el.append(strip); const over = why => { if (g.over !== null) return; g = { ...g, over: ME, why }; clear(); place(); result() }
    room.on = (what, detail) => {
      if (gone) return
      if (what === 'ready') { g = dealt(); heard = 0; early = null; match.flipped = false; strip.hidden = true; clear(); play() }
      if (what === 'lost') { strip.textContent = `No connection to ${foe}. Trying again…`; strip.hidden = false } if (what === 'back') strip.hidden = true
      if (what === 'quit') over('quit')
      if (what === 'gone') { strip.hidden = true; if (g.over === null) over('left'); else { toast(`${foe} left`); const b = el.querySelector('.result .btn.main'); if (b) { b.disabled = true; b.textContent = `${foe} left` } } }
      if (what === 'again') { const n = el.querySelector('.again-note'); if (n) n.hidden = false }
      if (what === 'split') { gone = true; room.end(); ask('This match has to stop', 'The two phones no longer agree about the match. Please tell whoever makes this app.', 'Close', () => {}); el.parentNode.remove() }
    }
  }
  const theirDeck = () => sheet(room ? `${foe}'s deck` : `CPU deck: ${match.cpu.theme}`, shut => [h('div', { class: 'grid scroll' }, (room ? room.foeIds : match.cpu.ids).map(id => byId[id]).sort((a, b) => a.cost - b.cost).map((c, _, l) => h('button', { class: 'pic', 'aria-label': c.name, onclick: () => view(c, l) }, h('img', { src: thumb(c.id), alt: '' })))), h('div', { class: 'row end' }, button('Save it to my decks', () => { const d = newDeck(room ? `${foe}'s deck` : `CPU ${match.cpu.theme}`, 'all'); for (const id of room ? room.foeIds : match.cpu.ids) d.cards[id] = (d.cards[id] || 0) + 1; save(); shut(); toast('Saved to your decks') }, 'main'))])
  const menu = () => sheet('Match', shut => h('div', { class: 'menu' }, [
    ...(room ? [] : [['Restart this match', () => fresh(false)], ['Play a new CPU deck', () => fresh(true)]]),
    ['What happened so far', () => sheet('What happened', () => h('div', { class: 'scroll log' }, log.length ? [...log].reverse().map(t => h('p', {}, t)) : h('p', { class: 'quiet' }, 'Nothing yet.')))], ['How a turn works', help], ['Rulebook', () => rulebook()], [state.view === '3d' ? 'Flat view' : '3D view', () => flat.onclick()],
    room ? ['Leave', () => ask('Leave this match?', `${foe} wins if you leave now.`, 'Leave', () => close())] : ['Leave, and continue later', () => close()], ['Give up', () => ask('Give up?', 'The match ends here.', 'Give up', () => { if (g.over !== null) return; room?.quit(); g = { ...g, over: 1, why: 'quit' }; clear(); place(); result() })],
  ].map(([t, f]) => h('button', { onclick: () => { shut(); f() } }, t))))
  if (room) g = dealt(); else if (!g) { g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0) }
  requestAnimationFrame(play)
}
const help = () => sheet('How a turn works', () => h('ol', { class: 'scroll steps' }, [
  'Both players set cards face down: 1 if you won the last battle or drew, 1 or 2 if you lost.', 'Cards turn over, and the clock moves by all their clock numbers added up.', 'A new Character replaces the one in your Battle Zone. A new Area Enchant replaces the old one. If you set two, slot A is the one used.',
  'Effects happen, first for the side the clock is on. A card works only if your Power is at least its Power Cost. Power is not used up.', 'Characters fight with their Night or Day Attack. The lower one loses the difference as HP. A Character you can\'t pay for has 0 Attack.',
  'Used cards go to the Power Charger if they have Send to Power (✦), or to the Abyss if not. You draw as many cards as you set.', state.free ? 'House rule: with a Character out, you may send a new one to your Power Charger or Abyss instead of swapping it in. Officially it always swaps in. You can change this in Settings.' : 'A new Character always swaps in.', 'You lose at 0 HP, or when you have to draw and can\'t.'].map(t => h('li', {}, t))))
