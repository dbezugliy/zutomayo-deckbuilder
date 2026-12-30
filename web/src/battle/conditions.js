// Reads the regular effects ("Attack +50 if the opponent's Character is Wind.") from the English text.
import { attrOf, attack, card, hasSong, isMidnight, isNight } from './engine.js'
const ATTR = '(Darkness|Flame|Electric|Wind|Chaos)'
const zone = (g, w, who, z) => g.p[who === 'your' ? w : 1 - w][z === 'Abyss' ? 'ab' : 'pc']
const attrs = list => new Set(list.map(i => card(i).attr))
const count = (list, a) => list.filter(i => card(i).attr === a).length
const RULES = [
  [`^(the opponent's|your) Character is ${ATTR}(?: or ${ATTR})?$`, (g, w, [, who, a, b]) => { const x = attrOf(g, who === 'your' ? w : 1 - w); return !!x && (x === a || x === b) }],
  [`^the Character you used last turn was ${ATTR}(?: and (.+))?$`, (g, w, [, a, rest]) => g.p[w].prev === a && (!rest || cond(rest, g, w))],
  ['^it is now (day|night)$', (g, w, [, x]) => isNight(g) === (x === 'night')],
  ['^(your|the opponent\'s) HP is (\\d+)( or less)?$', (g, w, [, who, n, less]) => { const hp = g.p[who === 'your' ? w : 1 - w].hp; return less ? hp <= +n : hp === +n }],
  ['^the opponent\'s Character has a Power Cost of ★?(\\d)(?: or (more|★1))$', (g, w, [, n, k]) => { const b = g.p[1 - w].bz; return !!b && (k === 'more' ? card(b).cost >= +n : card(b).cost <= 1) }],
  ['^your Character (?:costs|has a Power Cost of) (\\d) or (more|less)$', (g, w, [, n, k]) => { const b = g.p[w].bz; return !!b && (k === 'more' ? card(b).cost >= +n : card(b).cost <= +n) }],
  ['^your Character and the opponent\'s Character have the same Power Cost$', (g, w) => !!g.p[0].bz && !!g.p[1].bz && card(g.p[0].bz).cost === card(g.p[1].bz).cost],
  [`^(your|the opponent's) (Abyss|Power Charger) has only ${ATTR} cards$`, (g, w, [, who, z, a]) => { const l = zone(g, w, who, z); return l.length > 0 && count(l, a) === l.length }],
  [`^(your|the opponent's) (Abyss|Power Charger) has an? ${ATTR} card$`, (g, w, [, who, z, a]) => count(zone(g, w, who, z), a) > 0],
  [`^(your|the opponent's) (Abyss|Power Charger) has (\\d) or more ${ATTR} cards$`, (g, w, [, who, z, n, a]) => count(zone(g, w, who, z), a) >= +n],
  ['^(your|the opponent\'s) (Abyss|Power Charger) has (\\d) or more cards$', (g, w, [, who, z, n]) => zone(g, w, who, z).length >= +n],
  ['^(your|the opponent\'s) (Abyss|Power Charger) has (\\d) cards or fewer$', (g, w, [, who, z, n]) => zone(g, w, who, z).length <= +n],
  ['^(your|the opponent\'s) (Abyss|Power Charger) has no cards$', (g, w, [, who, z]) => !zone(g, w, who, z).length],
  ['^(your|the opponent\'s) (Abyss|Power Charger) has (?:cards of )?(\\d) (?:or more |different )?attributes$', (g, w, [, who, z, n]) => attrs(zone(g, w, who, z)).size >= +n],
  ['^your Abyss has all 4 of Darkness, Flame, Electric and Wind$', (g, w) => { const a = attrs(g.p[w].ab); return ['Darkness', 'Flame', 'Electric', 'Wind'].every(x => a.has(x)) }],
  ['^the opponent\'s Character has 0 Attack$', (g, w) => attack(g, 1 - w) === 0],
  ['^the opponent\'s Character has SEND TO POWER ★★$', (g, w) => !!g.p[1 - w].bz && card(g.p[1 - w].bz).power === 2],
  ['^this card was swapped with a \\((.+)\\) Character this turn$', (g, w, [, s]) => !!g.p[w].t.out && hasSong(g.p[w].t.out, s)],
  ['^the (?:card|Character) in your Battle Zone is (?:a )?\\((.+)\\)(?: Character)?$', (g, w, [, s]) => !!g.p[w].bz && hasSong(g.p[w].bz, s)],
].map(([r, f]) => [new RegExp(r), f])
export function cond(text, g, w) { for (const [r, f] of RULES) { const m = text.match(r); if (m) return f(g, w, m) } throw Error('Unknown condition: ' + text) }

const WHEN = { ' at night': g => isNight(g), ' in the day': g => !isNight(g), ' at midnight': g => isMidnight(g), ' when day changes to night': g => g.d2n, ' when night changes to day': g => g.n2d, '': () => true }
/** What a regular effect gives right now: { mine, theirs, heal }. */
export function attackFx(line, g, w) {
  const text = line.replace(/\.$/, ''); let m
  if ((m = text.match(/^Attack \+(\d+) for each (?:\((.+)\)|(\w+)) card in your (Abyss|Power Charger)$/))) return { mine: +m[1] * zone(g, w, 'your', m[4]).filter(i => m[2] ? hasSong(i, m[2]) : card(i).attr === m[3]).length }
  if ((m = text.match(/^If your Abyss has 3 or more cards, the opponent's Character gets Attack -30$/))) return { theirs: g.p[w].ab.length >= 3 ? -30 : 0 }
  if ((m = text.match(/^(The opponent's Attack -|Attack \+|HP \+|Recover )(\d+)(?: HP)?(?: if (.+)|( at .+| in .+| when .+))?$/))) {
    const ok = m[3] ? cond(m[3], g, w) : WHEN[m[4] || ''](g), n = ok ? +m[2] : 0
    return m[1] === 'Attack +' ? { mine: n } : m[1].startsWith('The') ? { theirs: -n } : { heal: n }
  }
  throw Error('Unknown effect: ' + line)
}
