import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { registerHooks } from 'node:module'
// The app is built by Vite, which reads JSON without being told that it is JSON.
registerHooks({ load: (url, context, next) => url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${fs.readFileSync(new URL(url), 'utf8')}` } : next(url, context) })
const { clean, cards, state } = await import('../src/store.js'), { look, tidySticker, PACK, MADE, SHOP } = await import('../src/sticker.js')
const all = [{ pack: '3-4' }, { pack: '2-7' }, { shop: 2 }, { art: cards[5].id, paper: 'green' }]

test('your sticker is still there after a restart', () => {
  for (const s of all) { state.sticker = clean(JSON.parse(JSON.stringify({ v: 8, sticker: s }))).sticker; assert.deepEqual(look(), s) }
})
test('a sticker that a deck had becomes yours, and decks keep none', () => {
  const s = clean({ v: 8, decks: [{ id: 'd1', name: 'Mine', cards: { [cards[0].id]: 1 }, sticker: { shop: 9 } }] }); assert.deepEqual(s.sticker, { shop: 9 }); assert.equal(s.decks[0].sticker, undefined)
})
test('nothing another phone sends can be anything but a sticker', () => {
  for (const s of all) assert.deepEqual(tidySticker({ ...s, more: '<b>' }), s)
  for (const s of [undefined, null, 7, 'x', {}, { pack: '9-9' }, { pack: 'constructor' }, { shop: 999 }, { shop: '2' }, { art: 'constructor', paper: 'green' }, { art: cards[0].id, paper: 'url(x)' }]) assert.equal(tidySticker(s), null)
})
test('every sticker and every card print has its picture', () => {
  const has = f => fs.existsSync(new URL(`../public/${f}`, import.meta.url))
  for (const n of Object.keys({ ...PACK, ...MADE })) assert.ok(has(`sticker/p${n}.webp`), n); for (const n of SHOP) assert.ok(has(`sticker/${n}.webp`), String(n)); for (const c of cards) assert.ok(has(`print/${c.id}.webp`), c.id)
})
