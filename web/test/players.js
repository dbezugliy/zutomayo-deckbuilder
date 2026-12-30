// Two pretend phones that play each other, for the tests and the live check.
import { readFileSync } from 'node:fs'
import { useCards, newMatch, playTurn, checksum } from '../src/battle/engine.js'
import { answer, buildDeck, THEMES } from '../src/battle/ai.js'
import { Room, tidy } from '../src/battle/net.js'
export const cards = JSON.parse(readFileSync(new URL('../src/cards.json', import.meta.url))), byId = Object.fromEntries(cards.map(c => [c.id, c]))
useCards(cards)
/** Plays whole matches between two rooms. Returns both final states. */
export async function playOut(a, b) {
  const side = async room => {
    const g = newMatch([room.me.ids, room.foeIds], room.seed, undefined, room.seat); g.free = room.free; let k = 0
    while (g.over === null && g.turn < 70) {
      const it = playTurn(g); let s = it.next()
      while (!s.done) { let v; if (s.value.t === 'ask') { const q = s.value; if (q.who) v = tidy(q.kind, await room.theirs(k++), byId); else { const r = g.r, hand = g.p[0].hand; v = q.kind === 'set' ? hand.slice(0, q.max).map(i => i.u) : q.kind === 'first' ? hand[0].u : answer(q, g); g.r = r; v = tidy(q.kind, v ?? null, byId); room.mine(v) } } s = it.next(v) }
      room.sum(g.turn, checksum(g))
    }
    return g
  }
  return Promise.all([side(a), side(b)])
}
export function pair(code, over = {}) {
  const log = [[], []], ready = [0, 1].map(() => { let go; return { p: new Promise(r => { go = r }), go: () => go() } }), mk = (role, i) => new Room(role, code, { name: i ? 'Mira' : 'Danny', ids: buildDeck(cards, THEMES[i * 3]), free: true, ...over[role] }, byId, (what, d) => { log[i].push(what); if (what === 'ready') ready[i].go() })
  return { a: mk('host', 0), b: mk('join', 1), log, ready: Promise.all(ready.map(r => r.p)) }
}
