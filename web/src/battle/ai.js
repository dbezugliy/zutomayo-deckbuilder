// The computer player. It never looks at the person's hand or deck: it imagines likely hands from the whole card
// list, plays each of its own options against them with the real rules, and picks what turns out best.
import { card, costOf, power, attack, isNight, nightAt, run, rand, shuffle, SPECIAL, fxOf, plainFx, SPACES, hasSong, areaOn } from './engine.js'

const PAY = new Set(['4th_6', '4th_27', '4th_28', '4th_88', '4th_105'])
const needs = { '4th_6': 4, '4th_27': 1, '4th_28': 6, '4th_88': 1, '4th_105': 8 }
/** How many Abyss cards this card needs, or its player loses. 0 for every other card. */
export const mustPay = i => needs[i.id] || 0

const clone = g => ({ ...g, p: g.p.map(p => ({ ...p, deck: [...p.deck], hand: [...p.hand], pc: [...p.pc], ab: [...p.ab], extra: [], t: { ...p.t, ops: [...p.t.ops], end: [...p.t.end] } })) })
const plus = c => { const m = c.effect.match(/Attack \+(\d+)/); return m ? +m[1] : c.effect ? 22 : 0 }
/** A rough worth for keeping a card, given the Power its player will have soon. */
export function worth(c, pow) {
  const late = Math.max(0, c.cost - pow - 1) * 22
  return (c.kind === 'Character' ? Math.max(c.night, c.day) * .8 + Math.min(c.night, c.day) * .3 + (c.effect ? 10 : 0) : plus(c) * (c.kind === 'Area Enchant' ? 1.4 : 1)) + c.power * 14 - late
}

// What to resolve first: things that change the board, then things that count it.
const FIRST = ['2nd_6', '4th_53', '2nd_41', '4th_6', '3rd_31', '4th_54', '4th_58', '4th_62', '4th_63', '1st_86', '3rd_14', '3rd_21', '2nd_55', '4th_107', '3rd_55', '2nd_8', '2nd_19', '2nd_24', '1st_8', '1st_26', '2nd_11', '2nd_36', '2nd_106', '3rd_5', '3rd_7', '3rd_33', '4th_106', '3rd_26', '2nd_84', '2nd_88', '2nd_96', '2nd_100']
const rank = i => { const k = FIRST.indexOf(fxOf(i)); return k >= 0 ? k : plainFx(i) ? 90 : 60 }

const better = (g, w, spots) => {
  let best = spots[0], top = -1e9; const at = g.pos
  for (const s of spots) { g.pos = s; const v = attack(g, w) - attack(g, 1 - w); if (v > top) { top = v; best = s } } g.pos = at; return best
}
/** Quick, sensible answers to every question except which cards to set. */
export function answer(a, g) {
  const w = a.who, pow = power(g, w), low = l => [...l].sort((x, y) => worth(card(x), pow) - worth(card(y), pow)), u = l => l.map(i => i.u)
  switch (a.kind) {
    case 'order': return [...a.from].sort((x, y) => rank(x) - rank(y))[0].u
    case 'number': return (better(g, w, Array.from({ length: a.max + 1 }, (_, n) => (g.pos + n) % SPACES)) - g.pos + SPACES) % SPACES
    case 'time': return better(g, w, [0, 9, 3, 6, 12, 15])
    case 'keep': return !!g.p[w].bz && attack(g, w) > (isNight(g) ? card(a.i).night : card(a.i).day) + 30
    case 'swap': { const c = card(a.i), now = isNight(g), worthNew = c.cost <= pow ? (now ? c.night : c.day) + (c.effect ? 18 : 0) : 0; return worthNew + card(a.out).power * 7 >= attack(g, w) + c.power * 7 }
    case 'name': { const seen = g.p[1 - w]; const l = [...seen.pc, ...seen.ab, seen.bz].filter(Boolean); return (l[Math.floor(rand(g) * l.length)] || g.p[w].hand[0] || { id: '1st_65' }).id }
    case 'blind': return Math.floor(rand(g) * a.n)
    case 'sort': return u([...a.from].sort((x, y) => worth(card(x), power(g, 1 - w)) - worth(card(y), power(g, 1 - w))))
    case 'mulligan': { const h = g.p[w].hand; if (h.some(i => card(i).kind === 'Character' && !card(i).cost)) return u(h.filter(i => card(i).cost > 4 || mustPay(i))); return u(h.filter(i => card(i).cost > 1 || !card(i).power)) }
    case 'pick': switch (a.why) {
      case 'hand-abyss': case 'hand-bottom': { const l = low(a.from); const n = a.max > 1 && a.min === 0 ? l.filter(i => worth(card(i), pow) < 25).length : a.min; return u(l.slice(0, Math.min(a.max, n))) }
      case 'swap-out': return u(low(a.from).slice(0, 1))
      case 'pay': return u(low(a.from).slice(0, Math.max(a.min, 1)))
      case 'charge': return u([...a.from].sort((x, y) => card(y).power - card(x).power).filter(i => card(i).power).slice(0, 1))
      case 'extra': return u([...a.from].sort((x, y) => plus(card(y)) - plus(card(x))).filter(i => plus(card(i))).slice(0, 1))
      case 'force': return u([...a.from].sort((x, y) => { const s = i => card(i).cost > power(g, 1 - w) ? 0 : isNight(g) ? card(i).night : card(i).day; return s(x) - s(y) }).slice(0, 1))
      default: return u(low(a.from).reverse().slice(0, a.max))
    }
  }
}

