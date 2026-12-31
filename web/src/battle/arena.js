// The match screen, seen from your side of the mat. The engine says what happens; this shows it and asks you.
import { cards, byId, state, save, newDeck, buzz, copy } from '../store.js'
import { h, icon, iconButton, button, layer, sheet, ask, toast, attr, stars, toggle } from '../ui.js'
import { full, thumb, still } from '../foil.js'
import { view as open_ } from '../viewer.js'
import { sfx } from '../sound.js'
import { nearNames } from '../filter.js'
import { newMatch, checksum, playTurn, card, attack, power, costOf, isNight, nightAt, priority, areaOn, SPACES } from './engine.js'
import { answer, think, buildDeck, mustPay, THEMES } from './ai.js'
import { cpuDeck } from './lobby.js'
import { tidy } from './net.js'
import { flipCoin } from './coin.js'
import { rulebook } from '../rulebook.js'
import { record, newTurn, noteAnswer, upToNow } from './replay.js'
import { saveReplay } from './replays.js'
import { plan, hours, hpBar, twoAttacks } from './simple.js'
import { markSvg } from './marks.js'

const view = (c, list) => open_(c, list, null, true), clone = x => JSON.parse(JSON.stringify(x))

const ME = 0, W = 100, H = 139.7
const name = i => card(i).name
/** The clock's own marks from the official mat: moons for night, suns for day. */
const phase = p => { const n = h('i', { class: 'mark' }); n.innerHTML = markSvg(p); return n }
export const spaceName = p => p === 0 ? 'midnight' : p === 9 ? 'noon' : nightAt(p) ? 'night' : 'day'

// The mat is drawn 390 by 446 units, laid out like the official one: your half below, theirs turned to face them.
const MW = 390, MH = 446, CX = 195, CY = 223, RING = 122
const SPOT = { bz: [161.5, 226, 67], ab: [6, 288.5, 47], pc: [6.5, 372.5, 47], a: [121, 372.5, 47], b: [172, 372.5, 47], c: [223, 372.5, 47], deck: [284.5, 373.5, 47] }
const onMatSpot = (w, k) => { const [x, y, sz] = SPOT[k], hh = sz * H / W; return w ? { x: MW - x - sz, y: MH - y - hh, w: sz, h: hh, rot: 180 } : { x, y, w: sz, h: hh, rot: 0 } }
/** Where the HP counter sits: 100 at the middle of the mat, 0 at the player's own edge. */
const track = (w, hp) => { const y = 421.8 - hp * 1.843; return w ? [MW - 369.6, MH - y] : [369.6, y] }

/** Large cards in a row. Swipe or use the arrows; what the middle one does is written below it. */
function flick(title, list, at = 0) {
  sheet(title, () => {
    const row = h('div', { class: 'flick-row' }, list.map(c => h('button', { class: 'pic', 'aria-label': `${c.name}, open`, onclick: () => view(c, list) }, h('img', { src: thumb(c.id), alt: '' })))), words = h('div', { class: 'flick-words' }), where = h('span', { class: 'quiet' }); let now = -1
    const go = k => row.children[Math.max(0, Math.min(list.length - 1, k))].scrollIntoView({ inline: 'center', block: 'nearest', behavior: still() ? 'auto' : 'smooth' }), prev = iconButton('back', 'Previous card', () => go(now - 1)), next = iconButton('next', 'Next card', () => go(now + 1))
    const read = () => { const mid = row.scrollLeft + row.clientWidth / 2; let best = 0, d = 1e9; [...row.children].forEach((b, k) => { const x = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid); if (x < d) { d = x; best = k } }); if (best === now) return; now = best; const c = list[now]; [...row.children].forEach((b, k) => b.classList.toggle('mid', k === now)); where.textContent = `${now + 1} of ${list.length}`; prev.disabled = !now; next.disabled = now === list.length - 1
      words.replaceChildren(h('b', {}, c.name), h('p', {}, `${c.kind === 'Character' ? `Night ${c.night}, Day ${c.day}. ` : c.kind + '. '}Cost ${c.cost ? '✦' + c.cost : 0}${c.power ? `, gives ✦${c.power}` : ''}.`), h('p', { class: 'quiet' }, c.effect || 'No effect.')) }
    row.onscroll = read; requestAnimationFrame(() => { const b = row.children[at]; row.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - row.clientWidth / 2; read() }); return [row, h('div', { class: 'flick-bar' }, prev, where, next), words]
  })
}

