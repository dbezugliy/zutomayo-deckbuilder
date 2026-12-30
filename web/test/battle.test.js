import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { useCards, newMatch, run, playTurn, attack, power, isNight, SPECIAL, fxOf, areaHandled, nightAt } from '../src/battle/engine.js'
import { attackFx } from '../src/battle/conditions.js'
const cards = JSON.parse(readFileSync(new URL('../src/cards.json', import.meta.url)))
useCards(cards)
const byId = Object.fromEntries(cards.map(c => [c.id, c]))
const VAN = '1st_65', filler = Array(20).fill(VAN) // Darkness 50/10, clock 2, SEND TO POWER 1

/** A board part-way through: the next turn is a normal one. s: { hp, pc, ab, hand, bz, c, prev } for each player. */
let uid = 1000
const inst = id => { assert.ok(byId[id], id); return { u: ++uid, id } }
function board(me, them, { pos = 0, night = 0 } = {}) {
  const g = newMatch([filler, filler], 7, night); g.turn = 3; g.pos = pos
  ;[me, them].forEach((s, w) => { const p = g.p[w]; Object.assign(p, { hp: s.hp ?? 100, limit: 2, hand: (s.hand || [VAN]).map(inst), pc: (s.pc || []).map(inst), ab: (s.ab || []).map(inst), bz: s.bz ? inst(s.bz) : null, c: s.c ? inst(s.c) : null, prev: s.bz ? byId[s.bz].attr : null }); if (s.deck) p.deck = s.deck.map(inst) })
  return g
}
/** Plays one turn: sets the named cards, answers other questions with extra(ask) or the first choice. Returns events too. */
function play(g, mine, theirs, extra = () => undefined) {
  const log = [], it = playTurn(g); let s = it.next()
  while (!s.done) {
    const v = s.value; let a
    if (v.t === 'ev') log.push({ ...v, atk: [attack(g, 0), attack(g, 1)] })
    else if (v.kind === 'set' || v.kind === 'first') { const want = [...(v.who ? theirs : mine)], h = [...g.p[v.who].hand]; a = want.map(id => h.splice(h.findIndex(i => i.id === id), 1)[0].u); if (v.kind === 'first') a = a[0] }
    else { a = extra(v, g); if (a === undefined && v.kind === 'pick') a = v.from.slice(0, Math.max(1, v.min)).map(i => i.u) }
    s = it.next(a)
  }
  return log
}
const battleOf = log => log.find(e => e.e === 'battle')?.a
const P = n => Array(n).fill('1st_66') // n Power, Darkness