/** A plausible move without thinking ahead; used for the other side while thinking. */
function quickSet(g, w, max) {
  const p = g.p[w], pow = power(g, w), h = p.hand.filter(i => p.ab.length >= mustPay(i)), out = []
  const score = i => { const c = card(i), ok = c.cost <= pow; return c.kind === 'Character' ? (ok ? (isNight(g) ? c.night * .7 + c.day * .3 : c.day * .7 + c.night * .3) : 0) + c.power * 10 : (ok ? plus(c) * .8 : 0) + c.power * 8 }
  const now = p.bz ? attack(g, w) : 0, chars = h.filter(i => card(i).kind === 'Character').sort((a, b) => score(b) - score(a)), rest = h.filter(i => card(i).kind !== 'Character').sort((a, b) => score(b) - score(a))
  if (chars[0] && (score(chars[0]) > now + (rest[0] ? score(rest[0]) : 0) || !rest[0] || (max > 1 && score(chars[0]) > now))) out.push(chars[0])
  if (rest[0] && out.length < max) out.push(rest[0]); else if (max > 1 && chars[1] && !rest[0]) out.push(chars[1])
  return (out.length ? out : p.hand.slice(0, 1)).map(i => i.u)
}
function value(g, w) {
  if (g.over !== null) return g.over === 'draw' ? -60 : g.over === w ? 1000 : -1000
  const side = s => { const p = g.p[s], pow = power(g, s); let v = p.hp + 9 * Math.min(pow, 4) + 5 * Math.min(Math.max(pow - 4, 0), 4) + (p.limit === 2 ? 7 : 0) + (areaOn(g, s) ? 9 : 0) + attack(g, s) * .12
    if (s === w) for (const i of p.hand) v += Math.max(0, worth(card(i), pow)) * .12; return v }
  return side(w) - side(1 - w)
}
let ghosts = -1
function imagine(g, w, decks) {
  const o = g.p[1 - w], d = decks[Math.floor(rand(g) * decks.length)], ids = shuffle(g, [...d]), n = o.hand.length
  o.hand = ids.slice(0, n).map(id => ({ u: ghosts--, id })); o.deck = o.deck.map((_, k) => ({ u: ghosts--, id: ids[(n + k) % 20] })); shuffle(g, g.p[w].deck)
}
/** Which cards to set. level: 0 easy, 1 normal, 2 hard. */
export function think(g, w, max, level, decks, seed = Date.now()) {
  const h = g.p[w].hand, seen = new Set(), options = []
  const push = l => { const k = l.map(i => i.id).join(); if (!seen.has(k)) { seen.add(k); options.push({ l, v: 0 }) } }
  for (const a of h) push([a]); if (max > 1) for (const a of h) for (const b of h) if (a !== b) push([a, b])
  const samples = [3, 8, 20][level], first = g.turn <= 1
  for (let s = 0; s < samples; s++) for (const o of options) {
    // Every option meets the same imagined hands.
    const c = clone(g); c.r = (seed + s * 7919) | 0; imagine(c, w, decks); if (first) c.turn = 0
    run(c, a => a.kind === 'set' ? a.who === w ? o.l.map(i => i.u) : quickSet(c, a.who, a.max) : a.kind === 'first' ? a.who === w ? o.l[0].u : quickSet(c, a.who, 1)[0] : a.kind === 'mulligan' ? [] : answer(a, c))
    o.v += value(c, w) / samples
  }
  options.sort((a, b) => b.v - a.v)
  const slip = level ? 0 : .45, k = Math.random() < slip ? Math.min(options.length - 1, 1 + Math.floor(Math.random() * 3)) : 0
  return options[options[k].v < -500 ? 0 : k].l.map(i => i.u)
}

export const SONGS = ['STUDY ME', 'Neko Reset', 'SHADE', 'TAIDADA'], ATTRS = ['Darkness', 'Flame', 'Electric', 'Wind']
export const THEMES = [...SONGS, ...ATTRS, 'Night', 'Day', 'Mix']
/** Ways to play, for building a deck automatically. The numbers are how many of each part it aims for:
 *  free Characters, cheap ones, big ones, cheap Enchants, dearer Enchants, Area Enchants. */
