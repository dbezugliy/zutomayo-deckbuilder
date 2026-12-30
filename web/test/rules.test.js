import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { addCard, check, fromText, toText, openPack, total, RARITIES } from '../src/rules.js'
import { find, none } from '../src/filter.js'
const cards = JSON.parse(readFileSync(new URL('../src/cards.json', import.meta.url)))
const byId = Object.fromEntries(cards.map(c => [c.id, c]))
const deck = (pool = 'all') => ({ pool, cards: {} })

test('every card is complete', () => {
  assert.equal(cards.length, 425)
  for (const c of cards) {
    assert.ok(c.name && c.ja, c.id)
    assert.equal(!!c.effect, !!c.effectJa, c.id)
    assert.equal(c.kind === 'Character', c.night !== null && c.day !== null, c.id)
    // Numbers in the English effect must be the numbers in the Japanese one.
    const nums = s => [...s.normalize('NFKC').replace(/1枚につき/g, '').replace(/★★/g, '★2').matchAll(/\d+/g)].map(m => +m[0]).sort((a, b) => a - b)
    const en = new Set(nums(c.effect))
    for (const n of nums(c.effectJa)) assert.ok(en.has(n) || (n === 0 && c.effect.includes('0')), `${c.id}: ${n} missing in "${c.effect}"`)
    for (const [ja, w] of [['闇', 'Darkness'], ['炎', 'Flame'], ['電気', 'Electric'], ['風', 'Wind']]) assert.equal(c.effectJa.includes(ja), c.effect.includes(w), `${c.id}: ${w}`)
  }
  assert.equal(cards.filter(c => c.errata).length, 12)
})
test('deck limits', () => {
  const d = deck()
  assert.ok(addCard(d, '1st_1', 1, {})); assert.ok(addCard(d, '1st_1', 1, {})); assert.equal(addCard(d, '1st_1', 1, {}), false)
  for (const c of cards.slice(1, 10)) { addCard(d, c.id, 1, {}); addCard(d, c.id, 1, {}) }
  assert.equal(total(d.cards), 20); assert.equal(addCard(d, '2nd_1', 1, {}), false)
  assert.ok(check(d, byId, {}).legal)
  addCard(d, '1st_1', -1, {}); assert.equal(check(d, byId, {}).errors[0], '1 more card to add')
  assert.equal(addCard(deck(), '1st_1', -1, {}), false)
})
test('only my cards', () => {
  const d = deck('mine'), owned = { '1st_1': 1, '1st_2': 5 }
  assert.ok(addCard(d, '1st_1', 1, owned)); assert.equal(addCard(d, '1st_1', 1, owned), false); assert.equal(addCard(d, '1st_3', 1, owned), false)
  addCard(d, '1st_2', 1, owned); addCard(d, '1st_2', 1, owned); assert.equal(addCard(d, '1st_2', 1, owned), false)
})
test('text lists go out and back', () => {
  const c = { '4th_61': 2, '1st_1': 1, '3rd_106': 1 }
  assert.deepEqual(fromText(toText(c, byId), byId), c)
  assert.deepEqual(fromText('1-1, 2-005x2; 9-999', byId), { '1st_1': 1, '2nd_5': 2 })
})
test('packs keep the printed promise', () => {
  for (let set = 1; set < 5; set++) for (let i = 0; i < 2000; i++) {
    const p = openPack(set, cards)
    assert.equal(new Set(p.map(c => c.id)).size, 5); assert.ok(p.every(c => c.set === set))
    assert.ok(p.filter(c => c.rarity !== 'N').length >= 2); assert.ok(RARITIES.indexOf(p[4].rarity) >= 2)
  }
})
test('search', () => {
  const ids = f => find(cards, { ...none(), ...f }).map(c => c.id)
  assert.deepEqual(ids({ q: '4-061' }), ['4th_61'])
  assert.ok(ids({ q: 'ニラチャン' }).length > 20); assert.ok(ids({ q: 'nira study' }).includes('1st_1'))
  assert.equal(ids({ attr: ['Chaos'] }).length, 5); assert.equal(ids({ rarity: ['SE'], set: [4] }).length, 3)
  assert.equal(ids({ sort: 'night', desc: true })[0], '4th_28'); assert.equal(byId[ids({ sort: 'night' }).at(-1)].night, null)
})
