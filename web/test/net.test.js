import test from 'node:test'
import assert from 'node:assert/strict'
import { cards, byId } from './players.js'
import { newMatch, playTurn, checksum } from '../src/battle/engine.js'
import { answer, buildDeck, THEMES } from '../src/battle/ai.js'
import { makeCode, readCode, Relay } from '../src/battle/relay.js'
import { Room, tidy } from '../src/battle/net.js'
import { broker } from './broker.js'
import { pair, playOut } from './players.js'
const nap = ms => new Promise(r => setTimeout(r, ms))

test('a match runs the same on both phones, each seeing itself as player 0', () => {
  for (let n = 0; n < 250; n++) {
    const A = buildDeck(cards, THEMES[n % THEMES.length]), B = buildDeck(cards, THEMES[(n * 7 + 3) % THEMES.length]), one = newMatch([A, B], n * 991), two = newMatch([B, A], n * 991, undefined, 1); one.free = two.free = n % 2 > 0
    assert.notEqual(one.night, two.night)
    for (let t = 0; one.over === null && t < 60; t++) {
      const x = playTurn(one), y = playTurn(two); let a = x.next(), b = y.next()
      for (;;) {
        while (!a.done && a.value.t === 'ev') a = x.next(); while (!b.done && b.value.t === 'ev') b = y.next()
        assert.equal(a.done, b.done); if (a.done) break; assert.equal(a.value.kind, b.value.kind); assert.equal(a.value.who, 1 - b.value.who)
        // Answers come from the first phone only, and without touching its random numbers.
        const q = a.value, r = one.r, hand = one.p[q.who].hand; let v = q.kind === 'set' ? hand.slice(0, 1 + (n + t) % q.max).map(i => i.u) : q.kind === 'first' ? hand[n % 5].u : answer(q, one); one.r = r; v = tidy(q.kind, JSON.parse(JSON.stringify(v ?? null)), byId)
        a = x.next(v); b = y.next(v)
      }
      assert.equal(checksum(one), checksum(two), `match ${n}, turn ${t}`)
    }
    if (one.over !== 'draw') assert.equal(one.over, 1 - two.over)
  }
})
test('codes are easy to type', () => {
  const c = makeCode(); assert.equal(c.length, 8); assert.equal(readCode(` ${c.slice(0, 4).toLowerCase()}-${c.slice(4)} `), c)
  for (const bad of ['', 'ABC', 'ABCDEFG0', 'ABCDEFGHJ', 'ABCDEFGI']) assert.equal(readCode(bad), null)
})
test('answers from the other phone are made safe', () => {
  for (const kind of ['mulligan', 'set', 'first', 'pick', 'sort', 'order', 'number', 'time', 'name', 'keep', 'swap']) for (const v of [null, 5, -3, 1e9, 'x', '__proto__', [], ['a', 2], {}, true]) assert.doesNotThrow(() => tidy(kind, v, byId))
  assert.deepEqual(tidy('set', ['a', 2, 1.5], byId), [2]); assert.equal(tidy('number', 99, byId), 0); assert.equal(tidy('name', 'constructor', byId), '1st_1')
})

test('two phones find each other, play, lose messages, and agree to the end', { timeout: 40000 }, async () => {
  const hub = await broker({ lose: .15 }); globalThis.ZTMY_RELAYS = [hub.url, 'ws://127.0.0.1:9/mqtt']
  const { a, b, log, ready } = pair(makeCode()); await ready; assert.equal(a.foe, 'Mira'); assert.equal(b.foe, 'Danny'); assert.equal(a.seed, b.seed)
  const [x, y] = await playOut(a, b); assert.notEqual(x.over, null); assert.equal(checksum(x), checksum(y)); assert.ok(!log.flat().includes('split'))
  // Nobody listening on the relay can read a word of it.
  assert.ok(hub.heard.length > 10); for (const m of hub.heard) assert.ok(!/Danny|Mira|1st_|seed/.test(m.toString('latin1')))
  a.end(); b.end(); await nap(500); hub.close()
})
test('a wrong code meets nobody, a third phone is turned away, and leaving is noticed', { timeout: 20000 }, async () => {
  const hub = await broker(); globalThis.ZTMY_RELAYS = [hub.url]; const code = makeCode(), { a, b, log, ready } = pair(code); await ready
  const said = []; const c = new Room('join', code, { name: 'X', ids: a.me.ids, free: true }, byId, (w, d) => said.push(w + ':' + (d ?? ''))), far = new Room('join', makeCode(), { name: 'Y', ids: a.me.ids, free: true }, byId, w => said.push('far ' + w))
  await nap(1500); assert.ok(said.some(s => /^refused:Someone else/.test(s)), said.join()); assert.ok(!said.includes('far ready')); assert.equal(a.foe, 'Mira')
  b.end(); await nap(500); assert.ok(log[0].includes('gone')); for (const r of [a, c, far]) r.end(); await nap(500); hub.close()
})
test('an illegal deck is refused', { timeout: 20000 }, async () => {
  const hub = await broker(); globalThis.ZTMY_RELAYS = [hub.url]; const { a, b, log } = pair(makeCode(), { join: { ids: Array(20).fill('1st_1') } }); for (let i = 0; i < 60 && !log[1].includes('refused'); i++) await nap(100)
  a.end(); b.end(); await nap(500); hub.close(); assert.ok(log[1].includes('refused')); assert.ok(!log[0].includes('ready'))
})
test('a friend who connects before the host is found as soon as the host arrives', { timeout: 20000 }, async () => {
  const hub = await broker(); globalThis.ZTMY_RELAYS = [hub.url]; const code = makeCode(), said = [], ids = buildDeck(cards, THEMES[0]), on = w => said.push(w)
  const b = new Room('join', code, { name: 'B', ids, free: false }, byId, on); await nap(700); const from = Date.now(), a = new Room('host', code, { name: 'A', ids, free: false }, byId, on)
  while (said.filter(s => s === 'ready').length < 2 && Date.now() - from < 6000) await nap(20); const took = Date.now() - from; a.end(); b.end(); await nap(500); hub.close(); assert.ok(took < 2000, `took ${took} ms`)
})