test('every effect has a rule', () => {
  const g = board({ bz: VAN }, { bz: VAN })
  for (const c of cards.filter(c => c.effect)) {
    const f = fxOf({ id: c.id }); if (!SPECIAL[f]) assert.doesNotThrow(() => attackFx(c.effect.split('\n')[0], g, 0), c.id)
    if (c.kind === 'Area Enchant') assert.ok(areaHandled(f), 'no ending for ' + c.id)
  }
})
test('the clock: 18 spaces, half night and half day', () => {
  assert.equal([...Array(18).keys()].filter(nightAt).length, 9); assert.ok(nightAt(0) && nightAt(4) && nightAt(14)); assert.ok(!nightAt(5) && !nightAt(9) && !nightAt(13))
})
test('Q1, Q42: a first card that is not a Character has no effect and no Attack, and the full hit is taken', () => {
  const g = newMatch([filler, filler], 3, 0); g.p[0].hand = ['1st_89', '1st_81', '1st_81', '1st_81', '1st_81'].map(inst); g.p[1].hand = Array(5).fill(VAN).map(inst)
  const log = play(g, ['1st_89'], [VAN], a => a.kind === 'mulligan' ? [] : undefined)
  const hit = isNight(g) ? 50 : 10; assert.deepEqual(battleOf(log), [0, hit]); assert.equal(g.p[0].hp, 100 - hit); assert.equal(g.p[0].bz, null)
  assert.equal(g.pos, byId['1st_89'].clock + 2); assert.equal(g.p[0].hand.length, 5); assert.equal(g.p[0].limit, 2)
})
test('a Character that costs too much stays, with 0 Attack', () => {
  const g = newMatch([filler, filler], 3, 0); g.p[0].hand = Array(5).fill('1st_1').map(inst); g.p[1].hand = Array(5).fill(VAN).map(inst)
  play(g, ['1st_1'], [VAN], a => a.kind === 'mulligan' ? [] : undefined); assert.equal(g.p[0].hp > 0 && g.p[0].hp < 100, true); assert.equal(g.p[0].bz.id, '1st_1')
})
test('Q8: each card checks its own Power Cost; Power is not spent', () => {
  const g = board({ pc: P(5), hand: ['1st_1', '1st_29'] }, { hand: [VAN] }); const log = play(g, ['1st_1', '1st_29'], [VAN]); assert.equal(battleOf(log)[0], (isNight(g) ? 130 : 50) + 50); assert.ok(power(g, 0) >= 5)
})
test('Q13: of two Characters only the one in slot A fights', () => {
  const g = board({ hand: ['1st_66', '1st_68'] }, { hand: [VAN] }); play(g, ['1st_66', '1st_68'], [VAN]); assert.equal(g.p[0].bz.id, '1st_66'); assert.ok([...g.p[0].pc, ...g.p[0].ab].some(i => i.id === '1st_68'))
})
test('Q17, Q18: day to night still counts if time is turned back', () => {
  const g = board({ bz: VAN, hand: ['1st_96', VAN] }, { bz: VAN, pc: P(3), hand: ['1st_8', VAN] }, { pos: 12 })
  const log = play(g, ['1st_96', VAN], ['1st_8', VAN]); assert.ok(log.some(e => e.e === 'after' && e.w === 0 && e.now[0] > e.before[0])); assert.equal(g.pos, 12)
})
test('Q16: 30 damage sends Dual-wielding away before it heals', () => {
  const g = board({ c: '3rd_58', pc: P(2), hp: 90, hand: ['1st_70'] }, { hand: ['1st_49'] }, { pos: 14 }); play(g, ['1st_70'], ['1st_49']); assert.equal(g.p[0].c, null); assert.equal(g.p[0].hp, 90 - 40)
})
test('Q24, Q72: Preparing for opening adds Power, but must be paid for first', () => {
  assert.equal(power(board({ c: '2nd_58', pc: P(4), ab: [VAN, VAN, VAN] }, {}), 0), 7); assert.equal(power(board({ c: '2nd_58', pc: P(1), ab: [VAN, VAN] }, {}), 0), 1)
})
test('Q25, Q26: Miserable liberation twice heals and deals 100, and does not decide the battle', () => {
  const g = board({ bz: VAN, pc: P(7), hand: ['3rd_27', '3rd_27'] }, { bz: VAN, hp: 100, hand: ['1st_81'] }); play(g, ['3rd_27', '3rd_27'], ['1st_81']); assert.equal(g.over, 0)
  const h = board({ bz: VAN, pc: P(7), hand: ['3rd_27'] }, { bz: VAN, hp: 90, hand: ['1st_89'] }); h.p[1].limit = 1; play(h, ['3rd_27'], ['1st_89']); assert.equal(h.p[1].hp, 50)
})
test('Q27: the order of your own effects is yours', () => {
  const g = board({ bz: VAN, pc: P(6), ab: ['1st_77', '1st_77'], hand: ['3rd_32', '3rd_31', '1st_77'] }, { bz: VAN, hand: [VAN] })
  const log = play(g, ['3rd_32', '3rd_31'], [VAN], a => a.kind === 'order' ? a.from.find(i => i.id === '3rd_31')?.u : a.kind === 'pick' ? [a.from.find(i => i.id === '1st_77').u] : undefined); assert.ok(battleOf(log)[0] >= 80)
})
test('Q28: no Area Enchants against The unsuitable rally', () => {
  const g = board({ c: '3rd_55', pc: P(1) }, { pc: P(4), hand: ['2nd_86'] }); play(g, [VAN], ['2nd_86']); assert.equal(g.p[1].c, null); assert.ok([...g.p[1].pc, ...g.p[1].ab].some(i => i.id === '2nd_86'))
})
test('Q31, Q63: clocks become 1, or 0, only from the turn after', () => {
  const g = board({ pc: P(1), hand: ['3rd_61', VAN] }, { hand: [VAN, VAN] }); g.p[0].limit = g.p[1].limit = 1; play(g, ['3rd_61'], [VAN]); assert.equal(g.pos, byId['3rd_61'].clock + 2)
  const at = g.pos; g.p[0].limit = g.p[1].limit = 1; play(g, [VAN], [VAN]); assert.equal(g.pos, at + 2)
  const h = board({ c: '2nd_5', pc: P(6) }, { hand: [VAN] }); play(h, [VAN], [VAN]); assert.equal(h.pos, 2)
})
test('Q33: Matching mobile phones adds each player\'s own HP', () => {
  const g = board({ c: '3rd_64', pc: P(4), hp: 70, bz: VAN }, { bz: VAN, hp: 45 }); const base = 50; assert.deepEqual([attack(g, 0), attack(g, 1)], [base + 70, base + 45])
})
test('Q34, Q41: HP at 0 ends the match at once', () => {
  const g = board({ pc: P(3), ab: ['1st_73'], hand: ['2nd_50'] }, { hp: 20, bz: VAN, hand: [VAN] }); const log = play(g, ['2nd_50'], [VAN]); assert.equal(g.over, 0); assert.ok(!battleOf(log))
})
test('Q36: When he had a head lowers the cost for that turn only', () => {
  const g = board({ pc: P(3), hand: ['1st_1', '2nd_6', '1st_81'] }, { hand: [VAN] }, { pos: 14 }); const log = play(g, ['1st_1', '2nd_6'], [VAN]); assert.ok(battleOf(log)[0] >= 50); g.p[0].pc = P(3).map(inst); assert.equal(battleOf(play(g, ['1st_81'], [g.p[1].hand[0].id]))[0], 0)
}, {})
test('Q37, Q84: reduced to nothing is still a loss, and only battle damage is reduced', () => {
  const g = board({ bz: '1st_66', pc: P(3), hand: ['1st_28'] }, { bz: '2nd_1', pc: P(1), hand: [VAN] }, { pos: 0 }); play(g, ['1st_28'], [VAN]); assert.equal(g.p[0].hp, 100); assert.equal(g.p[0].limit, 2)
})
test('Q43, Q62: with no Character, Attack effects do nothing', () => {
  const g = board({ pc: P(3), hand: ['1st_30'] }, { bz: VAN, hand: ['1st_81'] }); assert.equal(battleOf(play(g, ['1st_30'], ['1st_81']))[0], 0)
})
test('Q48, Q49, Q78: copying an Enchant ignores its cost, and two copies may pick the same one', () => {
  const g = board({ bz: VAN, pc: P(2), ab: ['1st_30'], hand: ['1st_6', '1st_6'] }, { bz: VAN, hand: ['1st_81'] }); assert.equal(battleOf(play(g, ['1st_6', '1st_6'], ['1st_81']))[0], 110)
})
test('Q51, Q52: INC-NEKO only stops Enchants that have not resolved', () => {
  const run1 = night => { const g = board({ bz: '4th_3', pc: P(2), hand: ['4th_41'] }, { bz: VAN, pc: P(3), hand: ['1st_30'] }, { night }); return battleOf(play(g, ['4th_41'], ['1st_30']))[1] }
  assert.equal(run1(0), 50); assert.equal(run1(1), 80)
})
test('Q54: Attack never goes under 0 on the way', () => {
  const flame = '1st_71', g = board({ bz: '4th_3', pc: P(2), hand: ['4th_92'] }, { bz: '1st_70', pc: Array(12).fill(flame), hand: ['3rd_28'] }, { night: 0 })
  assert.equal(battleOf(play(g, ['4th_92'], ['3rd_28']))[1], 80)
})
test('Q59: HP never goes over 100', () => { const g = board({ bz: VAN, hand: ['1st_81'] }, { bz: VAN, hand: ['1st_81'] }); play(g, ['1st_81'], ['1st_81']); assert.equal(g.p[0].hp, 100) })
test('Q60: no Character counts as 0 Attack', () => { const g = board({ pc: P(3), hand: ['4th_84'] }, { hand: ['1st_81'] }); assert.ok(battleOf(play(g, ['4th_84'], ['1st_81']))[0] >= 50) })
test('Q67, Q76: a forced swap', () => {
  const g = board({ ab: Array(4).fill(VAN), hand: ['4th_6'] }, { pc: ['1st_66'], hand: ['4th_84'] }); play(g, ['4th_6'], ['4th_84']); assert.equal(g.p[1].bz.id, '1st_66'); assert.ok(g.p[1].pc.some(i => i.id === '4th_84'))
})
test('the "or lose the game" cards', () => { const g = board({ ab: Array(5).fill(VAN), hand: ['4th_28'] }, {}); play(g, ['4th_28'], [VAN]); assert.equal(g.over, 1); assert.equal(g.why, 'pay') })
test('Q70, Q92: running out of deck', () => {
  const g = board({ ab: Array(3).fill(VAN), hand: ['4th_57'] }, { deck: [VAN], hand: [VAN] }); play(g, ['4th_57'], [VAN]); assert.equal(g.over, 0); assert.equal(g.why, 'deck')
  const h = board({ deck: [], bz: VAN }, { deck: [], bz: VAN }); play(h, [VAN], [VAN]); assert.equal(h.over, 'draw')
})
test('Q73, Q74: losing Power after your effects leaves a Character unable to attack', () => {
  const g = board({ bz: '1st_73', pc: P(3), hand: ['2nd_8'] }, { bz: '1st_41', pc: ['1st_13', VAN], hand: ['1st_89'] }, { night: 1 })
  assert.equal(battleOf(play(g, ['2nd_8'], ['1st_89']))[1], 0)
})
test('Q75: SHAKUMA-MEN swaps night and day even when it goes first', () => { const g = board({ bz: VAN, pc: P(4), hand: ['1st_5'] }, { bz: VAN, hand: ['1st_81'] }); assert.deepEqual(battleOf(play(g, ['1st_5'], ['1st_81'])), [50, 10]) })
test('Q77: "only" needs at least one card', () => { const g = board({ bz: VAN, hand: ['4th_33'] }, { bz: VAN, hand: ['1st_81'] }); assert.equal(battleOf(play(g, ['4th_33'], ['1st_81']))[0], 50) })
test('Q80: Counterattack leaves at once at 50 HP', () => { const g = board({ bz: VAN, hp: 50, pc: P(1), hand: ['4th_91', '4th_68'] }, { bz: VAN, hand: ['1st_81'] }); g.p[0].limit = 1; const log = play(g, ['4th_91'], ['1st_81']); assert.equal(g.p[0].c, null); assert.equal(battleOf(log)[0], 50) })
test('Q82: Job Change goes before or after the other side', () => {
  const go = night => { const g = board({ bz: '1st_43', pc: P(4), hand: ['4th_99'] }, { bz: VAN, pc: P(3), hand: ['1st_30'] }, { night }); return battleOf(play(g, ['4th_99'], ['1st_30']))[1] }
  assert.equal(go(0), 130); assert.equal(go(1), 100)
})
test('Q9, Q12: an Area Enchant you cannot pay for stays and does nothing', () => { const g = board({ c: '2nd_86' }, {}, { pos: 8 }); play(g, [VAN], [VAN]); assert.equal(g.p[0].c?.id, '2nd_86') })
test('Q21: Imprison the Curse ends when a day passes', () => { const g = board({ c: '2nd_86', pc: P(1), hand: [VAN, VAN] }, { hand: ['3rd_85', '1st_38'] }, { pos: 4 }); g.p[1].pc = []; for (const p of g.p) p.limit = 2; play(g, [VAN, VAN], ['3rd_85', '1st_38']); assert.equal(g.p[0].c, null); assert.ok(g.p[0].pc.some(i => i.id === '2nd_86')) })
test('Q94, Q95: Moon reflected on the water keeps a Character out', () => { const g = board({ pc: P(3), hand: ['1st_66', '2nd_62'] }, {}); play(g, ['1st_66', '2nd_62'], [VAN], a => a.kind === 'keep' ? true : undefined); assert.equal(g.p[0].bz, null) })
test('random matches with random decks always finish', () => {
  let seed = 1; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, ends = {}; let turns = 0
  for (let n = 0; n < 1500; n++) {
    const deck = () => Array.from({ length: 20 }, () => cards[Math.floor(R() * cards.length)].id), g = newMatch([deck(), deck()], n)
    let t = 0; while (!g.over && g.over !== 0 && t++ < 60) {
      run(g, a => a.kind === 'mulligan' ? [] : a.kind === 'first' ? g.p[a.who].hand[Math.floor(R() * 5)]?.u : a.kind === 'set' ? g.p[a.who].hand.map(i => i.u).sort(() => R() - .5).slice(0, 1 + Math.floor(R() * a.max)) : a.kind === 'pick' ? a.from.map(i => i.u).sort(() => R() - .5).slice(0, a.min + Math.floor(R() * (a.max - a.min + 1))) : a.kind === 'number' ? Math.floor(R() * 6) : a.kind === 'time' ? Math.floor(R() * 18) : a.kind === 'name' ? g.p[1 - a.who].hand[0].id : a.kind === 'order' ? a.from[Math.floor(R() * a.from.length)].u : a.kind === 'sort' ? a.from.map(i => i.u).reverse() : R() < .5)
      const all = g.p.flatMap(p => [...p.deck, ...p.hand, ...p.pc, ...p.ab, p.bz, p.a, p.b, p.c]).filter(Boolean)
      if (g.over === null) { assert.equal(all.length, 40, 'a card was lost or copied'); assert.equal(new Set(all.map(i => i.u)).size, 40); for (const p of g.p) assert.ok(p.hp > 0 && p.hp <= 100 && !p.a && !p.b) }
    }
    assert.notEqual(g.over, null); ends[g.why] = (ends[g.why] || 0) + 1; turns += g.turn
  }
  console.log('# endings', JSON.stringify(ends), 'average turns', (turns / 1500).toFixed(1))
})

