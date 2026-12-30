import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nearNames, plain } from '../src/filter.js'
const cards = JSON.parse(readFileSync(new URL('../src/cards.json', import.meta.url)))
const first = t => nearNames(Array.isArray(cards) ? cards : cards.cards, t)[0]?.name
test('a card can be named with spelling mistakes or only part of its name', () => {
  assert.equal(first('nirra chn studdy'), 'NIRA-CHAN (STUDY ME)')
  assert.equal(first('moonlite'), 'Moonlight')
  assert.equal(first('playing make beleive'), 'Playing make-believe')
  assert.equal(first('nira humanoid'), 'NIRA-CHAN (Humanoid)')
  assert.equal(first('xqzvw'), undefined)
  assert.equal(first(''), undefined)
})
test('every card is the best match for its own full name', () => {
  const l = Array.isArray(cards) ? cards : cards.cards
  for (const c of l) assert.equal(plain(nearNames(l, c.name)[0]?.name || ''), plain(c.name))
})
