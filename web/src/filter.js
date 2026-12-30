import { code, RARITIES, ATTRS } from './rules.js'

/** Same text whether typed in hiragana or katakana, full or half width, with or without marks. */
export const plain = s => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, k => String.fromCharCode(k.charCodeAt(0) - 96)).replace(/[^\p{L}\p{N}+\-☆]+/gu, ' ').trim()

const texts = new Map()
const textOf = c => {
  if (!texts.has(c.id)) texts.set(c.id, plain([c.name, c.ja, c.effect, c.effectJa, c.song, c.songJa, c.artist, c.series || '', c.place || '', code(c), c.kind, c.attr, c.rarity].join(' ')) + ' ' + plain(c.ja).replace(/ /g, ''))
  return texts.get(c.id)
}
export const none = () => ({ q: '', set: [], rarity: [], attr: [], kind: [], cost: [], clock: [], power: [], song: '', fx: '', updated: false, sort: 'number', desc: false })
export const active = f => ['set', 'rarity', 'attr', 'kind', 'cost', 'clock', 'power'].reduce((a, k) => a + f[k].length, 0) + !!f.song + !!f.fx + !!f.updated

export const SORTS = {
  number: ['Set and number', c => c.set * 1000 + c.no], name: ['Name', c => c.name.toLowerCase()], rarity: ['Rarity', c => RARITIES.indexOf(c.rarity.replace('+', ''))],
  cost: ['Power Cost', c => c.cost], clock: ['Clock', c => c.clock], night: ['Night Attack', c => c.night], day: ['Day Attack', c => c.day], attr: ['Attribute', c => ATTRS.indexOf(c.attr)],
}
export function find(cards, f) {
  const words = plain(f.q).split(' ').filter(Boolean)
  // Limited cards are marked R+, SR+ and so on; they are found with their plain rarity.
  const has = k => c => !f[k].length || f[k].includes(k === 'rarity' ? c.rarity.replace('+', '') : c[k])
  const out = cards.filter(c => ['set', 'rarity', 'attr', 'kind', 'cost', 'clock', 'power'].every(k => has(k)(c)) &&
    (!f.song || c.song === f.song) && (!f.fx || (f.fx === 'yes') === !!c.effect) && (!f.updated || c.errata || c.note) && words.every(w => textOf(c).includes(w)))
  const key = SORTS[f.sort][1], dir = f.desc ? -1 : 1
  // Cards without a value (an Enchant has no Attack) go last either way.
  return out.sort((a, b) => {
    const x = key(a), y = key(b)
    if (x === null || y === null) return (x === null) - (y === null) || a.set - b.set || a.no - b.no
    return (x < y ? -1 : x > y ? 1 : 0) * dir || a.set - b.set || a.no - b.no
  })
}

/** Cards whose name has every word typed, best match first: names that start with it, then the rest. */
export function byName(cards, text) {
  const t = plain(text), words = t.split(' ').filter(Boolean)
  const score = c => { const n = plain(c.name); return n === t ? 0 : n.startsWith(t) ? 1 : n.includes(t) ? 2 : 3 }
  return cards.filter(c => { const n = plain(c.name + ' ' + c.ja + ' ' + code(c)); return words.every(w => n.includes(w)) }).sort((a, b) => score(a) - score(b) || a.set - b.set || a.no - b.no)
}

/** How many letters are wrong between two words: swapped, missing, added or different ones. */
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return most + 1
  let two = [], one = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]; for (let j = 1; j <= b.length; j++) { row[j] = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], two[j - 2] + 1) }
    two = one; one = row
  }
  return one[b.length]
}
/** Names that are close to what was typed, best first. Small spelling mistakes and unfinished words are fine. */
export function nearNames(cards, text) {
  const cut = t => t.split(/[ \-()]+/).filter(Boolean), words = cut(plain(text)); if (!words.length) return []
  const all = words.join(''), out = []
  for (const c of cards) {
    const n = plain(c.name), parts = [...cut(n), ...cut(plain(c.ja))]; let cost = 0
    for (const w of words) {
      const most = w.length < (words.length > 1 ? 3 : 4) ? 0 : w.length < 7 ? 1 : 2
      cost += Math.min(...parts.map(p => p === w ? 0 : p.startsWith(w) ? .2 : w.length > 2 && p.includes(w) ? .5 : Math.min(1 + slips(w, p, most), 1.3 + slips(w, p.slice(0, w.length), most)) > 1.3 + most ? 9 : 1 + Math.min(slips(w, p, most), slips(w, p.slice(0, w.length), most) + .3)))
    }
    const flat = cut(n).join(''); if (flat === all) cost = -1; else if (flat.includes(all) && all.length > 2) cost = Math.min(cost, .4)
    if (cost < 9) out.push([cost, c])
  }
  return out.sort((a, b) => a[0] - b[0] || a[1].set - b[1].set || a[1].no - b[1].no).map(x => x[1])
}