export const STYLES = {
  '': ['Balanced', 'A bit of everything', [6, 4, 3, 4, 2, 1]], fast: ['Fast', 'Cheap cards that work from turn 1', [8, 6, 0, 5, 0, 1]], heavy: ['Heavy hitters', 'Charge Power, then hit hard', [6, 2, 6, 4, 1, 1]],
  Night: ['Night', 'Strong at night', [6, 4, 3, 4, 2, 1]], Day: ['Day', 'Strong in the day', [6, 4, 3, 4, 2, 1]], tricks: ['Tricks', 'Lots of Enchants', [5, 3, 2, 5, 3, 2]], guard: ['Survivor', 'Recovers HP and cuts damage', [6, 4, 2, 4, 3, 1]],
}
const HOME = { TAIDADA: 'Darkness', SHADE: 'Flame', 'Neko Reset': 'Electric', 'STUDY ME': 'Wind' }
/** A playable 20-card deck. want is a theme name, or { attrs, style, song }. have(id) says how many copies may be used. */
export function buildDeck(cards, want, rnd = Math.random, have = () => 2) {
  const o = typeof want === 'string' ? { song: SONGS.includes(want) ? want : '', attrs: ATTRS.includes(want) ? [want] : [], style: want === 'Night' || want === 'Day' ? want : '' } : { attrs: [], style: '', song: '', ...want }
  const { song, style } = o, asked = typeof want !== 'string', homes = o.attrs.length ? o.attrs : HOME[song] ? [HOME[song]] : [], home = homes.length > 0, isHome = a => homes.includes(a)
  const nw = style === 'Night' ? .8 : style === 'Day' ? .3 : .55, dw = style === 'Day' ? .8 : style === 'Night' ? .3 : .55
  const score = c => {
    let v = (c.kind === 'Character' ? c.night * nw + c.day * dw + (c.effect ? 12 : 0) : plus(c) * 1.1) - c.cost * (style === 'fast' ? 15 : style === 'heavy' ? 5 : 9) + c.power * (style === 'heavy' ? 24 : 16) + rnd() * 32
    if (home) v += isHome(c.attr) ? asked ? 70 : 34 : -6
    const named = [...c.effect.matchAll(/\((STUDY ME|Neko Reset|SHADE|TAIDADA)\)/g)].map(m => m[1])
    if (named.length) v += named.includes(song) ? 45 : -200; if (song && c.name.endsWith(`(${song})`)) v += asked ? 106 : 40
    const mine = c.effect.match(/(?:your Character is|last turn was|has only|or more|each|a|an) (Darkness|Flame|Electric|Wind)/); if (mine && !/opponent's (Character is|Power Charger)/.test(c.effect)) v += isHome(mine[1]) ? 14 : -60
    if (/opponent's Character is/.test(c.effect)) v -= 14; if (PAY.has(c.id)) v -= 150
    if (style === 'Night' && /at night|midnight/.test(c.effect)) v += 25; if (style === 'Day' && /in the day|noon/.test(c.effect)) v += 25; if ((style === 'Night' && /in the day/.test(c.effect)) || (style === 'Day' && /at night/.test(c.effect))) v -= 60
    if (style === 'guard' && /Recover [0-9]|you take damage, reduce/.test(c.effect)) v += 60; if (style === 'tricks' && c.effect) v += 14
    return v
  }
  const ofSong = c => song && c.name.includes(song), ranked = cards.map(c => [score(c), c]).sort((a, b) => b[0] - a[0]).map(x => x[1]), deck = [], n = {}
  const fill = (k, test) => { for (const c of ranked) { while (k > 0 && (n[c.id] || 0) < Math.min(2, have(c.id)) && test(c)) { deck.push(c.id); n[c.id] = (n[c.id] || 0) + 1; k--; if (rnd() < (asked && ofSong(c) ? .12 : .4)) break } if (k <= 0) return } }
  const ch = c => c.kind === 'Character', [free, low, big, e1, e2, area] = STYLES[style][2]
  fill(free, c => ch(c) && !c.cost && c.power); fill(low, c => ch(c) && c.cost >= 1 && c.cost <= 3); fill(big, c => ch(c) && c.cost >= 4 && c.cost <= 6)
  fill(e1, c => c.kind === 'Enchant' && c.cost <= 2 && c.power); fill(e2, c => c.kind === 'Enchant' && c.cost <= 4); fill(area, c => c.kind === 'Area Enchant')
  fill(20 - deck.length, ch); fill(20 - deck.length, c => !PAY.has(c.id)); return deck
}