test('house rule: with a Character out, a new one may be sent away at once instead (officially it must swap in, 5.2.5)', () => {
  const set = (free, answer) => { const g = board({ bz: '1st_1', pc: P(5), hand: [VAN] }, { bz: VAN, hand: ['1st_81'] }); g.free = free; let asked = 0; const log = play(g, [VAN], ['1st_81'], v => { if (v.kind === 'swap') { asked++; return answer } }); return { g, log, asked } }
  const off = set(false, false); assert.equal(off.asked, 0); assert.equal(off.g.p[0].bz.id, VAN); assert.ok(off.g.p[0].ab.some(i => i.id === '1st_1'), 'the old one leaves')
  const kept = set(true, false); assert.equal(kept.asked, 1); assert.equal(kept.g.p[0].bz.id, '1st_1'); assert.equal(kept.g.p[0].pc.length, 6, 'the new one has SEND TO POWER'); assert.ok(!kept.log.some(e => e.e === 'enter' && e.w === 0))
  const sent = kept.log.findIndex(e => e.e === 'sent'), fight = kept.log.findIndex(e => e.e === 'battle'); assert.ok(sent >= 0 && sent < fight, 'before the battle')
  assert.equal(set(true, true).g.p[0].bz.id, VAN)
})
test('house rule: with no Character out there is nothing to choose, and whole matches still end', async () => {
  const g = board({ hand: [VAN] }, { bz: VAN, hand: ['1st_81'] }); g.free = true; let asked = 0; play(g, [VAN], ['1st_81'], v => { if (v.kind === 'swap') asked++ }); assert.equal(asked, 0); assert.equal(g.p[0].bz.id, VAN)
  const { answer, buildDeck, THEMES } = await import('../src/battle/ai.js')
  for (let n = 0; n < 60; n++) { const m = newMatch([buildDeck(cards, THEMES[n % THEMES.length]), buildDeck(cards, THEMES[(n * 5 + 1) % THEMES.length])], n); m.free = true; let t = 0; while (m.over === null && t++ < 60) run(m, a => a.kind === 'set' ? m.p[a.who].hand.slice(0, a.max).map(i => i.u) : a.kind === 'first' ? m.p[a.who].hand[0].u : answer(a, m)); assert.notEqual(m.over, null); for (const p of m.p) assert.equal(p.deck.length + p.hand.length + p.pc.length + p.ab.length + ['bz', 'a', 'b', 'c'].filter(k => p[k]).length + (p.extra?.length || 0) <= 20, true) }
})
test('Q50: naming a card means the whole name, and the player picks which hidden card to turn over', () => {
  for (const [pick, extra] of [[1, 100], [0, 0]]) {
    const g = board({ bz: '1st_65', pc: P(3), hand: ['3rd_59'] }, { bz: '1st_65', hand: ['1st_66', '1st_66', '1st_9'] }), asked = []
    const log = play(g, ['3rd_59'], ['1st_66'], a => { asked.push(a.kind); return a.kind === 'name' ? '1st_9' : a.kind === 'blind' ? pick : undefined })
    assert.deepEqual(asked.filter(k => k === 'name' || k === 'blind'), ['name', 'blind']); assert.equal(battleOf(log)[0], 50 + extra)
  }
})
test('Ground Rules 9.1.3: a card may be set without the Power for it; it does nothing but still becomes Power', () => {
  const dear = cards.find(c => c.kind === 'Enchant' && c.cost >= 3 && c.power >= 1).id
  const g = board({ bz: '1st_65', hand: [dear] }, { bz: '1st_65' }), log = play(g, [dear], [VAN])
  assert.ok(!log.some(e => e.e === 'fx' && e.w === 0)); assert.ok(g.p[0].pc.some(i => i.id === dear)); assert.equal(power(g, 0), byId[dear].power)
})
