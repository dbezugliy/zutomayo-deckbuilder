import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, byId } from './players.js'
import { newMatch, playTurn, checksum } from '../src/battle/engine.js'
import { answer, buildDeck, think, THEMES } from '../src/battle/ai.js'
import { record, newTurn, noteAnswer, upToNow, playBack, toText, fromText } from '../src/battle/replay.js'
const match = (seed, stopAt = 1e9) => {
  const g = newMatch([buildDeck(cards, THEMES[seed % THEMES.length]), buildDeck(cards, THEMES[(seed * 3 + 1) % THEMES.length])], seed), rec = record(g, { foe: 'CPU' }); let n = 0
  while (g.over === null && g.turn < 80) {
    g.free = seed % 2 === 0; const t = newTurn(g), it = playTurn(g); let s = it.next()
    while (!s.done) { let v; if (s.value.t === 'ask') { if (n++ === stopAt) return { g, rec: upToNow(rec, t) }; const r = g.r; v = answer(s.value, g); g.r = r; noteAnswer(t, s.value, v) } s = it.next(v) }
    rec.turns.push({ ...t, s: checksum(g) })
  }
  return { g, rec }
}
test('a replay plays out exactly like the match, also after being sent as text', () => {
  for (let i = 1; i <= 60; i++) { const { g, rec } = match(i), sent = fromText('some words before\n' + toText({ at: 1, turn: g.turn, note: 'why {this}?', rec }) + '\nand after'), out = playBack(sent.rec); assert.deepEqual(out.bad, []); assert.equal(checksum(out.g), checksum(g)); assert.equal(out.g.over, g.over); assert.equal(sent.note, 'why {this}?') }
})
test('a replay saved in the middle of a turn stops there', () => { const { rec } = match(7, 5), out = playBack(rec); assert.deepEqual(out.bad, []); assert.ok(out.stopped) })
test('a replay that was changed is noticed', () => { const { rec } = match(5); rec.turns[1].s++; assert.equal(playBack(rec).bad.length, 1); assert.throws(() => fromText('hello')); assert.throws(() => fromText('{"at":1}')) })
test('the clock says which card gave which number, and they add up', () => {
  for (let i = 1; i <= 25; i++) { let seen = 0; playBack(match(i).rec, e => { if (e.e === 'clock' && e.cards) { seen++; assert.equal(e.cards.reduce((a, c) => a + c.n, 0), e.path.length); assert.ok(e.cards.length >= 1) } }); assert.ok(seen > 0) }
})