export function arena(match, done) {
  // A replay that is being watched: its answers stand in for both players.
  const watch = match.watch; if (watch) { const all = w => [...watch.start.p[w].deck, ...watch.start.p[w].hand].map(i => i.id); Object.assign(match, { mine: { name: watch.mine, ids: all(0) }, cpu: { ids: all(1), theme: watch.foe }, flipped: true, level: 0 }) }
  let turnNow = null, g = match.g && clone(match.g), gone = false, chosen = [], picking = null, fast = false, slow = false, live = null, lookDecks = Array.from({ length: 14 }, (_, i) => buildDeck(cards, THEMES[i % THEMES.length]))
  // Against a friend, room carries the answers between the phones. Otherwise the computer plays the other side.
  const room = match.room, foe = room ? room.foe : watch ? watch.foe : 'CPU', person = foe !== 'CPU', the = person ? foe : 'the CPU', The = person ? foe : 'The CPU'
  const log = [], els = new Map(), hands = new Map()
  // The simple view has its own layout; the other three share the mat's.
  let field = plan(560), clocking = false; const simple = () => state.view === 'arch' || state.view === 'paper', pcWide = () => simple() ? field.at[0].pc.w + field.spread : 104, spot = (w, k) => simple() ? field.at[w][k] : onMatSpot(w, k)
  const status = w => h('div', { class: 'status ' + (w ? 'them' : 'me') }, h('b', { class: 'who' }), h('span', { class: 'hp' }), h('span', { class: 'pow' }), h('span', { class: 'left' }))
  const disc = cls => h('div', { class: 'disc ' + cls }, [0, 1, 2, 3, 4].map(z => h('i', { style: `transform:translateZ(${z}px)` })))
  const st = [status(0), status(1)], medal = disc('medal'), ghost = h('div', { class: 'ghost', hidden: true }), hps = [disc('hpc'), disc('hpc')], atks = [0, 1].map(w => h('div', { class: 'atk ' + (w ? 'them' : 'me') }, h('b'), h('span'), twoAttacks()))
  const dialArt = h('div', { class: 'dial-art' }), zone = (w, k, label) => { const s = spot(w, k), wide = k === 'pc' ? 104 : s.w; return h('button', { class: 'zone', 'data-w': w, 'data-k': k, 'aria-label': `${w ? `${foe}'s` : 'Your'} ${label}`, style: `left:${w && k === 'pc' ? MW - 6.5 - 104 : s.x}px;top:${s.y}px;width:${wide}px;height:${s.h}px`, onclick: () => !cam.moved && (k === 'ab' || k === 'pc') && pile(w, k) }) }
  const glow = h('div', { class: 'glow-spot', hidden: true })
  const zones = [0, 1].flatMap(w => [zone(w, 'ab', 'Abyss'), zone(w, 'pc', 'Power Charger'), zone(w, 'deck', 'deck')]), slots = [0, 1].flatMap(w => ['bz', 'a', 'b', 'c', 'ab', 'pc', 'deck'].map(k => { const s = h('div', { class: `sp-slot k-${k} w${w}` }, k.length === 1 ? k.toUpperCase() : ''); s.w = w; s.k = k; return s })), day_ = hours(), bars = [hpBar(0), hpBar(1)], cans = ['a', 'b'].map(k => { const n = h('div', { class: 'can', hidden: true, 'aria-hidden': 'true' }); n.k = k; return n }), curtain = h('div', { class: 'pp-curtain', 'aria-hidden': 'true' }, h('i'), h('i')), tags = [0, 1].flatMap(w => ['pc', 'ab', 'deck'].map(k => { const t = h('div', { class: 'sp-tag' }); t.w = w; t.k = k; return t }))
  /** Puts the fixed parts where the present view wants them. */
  function seat() {
    const set = (n, s, wide = s.w, hh = s.h) => Object.assign(n.style, { left: s.x + 'px', top: s.y + 'px', width: wide + 'px', height: hh + 'px' })
    for (const z of zones) { const w = +z.dataset.w, k = z.dataset.k, s = spot(w, k); set(z, k === 'pc' && w ? { ...s, x: s.x + s.w - pcWide() } : s, k === 'pc' ? pcWide() : s.w) }
    for (const c of cans) set(c, spot(ME, c.k)); const on = simple(); mat.style.width = mat.style.height = ''; for (const w of [0, 1]) Object.assign(atks[w].style, on ? { left: `${field.atk[w].x - 38}px`, top: `${field.atk[w].y}px`, height: `${field.tall}px`, scale: field.atk[w].fit } : { left: '', top: '', height: '', scale: '' }); if (!on) return
    mat.style.height = field.H + 'px'; for (const s of slots) set(s, spot(s.w, s.k)); bars.forEach((b, w) => { b.skin(state.view); b.el.style.left = field.hp[w].x + 'px'; b.el.style.top = field.hp[w].y + 'px'; b.size(field.hp[w]) }); day_.skin(state.view); for (const t of tags) { const s = spot(t.w, t.k); Object.assign(t.style, { left: `${s.x + s.w / 2}px`, top: `${s.y + s.h + 9}px` }) }
  }
  const mat = h('div', { class: 'mat' }, h('div', { class: 'mat-under' }), h('div', { class: 'mat-face' }), dialArt, curtain, slots, cans, zones, day_.el, bars.map(b => b.el), tags, glow, atks, ghost, medal, hps)
  const table = h('div', { class: 'table' }, mat), say = h('div', { class: 'say' }), acts = h('div', { class: 'acts' }), scrim = h('div', { class: 'scrim' }), hand = h('div', { class: 'hand' }, scrim), banner = h('div', { class: 'banner', 'aria-live': 'polite' })
  const PACES = { slow: '0.5×', auto: '1×', fast: '2×', step: 'Step' }, speed = h('button', { class: 'ib text', 'aria-label': 'Speed', onclick: () => { state.pace = { slow: 'auto', auto: 'fast', fast: 'step', step: 'slow' }[state.pace] || 'auto'; save(); pace(); toast({ slow: 'Half speed', auto: 'Normal speed', fast: 'Fast', step: 'Step by step: tap Next when you are ready' }[state.pace]) } }), pace = () => { fast = state.pace === 'fast'; slow = state.pace === 'slow'; el.classList.toggle('slow', slow); if (live) live.rate = slow ? .5 : 1; speed.textContent = PACES[state.pace] || '1×'; speed.setAttribute('aria-pressed', String(state.pace !== 'auto')); if (state.pace !== 'step') nextStep?.() }; let nextStep = null
  const VIEWS = { arch: 'Arch', paper: 'Paper', '2d': '2D', '3d': '3D', live: 'Live' }, look = v => { state.view = v; save(); cam.home(); enterLive(); place() }, flat = h('button', { class: 'ib text', 'aria-label': 'Change the view', onclick: () => { look({ arch: 'paper', paper: '2d', '2d': '3d', '3d': 'live', live: 'arch' }[state.view]); toast({ arch: 'Arch view', paper: 'Paper theatre', '2d': 'Flat view', '3d': '3D view', live: 'Immersive view' }[state.view]) } })
  const bulb = iconButton('bulb', 'Hint: put out a good card', () => { if (canPlay()) picking.hint?.() }); bulb.classList.add('bulb')
  const bar = h('div', { class: 'nav-room' }) // As high as the phone's own navigation bar.
  const el = h('div', { class: 'arena' }, bar, h('div', { class: 'top' }, h('div', { class: 'side' }, iconButton('more', 'Match menu', () => menu()), bulb), st[1], h('div', { class: 'side' }, flat, speed)), table, h('div', { class: 'low' }, st[0], say), hand, acts, banner)
  const close = layer(el, 'full arena-layer', () => { gone = true; removeEventListener('resize', place); watchSize.disconnect(); live?.end(); live = null; globalThis.Native?.awake?.(false); room?.end(); done() }); el.parentNode.back = () => { menu(); return true }
  addEventListener('resize', place)
  // Whatever changes the room there is (the hand, the status bar, another view) lays the table out again.
  let room_ = ''; const watchSize = new ResizeObserver(() => { const r = table.clientWidth + 'x' + table.clientHeight; if (gone || r === room_) return; room_ = r; place() }); watchSize.observe(table)
  let hurry; const wait = ms => new Promise(r => { const t = setTimeout(r, fast ? ms * .42 : slow ? ms * 2 : ms); hurry = () => { clearTimeout(t); r() } })
  banner.onclick = () => hurry?.(); pace()
  /** Step by step: nothing goes on until you tap Next. Meanwhile every card on the table can be tapped and read. */
  const step = (text, label = 'Next', ...more) => state.pace !== 'step' || gone ? Promise.resolve() : new Promise(r => { up = false; deal(); const go = nextStep = () => { nextStep = null; acts.replaceChildren(); say.replaceChildren(); r() }; say.replaceChildren(h('p', { class: 'tip' }, text), ...more); acts.replaceChildren(button(label, () => go(), 'main')) })

  // The camera. In 3D the mat lies on a table and can be turned by dragging; a double tap puts it back.
  const cam = { tilt: 37, yaw: 0, moved: false, last: 0,
    home() { this.tilt = 37; this.yaw = 0; this.aim() },
    aim() {
      el.classList.toggle('simple', simple()); el.classList.toggle('arch', state.view === 'arch'); el.classList.toggle('paper', state.view === 'paper'); el.classList.toggle('tutor', !!state.tutor); const deep = state.view === '3d', W_ = table.clientWidth, H_ = table.clientHeight; if (!W_ || !H_) return; if (simple()) { const s = Math.min(1.15, W_ / MW), H = Math.max(360, H_ / s); if (field.H !== H) { field = plan(H); field.H = H } el.classList.remove('deep', 'live'); flat.textContent = VIEWS[state.view]; this.s = s; seat(); mat.style.transform = `translate(-50%,-50%) scale3d(${s},${s},${s})`; return }
      seat(); const s = deep ? Math.min(W_ / MW * .93, H_ / 330) : Math.min((W_ - 4) / MW, (H_ - 6) / (MH + 34)); el.classList.toggle('deep', deep); flat.textContent = VIEWS[state.view]; el.classList.toggle('live', state.view === 'live')
      this.s = s; mat.style.transform = deep ? `translate(-50%,-50%) translateY(${H_ * .02}px) rotateX(${this.tilt}deg) rotateZ(${this.yaw}deg) scale3d(${s},${s},${s})` : `translate(-50%,-50%) translateY(${17 * s}px) scale3d(${s},${s},${s})`
    } }
  { let from = null
    // The mat goes where the finger takes it: the near half turns the opposite way from the far half.
    table.onpointerdown = e => { const m = mat.getBoundingClientRect(); from = [e.clientX, e.clientY, cam.yaw, cam.tilt, e.clientY > m.top + m.height * .42 ? -1 : 1]; cam.moved = false }
    addEventListener('pointermove', table.drag = e => { if (!from || gone || big) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!cam.moved && Math.hypot(dx, dy) < 9) return; cam.moved = true; if (state.view !== '3d') return; mat.classList.add('now'); cam.yaw = Math.max(-75, Math.min(75, from[2] + dx * .3 * from[4])); cam.tilt = Math.max(8, Math.min(64, from[3] + dy * .2 * from[4])); cam.aim() })
    addEventListener('pointerup', table.drop = e => { if (gone) { removeEventListener('pointermove', table.drag); removeEventListener('pointerup', table.drop); return } if (!from) return; from = null; mat.classList.remove('now'); if (!cam.moved) { if (e.timeStamp - cam.last < 320) cam.home(); cam.last = e.timeStamp; if (!e.target.closest?.('.bc,.zone')) hurry?.() } })
  }
  // The immersive view. Its world is only loaded when somebody wants to see it.
  let opening_ = false
  const labels = [0, 1].map(w => h('div', { class: 'live-atk ' + (w ? 'them' : 'me') }, h('b'), h('span'))), chip = (w, k) => h('button', { class: `live-pile w${w} ${k}`, onclick: () => pile(w, k) }), chips = [0, 1].map(w => [chip(w, 'pc'), chip(w, 'ab')]), hud = h('div', { class: 'live-hud' }, labels, chips); table.append(hud)
  async function enterLive() {
    if (state.view !== 'live') { live?.end(); live = null; return } if (live || opening_ || gone) return; opening_ = true
    try {
      const { Field } = await import('./field.js'); if (gone || state.view !== 'live') return
      live = new Field(el, () => { const a = table.getBoundingClientRect(), b = el.getBoundingClientRect(); return (a.top + a.height * .5 - b.top) / b.height }, c => { if (c && (c.up || c.w === ME)) view(c.card); else if (c) toast('That card is face down'); else hurry?.() }, c => canPlay() && chosen.includes(c.u), c => takeBack(c.u))
      live.hold = (c, x, y) => { if (!c.up && c.w !== ME) return; const b = el.getBoundingClientRect(); enlarge({ i: { id: c.card.id } }, { left: b.left + x - 40, top: b.top + y - 56, width: 80 }) }; live.unhold = () => big?.()
      live.pos = g.pos; live.rate = slow ? .5 : 1; live.drawn = () => { for (const w of [0, 1]) { const [x, y] = live.spot(w); labels[w].style.transform = `translate(${Math.max(34, Math.min(live.w - 34, x))}px,${Math.max(w ? 54 : 60, y - table.offsetTop)}px) translate(-50%,-100%)` } }; place()
    } catch (e) { console.error(e); live = null; state.view = '3d'; save(); toast('This phone can\'t show the immersive view'); place() } finally { opening_ = false }
  }
  /** The world has its own version of what just happened, if it is showing. */
  const showLive = async (what, ...a) => { if (live) try { await live[what]?.(...a) } catch (e) { console.error(e) } }
  /** A place on the glass as mat units, close enough to start a glide from. */
  const onMat = r => { const m = mat.getBoundingClientRect(); return { x: (r.left - m.left) / m.width * MW, y: (r.top - m.top) / m.height * MH, w: r.width / m.width * MW } }

  function node(i, w) {
    let n = els.get(i.u); if (n) return n
    n = h('div', { class: 'bc' }, h('div', { class: 'in' }, h('img', { src: thumb(i.id), alt: '', draggable: 'false' }), h('div', { class: 'bk' })), h('div', { class: 'tag' })); n.i = i; n.onclick = e => { e.stopPropagation(); if (!cam.moved) tap(i) }; pullBack(n, i)
    const from = hands.get(i.u), r = from ? onMat(from.getBoundingClientRect()) : null
    n.style.transform = r ? pose({ ...r, rot: 0 }, 60) : pose(spot(w, 'deck'), 6); els.set(i.u, n); mat.append(n); void n.offsetWidth; return n
  }
  const pose = (r, z, lift = 0) => { const s = r.w / W, hh = r.w * H / W; return lift ? `translate3d(${r.x}px,${r.y + hh}px,${z}px) rotateX(${-lift}deg) translateY(${-hh}px) scale(${s})` : `translate3d(${r.x + r.w / 2}px,${r.y + hh / 2}px,${z}px) rotate(${r.rot || 0}deg) scale(${s}) translate(-50px,${-H / 2}px)` }
  function put(i, w, r, { up = true, z = 1, dim, lift } = {}) {
    const n = node(i, w), inn = n.firstChild; n.style.transform = pose(r, z, lift); n.style.zIndex = simple() ? Math.round(10 + z * 4) : ''
    // A card that turns over is lifted off the table first, so that its edge never goes through the mat.
    if (n.up === undefined) { inn.style.transition = 'none'; n.classList.toggle('down', !up); void inn.offsetWidth; inn.style.transition = '' } else if (n.up !== up) { n.classList.toggle('down', !up); if (!still()) { const [a, b] = up ? [180, 0] : [0, 180], hi = 62; inn.animate([{ transform: `translateZ(0) rotateY(${a}deg)` }, { transform: `translateZ(${hi}px) rotateY(${a + (b - a) * .12}deg)`, offset: .28 }, { transform: `translateZ(${hi}px) rotateY(${a + (b - a) * .88}deg)`, offset: .72 }, { transform: `translateZ(0) rotateY(${b}deg)` }], { duration: 520 * (slow ? 2 : fast ? .6 : 1), easing: 'ease-in-out' }) } }
    n.classList.toggle('dim', !!dim && state.pointers); n.seen = true; n.up = up }
  let clash = 0
  function place() {
    if (gone) return; cam.aim(); for (const n of els.values()) n.seen = false; const deep = state.view === '3d'
    for (const w of [0, 1]) {
      const p = g.p[w], sign = w ? 1 : -1, high = deep ? 1.5 : .3, stack = (list, k, up, most) => list.slice(-most).forEach((i, n) => put(i, w, spot(w, k), { up, z: 1 + n * high }))
      stack([...p.deck].reverse(), 'deck', false, deep ? 12 : 3); stack(p.ab, 'ab', true, deep ? 8 : 3)
      const pr = spot(w, 'pc'), step = p.pc.length > 1 ? Math.min(simple() ? 13 : 15, (simple() ? field.spread : 57) / (p.pc.length - 1)) : 0; p.pc.forEach((i, n) => put(i, w, { ...pr, x: pr.x - sign * n * step }, { z: 1 + n * .6 }))
      for (const k of ['a', 'b', 'c']) if (p[k]) put(p[k], w, spot(w, k), { z: 3, up: !p[k].hiddenNow })
      if (p.bz) { const r = spot(w, 'bz'), show = !p.bz.hiddenNow, stand = deep && show; put(p.bz, w, { ...r, y: r.y + sign * clash * 16, rot: w && !stand && !simple() ? 180 : 0 }, { z: 4 + clash * 46, up: show, lift: stand ? 20 : 0 }) }
      for (const i of p.extra || []) put(i, w, spot(w, 'b'), { z: 9 })
      if (w) p.hand.forEach((i, n) => put(i, w, simple() ? { ...spot(1, 'deck'), z: 0 } : { x: MW / 2 + (n - p.hand.length / 2) * 21, y: -36, w: 27, rot: 180 }, { up: false, z: deep ? 4 + n * .4 : 1 + n * .3, lift: 0 }))
    }
    if (picking && picking.kind !== 'mulligan') chosen.forEach((u, n) => { const i = g.p[ME].hand.find(x => x.u === u); if (i) put(i, ME, spot(ME, picking.kind === 'first' ? 'bz' : n ? 'b' : 'a'), { z: 6 }) })
    if (live) {
      const want = [], stand = (i, w, slot, up_) => i && want.push({ u: i.u, id: i.id, card: card(i), w, slot, up: up_ ?? !i.hiddenNow, dim: state.pointers && slot === 'c' && !areaOn(g, w) })
      for (const w of [0, 1]) { const p = g.p[w]; for (const k of ['bz', 'a', 'b', 'c']) stand(p[k], w, k); (p.extra || []).forEach(i => stand(i, w, 'b')) }
      if (picking && picking.kind !== 'mulligan') chosen.forEach((u, n) => stand(g.p[ME].hand.find(x => x.u === u), ME, picking.kind === 'first' ? 'bz' : n ? 'b' : 'a', true)); live.sync(want, g.night === ME, g.pos)
    }
    deal(); cam.aim(); live?.resize(); for (const [u, n] of els) if (!n.seen) { n.remove(); els.delete(u) }
    paint()
  }
  /** What the HP counters show. While they are on their way they are behind the real number. */
  const hpAt = [100, 100], counting = [false, false]
  function drawHp(w) { const v = hpAt[w], s = st[w].querySelector('.hp'), [x, y] = track(w, v); hps[w].style.transform = `translate3d(${x}px,${y}px,1px)`; hps[w].classList.toggle('low', v <= 30); s.textContent = `${v} HP`; s.classList.toggle('low', v <= 30); bars[w].set(v, `${w ? foe : 'You'} ${g.night === w ? '☾' : '☀'}`, g.turn > 0 && priority(g) === w) }
  /** The counter goes from ten to ten, one hop at a time. */
  async function countHp(w, to) {
    const list = []; for (let v = hpAt[w]; v !== to;) { v = to < v ? Math.max(to, Math.ceil(v / 10) * 10 - 10) : Math.min(to, Math.floor(v / 10) * 10 + 10); list.push(v) }
    const ms = Math.max(110, Math.min(260, 1500 / Math.max(1, list.length))) * (fast ? .5 : slow ? 2 : 1); el.style.setProperty('--hop', ms * .55 + 'ms'); el.classList.add('hops')
    for (const v of list) { hpAt[w] = v; drawHp(w); if (!still()) { bars[w].hop(ms * .8); hps[w].lastChild.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: ms * .8 }) } sfx.tick(); buzz(6); await new Promise(r => setTimeout(r, still() ? 0 : ms)); if (gone) return }
  }
  function paint() {
    for (const w of [0, 1]) {
      const p = g.p[w], s = st[w], v = attack(g, w), pow = power(g, w), poor = p.bz && pow < costOf(g, w, p.bz)
      if (!counting[w]) hpAt[w] = p.hp; drawHp(w)
      s.querySelector('.pow').textContent = `✦ ${pow}`; s.querySelector('.pow').setAttribute('aria-label', `${pow} Power`); s.querySelector('.left').textContent = `Deck ${p.deck.length}`; s.classList.toggle('first', g.turn > 0 && priority(g) === w); s.querySelector('.who').textContent = `${w ? foe : 'You'} ${g.night === w ? '☾' : '☀'}`
      const a = atks[w], shut = g.p.some(x => x.bz?.hiddenNow); a.querySelector('b').textContent = g.turn && !shut ? v : ''; a.querySelectorAll('.two p').forEach((q, k) => { q.lastChild.textContent = p.bz ? attack(g, w, !k) : ''; q.classList.toggle('off', !k !== isNight(g)) }); a.classList.toggle('plain', !!p.bz && !poor); a.querySelector('span').textContent = !g.turn || shut ? '' : !p.bz ? 'Empty' : poor ? `Needs ✦${costOf(g, w, p.bz)}` : 'Attack'; a.classList.toggle('zero', !v); a.hidden = !g.turn || shut || !g.p.some(x => x.bz)
      const l = labels[w]; l.hidden = a.hidden || !p.bz; l.firstChild.textContent = v; l.lastChild.textContent = poor ? `Needs ✦${costOf(g, w, p.bz)}` : 'Attack'; for (const [n, k] of [[0, 'pc'], [1, 'ab']]) chips[w][n].replaceChildren(h('b', {}, k === 'pc' ? `Power ✦${pow}` : 'Abyss'), h('span', {}, `${p[k].length} ${p[k].length === 1 ? 'card' : 'cards'}`))
      if (p.c) node(p.c, w).classList.toggle('dim', state.pointers && !areaOn(g, w))
      if (w && simple()) s.querySelector('.who').textContent = `${foe} · ${p.hand.length} ${p.hand.length === 1 ? 'card' : 'cards'}`; for (const t of tags) if (t.w === w) t.textContent = t.k === 'pc' ? `✦ ${pow}` : t.k === 'ab' ? String(p.ab.length) : `${p.deck.length}`
    }
    if (!clocking) day_.draw(g.pos)
    cans.forEach((c, k) => { c.hidden = !(state.pointers && picking?.kind === 'set' && k >= chosen.length && k < picking.max) })
    // The side of the clock you play for is the one nearest to you.
    dialArt.style.transform = `translate(-50%,-50%) rotate(${g.night === ME ? 180 : 0}deg)`; clockAt(medal, g.pos); mat.setAttribute('aria-label', `Turn ${Math.max(1, g.turn)}, ${spaceName(g.pos)}`); el.classList.toggle('day', !isNight(g))
    const mv = picking && ['set', 'first'].includes(picking.kind) ? chosen.reduce((a, u) => a + card(g.p[ME].hand.find(i => i.u === u)).clock, 0) : 0; ghost.hidden = !mv; clockAt(ghost, g.pos + mv)
  }
  /** The medal jumps from space to space instead of sliding. */
  async function hop(from, to, ms) {
    const place_ = p => { const a = (p * 20 + (g.night === ME ? 180 : 0)) * Math.PI / 180; return [CX + RING * Math.sin(a), CY - RING * Math.cos(a)] }, [x, y] = place_(from), [u, v] = place_(to), far = Math.hypot(u - x, v - y), lift = 12 + Math.min(40, far * .3), at = (k, up) => `translate3d(${x + (u - x) * k}px,${y + (v - y) * k - up * lift * .55}px,${2 + up * lift * 1.6}px) scale(${1 + up * .28})`
    if (fast) ms *= .55; if (slow) ms *= 2; el.classList.toggle('day', !nightAt(to)); if (simple()) { await day_.go(to, still() ? 0 : ms * 1.15); sfx.hop(); buzz(5); return wait(ms * .12) } if (!still()) { const run = medal.animate([{ transform: at(0, 0), easing: 'cubic-bezier(.2,.7,.4,1)' }, { transform: at(.5, 1), easing: 'cubic-bezier(.6,0,.8,.3)' }, { transform: at(1, 0) }], { duration: ms, fill: 'forwards' }); await new Promise(r => { run.onfinish = run.oncancel = r; setTimeout(r, ms + 250) }); clockAt(medal, to); run.cancel() } else clockAt(medal, to)
    sfx.hop(); buzz(5); await wait(ms * .16)
  }
  const clockAt = (n, p) => { const a = (p * 20 + (g.night === ME ? 180 : 0)) * Math.PI / 180; n.style.transform = `translate3d(${CX + RING * Math.sin(a)}px,${CY - RING * Math.cos(a)}px,2px)` }

  // Your hand. Down, it peeks out at the bottom. Up, it is large: swipe sideways to look through it, up to play the
  // card in the middle, down to put it away.
  let up = false, focus = 0, pull = null
  const mine = () => g.p[ME].hand.filter(i => !chosen.includes(i.u) || picking?.kind === 'mulligan')
  const canPlay = () => picking && picking.kind !== 'done'
  /** The table as it will be once these cards have been swapped in: what leaves goes to the Power Charger or the Abyss
      before any cost is looked at (Ground Rules 5.2.5 to 5.2.7). */
  function after(put) {
    const n = clone(g), p = n.p[ME], leave = i => i && (card(i).power ? p.pc : p.ab).push(i), who = put.find(i => card(i).kind === 'Character'), area = put.find(i => card(i).kind === 'Area Enchant')
    if (who) { leave(p.bz); p.bz = who } if (area) { leave(p.c); p.c = area } return n
  }
  const pays = (i, put, has = after(put)) => power(has, ME) >= costOf(after([i, ...put]), ME, i)
  /** Can this card be paid for? 'yes' as things are, 'swap' once a card has been swapped out, 'no' whatever you do. */
  let known = new Map(), knownFor = ''
  function payable(i) {
    const p = g.p[ME], key = [g.turn, chosen, p.hand.map(x => x.u), p.pc.length, p.bz?.u, p.c?.u].join('|'); if (key !== knownFor) { known = new Map(); knownFor = key } if (known.has(i.u)) return known.get(i.u)
    const out = p.hand.filter(x => chosen.includes(x.u) && x !== i).sort((a, b) => chosen.indexOf(a.u) - chosen.indexOf(b.u)), all = [...out, i], more = (picking?.max || 1) - all.length > 0 ? p.hand.filter(x => !all.includes(x) && card(x).kind !== 'Enchant') : []
    const v = pays(i, out) ? 'yes' : pays(i, all) || more.some(x => pays(i, [...all, x])) ? 'swap' : 'no'; known.set(i.u, v); return v
  }
  function deal(now) {
    bulb.classList.toggle('on', !!(canPlay() && picking.hint))
    const list = mine(), Wd = hand.clientWidth, foot = bar.offsetHeight + 6 + (up && acts.childElementCount ? 46 : 0), B = hand.clientHeight - foot, n = list.length; focus = Math.max(0, Math.min(n - 1, focus)); el.classList.toggle('up', up && n > 0)
    const big = Math.min(Wd * .56, (hand.clientHeight * .43) / 1.397), small = Math.min(94, Wd * .235, hand.clientHeight * .125), seen = new Set()
    list.forEach((i, k) => {
      let c = hands.get(i.u)
      if (!c) { c = h('div', { class: 'hc', role: 'button', 'aria-label': name(i) }, h('img', { src: thumb(i.id), alt: '', draggable: 'false' }), h('span', { class: 'redraw' }, 'Redraw')); c.i = i; const from = (els.get(i.u) || mat.querySelector('.zone[data-w="0"][data-k="deck"]')).getBoundingClientRect(), hb = hand.getBoundingClientRect(); c.style.transform = `translate(${from.left - hb.left}px,${from.top - hb.top}px) scale(${Math.max(20, from.width) / W})`; hands.set(i.u, c); hand.append(c); void c.offsetWidth }
      let x, y, w, rot, z
      if (up) { const d = k - focus; w = big * (1 - Math.min(.26, Math.abs(d) * .17)); x = Wd / 2 + d * big * .82 - w / 2; y = B - 8 - (big * 1.397 + w * 1.397) / 2 + Math.min(3, Math.abs(d)) * 7; rot = Math.max(-3, Math.min(3, d)) * 3; z = 60 - Math.round(Math.abs(d) * 4) }
      else { const m = k - (n - 1) / 2, gap = n > 1 ? Math.min(small * .96, (Wd - 24 - small) / (n - 1)) : 0; w = small; x = Wd / 2 + m * gap - w / 2; y = B - w * 1.397 * .80 + m * m * 1.6; rot = m * 2.4; z = 40 + k }
      const marked = picking?.kind === 'mulligan' && chosen.includes(i.u); if (marked) y -= up ? 26 : 16
      if (pull?.u === i.u) { const k2 = Math.max(0, Math.min(1, -pull.dy / (hand.clientHeight * .3))); x += pull.dx; y += pull.dy; const nw = w * (up ? 1 - k2 * .5 : 1 + k2 * .15); x += (w - nw) / 2; y += (w - nw) * .9; w = nw; rot = 0; z = 90 }
      c.classList.toggle('now', !!now); c.classList.toggle('marked', marked); c.classList.toggle('mid', up && k === Math.round(focus) && pull?.u !== i.u); const pay = state.pointers && picking && ['set', 'first'].includes(picking.kind) ? payable(i) : 'yes'; c.classList.toggle('dim', pay === 'no'); c.classList.toggle('third', pay === 'swap'); c.style.zIndex = z; c.style.transform = `translate(${x}px,${y}px) rotate(${rot}deg) scale(${w / W})`; seen.add(i.u)
    })
    for (const [u, c] of hands) if (!seen.has(u)) { c.remove(); hands.delete(u) }
    el.classList.toggle('pulling', !!pull); el.style.setProperty('--peek', `${small * 1.12}px`); el.style.setProperty('--over', `${foot + big * 1.397 + 20}px`)
    if (up) acts.style.bottom = ''; else { const top_ = (simple() ? slots.find(s => s.w === ME && s.k === 'b') : st[ME]).getBoundingClientRect().bottom, box = hand.getBoundingClientRect(), under = box.top + B - small * 1.397 * .8; acts.style.bottom = `${box.bottom - (top_ + under) / 2 - 17}px` }
    const ready = pull && canPlay() && picking.kind !== 'mulligan' && pull.dy < -reach(); glow.hidden = !(pull && canPlay() && picking.kind !== 'mulligan'); if (!glow.hidden) { const s = spot(ME, picking.kind === 'first' ? 'bz' : chosen.length && chosen.length < picking.max ? 'b' : 'a'); Object.assign(glow.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px' }); glow.classList.toggle('on', !!ready) }
  }
  /** What to do now, in words. Only with the tutorial on. */
  const showTip = () => say.replaceChildren(...(state.tutor && picking ? [picking.tip()] : []))
  const reach = () => Math.min(130, hand.clientHeight * .15)
  const raise = v => { if (up === v) return; up = v; if (canPlay()) picking.draw(); if (v) { sfx.slide(); tellFocus() } else if (canPlay()) showTip(); deal() }
  const tellFocus = () => { const i = mine()[Math.round(focus)]; if (i) tell(i) }
  function choose(i) {
    if (!canPlay()) return; if (picking.kind === 'mulligan') { chosen = chosen.includes(i.u) ? chosen.filter(u => u !== i.u) : [...chosen, i.u] }
    else { if (chosen.length >= picking.max) chosen.pop(); chosen.push(i.u); picking.big = up; up = false; showTip() }
    buzz(14); sfx.flip(); picking.draw(); place(); if (up) tellFocus()
  }
  /** Holding a card brings it up large in the middle of the screen, for as long as the finger stays down. */
  let big = null; el.oncontextmenu = e => e.preventDefault()
  function enlarge(c, r = c.getBoundingClientRect()) {
      if (big) return; const b = el.getBoundingClientRect(), w = Math.min(b.width * .86, b.height * .74 / 1.397), x = (b.width - w) / 2, y = (b.height - w * 1.397) / 2, img = h('img', { class: 'held', src: full(c.i.id), alt: name(c.i), style: `width:${w}px;transform:translate(${x}px,${y}px)` }), shade = h('div', { class: 'held-shade' }); el.append(shade, img); buzz(10); sfx.slide()
      const from = `translate(${r.left - b.left}px,${r.top - b.top}px) scale(${r.width / w})`, to = `translate(${x}px,${y}px) scale(1)`; img.animate([{ transform: from }, { transform: to }], { duration: still() ? 1 : 190, easing: 'cubic-bezier(.2,.9,.3,1.08)' }); if (c.style) c.style.opacity = 0
      big = () => { big = null; shade.remove(); const a = img.animate([{ transform: to }, { transform: from }], { duration: still() ? 1 : 150, easing: 'ease-in', fill: 'forwards' }), end = () => { img.remove(); if (c.style) c.style.opacity = '' }; a.onfinish = end; setTimeout(end, 260) }
  }
  {
    let on = null, hold = 0
    hand.onpointerdown = e => { const c = e.target.closest('.hc'); if (!c && e.target !== scrim) return; hand.setPointerCapture(e.pointerId); clearTimeout(hold); if (c) hold = setTimeout(() => { if (on && !on.way) { on.way = 'held'; enlarge(c) } }, 230); on = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, c, way: '', f: focus, vx: 0, vy: 0, lx: e.clientX, ly: e.clientY, lt: e.timeStamp } }
    hand.onpointermove = e => {
      if (!on || on.id !== e.pointerId) return; const dx = e.clientX - on.x, dy = e.clientY - on.y, dt = Math.max(1, e.timeStamp - on.lt); on.vx = on.vx * .6 + (e.clientX - on.lx) / dt * .4; on.vy = on.vy * .6 + (e.clientY - on.ly) / dt * .4; on.lx = e.clientX; on.ly = e.clientY; on.lt = e.timeStamp
      if (!on.way) { if (Math.hypot(dx, dy) < 9) return; on.way = Math.abs(dx) > Math.abs(dy) * 1.1 ? 'side' : dy > 0 ? 'down' : 'up'; if (on.way === 'side' && !up) { raise(true); on.f = focus } if (on.way === 'up' && !up && simple() && canPlay() && picking.kind !== 'mulligan' && on.c) { on.way = 'lift'; focus = Math.max(0, mine().indexOf(on.c.i)) } if (on.way === 'up' && !up) { on.way = 'done'; const k = mine().indexOf(on.c?.i); if (k >= 0) focus = k; raise(true) } if (on.way === 'up' && !canPlay()) on.way = 'done' }
      if (on.way === 'side') { const w = Math.min(hand.clientWidth * .56, hand.clientHeight * .43 / 1.397) * .82, was = Math.round(focus); focus = Math.max(-.35, Math.min(mine().length - .65, on.f - dx / w)); const f = focus; deal(true); focus = f; if (Math.round(f) !== was) { sfx.tick(); buzz(4); tellFocus() } }
      if (on.way === 'up' || on.way === 'lift') { const i = on.way === 'lift' ? on.c.i : mine()[Math.round(focus)]; if (i) { pull = { u: i.u, dx, dy: Math.min(30, dy) }; deal(true) } }
    }
    hand.onpointerup = hand.onpointercancel = e => {
      clearTimeout(hold); if (!on || on.id !== e.pointerId) return; const o = on; on = null; if (o.way === 'held') return big?.(); const dy = e.clientY - o.y
      if (o.way === 'side') { focus = Math.round(focus - Math.max(-.6, Math.min(.6, o.vx * .8))); deal(); tellFocus() }
      else if (o.way === 'down') { if (up && (dy > 45 || o.vy > .35)) raise(false); else deal() }
      else if (o.way === 'up' || o.way === 'lift') { const i = pull && mine().find(x => x.u === pull.u), go = i && e.type === 'pointerup' && (dy < -reach() || o.vy < -.55); pull = null; go ? choose(i) : deal() }
      else if (!o.way && e.type === 'pointerup') { if (!o.c) return raise(false); const k = mine().indexOf(o.c.i); if (!up) { focus = Math.max(0, k); raise(true) } else if (k !== Math.round(focus)) { focus = k; deal(); tellFocus() } else view(card(o.c.i), mine().map(card)) }
    }
  }
  /** Small pictures of cards to tap and read while the match waits. */
  const readRow = l => l.length ? h('div', { class: 'read-row' }, l.map(i => h('button', { onclick: () => view(card(i), l.map(card)) }, h('img', { src: thumb(i.id), alt: '' }), h('div', {}, h('b', {}, name(i)), h('p', {}, card(i).effect.replace('\n', ' ') || 'No effect.'))))) : ''
  // Reading a card.
  function tell(i) {
    if (!state.tutor) return say.replaceChildren()
    const c = card(i), w = g.p[ME].hand.includes(i) ? ME : null, need = w === ME ? mustPay(i) : 0, have = g.p[ME].ab.length
    say.replaceChildren(h('button', { class: 'about', onclick: () => view(c) }, attr(c.attr, 22), h('div', {}, h('b', {}, c.name), h('p', {}, [c.kind === 'Character' ? `Night ${c.night}, Day ${c.day}. ` : c.kind + '. ', `Cost ${c.cost ? '✦' + c.cost : 0}, clock ${c.clock}${c.power ? `, gives ✦${c.power}` : ''}.`]), c.effect && h('p', { class: 'fx' }, c.effect.replace('\n', ' ')), w === ME && picking && payable(i) === 'no' && h('p', { class: 'warn' }, `You have ✦${power(g, ME)}, so ${c.kind === 'Character' ? 'it would have 0 Attack and no effect' : 'its effect would not work'}.`), need > have && h('p', { class: 'warn' }, `You would lose: it needs ${need} cards in your Abyss, and you have ${have}.`))))
  }
  function takeBack(u) { if (!canPlay() || !chosen.includes(u)) return; chosen = chosen.filter(x => x !== u); sfx.slide(); buzz(10); picking.draw(); up = !!picking.big; focus = Math.max(0, mine().findIndex(x => x.u === u)); up ? tellFocus() : showTip(); place() }
  /** A card you have put out but not played yet: drag it down, towards you, and it goes back to your hand. */
  function pullBack(n, i) {
    let from = null, ghost_ = null, hold = 0, at = null; const drop_ = () => { clearTimeout(hold); at = null; if (n.held) { n.held = false; big?.() } }
    n.addEventListener('pointerdown', e => { clearTimeout(hold); at = [e.clientX, e.clientY]; if (n.up && !n.classList.contains('ask')) hold = setTimeout(() => { if (!at || gone) return; cam.moved = true; n.held = true; try { n.setPointerCapture(e.pointerId) } catch {} enlarge(n) }, 230) })
    n.addEventListener('pointermove', e => { if (at && !n.held && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 9) { clearTimeout(hold); at = null } }); n.addEventListener('pointerup', drop_); n.addEventListener('pointercancel', drop_)
    n.addEventListener('pointerdown', e => { if (!canPlay() || !chosen.includes(i.u)) return; e.stopPropagation(); n.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY, e.timeStamp]; cam.moved = false })
    n.addEventListener('pointermove', e => {
      if (!from || n.held) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]; if (!ghost_) { if (Math.hypot(dx, dy) < 9) return; cam.moved = true; const r = n.getBoundingClientRect(), b = el.getBoundingClientRect(); ghost_ = h('img', { class: 'lifted back', src: thumb(i.id), alt: '', style: `width:${r.width}px;left:${r.left - b.left}px;top:${r.top - b.top}px` }); el.append(ghost_); n.classList.add('away'); buzz(6) }
      ghost_.style.transform = `translate(${dx}px,${dy}px)`
    })
    const drop = e => { if (!from) return; const x0 = from[0], dy = e.clientY - from[1], fast_ = dy / Math.max(20, e.timeStamp - from[2]); from = null; if (!ghost_) return; ghost_.remove(); ghost_ = null; n.classList.remove('away'); if (e.type === 'pointerup' && (dy > 45 || (dy > 18 && fast_ > .4) || (simple() && Math.hypot(e.clientX - x0, dy) > 70))) takeBack(i.u) }
    n.addEventListener('pointerup', drop); n.addEventListener('pointercancel', drop)
  }
  function tap(i) {
    const n = els.get(i.u); if (!n || !i) return
    for (const w of [0, 1]) for (const k of ['pc', 'ab']) if (g.p[w][k].includes(i)) return pile(w, k, i)
    if (n.up) view(card(i)); else if (['a', 'b', 'bz'].some(k => g.p[1][k] === i)) toast('That card is face down'); else if (g.p[0].deck.includes(i) || g.p[1].deck.includes(i)) toast('Decks are face down')
  }
  /** Looking through a pile: large cards side by side, swipe from one to the next. */
  const pile = (w, k, at) => { const l = [...g.p[w][k]].reverse(); if (!l.length) return toast(`${w ? `${foe}'s` : 'Your'} ${k === 'ab' ? 'Abyss' : 'Power Charger'} is empty`); flick(`${w ? `${foe}'s` : 'Your'} ${k === 'ab' ? 'Abyss' : 'Power Charger'}`, l.map(card), Math.max(0, at ? l.findIndex(i => i.u === at.u) : 0)) }

  // Questions. Each returns a promise with the answer.
  const tipBox = t => () => h('p', { class: 'tip' }, t)
  const setAsk = a => new Promise(r => {
    const first = a.kind === 'first', p = g.p[ME], max = first ? 1 : a.max; chosen = []
    const zero = p.hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    const tip = first ? zero ? 'Swipe a card up to play it. A Character with Power Cost 0 can attack right away.' : 'You have no Character with Power Cost 0. You still have to set 1 card, and your Attack is 0 this turn, so ' + the + ' hits you with full Attack. A card with Send to Power (✦) is a good pick: an Enchant goes straight to your Power Charger.'
      : max > 1 ? 'You lost the last battle, so you may set 1 or 2 cards. The first goes in A.' : simple() ? 'Drag a card up to set it. Tap one for a closer look.' : 'Swipe a card up to set it.'
    const ok = h('button', { class: 'btn main', onclick: () => go() }), may = max > 1 ? [h('span', { class: 'may' }, 'Play up to 2')] : [], hint = room ? null : () => { const u = calm(() => think(g, ME, max, 1, lookDecks)); chosen = u; up = false; picking.big = false; tell(p.hand.find(i => i.u === u[0])); picking.draw(); place() }
    picking = { kind: a.kind, max, hint, tip: () => h('p', { class: 'tip' }, chosen.length ? `${chosen.length < max ? 'You can add 1 more. ' : ''}To take a card back, drag it down.` : tip), draw: () => { ok.textContent = max > 1 && chosen.length < max ? 'Play 1 of 2' : 'Play'; acts.replaceChildren(...(chosen.length ? [ok] : may)) } }
    picking.draw(); showTip(); focus = Math.max(0, p.hand.findIndex(i => payable(i) !== 'no')); up = !simple(); place(); first && !zero ? 0 : setTimeout(() => up && picking && tellFocus(), 1500)
    function go() {
      const bad = chosen.map(u => p.hand.find(i => i.u === u)).find(i => mustPay(i) > p.ab.length && pays(i, chosen.map(u => p.hand.find(x => x.u === u))) && !(chosen.length > 1 && card(i).kind === 'Character' && i.u !== chosen[0] && card(p.hand.find(x => x.u === chosen[0])).kind === 'Character'))
      const send = () => { const c = chosen; chosen = []; picking = null; up = false; acts.replaceChildren(); say.replaceChildren(); r(first ? c[0] : c) }
      bad ? ask('This card loses the game', `${name(bad)} needs ${mustPay(bad)} cards in your Abyss, and you have ${p.ab.length}. If you can't pay, you lose.`, 'Set it anyway', send) : send()
    }
  })
  const mulligan = () => new Promise(r => {
    const ok = h('button', { class: 'btn main', onclick: () => { const c = chosen; chosen = []; picking = null; up = false; acts.replaceChildren(); say.replaceChildren(); r(c) } }); chosen = []
    const zero = g.p[ME].hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    picking = { kind: 'mulligan', tip: tipBox(`You are the ${g.night === ME ? 'night ☾' : 'day ☀'} side: your effects go first while it is ${g.night === ME ? 'night' : 'day'}. Swipe up any cards you want to redraw. You can do this once.${zero ? '' : ' You have no Character with Power Cost 0, so redrawing is a good idea.'}`), draw: () => { ok.textContent = chosen.length ? `Redraw ${chosen.length}` : 'Keep this hand' } }; picking.draw()
    acts.replaceChildren(ok); showTip(); focus = 0; up = true; place()
  })
  /** A panel that must be answered. It can be folded down to look at the mat. */
  const panel = (title, fill) => new Promise(r => { const box = h('div', { class: 'panel', role: 'dialog', 'aria-label': title }), end = v => { box.remove(); r(v) }; const fold = h('button', { class: 'fold', onclick: () => { box.classList.toggle('low'); fold.textContent = box.classList.contains('low') ? 'Show' : 'See the mat' } }, 'See the mat'); box.append(h('header', {}, h('h2', {}, title), fold), h('div', { class: 'panel-body' }, fill(end))); el.append(box) })
  const TITLES = { pay: a => `Pay with ${a.min === a.max ? a.min : a.min + ' or more'} Abyss ${a.max === 1 ? 'card' : 'cards'}`, copy: () => 'Use which Enchant from your Abyss?', 'copy-shade': a => `Use the effect of ${a.max > 1 ? '1 or 2 of these' : 'which card'}?`, 'hand-abyss': () => 'Put into your Abyss', 'hand-bottom': () => 'Put on the bottom of your deck', 'swap-out': () => 'Give up which card from your hand?', 'swap-in': () => 'Take which card from your Abyss?', 'charger-back': () => `Remove which card from ${the}'s Power Charger?`, 'abyss-back': () => `Return which card from ${the}'s Abyss?`, extra: () => 'Use an extra Enchant?', charge: () => 'Put a card into your Power Charger?', force: () => `Which Character must ${the} fight with?` }
  const pick = a => panel(TITLES[a.why]?.(a) || 'Choose', end => {
    let got = []; const ok = h('button', { class: 'btn main', onclick: () => end(got) }), draw = () => { ok.disabled = got.length < a.min; ok.textContent = got.length ? `Choose ${got.length}` : a.min ? `Choose ${a.min}` : 'None'; tiles.forEach(t => { const k = got.indexOf(t.u); t.classList.toggle('on', k >= 0) }) }
    const about = h('p', { class: 'quiet' }), tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : a.max === 1 ? [i.u] : got.length < a.max ? [...got, i.u] : got; about.textContent = `${name(i)}. ${card(i).effect || (card(i).kind === 'Character' ? `Night ${card(i).night}, Day ${card(i).day}.` : '')}`; draw() } }, h('img', { src: thumb(i.id), alt: '' })); t.u = i.u; return t }); draw()
    return [h('div', { class: 'grid' }, tiles), about, h('div', { class: 'row end' }, ok)]
  })
  const orderAsk = a => autoOrder ? Promise.resolve(calm(() => answer(a, g))) : panel('Which effect first?', end => [h('div', { class: 'rows' }, a.from.map(i => h('button', { class: 'pick-row', onclick: () => end(i.u) }, h('img', { src: thumb(i.id), alt: '' }), h('div', {}, h('b', {}, name(i)), h('span', {}, card(i).effect.replace('\n', ' ')))))), h('div', { class: 'row end' }, button('Decide for me this turn', () => { autoOrder = true; end(calm(() => answer(a, g))) }))])
  let autoOrder = false
  /** The computer's own dice must not use up the match's. */
  const calm = f => { const r = g.r, x = f(); g.r = r; return x }
  const number = a => panel('Advance the clock by', end => h('div', { class: 'chips big' }, Array.from({ length: a.max + 1 }, (_, n) => h('button', { class: 'chip', onclick: () => end(n) }, phase((g.pos + n) % SPACES), `${n}, ${spaceName((g.pos + n) % SPACES)}`))))
  const time = () => panel('Set the clock to', end => h('div', { class: 'chips big' }, Array.from({ length: SPACES }, (_, p) => h('button', { class: 'chip', 'aria-label': `Space ${p}, ${spaceName(p)}`, onclick: () => end(p) }, phase(p)))))
  const nameAsk = a => panel(`Name a card for Attack +${a.n}`, end => { const rows = h('div', { class: 'rows short' }), q = h('input', { type: 'search', placeholder: 'Card name', 'aria-label': 'Card name' }), draw = () => { const seen = new Set(), l = (q.value.trim() ? nearNames(cards, q.value) : [...g.p[1].pc, ...g.p[1].ab, g.p[1].bz].filter(Boolean).map(card)).filter(c => !seen.has(c.ja) && seen.add(c.ja)).slice(0, 25); rows.replaceChildren(...(l.length ? l.map(c => h('button', { class: 'pick-row', onclick: () => end(c.id) }, h('img', { src: thumb(c.id), alt: '' }), h('div', {}, h('b', {}, c.name)))) : [h('p', { class: 'quiet' }, q.value.trim() ? 'No card name is close to that.' : 'Type a name to search.')])) }; q.oninput = draw; q.onkeydown = e => { if (e.key === 'Enter') q.blur() }; draw(); return [h('p', { class: 'quiet' }, `Type part of a name, spelling mistakes are fine, then tap the card you mean. Next you pick one of ${the}'s hidden cards to turn over. It has to be that name, including the song.`), q, rows] })
  /** Choosing one of the other player's hidden cards. */
  const blind = a => panel(`Turn over one of ${the}'s cards`, end => [h('p', { class: 'quiet' }, `You named ${byId[a.name]?.name || 'a card'}.`), h('div', { class: 'backs' }, Array.from({ length: a.n }, (_, k) => h('button', { 'aria-label': `Hidden card ${k + 1}`, onclick: () => end(k) }, h('i'))))])
  const keep = a => panel('Keep your Character?', end => [h('p', {}, `Moon reflected on the water lets you leave ${name(a.i)} out and keep the Character you have.`), h('div', { class: 'row end' }, button('Keep the old one', () => end(true)), button('Swap in the new one', () => end(false), 'main'))])
  const sort = a => panel('Put these back on top of their deck', end => { let got = []; const tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : [...got, i.u]; draw() } }, h('img', { src: thumb(i.id), alt: '' }), h('span', { class: 'own' })); t.u = i.u; return t }), ok = h('button', { class: 'btn main', onclick: () => end(got) }, 'Done'), draw = () => { ok.disabled = got.length < a.from.length; tiles.forEach(t => { const k = got.indexOf(t.u); t.lastChild.textContent = k < 0 ? '' : k ? k + 1 : 'Top'; t.lastChild.hidden = k < 0 }) }; draw(); return [h('p', { class: 'quiet' }, 'Tap them in order. The first is what ' + the + ' draws next.'), h('div', { class: 'grid' }, tiles), h('div', { class: 'row end' }, ok)] })
  /** A Character is out and a new one was set: drag it to the middle to swap, or to the pile it belongs in. */
  const swapAsk = a => new Promise(r => {
    const c = card(a.i), old = card(a.out), pile_ = i => i.power ? 'pc' : 'ab', to = pile_(c), label = { pc: 'Power Charger', ab: 'Abyss' }
    const mark = (k, text) => { const s = spot(ME, k), wide = k === 'pc' ? pcWide() : s.w; const m = h('div', { class: 'drop-spot', style: `left:${s.x}px;top:${s.y}px;width:${wide}px;height:${s.h}px` }, h('b', {}, text)); mat.append(m); return m }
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
    if (state.tutor) say.replaceChildren(h('p', { class: 'tip' }, `${live ? `Swap ${c.name} in, or send it to your ${label[to]}?` : `Drag ${c.name} to the middle to swap, or to your ${label[to]}.`} If you swap, ${old.name} goes to your ${label[pile_(old)]}.`))
    acts.replaceChildren(button(to === 'pc' ? 'Send to Power' : 'Send to Abyss', () => end(false)), button('Swap', () => end(true), 'main'))
  })
  const reply = a => ({ swap: swapAsk, set: setAsk, first: setAsk, mulligan, pick, order: orderAsk, number, time, name: nameAsk, blind, keep, sort })[a.kind](a)
  /** The other phone's answer. While they think, say so. */
  const friend = async a => { if (!picking && !el.querySelector('.panel')) waiting(); const v = tidy(a.kind, await room.theirs(heard++), byId); say.querySelector('.waiting')?.remove(); return v }
  let heard = 0, early = null
  const waiting = () => { if (!say.childElementCount) say.append(h('p', { class: 'tip waiting' }, `Waiting for ${foe}…`)) }
  /** Both players choose their cards at the same time, so nobody has to wait for the other to finish first. */
  const SAME = ['mulligan', 'first', 'set'], begin = v => { if (early || !room || !SAME.includes(v.kind) || v.who === ME || !g.seat || !g.p[ME].hand.length) return; early = reply({ ...v, who: ME, max: Math.min(g.p[ME].limit, g.p[ME].hand.length) }).then(x => { room.mine(x); if (!gone) waiting(); return x }) }
  const mineNow = async v => { if (early) { const x = await early; early = null; return x } const x = await reply(v); room?.mine(x); return x }
  const cpu = async a => { if (room) { begin(a); return friend(a) } if (a.kind !== 'set' && a.kind !== 'first') return calm(() => answer(a, g)); await wait(260); const u = calm(() => think(g, 1, a.kind === 'set' ? a.max : 1, match.level, lookDecks)); return a.kind === 'set' ? u : u[0] }

  // What happened.
  const line = t => { log.push(`Turn ${g.turn}: ${t}`) }, who = w => w ? foe : 'You'
  async function say1(title, text, ms = 1100, cls = '') { banner.className = 'banner in ' + cls; banner.replaceChildren(h('b', {}, title), text ? h('p', {}, text) : ''); await wait(ms); banner.classList.remove('in') }
  const pop = (n, text, cls) => { const t = n.querySelector('.tag'); t.textContent = text; t.className = 'tag ' + cls; void t.offsetWidth; t.classList.add('go') }
  function float(w, text, cls) { const at = field.hp[w], f = h('div', { class: 'float ' + cls, style: simple() ? `left:${at.x + (w ? 50 : -50)}px;top:${at.y + at.h * .4}px` : `left:${CX}px;top:${w ? 150 : 272}px` }, text); mat.append(f); setTimeout(() => f.remove(), slow ? 2400 : 1200) }
  let dialNow = null
  /** Chronos, the game's clock, opens in the middle of the mat: the orbits and star of the official art, a hand that
      follows the medal round its eighteen marks, and the sum of the cards' numbers in the centre. */
  function chronos(pos) {
    // In the simple view the numbers go up to the hours themselves.
    if (simple()) { let all = 0; const s = day_.sum; s.textContent = '+0'; s.className = 'hr-sum on'; return { total: s, point() {}, add(q) { all += q.n; s.textContent = `+${all}`; s.classList.remove('hit'); void s.offsetWidth; s.classList.add('hit') }, done() { s.classList.add('done') }, close() { s.className = 'hr-sum' } } }
    const total = h('b', { class: 'ch-total' }, '0'), sum = h('div', { class: 'ch-sum' }), art = h('div', { class: 'ch-art' }), hand_ = h('div', { class: 'ch-hand' }), box = h('div', { class: 'chronos' + (live ? ' full' : '') }, live && h('div', { class: 'ch-marks' }), art, hand_, h('div', { class: 'ch-core' }, total, sum)); let all = 0, now = pos, a = pos * 20 + (g.night === ME ? 180 : 0), many = 0
    const orbit_ = (r, i) => `<g transform="rotate(${r} 100 100)"><ellipse cx="100" cy="100" rx="94" ry="33"/><ellipse cx="100" cy="100" rx="91" ry="29.5"/></g>`
    art.innerHTML = `<svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width=".9">${[0, 30, 60, 90, 120, 150].map(orbit_).join('')}</svg>`
    hand_.innerHTML = '<svg viewBox="0 0 200 200"><path d="M100 1 L104.5 60 L111 88 L100 128 L89 88 L95.5 60 Z" fill="currentColor"/><path d="M100 8 L103.6 19.5 L112 23.5 L103.6 27.5 L100 39 L96.4 27.5 L88 23.5 L96.4 19.5 Z" fill="#fff"/></svg>'
    const m = mat.getBoundingClientRect(), b = el.getBoundingClientRect(), s = live ? Math.min(el.clientWidth * .5, table.offsetHeight * .42) : 178 * cam.s; Object.assign(box.style, { width: s + 'px', height: s + 'px', left: (live ? el.clientWidth / 2 : m.left - b.left + m.width / 2) + 'px', top: (live ? table.offsetTop + table.offsetHeight * .5 : m.top - b.top + m.height * (state.view === '3d' ? .47 : .5)) + 'px' }); box.style.setProperty('--turn', `${g.night === ME ? 180 : 0}deg`)
    const point = (p, ms = 0) => { let d = p - now; if (d < -9) d += SPACES; if (d > 9) d -= SPACES; now = p; a += d * 20; hand_.style.transition = ms ? `transform ${ms}ms cubic-bezier(.5,-.3,.4,1.35)` : 'none'; hand_.style.transform = `rotate(${a}deg)`; box.classList.toggle('noon', !nightAt(p)) }
    point(pos); el.append(box)
    return { total, point, add(q) { all += q.n; total.textContent = all; total.classList.remove('hit'); void total.offsetWidth; total.classList.add('hit'); sum.append(...(many++ ? [h('i', {}, '+')] : []), h('span', { class: q.w ? 'them' : 'me' }, String(q.n))) }, done() { box.classList.add('done') }, close() { box.classList.add('out'); setTimeout(() => box.remove(), 320) } }
  }
  /** Lifts the clock number off a card and drops it into the sum. */
  async function count(q, box) {
    const b = el.getBoundingClientRect(), n = node(q.i, q.w), r = n.getBoundingClientRect(), [x, y] = live?.where(q.i.u) || [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2], t = box.total.getBoundingClientRect(), X = t.left - b.left + t.width / 2, Y = t.top - b.top + t.height / 2
    sfx.tick(); if (still()) { box.add(q); return wait(350) } n.classList.add('glow'); const f = h('div', { class: 'fly ' + (q.w ? 'them' : 'me') }, String(q.n)); el.append(f); const at = (x, y, s) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`, ms = 760 * (fast ? .42 : slow ? 2 : 1)
    const run = f.animate([{ transform: at(x, y, .3), opacity: 0 }, { transform: at(x, y, 1.7), opacity: 1, offset: .28, easing: 'ease-out' }, { transform: at(x, y, 1.6), opacity: 1, offset: .55, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: at(X, Y, .8), opacity: 1 }], { duration: ms, fill: 'forwards' }); await new Promise(r => { run.onfinish = run.oncancel = r; setTimeout(r, ms + 250) }); f.remove(); n.classList.remove('glow'); box.add(q); buzz(8)
  }
  async function moveClock(e) {
      const was = nightAt(e.from), n = e.path.length, parts = [...(e.cards || [])].sort((a, b) => a.w - b.w), sum = parts.map(q => `${name(q.i)} ${q.n}`).join(' + '), ms = n > 11 ? 150 : n > 6 ? 205 : 270; let from = e.from, k = 0
      await step(parts.length ? 'Now the clock numbers on the cards are added up.' : n > 1 || !e.back ? `The clock moves ${n === 1 && Math.abs(e.to - e.from) > 1 ? 'to ' + spaceName(e.to) : n + (n === 1 ? ' space' : ' spaces')}` : 'The clock goes back', 'Move the clock')
      const go = async many => { for (; many > 0 && k < n && !gone; many--) { const p = e.path[k++]; dialNow?.point(p, (fast ? .55 : slow ? 2 : 1) * ms); await Promise.all([hop(from, p, ms), showLive('hour', from, p, (fast ? .55 : 1) * ms)]); from = p } }
      // One card at a time: its number flies into the sum, and the clock moves by it.
      if (parts.length) { dialNow = chronos(e.from); await wait(380); for (const q of parts) { await count(q, dialNow); if (gone) return; await go(q.n); await wait(130) } dialNow.done(); sfx.good(); await wait(900); dialNow.close(); dialNow = null }
      await go(n); paint(); line(`Clock: ${sum ? `${sum} = ${n}, ` : ''}now ${spaceName(e.to)}`); if (was !== nightAt(e.to)) await say1(nightAt(e.to) ? 'Night falls' : 'Day breaks', '', 620, 'shout'); else await wait(150)
  }
  /** The cards the other side just put down, large and with their text, before anything happens with them. They stay
      until you tap; only a replay goes on by itself. */
  async function present(list) {
    if (!list.length || gone) return; const w = Math.min(el.clientWidth * (list.length > 1 ? .43 : .66), el.clientHeight * .47 / 1.397), b = el.getBoundingClientRect()
    const facts = c => [c.kind === 'Character' ? `Night ${c.night}, Day ${c.day}` : c.kind, `Cost ${c.cost ? '✦' + c.cost : 0}`, `Clock ${c.clock}`].join(' · ')
    const parts = list.map(i => { const c = card(i), img = h('img', { src: full(c.id), alt: c.name, style: `width:${w}px;height:${w * 1.397}px` }); return { i, img, box: h('div', { class: 'pr-card', style: list.length > 1 ? `width:${w}px` : '' }, img, h('div', { class: 'pr-text' }, h('b', {}, c.name), h('small', {}, facts(c)), h('p', {}, c.effect ? c.effect.replace('\n', ' ') : 'No effect.'))) } })
    const box = h('div', { class: 'present' + (list.length > 1 ? ' pair' : ''), role: 'button', 'aria-label': 'Go on' }, h('h3', {}, `${foe} played`), h('div', { class: 'pr-row' }, parts.map(p => p.box)), watch ? '' : h('p', { class: 'pr-go' }, 'Tap to go on')); el.append(box); sfx.slide(); buzz(10)
    if (!still()) for (const p of parts) { const n = els.get(p.i.u), r = n && !live && n.getBoundingClientRect(), t = p.img.getBoundingClientRect(); if (r?.width) p.img.animate([{ transform: `translate(${r.left + r.width / 2 - t.left - t.width / 2}px,${r.top + r.height / 2 - t.top - t.height / 2}px) scale(${r.width / t.width})` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.85,.3,1.05)' }) }
    const ms = Math.min(6500, 1900 + list.reduce((n, i) => n + (card(i).effect || '').length, 0) * 26) * (fast ? .5 : slow ? 1.7 : 1)
    await new Promise(r => { const t = watch ? setTimeout(r, ms) : 0; box.onclick = () => { clearTimeout(t); r() } }); if (!box.isConnected) return
    box.style.pointerEvents = 'none'; if (!still()) await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170 }).finished.catch(() => {}); box.remove()
  }
  const show = {
    async redraw(e) { line(`${who(e.w)} redrew ${e.n}`); place(); if (e.w) await say1(`${foe} redraws ${e.n}`, '', 700) },
    async reveal(e) { for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k] && (e.first || k !== 'bz')) p[k].hiddenNow = true; place(); await wait(520); await say1('Yaa!', '', 380, 'shout'); for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k]) delete p[k].hiddenNow; sfx.flip(); buzz(14); place(); showLive('reveal')
      for (const w of [0, 1]) line(`${who(w)} set ${(e.first ? [g.p[w].bz] : [g.p[w].a, g.p[w].b]).filter(Boolean).map(name).join(' and ')}`); await wait(420); await present((e.first ? [g.p[1].bz] : [g.p[1].a, g.p[1].b]).filter(Boolean)); },
    async clock(e) {
      clocking = true; try { return await moveClock(e) } finally { clocking = false; if (!gone) paint() }
    },
    async enter(e) { place(); await wait(280) }, async area(e) { place(); await wait(280) }, async move(e) { place(); await wait(190) }, async gone(e) { place(); await wait(220) }, async return() { place(); await wait(300) },
    async draw(e) { place(); sfx.slide(); await wait(150) }, async sent(e) { line(`${who(e.w)} sent ${name(e.i)} away without swapping`); if (e.w) await say1(`${foe} keeps the old Character`, `${name(e.i)} goes to ${card(e.i).power ? 'Power' : 'the Abyss'}`, 900, 'them') }, async kept(e) { line(`${who(e.w)} kept the old Character`) },
    async ends(e) { pop(node(e.i), 'Ends', 'bad'); line(`${name(e.i)} ends`); await wait(420) },
    async weak(e) { pop(node(e.i), `Needs ✦${e.need}`, 'bad'); line(`${name(e.i)} has too little Power`); await wait(650) }, async negated(e) { pop(node(e.i), 'Negated', 'bad'); line(`${name(e.i)} is negated`); await wait(650) }, async negate(e) { await say1(`${e.w ? `${The}'s` : 'Your'} Enchants are negated`, '', 800) },
    async fx(e) { const n = node(e.i, e.w); n.classList.add('glow'); line(`${who(e.w)}: ${name(e.i)}`); showLive('effect', e.i.u); await say1(name(e.i), card(e.i).effect.split('\n')[0], state.pace === 'step' ? 700 : 1250, e.w ? 'them' : 'me'); await step(`${e.w ? `${foe}'s` : 'Your'} ${card(e.i).kind} takes effect.`, 'Next', readRow([e.i])); n.classList.remove('glow') },
    async after(e) { paint(); for (const w of [0, 1]) { const d = e.now[w] - e.before[w]; if (d && g.p[w].bz) { pop(node(g.p[w].bz), (d > 0 ? '+' : '') + d, d > 0 ? 'good' : 'bad'); if (d > 0) sfx.good(); await wait(420) } } },
    async copy(e) { await say1(`Copies ${name(e.x)}`, card(e.x).effect.split('\n')[0], 1100, e.w ? 'them' : 'me') }, async use(e) { place(); await say1(`Extra Enchant: ${name(e.i)}`, card(e.i).effect, 1100, e.w ? 'them' : 'me') },
    async force(e) { place(); await say1(`${who(e.w)} must fight with ${name(e.i)}`, '', 900) }, async attr(e) { await say1(`${e.w ? `${foe}'s` : 'Your'} Character is now ${e.a}`, '', 700) }, async cannot(e) { await say1(`${who(e.w)} can't pay`, '', 900) }, async late(e) { await say1(e.k === 'burst' ? 'Miserable liberation' : 'Location of the bomb', '', 700) },
    async top(e) { await say1(`${e.w ? `${foe}'s` : 'Your'} top card: ${name(e.i)}`, `Cost ${stars(card(e.i).cost)}, Send to Power ${card(e.i).power ? stars(card(e.i).power) : 'none'}`, 1200) },
    async guess(e) { await say1(`${who(e.w)} named ${byId[e.name].name}`, `Revealed: ${name(e.i)}. ${e.hit ? 'A match!' : 'No match.'}`, 1500) },
    async hand(e) { if (e.w === ME) return e.by === ME ? say1('You reveal your cards', '', 600) : say1(`${The} sees your hand`, '', 800); await panel(`${The}'s cards`, end => [h('div', { class: 'grid' }, e.cards.map(i => h('button', { class: 'pic', 'aria-label': name(i), onclick: () => view(card(i)) }, h('img', { src: thumb(i.id), alt: '' })))), h('div', { class: 'row end' }, button('Continue', () => end(), 'main'))]) },
    async hp(e) { counting[e.w] = !!e.n; paint(); if (!e.n) return; float(e.w, (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'good' : 'bad'); line(`${who(e.w)} ${e.n > 0 ? 'recover' : 'lose'}${e.w ? 's' : ''} ${Math.abs(e.n)} HP`); if (e.n < 0) { sfx.hit(-e.n); buzz(Math.min(120, 20 - e.n)); el.classList.remove('shake'); void el.offsetWidth; if (!still()) el.classList.add('shake') } try { await countHp(e.w, g.p[e.w].hp) } finally { counting[e.w] = false; el.classList.remove('hops') } await wait(420) },
    async battle(e) { paint(); line(`Battle: you ${e.a[0]}, ${foe} ${e.a[1]}`); await step(`Battle: you have ${e.a[0]} Attack, ${foe} has ${e.a[1]}.`, 'Fight'); el.classList.add('clash'); await say1(`${e.a[0]} : ${e.a[1]}`, `You : ${foe}`, 850, 'score'); if (live) { const d = e.a[0] - e.a[1], w = d > 0 ? 0 : 1; sfx.hit(30); buzz(30); await showLive(...(d ? ['strike', w, Math.max(0, Math.abs(d) - (g.p[w].t.unreducible ? 0 : g.p[1 - w].t.reduce))] : ['clash'])) } else if (g.p.every(p => p.bz)) { clash = 1; place(); await wait(210); sfx.hit(30); clash = -.25; place(); await wait(130) } clash = 0; place(); el.classList.remove('clash') },
    async tie() { await say1('A draw', 'Both sides may set 1 card next turn.', 900) }, async lost(e) { await say1(e.w ? 'You win this battle' : `${foe} wins this battle`, e.cut ? `Damage ${e.raw}, reduced by ${e.cut}` : `Damage ${e.raw}`, 750, e.w ? 'me' : 'them') },
    async over() { place() }, async turn() { place(); await step('The turn is over.', 'Next turn') },
  }
  /** What is saved is the start of the turn, never the middle of one: a half-played turn can't be picked up again. */
  const keepMatch = () => { if (room || watch) return; match.g = clone(g); save() }
  async function play() {
    if (!watch && (!match.rec || (!g.turn && !match.flipped))) match.rec = record(g, { foe, mine: match.mine.name, level: room ? null : match.level })
    keepMatch(); let nth = 0; if (!room && !watch) state.match = match; globalThis.Native?.awake?.(true); place(); await wait(200)
    if (!g.turn && !match.flipped) { const now = g; await flipCoin(el, g.night === ME, () => fast); if (gone || g !== now) return; match.flipped = true; save() }
    while (!gone && g.over === null) {
      const old = watch?.turns[nth++]; if (watch && !old) return stopped(); let k = 0
      g.free = watch ? old.free : room ? room.free : state.free; turnNow = newTurn(g); const now = g, it = playTurn(g); autoOrder = false; let s = it.next()
      while (!s.done) {
        const v = s.value; let a; if (v.t === 'ask') { if (watch) { if (k >= old.a.length) return stopped(); a = old.a[k++][2] ?? undefined; if (v.kind === 'set') await wait(420) } else a = await (v.who === ME ? mineNow(v) : cpu(v)); if (gone || g !== now) return; noteAnswer(turnNow, v, a) } else await show[v.e](v)
        if (gone || g !== now) return; s = it.next(a)
      }
      if (!watch) match.rec.turns.push({ ...turnNow, s: checksum(g) }); turnNow = null
      place(); if (room) room.sum(g.turn, checksum(g)); else if (g.over === null) keepMatch()
    }
    if (!gone) result()
  }
  /** The replay was saved here. */
  function stopped() { el.append(h('div', { class: 'result' }, h('div', {}, h('h2', {}, 'Replay'), h('p', {}, watch.end ? watch.end : `It was saved here, on turn ${Math.max(1, g.turn)}.`), button('Watch again', rewatch, 'main big'), button('Close', () => close(), 'big')))) }
  const rewatch = () => { g = clone(watch.start); clear(); play() }, keep_ = () => saveReplay(upToNow(match.rec, turnNow), Math.max(1, g.turn))
  const clear = () => { el.querySelectorAll('.panel,.result,.coin,.present,.held,.held-shade,.drop-spot,.lifted,.chronos,.fly').forEach(x => x.remove()); for (const n of [...els.values(), ...hands.values()]) n.remove(); els.clear(); hands.clear(); up = false; pull = null; log.length = 0; chosen = []; picking = null; acts.replaceChildren(); say.replaceChildren(); banner.classList.remove('in') }
  const dealt = () => newMatch([match.mine.ids, room.foeIds], room.seed, undefined, room.seat)
  const fresh = cpuToo => { if (cpuToo) match.cpu = cpuDeck(match.level); match.flipped = false; g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0); clear(); play() }
  function result() {
    if (!room && !watch) { state.match = null; save() } const won = g.over === ME; won ? sfx.win() : sfx.lose(); buzz(won ? 120 : 40)
    const why = { hp: won ? `${The} has no HP left.` : 'You have no HP left.', deck: g.over === 'draw' ? 'Neither deck has enough cards to draw.' : won ? `${The} ran out of cards.` : 'You ran out of cards.', pay: won ? `${The} couldn't pay for a card.` : "You couldn't pay for your card.", quit: won ? `${The} gave up.` : 'You gave up.', left: `${The} left the match.` }[g.why]
    el.append(h('div', { class: 'result ' + (won ? 'won' : '') }, h('div', {}, h('h2', {}, g.over === 'draw' ? 'Draw' : won ? 'You win' : 'You lose'), h('p', {}, `${why} ${g.turn} ${g.turn === 1 ? 'turn' : 'turns'}, ${g.p[0].hp} HP to ${g.p[1].hp}.`),
      watch ? button('Watch again', rewatch, 'main big') : room ? again() : [button('Rematch, same decks', () => fresh(false), 'main big'), button('Play a new CPU deck', () => fresh(true), 'big')], button(`See ${the}'s deck`, theirDeck, 'big'), !watch && button('Save a replay', keep_, 'big'), button(watch ? 'Close' : 'Quit', () => close(), 'big'))))
  }
  /** Both players have to want a rematch. */
  function again() {
    const b = button('Rematch', () => { room.want(); b.disabled = true; b.textContent = `Waiting for ${foe}…` }, 'main big'), note = h('p', { class: 'again-note', hidden: !room.again[1] }, `${foe} wants a rematch.`); b.disabled = room.ended; return [note, b]
  }
  const strip = h('div', { class: 'net-strip', role: 'status', hidden: true })
  if (room) {
    el.append(strip); const over = why => { if (g.over !== null) return; g = { ...g, over: ME, why }; match.rec = upToNow(match.rec, turnNow); turnNow = null; match.rec.end = `${foe} left or gave up here.`; clear(); place(); result() }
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
  const logBook = () => sheet('Log book', () => h('div', { class: 'scroll log' }, log.length ? [...log].reverse().map(t => h('p', {}, t)) : h('p', { class: 'quiet' }, 'Nothing yet.')))
  const giveUp = () => ask('Give up?', 'The match ends here.', 'Give up', () => { if (g.over !== null) return; room?.quit(); g = { ...g, over: 1, why: 'quit' }; match.rec = upToNow(match.rec, turnNow); turnNow = null; match.rec.end = 'You gave up here.'; clear(); place(); result() })
  /** The match menu: switches on top, things to look up as tiles, and the ways out at the bottom. */
  const menu = () => sheet('Match', shut => {
    const then = f => () => { shut(); f() }, tile = (name_, label, f) => h('button', { class: 'menu-tile', onclick: then(f) }, icon(name_, 27), h('span', {}, label)), wide = (label, f, kind = '') => h('button', { class: 'btn ' + kind, onclick: then(f) }, label)
    return h('div', { class: 'scroll match-menu' },
      watch ? '' : h('div', { class: 'toggles' },
        toggle('Visual pointers', 'Dims cards you can\'t pay for, and marks where you can play', state.pointers, on => { state.pointers = on; save(); place() }),
        toggle('Tutorial', 'Tips on what to do now', state.tutor, on => { state.tutor = on; save(); if (canPlay()) { if (up) tellFocus(); else showTip() } else if (!on && !nextStep) say.replaceChildren(); place() })),
      h('div', { class: 'menu-tiles' }, tile('log', 'Log book', logBook), tile('book', 'Rulebook', () => rulebook()), tile('help', 'How a turn works', help), watch ? '' : tile('film', 'Save a replay', keep_), room || watch ? '' : [tile('again', 'Restart match', () => fresh(false)), tile('shuffle', 'New CPU deck', () => fresh(true))]),
      h('div', { class: 'ways-out' }, watch ? wide('Stop watching', () => close()) : [room ? wide('Leave', () => ask('Leave this match?', `${foe} wins if you leave now.`, 'Leave', () => close())) : wide('Leave, continue later', () => close()), wide('Give up', giveUp, 'danger')]))
  })
  if (watch) g = clone(watch.start); else if (room) g = dealt(); else if (!g) { g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0) }
  enterLive(); requestAnimationFrame(play)
}
const help = () => sheet('How a turn works', () => h('ol', { class: 'scroll steps' }, [
  'Both players set cards face down: 1 if you won the last battle or drew, 1 or 2 if you lost.', 'Cards turn over, and the clock moves by all their clock numbers added up.', 'A new Character replaces the one in your Battle Zone. A new Area Enchant replaces the old one. If you set two, slot A is the one used.',
  'Effects happen, first for the side the clock is on. A card works only if your Power is at least its Power Cost. Power is not used up.', 'Characters fight with their Night or Day Attack. The lower one loses the difference as HP. A Character you can\'t pay for has 0 Attack.',
  'Used cards go to the Power Charger if they have Send to Power (✦), or to the Abyss if not. You draw as many cards as you set.', state.free ? 'House rule: with a Character out, you may send a new one to your Power Charger or Abyss instead of swapping it in. Officially it always swaps in. You can change this in Settings.' : 'A new Character always swaps in.', 'You lose at 0 HP, or when you have to draw and can\'t.'].map(t => h('li', {}, t))))
