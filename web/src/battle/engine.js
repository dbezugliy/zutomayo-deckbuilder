// The rules of a match, following the official Ground Rules ver. 1.0.1 and the official Q&A.
// Nothing here knows about the screen. A match is a generator: it yields events to show, and asks when a player
// must decide. The same code runs a real match and the computer's look-ahead.
import { attackFx, cond } from './conditions.js'

export const SPACES = 18, NOON = 9
/** Chronos has 18 spaces: 0 is the full moon (midnight), 9 the big sun (noon). 14 to 4 are night, 5 to 13 day. */
export const nightAt = pos => pos <= 4 || pos >= 14
const LOSE = Symbol('over')

let D = {}, FX = {}
/** Give the engine the card list. Cards with the same effect text share one handler, named by the first of them. */
export function useCards(cards) {
  D = Object.fromEntries(cards.map(c => [c.id, c])); FX = {}; const first = new Map()
  for (const c of cards) if (c.effectJa) { if (!first.has(c.effect)) first.set(c.effect, c.id); FX[c.id] = first.get(c.effect) }
}
export const card = i => D[i.id]
export const fxOf = i => FX[i.id]

export function rand(g) { g.r = (g.r + 0x6D2B79F5) | 0; let t = Math.imul(g.r ^ g.r >>> 15, 1 | g.r); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export function shuffle(g, a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(g) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

const turnState = () => ({ ops: [], flip: false, reduce: 0, reduced: 0, unreducible: false, costMod: 0, attr: null, negated: false, out: null, newChar: false, played: 0, area: false, toAbyss: false, charToPc: false, hit: 0, end: [] })
const player = () => ({ hp: 100, deck: [], hand: [], bz: null, a: null, b: null, c: null, pc: [], ab: [], limit: 1, prev: null, t: turnState() })

/** The players in the order questions are asked. In a match between two phones each phone sees its own player as
 *  player 0, so on the second phone they are the other way round. Going by seat keeps both in step. */
const seats = g => g.seat ? [1, 0] : [0, 1]
/** decks: two lists of 20 card ids. Player 0 is the person holding this phone. */
export function newMatch(decks, seed, night, seat = 0) {
  const g = { r: seed | 0, turn: 0, pos: 0, start: 0, n2d: false, d2n: false, wide: false, over: null, why: '', night: 0, seat, p: [player(), player()] }
  let u = 0; for (const i of seats(g)) g.p[i].deck = shuffle(g, decks[i].map(id => ({ u: ++u, id })))
  g.night = night ?? seats(g)[rand(g) < .5 ? 0 : 1]
  for (const p of g.p) p.hand = p.deck.splice(0, 5)
  return g
}
export const isNight = g => nightAt(g.pos)
export const isMidnight = g => g.pos === 0 || (g.wide && (g.pos <= 2 || g.pos >= 16))
/** The player on the side of the clock where the medal is goes first. */
export const priority = g => isNight(g) ? g.night : 1 - g.night
const order = g => { const a = priority(g); return [a, 1 - a] }

const stored = p => p.pc.reduce((a, i) => a + card(i).power, 0)
/** Preparing for opening (2-058) adds Darkness cards in the Abyss, but has to be paid for from the Power Charger alone. */
export function power(g, w) {
  const p = g.p[w], base = stored(p)
  return base + (p.c && fxOf(p.c) === '2nd_58' && base >= card(p.c).cost ? p.ab.filter(i => card(i).attr === 'Darkness').length : 0)
}
export const areaOn = (g, w, id) => { const p = g.p[w]; if (!p.c || (id && fxOf(p.c) !== id)) return false; return (fxOf(p.c) === '2nd_58' ? stored(p) : power(g, w)) >= card(p.c).cost }
export function costOf(g, w, i) {
  const p = g.p[w]; let c = card(i).cost
  if (p.bz && i.u === p.bz.u) c -= p.t.costMod + (areaOn(g, w, '4th_65') && hasSong(i, 'STUDY ME') ? 2 : 0)
  return Math.max(0, c)
}
export const hasSong = (i, song) => card(i).name.endsWith(`(${song})`)
export const attrOf = (g, w) => { const p = g.p[w]; return p.bz ? p.t.attr || card(p.bz).attr : null }

/** Attack right now, with everything that has resolved so far, in the order it resolved. It never goes below 0. */
/** The Attack now, or, for the display only, what it would be by night or by day. */
export function attack(g, w, night = isNight(g)) {
  const p = g.p[w]; if (!p.bz || power(g, w) < costOf(g, w, p.bz)) return 0
  const c = card(p.bz); let v = areaOn(g, w, '2nd_7') ? c.day : night !== p.t.flip ? c.night : c.day
  for (const [k, n] of p.t.ops) v = k === 'set' ? n : Math.max(0, v + n)
  for (const s of [0, 1]) if (areaOn(g, s, '3rd_64')) v += p.hp
  return v
}

const ev = (e, o) => ({ t: 'ev', e, ...o })
function* lose(g, w, why) { g.over = w === 'draw' ? 'draw' : 1 - w; g.why = why; yield ev('over', { winner: g.over, why }); throw LOSE }
function* hurt(g, w, n, by) {
  const p = g.p[w]; if (n <= 0) return
  p.hp = Math.max(0, p.hp - n); p.t.hit = Math.max(p.t.hit, n); yield ev('hp', { w, n: -n, by })
  if (!p.hp) yield* lose(g, w, 'hp')
  if (n >= 30) for (const id of ['3rd_58', '3rd_85']) if (areaOn(g, w, id)) yield* leave(g, w, 'ab')
  yield* settle(g)
}
function* heal(g, w, n) { const p = g.p[w], to = Math.min(100, p.hp + n); const d = to - p.hp; p.hp = to; yield ev('hp', { w, n: d, heal: true }) }

function* toAbyss(g, w, i, from) {
  g.p[w].ab.push(i); g.p[w].t.toAbyss = true; yield ev('move', { w, i, to: 'ab', from })
  if (areaOn(g, 1 - w, '4th_30')) yield* leave(g, 1 - w, 'ab')
}
function* toCharger(g, w, i, from) {
  g.p[w].pc.push(i); if (card(i).kind === 'Character') g.p[w].t.charToPc = true; yield ev('move', { w, i, to: 'pc', from })
  if (areaOn(g, w, '4th_33')) yield* leave(g, w, 'ab')
}
/** A card leaving the field goes to the Power Charger if it has SEND TO POWER, otherwise to the Abyss. */
function* discard(g, w, i, from) { yield* (card(i).power ? toCharger : toAbyss)(g, w, i, from) }
function* leave(g, w, to) { const i = g.p[w].c; if (!i) return; g.p[w].c = null; yield ev('ends', { w, i }); yield* (to === 'pc' ? toCharger : toAbyss)(g, w, i, 'c') }
const bottom = (g, w, i) => g.p[w].deck.push(i)
const take = (list, i) => { const k = list.findIndex(x => x.u === i.u); return k < 0 ? null : list.splice(k, 1)[0] }

function* draw(g, w, n) {
  const p = g.p[w]
  for (let k = 0; k < n; k++) { if (!p.deck.length) yield* lose(g, w, 'deck'); const i = p.deck.shift(); p.hand.push(i); yield ev('draw', { w, i }) }
}
function* mill(g, w, n) { for (let k = 0; k < n; k++) { if (!g.p[w].deck.length) yield* lose(g, w, 'deck'); yield* toAbyss(g, w, g.p[w].deck.shift(), 'deck') } }

// Area Enchants that leave as soon as something is true. Those with a moment of their own are handled where it happens.
const NOW = {
  '2nd_86': [g => !isNight(g), 'pc'], '2nd_98': [g => isNight(g), 'pc'], '2nd_92': [(g, w) => g.p[1 - w].bz && card(g.p[1 - w].bz).cost >= 4, 'pc'],
  '2nd_104': [(g, w) => g.p[w].bz && card(g.p[w].bz).cost >= 4, 'pc'], '4th_32': [(g, w) => !!g.p[1 - w].c, 'ab'], '4th_91': [(g, w) => g.p[w].hp <= 50, 'pc'], '4th_94': [(g, w) => g.p[w].pc.length >= 5, 'ab'],
}
const dark = a => (g, w) => g.p[w].ab.length >= 4
const AT_END = {
  '2nd_5': [g => g.n2d || g.d2n, 'ab'], '2nd_7': [(g, w) => g.p[1 - w].t.area, 'ab'], '2nd_58': [(g, w) => g.p[w].t.charToPc, 'ab'], '2nd_64': [(g, w) => g.p[1 - w].hp <= 30, 'ab'],
  '3rd_55': [(g, w) => g.p[1 - w].t.toAbyss, 'pc'], '3rd_61': [(g, w) => !!g.p[1 - w].c, 'pc'], '3rd_64': [(g, w) => g.p[1 - w].hp <= 40, 'ab'], '3rd_91': [(g, w) => g.p[1 - w].t.toAbyss, 'pc'],
  '3rd_86': [dark(), 'ab'], '3rd_92': [dark(), 'ab'], '3rd_98': [dark(), 'ab'], '3rd_104': [dark(), 'ab'],
}
export const areaHandled = id => id in NOW || id in AT_END || ['3rd_58', '3rd_85', '3rd_97', '3rd_103', '4th_30', '4th_33', '4th_65', '4th_95'].includes(id)
function* settle(g) {
  for (let again = true, n = 0; again && n < 6; n++) { again = false; for (const w of order(g)) { const x = g.p[w].c && NOW[fxOf(g.p[w].c)]; if (x && areaOn(g, w) && x[0](g, w)) { yield* leave(g, w, x[1]); again = true } } }
}

function* advance(g, n, by, cards) {
  const from = g.pos, path = []; let n2d = false, d2n = false
  for (let k = 0; k < n; k++) { const was = isNight(g); g.pos = (g.pos + 1) % SPACES; path.push(g.pos); if (was && !isNight(g)) n2d = true; if (!was && isNight(g)) d2n = true }
  g.n2d ||= n2d; g.d2n ||= d2n; yield ev('clock', { from, to: g.pos, path, by, cards })
  // Passing through the day is enough to end "until it is no longer night", even if night has come again.
  for (const w of order(g)) if ((n2d && areaOn(g, w, '2nd_86')) || (d2n && areaOn(g, w, '2nd_98'))) yield* leave(g, w, 'pc')
  yield* settle(g)
}
function* setTime(g, pos, back) {
  if (g.pos === pos) return; const from = g.pos, was = isNight(g); g.pos = ((pos % SPACES) + SPACES) % SPACES
  // Undoing time is not time passing, so it does not count as day changing to night.
  if (!back && was !== isNight(g)) was ? g.n2d = true : g.d2n = true
  yield ev('clock', { from, to: g.pos, path: [g.pos], back }); yield* settle(g)
}

/** Lets a player choose cards from a list. min is lowered when there are not enough. */
function* pick(g, who, from, min, max, why, extra) {
  const m = Math.min(min, from.length); if (!from.length || max < 1) return []
  if (m === from.length && max >= m && !extra?.look) return [...from]
  const got = yield { t: 'ask', kind: 'pick', who, from: [...from], min: m, max: Math.min(max, from.length), why, ...extra }
  const out = [...new Set(got || [])].map(u => from.find(i => i.u === u)).filter(Boolean).slice(0, max)
  for (const i of from) if (out.length < m && !out.includes(i)) out.push(i)
  return out
}
const add = (g, w, n) => g.p[w].t.ops.push(['add', n])
const SHADE = i => hasSong(i, 'SHADE') && card(i).kind === 'Character' && card(i).effect
/** Pays for a strong effect with cards from the Abyss, or loses the game. */
function* pay(g, w, n, orMore) {
  const p = g.p[w]; if (p.ab.length < n) { yield ev('cannot', { w }); yield* lose(g, w, 'pay') }
  const got = yield* pick(g, w, p.ab, n, orMore ? p.ab.length : n, 'pay', { look: orMore }); shuffle(g, got)
  for (const i of got) { take(p.ab, i); bottom(g, w, i) } yield ev('return', { w, n: got.length }); return got.length
}
function* guess(g, w, n) {
  const hand = g.p[1 - w].hand; if (!hand.length) return
  const name = yield { t: 'ask', kind: 'name', who: w, n }; const k = yield { t: 'ask', kind: 'blind', who: w, n: hand.length, name }, i = hand[Number.isInteger(k) && hand[k] ? k : 0]; const hit = card(i).ja === D[name]?.ja
  yield ev('guess', { w, i, name, hit }); if (hit) add(g, w, n)
}
function* handToAbyss(g, w, test, min, max, thenDraw = true) {
  const p = g.p[w], got = yield* pick(g, w, p.hand.filter(test), min, max, 'hand-abyss', { look: min !== max })
  for (const i of got) { take(p.hand, i); yield* toAbyss(g, w, i, 'hand') } if (thenDraw && got.length) yield* draw(g, w, got.length)
}
function* fromCharger(g, w, n) {
  const o = g.p[1 - w], got = yield* pick(g, w, o.pc.filter(i => card(i).power === n), 1, 1, 'charger-back')
  for (const i of got) { take(o.pc, i); bottom(g, 1 - w, i); yield ev('gone', { w: 1 - w, i, from: 'pc' }) }
}
function* removeArea(g, w, to) {
  const o = g.p[1 - w], i = o.c; if (!i) return
  o.c = null; yield ev('ends', { w: 1 - w, i }); if (to === 'ab') yield* toAbyss(g, 1 - w, i, 'c'); else { to === 'top' ? o.deck.unshift(i) : o.deck.push(i); yield ev('gone', { w: 1 - w, i, from: 'c' }) }
}
const has = (g, w, a) => attrOf(g, w) === a

/** Effects that do more than change a number. used holds the cards already copied in this chain, so two copies cannot loop. */
export const SPECIAL = {
  * '1st_5'(g, w) { g.p[1 - w].t.flip = !g.p[1 - w].t.flip }, * '1st_63'(g, w) { g.p[w].t.flip = !g.p[w].t.flip },
  * '1st_6'(g, w, i, used) { const [x] = yield* pick(g, w, g.p[w].ab.filter(k => card(k).kind === 'Enchant' && !used.includes(k.u)), 1, 1, 'copy'); if (x) { yield ev('copy', { w, i, x }); yield* apply(g, w, x, [...used, x.u]) } },
  * '1st_8'(g) { yield* setTime(g, g.start, true) }, * '1st_26'(g, w) { yield* setTime(g, g.start - g.p[1 - w].t.clock + SPACES * 9, true) },
  * '1st_28'(g, w) { g.p[w].t.reduce += 40 }, * '1st_57'(g, w) { g.p[w].t.reduce += 30 }, * '1st_85'(g, w) { g.p[w].t.reduce += 20 },
  * '1st_86'(g, w) { const p = g.p[w]; if (!p.hand.length || !p.ab.length) return; const [a] = yield* pick(g, w, p.hand, 1, 1, 'swap-out'), [b] = yield* pick(g, w, p.ab, 1, 1, 'swap-in'); take(p.hand, a); take(p.ab, b); p.hand.push(b); yield ev('draw', { w, i: b }); yield* toAbyss(g, w, a, 'hand') },
  * '1st_92'(g, w) { yield* draw(g, w, 1) }, * '1st_103'(g, w) { yield* theirAbyss(g, w) }, * '4th_90'(g, w) { yield* theirAbyss(g, w) }, * '1st_104'(g, w) { yield* mill(g, 1 - w, 1) },
  * '2nd_6'(g, w) { const p = g.p[w]; if (p.t.newChar) p.t.costMod += 2 }, * '2nd_8'(g, w) { if (has(g, w, 'Electric')) yield* fromCharger(g, w, 2) },
  * '2nd_11'(g, w) { if (g.p[w].prev === 'Flame') { const n = yield { t: 'ask', kind: 'number', who: w, min: 0, max: 5 }; if (n > 0) yield* advance(g, Math.min(5, n)) } },
  * '2nd_15'(g, w) {
    const p = g.p[w]; if (p.prev !== 'Darkness' || isNight(g)) return
    const [x] = yield* pick(g, w, p.hand.filter(k => card(k).kind === 'Enchant' && card(k).cost <= power(g, w)), 0, 1, 'extra', { look: true }); if (!x) return
    take(p.hand, x); p.extra = [...(p.extra || []), x]; yield ev('use', { w, i: x }); yield* apply(g, w, x, [x.u]); yield* draw(g, w, 1)
  },
  * '2nd_19'(g, w) { if (g.p[w].prev === 'Wind') yield* fromCharger(g, w, 1) }, * '2nd_24'(g, w) { if (g.p[w].prev === 'Electric' && isNight(g)) yield* fromCharger(g, w, 1) },
  * '2nd_26'(g, w) { if (isNight(g) && g.p[w].t.newChar) add(g, w, 30) }, * '2nd_59'(g, w) { if (!isNight(g) && g.p[w].t.newChar) add(g, w, 30) },
  * '2nd_27'(g, w) { yield* cycle(g, w, 2, 2) }, * '2nd_82'(g, w) { yield* cycle(g, w, 1, 1) }, * '4th_61'(g, w) { yield* cycle(g, w, 0, 99) },
  * '2nd_36'(g, w) { if (cond('your Abyss has 2 or more Flame cards', g, w)) yield* setTime(g, 0) }, * '2nd_106'(g, w) { if (cond('your Abyss has 2 or more Wind cards', g, w)) yield* setTime(g, NOON) },
  * '2nd_41'(g, w) { const p = g.p[w]; if (p.prev !== 'Darkness') return; if (!p.deck.length) yield* lose(g, w, 'deck'); yield* discard(g, w, p.deck.shift(), 'deck') },
  * '2nd_50'(g, w) { if (cond('your Abyss has an Electric card', g, w)) yield* hurt(g, 1 - w, 20, 'effect') }, * '2nd_55'(g, w) { if (has(g, w, 'Flame')) yield* removeArea(g, w, 'top') },
  * '2nd_62'() {}, // Used earlier, when Characters are swapped in.
  * '2nd_84'(g, w) { yield* paint(g, w, 'Electric') }, * '2nd_88'(g, w) { yield* paint(g, w, 'Darkness') }, * '2nd_96'(g, w) { yield* paint(g, w, 'Wind') }, * '2nd_100'(g, w) { yield* paint(g, w, 'Flame') },
  * '3rd_5'(g, w) { if (g.p[w].hp < g.p[1 - w].hp) yield* setTime(g, 0) }, * '3rd_7'(g, w) { if (g.p[w].hp < g.p[1 - w].hp) yield* setTime(g, NOON) },
  * '3rd_14'(g, w) { yield* removeArea(g, w, 'bottom') }, * '3rd_21'(g, w) { yield* removeArea(g, w, 'top') }, * '4th_107'(g, w) { yield* removeArea(g, w, 'ab') },
  * '3rd_26'(g) { g.wide = true }, * '3rd_27'(g, w) { yield* heal(g, 1 - w, 50); g.p[w].t.end.push('burst') },
  * '3rd_31'(g, w) { const p = g.p[w]; const [x] = yield* pick(g, w, p.hand, 1, 1, 'hand-abyss'); if (x) { take(p.hand, x); yield* toAbyss(g, w, x, 'hand') } yield* draw(g, w, 1) },
  * '3rd_33'(g) { if (!isNight(g)) yield* advance(g, 2) }, * '3rd_45'(g, w) { yield ev('hand', { w: 1 - w, by: w, cards: [...g.p[1 - w].hand] }) },
  * '3rd_47'(g, w) { yield* guess(g, w, 50) }, * '3rd_59'(g, w) { yield* guess(g, w, 100) }, * '3rd_94'(g, w) { yield* guess(g, w, 40) },
  * '4th_1'(g, w) { yield* taidada(g, w, 30) }, * '4th_7'(g, w) { yield* taidada(g, w, 20) }, * '4th_35'(g, w) { yield* taidada(g, w, 10) },
  * '4th_2'(g, w, i, used) { yield* shade(g, w, i, used, 2) },
  * '4th_6'(g, w) {
    yield* pay(g, w, 4); const o = g.p[1 - w]; if (!o.bz) return
    const [x] = yield* pick(g, w, o.pc.filter(k => card(k).kind === 'Character'), 1, 1, 'force'); if (!x) return
    take(o.pc, x); const old = o.bz; o.bz = x; o.t.newChar = false; o.t.costMod = 0; o.t.attr = null; yield ev('force', { w: 1 - w, i: x }); yield* toCharger(g, 1 - w, old, 'bz')
  },
  * '4th_8'(g, w) { yield* reveal(g, w, 4, 80) }, * '4th_97'(g, w) { yield* reveal(g, w, 3, 50) },
  * '4th_24'(g, w) { if (g.p[w].t.out && hasSong(g.p[w].t.out, 'STUDY ME')) add(g, w, 110); g.p[w].t.unreducible = true },
  * '4th_27'(g, w) { const n = yield* pay(g, w, 1, true); yield* mill(g, 1 - w, n) },
  * '4th_28'(g, w) { yield* pay(g, w, 6); const pos = yield { t: 'ask', kind: 'time', who: w }; yield* setTime(g, pos ?? 0) },
  * '4th_41'(g, w) { if (g.p[w].t.out && hasSong(g.p[w].t.out, 'SHADE')) { g.p[1 - w].t.negated = true; yield ev('negate', { w: 1 - w }) } },
  * '4th_53'(g, w) { const p = g.p[w], [x] = yield* pick(g, w, p.hand.filter(k => hasSong(k, 'STUDY ME') && card(k).kind === 'Character'), 0, 1, 'charge', { look: true }); if (x) { take(p.hand, x); yield* toCharger(g, w, x, 'hand'); yield* draw(g, w, 1) } },
  * '4th_54'(g, w) { yield* handToAbyss(g, w, k => card(k).attr === 'Electric', 1, 1) }, * '4th_58'(g, w) { yield* handToAbyss(g, w, k => card(k).attr === 'Wind', 1, 1) },
  * '4th_62'(g, w) { yield* handToAbyss(g, w, k => card(k).attr === 'Darkness', 0, 99) }, * '4th_63'(g, w) { yield* handToAbyss(g, w, k => card(k).attr === 'Flame', 0, 99) },
  * '4th_57'(g, w) { if (g.p[w].ab.length >= 3) yield* mill(g, 1 - w, 2) },
  * '4th_75'(g, w) { if (g.p[w].t.out && hasSong(g.p[w].t.out, 'SHADE')) yield* hurt(g, 1 - w, 20, 'effect') },
  * '4th_88'(g, w) {
    yield* pay(g, w, 1); const d = g.p[1 - w].deck, top = d.slice(0, 3); if (top.length < 2) return
    const got = yield { t: 'ask', kind: 'sort', who: w, from: top }; const now = (got || []).map(u => top.find(i => i.u === u)).filter(Boolean); if (new Set(now).size === top.length) d.splice(0, top.length, ...now)
  },
  * '4th_89'(g, w) { if (g.p[w].bz && hasSong(g.p[w].bz, 'TAIDADA')) yield* draw(g, w, 1) },
  * '4th_96'(g, w) { if (neko(g, w)) g.p[w].t.reduce += 50 }, * '4th_98'(g, w) { if (neko(g, w)) g.p[w].t.reduce += 100 },
  * '4th_99'(g, w) { if (neko(g, w)) g.p[1 - w].t.ops.push(['set', 100]) }, * '4th_100'(g, w) { g.p[w].t.end.push('counter') },
  * '4th_105'(g, w) { yield* pay(g, w, 8); for (const s of order(g)) for (const i of g.p[s].pc.splice(0)) yield* toAbyss(g, s, i, 'pc') },
  * '4th_106'(g) { yield* advance(g, 9) },
  // Area Enchants whose turn-by-turn part is not a plain Attack bonus.
  * '2nd_5'() {}, * '2nd_7'() {}, * '2nd_58'() {}, * '3rd_61'() {}, * '3rd_64'() {}, * '4th_65'() {}, * '3rd_58'() {}, * '3rd_85'() {}, * '3rd_97'() {}, * '3rd_103'() {},
  * '3rd_55'(g, w) { yield* removeArea(g, w, 'bottom') }, * '4th_32'(g, w) { yield* reveal(g, w, 4, 50) }, * '4th_91'(g, w) { yield* taidada(g, w, 10) }, * '4th_94'(g, w, i, used) { yield* shade(g, w, i, used, 1) },
}
const neko = (g, w) => g.p[w].bz && hasSong(g.p[w].bz, 'Neko Reset')
function* theirAbyss(g, w) { const o = g.p[1 - w], [x] = yield* pick(g, w, o.ab, 1, 1, 'abyss-back'); if (x) { take(o.ab, x); bottom(g, 1 - w, x); yield ev('gone', { w: 1 - w, i: x, from: 'ab' }) } }
function* cycle(g, w, min, max) { const p = g.p[w], got = yield* pick(g, w, p.hand, min, max, 'hand-bottom', { look: min !== max }); for (const i of got) { take(p.hand, i); bottom(g, w, i); yield ev('gone', { w, i, from: 'hand', own: true }) } yield* draw(g, w, got.length) }
function* paint(g, w, a) { add(g, w, 10); if (g.p[1 - w].bz) { g.p[1 - w].t.attr = a; yield ev('attr', { w: 1 - w, a }) } }
function* taidada(g, w, n) { const c = g.p[w].hand.filter(i => hasSong(i, 'TAIDADA') && card(i).kind === 'Character'); if (c.length) { yield ev('hand', { w, by: w, cards: c }); add(g, w, n * c.length) } }
function* reveal(g, w, kinds, n) { const h = g.p[w].hand; yield ev('hand', { w, by: w, cards: [...h] }); if (new Set(h.map(i => card(i).attr)).size >= kinds) add(g, w, n) }
function* shade(g, w, i, used, max) {
  const got = yield* pick(g, w, g.p[w].pc.filter(k => SHADE(k) && !used.includes(k.u)), 1, max, 'copy-shade', { look: max > 1 })
  const next = [...used, ...got.map(k => k.u)]; for (const x of got) { yield ev('copy', { w, i, x }); yield* apply(g, w, x, next) }
}

/** Resolves one card's effect. The caller has checked the Power Cost. */
export function* apply(g, w, i, used = [i.u]) {
  const f = fxOf(i); if (!f) return
  if (SPECIAL[f]) yield* SPECIAL[f](g, w, i, used)
  else {
    const r = attackFx(card(i).effect.split('\n')[0], g, w)
    if (r.heal) yield* heal(g, w, r.heal); if (r.mine) add(g, w, r.mine); if (r.theirs) add(g, 1 - w, r.theirs)
  }
  yield* settle(g)
}
/** An effect that only adds a number under a condition: its place in the order rarely matters. */
export const plainFx = i => !SPECIAL[fxOf(i)]

function* effects(g) {
  // The side is fixed when this step starts, even if an effect turns day into night halfway through.
  for (const w of order(g)) {
    const p = g.p[w], left = () => [p.t.newChar && p.bz && card(p.bz).effect ? p.bz : null, p.a, p.b, p.c].filter(i => i && !done.includes(i.u) && fxOf(i) && (i === p.bz || i === p.c || card(i).kind === 'Enchant'))
    const done = []
    for (let now = left(); now.length; now = left()) {
      let i = now[0]
      if (now.length > 1 && now.some(k => !plainFx(k) && !still(k))) { const u = yield { t: 'ask', kind: 'order', who: w, from: now }; i = now.find(k => k.u === u) || i }
      done.push(i.u)
      const isArea = i === p.c, need = costOf(g, w, i), ok = isArea ? areaOn(g, w) : power(g, w) >= need
      if (!ok) { yield ev('weak', { w, i, need }); continue }
      if (!isArea && i !== p.bz && p.t.negated) { yield ev('negated', { w, i }); continue }
      const before = [attack(g, 0), attack(g, 1)]; yield ev('fx', { w, i }); yield* apply(g, w, i); yield ev('after', { w, i, before, now: [attack(g, 0), attack(g, 1)] })
    }
  }
}
// Area Enchants that work by themselves need no place in the order.
const still = i => ['2nd_5', '2nd_7', '2nd_58', '3rd_61', '3rd_64', '4th_65', '3rd_58', '3rd_85', '3rd_97', '3rd_103', '2nd_62', '4th_100', '1st_5', '1st_28', '1st_57', '1st_85'].includes(fxOf(i))

function* battle(g) {
  const a = [attack(g, 0), attack(g, 1)]; g.last = a; yield ev('battle', { a })
  if (a[0] === a[1]) { g.p[0].limit = g.p[1].limit = 1; yield ev('tie', { a }); return }
  const w = a[0] < a[1] ? 0 : 1, p = g.p[w], raw = Math.abs(a[0] - a[1]); p.limit = 2; g.p[1 - w].limit = 1
  const cut = g.p[1 - w].t.unreducible ? 0 : Math.min(raw, p.t.reduce); p.t.reduced = cut
  yield ev('lost', { w, raw, cut, a }); yield* hurt(g, w, raw - cut, 'battle')
  if (areaOn(g, w, '4th_95')) yield* leave(g, w, 'ab')
}
function* finish(g) {
  for (const w of order(g)) {
    const p = g.p[w]
    for (const k of p.t.end) { if (k === 'burst') { yield ev('late', { w, k }); yield* hurt(g, 1 - w, 50, 'effect') } else if (neko(g, w) && p.t.reduced) { yield ev('late', { w, k }); yield* hurt(g, 1 - w, p.t.reduced, 'effect') } }
    if (areaOn(g, w, '3rd_58')) { yield ev('fx', { w, i: p.c }); for (const s of order(g)) yield* heal(g, s, 10) }
    if (areaOn(g, w, '3rd_85') && !isNight(g)) { yield ev('fx', { w, i: p.c }); yield* advance(g, 2) }
  }
  for (const w of order(g)) for (const k of ['a', 'b']) { const i = g.p[w][k]; if (i) { g.p[w][k] = null; yield* discard(g, w, i, k) } }
  for (const w of order(g)) for (const i of (g.p[w].extra || []).splice(0)) yield* discard(g, w, i, 'a')
  yield* settle(g)
  for (const w of order(g)) { const x = g.p[w].c && AT_END[fxOf(g.p[w].c)]; if (x && areaOn(g, w) && x[0](g, w)) yield* leave(g, w, x[1]) }
  for (const p of g.p) p.prev = p.bz ? card(p.bz).attr : null
  // A player who cannot draw loses; if neither can, the match is a draw.
  const short = g.p.map(p => p.deck.length < p.t.played); if (short[0] && short[1]) yield* lose(g, 'draw', 'deck')
  for (const w of order(g)) yield* draw(g, w, g.p[w].t.played)
  yield* settle(g)
}
function begin(g) { g.turn++; g.start = g.pos; g.n2d = g.d2n = g.wide = false; for (const p of g.p) p.t = turnState() }

/** Turn 1, with the redraw and the first card. */
function* opening(g) {
  for (const w of seats(g)) {
    const p = g.p[w], back = yield { t: 'ask', kind: 'mulligan', who: w }; const out = p.hand.filter(i => back?.includes(i.u))
    if (out.length) { for (const i of out) take(p.hand, i); p.hand.push(...p.deck.splice(0, out.length)); p.deck.push(...out); shuffle(g, p.deck); yield ev('redraw', { w, n: out.length }) }
  }
  begin(g); const first = []
  for (const w of seats(g)) { const u = yield { t: 'ask', kind: 'first', who: w }; const p = g.p[w]; first[w] = take(p.hand, p.hand.find(i => i.u === u) || p.hand[0]); p.t.played = 1; p.t.clock = card(first[w]).clock }
  for (const w of seats(g)) g.p[w].bz = first[w]
  yield ev('reveal', { first: true })
  for (const w of order(g)) { const p = g.p[w]; if (card(p.bz).kind === 'Character') p.t.newChar = true; else { const i = p.bz; p.bz = null; yield* discard(g, w, i, 'bz') } }
  yield* advance(g, g.p[0].t.clock + g.p[1].t.clock, 'cards', seats(g).map(w => ({ w, i: first[w], n: card(first[w]).clock })))
  yield* effects(g); yield* battle(g); yield* finish(g)
}
function* turn(g) {
  begin(g); const plan = []
  for (const w of seats(g)) {
    const p = g.p[w]; if (!p.hand.length) { plan[w] = []; continue }
    const got = yield { t: 'ask', kind: 'set', who: w, max: Math.min(p.limit, p.hand.length) }
    plan[w] = [...new Set(got || [])].map(u => p.hand.find(i => i.u === u)).filter(Boolean).slice(0, p.limit); if (!plan[w].length) plan[w] = [p.hand[0]]
  }
  for (const w of seats(g)) { const p = g.p[w]; for (const i of plan[w]) take(p.hand, i); [p.a = null, p.b = null] = plan[w]; p.t.played = plan[w].length; p.t.area = plan[w].some(i => card(i).kind === 'Area Enchant') }
  yield ev('reveal', {})
  for (const w of order(g)) for (const id of ['3rd_97', '3rd_103']) if (areaOn(g, w, id)) {
    const x = g.p[1 - w].deck[0]; if (!x) continue
    yield ev('fx', { w, i: g.p[w].c }); yield ev('top', { w: 1 - w, i: x })
    if (id === '3rd_97' ? card(x).cost >= 6 : card(x).power) yield* leave(g, w, 'pc'); else if (id === '3rd_103') add(g, w, 30)
  }
  const ones = areaOn(g, 0, '3rd_61') || areaOn(g, 1, '3rd_61')
  const hours = seats(g).flatMap(w => plan[w].map(i => ({ w, i, n: card(i).kind === 'Character' && areaOn(g, 1 - w, '2nd_5') ? 0 : ones ? 1 : card(i).clock })))
  for (const w of seats(g)) g.p[w].t.clock = hours.reduce((a, c) => a + (c.w === w ? c.n : 0), 0)
  yield* advance(g, g.p[0].t.clock + g.p[1].t.clock, 'cards', hours)
  for (const w of order(g)) if (areaOn(g, 1 - w, '3rd_55')) for (const k of ['a', 'b']) { const i = g.p[w][k]; if (i && card(i).kind === 'Area Enchant') { g.p[w][k] = null; yield* discard(g, w, i, k) } }
  // Characters.
  for (const w of order(g)) {
    const p = g.p[w]; let k = null
    for (const s of ['a', 'b']) {
      const i = p[s]; if (!i || card(i).kind !== 'Character') continue
      // House rule, off in official play: with a Character already out, its player may send the new one away instead.
      if (g.free && p.bz && (yield { t: 'ask', kind: 'swap', who: w, i, out: p.bz }) === false) { p[s] = null; yield ev('sent', { w, i }); yield* discard(g, w, i, s); continue }
      k = s; break
    }
    if (!k) continue
    const moon = [p.a, p.b].find(i => i && fxOf(i) === '2nd_62')
    if (moon && power(g, w) >= card(moon).cost && (yield { t: 'ask', kind: 'keep', who: w, i: p[k] })) { yield ev('kept', { w }); continue }
    const out = p.bz; p.bz = p[k]; p[k] = null; p.t.newChar = true; p.t.out = out; yield ev('enter', { w, i: p.bz, out })
    if (out) yield* discard(g, w, out, 'bz')
    if (!hasSong(p.bz, 'STUDY ME') && areaOn(g, w, '4th_65')) yield* leave(g, w, 'ab')
  }
  // Area Enchants.
  for (const w of order(g)) {
    const p = g.p[w], k = p.a && card(p.a).kind === 'Area Enchant' ? 'a' : p.b && card(p.b).kind === 'Area Enchant' ? 'b' : null; if (!k) continue
    const out = p.c; p.c = p[k]; p[k] = null; yield ev('area', { w, i: p.c, out }); if (out) yield* discard(g, w, out, 'c')
  }
  yield* settle(g); yield* effects(g); yield* battle(g); yield* finish(g)
}
/** Plays the next turn. Between turns the state is plain data, so it can be saved and picked up again. */
export function* playTurn(g) { try { yield* g.turn ? turn(g) : opening(g); yield ev('turn', {}) } catch (e) { if (e !== LOSE) throw e } }

/** Runs a turn without a screen. answer(ask, g) decides for both players. */
export function run(g, answer) { const it = playTurn(g); let s = it.next(); while (!s.done) s = it.next(s.value.t === 'ask' ? answer(s.value, g) : undefined); return g }

/** A short sum of the whole match, the same on both phones as long as they agree. */
export function checksum(g) {
  const u = l => l.map(i => i.u).join(), one = i => i ? i.u : 0
  const all = JSON.stringify([g.r, g.turn, g.pos, seats(g).map(w => { const p = g.p[w]; return [p.hp, u(p.deck), u(p.hand), u(p.pc), u(p.ab), one(p.bz), one(p.c), p.limit, g.night === w, g.over === w] })])
  let h = 5381; for (let i = 0; i < all.length; i++) h = (h * 33 ^ all.charCodeAt(i)) >>> 0; return h
}
