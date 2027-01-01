import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { registerHooks } from 'node:module'
// The app is built by Vite, which reads JSON without being told that it is JSON.
registerHooks({ load: (url, context, next) => url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${fs.readFileSync(new URL(url), 'utf8')}` } : next(url, context) })
const { clean, cards } = await import('../src/store.js'), { look, PACK, SHOP } = await import('../src/sticker.js')
const deck = sticker => ({ id: 'd1', name: 'Mine', cards: { [cards[0].id]: 1 }, sticker })

test('a chosen sticker is still there after a restart', () => {
  for (const s of [{ pack: '3-4' }, { shop: 2 }, { art: cards[5].id, paper: 'green' }]) assert.deepEqual(look(clean({ v: 8, decks: [deck(s)] }).decks[0]), s)
})
test('a deck without a choice, or with a broken one, still has a sticker', () => {
  const plain = look(clean({ v: 8, decks: [deck(undefined)] }).decks[0]); assert.ok(PACK[plain.pack])
  for (const s of [{ pack: 'x' }, { shop: 999 }, { art: 'nope', paper: 'nope' }, 7]) { const l = look(clean({ v: 8, decks: [deck(s)] }).decks[0]); assert.ok(l.pack || l.shop || (l.art && l.paper)) }
})
test('every sticker and every card print has its picture', () => {
  const has = f => fs.existsSync(new URL(`../public/${f}`, import.meta.url))
  for (const n of Object.keys(PACK)) assert.ok(has(`sticker/p${n}.webp`), n); for (const n of SHOP) assert.ok(has(`sticker/${n}.webp`), String(n)); for (const c of cards) assert.ok(has(`print/${c.id}.webp`), c.id)
})
