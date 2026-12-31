// Reads a replay that was sent from the app and prints the match, step by step, to check it against the rules.
// Run: node tools/replay.mjs replay.txt
import { readFileSync } from 'node:fs'
import { useCards, card, attack, power, nightAt } from '../src/battle/engine.js'
import { fromText, playBack } from '../src/battle/replay.js'
useCards(JSON.parse(readFileSync(new URL('../src/cards.json', import.meta.url))))
const r = fromText(readFileSync(process.argv[2], 'utf8')), who = w => w ? r.rec.foe : 'Player', nm = i => i?.id ? `${card(i).name} [${i.id}]` : '-', time = p => `${p} (${p === 0 ? 'midnight' : p === 9 ? 'noon' : nightAt(p) ? 'night' : 'day'})`
console.log(`Against ${r.rec.foe}. Player is the ${r.rec.start.night === 0 ? 'night' : 'day'} side. Note: ${r.note || 'none'}\n`)
const zones = g => [0, 1].map(w => { const p = g.p[w]; return `    ${who(w)}: ${p.hp} HP, Power ${power(g, w)}, Attack ${attack(g, w)}, Battle Zone ${nm(p.bz)}, A ${nm(p.a)}, B ${nm(p.b)}, C ${nm(p.c)}\n      hand ${p.hand.map(nm).join(', ') || '-'}\n      Power Charger ${p.pc.map(nm).join(', ') || '-'}\n      Abyss ${p.ab.map(nm).join(', ') || '-'}` }).join('\n')
const short = (v, g) => { const all = g.p.flatMap(p => [...p.hand, ...p.pc, ...p.ab, ...p.deck, p.bz, p.a, p.b, p.c]).filter(Boolean), one = u => { const i = all.find(x => x.u === u); return i ? nm(i) : u }; return Array.isArray(v) ? v.map(one).join(', ') || 'none' : Number.isInteger(v) ? one(v) : String(v) }
const out = playBack(r.rec, (e, g) => {
  if (e.t === 'ask') return console.log(`  ? ${who(e.who)} ${e.kind}${e.why ? ` (${e.why})` : ''}: ${['number', 'time', 'blind'].includes(e.kind) ? e.answer : short(e.answer, g)}`)
  if (e.e === 'turn') return console.log(`  = end of turn ${g.turn}, clock ${time(g.pos)}\n${zones(g)}\n`)
  if (e.e === 'reveal') console.log(`Turn ${g.turn}`)
  const more = { clock: () => `${time(e.from)} to ${time(e.to)}${e.cards ? `: ${e.cards.map(c => `${nm(c.i)} ${c.n}`).join(' + ')}` : ''}`, hp: () => `${who(e.w)} ${e.n}`, battle: () => e.a.join(' : '), after: () => `Attack ${e.before.join(' : ')} to ${e.now.join(' : ')}`, reveal: () => [0, 1].map(w => `${who(w)}: ${[g.p[w].a, g.p[w].b, e.first && g.p[w].bz].filter(Boolean).map(nm).join(', ')}`).join('; ') }[e.e]
  console.log(`  - ${e.e} ${more ? more() : `${e.w !== undefined ? who(e.w) + ' ' : ''}${e.i ? nm(e.i) : ''}${e.need ? `, needs ${e.need}` : ''}`}`)
})
if (out.stopped) console.log(`Saved while ${who(out.stopped.who)} was asked: ${out.stopped.kind}\n${zones(out.g)}`)
console.log(out.bad.length ? `DOES NOT MATCH: ${out.bad.join('; ')}. The rules in the app may have changed since; check out the version it was saved with.` : 'Every turn plays out as it did on the phone.', r.rec.end || '')
