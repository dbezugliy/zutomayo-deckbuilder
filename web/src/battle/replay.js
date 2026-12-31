// A replay is the match as it was dealt plus every answer given since. The rules do the rest: the same answers always
// give the same match, so it can be watched again or checked with tools/replay.mjs.
import { playTurn, checksum } from './engine.js'
import { PROTO } from './net.js'

const clone = x => JSON.parse(JSON.stringify(x))
export const record = (g, info = {}) => ({ v: 1, rules: PROTO, ...info, start: clone(g), turns: [], end: null })
export const newTurn = g => ({ free: !!g.free, a: [] })
export const noteAnswer = (turn, ask, v) => { turn.a.push([ask.kind, ask.who, v === undefined ? null : clone(v)]) }
/** The replay so far, with the turn that is still being played. */
export const upToNow = (rec, turn) => clone({ ...rec, turns: turn?.a.length ? [...rec.turns, turn] : rec.turns })

/** Text to send to someone. */
export const toText = r => `ZTMY replay, ${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')} UTC, against ${r.rec.foe}\n${r.note ? `What looked wrong: ${r.note}\n` : ''}${JSON.stringify(r)}`
export function fromText(t) { const a = t.indexOf('{"at"'), b = t.lastIndexOf('}'); if (a < 0 || b < a) throw Error('There is no replay in this text'); const r = JSON.parse(t.slice(a, b + 1)); if (!valid(r)) throw Error('This replay is damaged'); return r }
export const valid = r => !!(r && Number.isFinite(r.at) && r.rec?.v === 1 && Array.isArray(r.rec.turns) && r.rec.turns.every(t => Array.isArray(t?.a)) && r.rec.start?.p?.length === 2)

/** Plays a replay through the rules without a screen. each(event or answered question, state) sees everything. */
export function playBack(rec, each = () => {}) {
  const g = clone(rec.start), bad = []
  for (const [n, t] of rec.turns.entries()) {
    g.free = t.free; const it = playTurn(g); let s = it.next(), k = 0
    while (!s.done) {
      if (s.value.t !== 'ask') { each(s.value, g); s = it.next(); continue }
      if (k >= t.a.length) return { g, bad, stopped: s.value } // Saved in the middle of this turn.
      const [kind, who, v] = t.a[k++]; if (kind !== s.value.kind || who !== s.value.who) { bad.push(`turn ${n + 1}: the rules asked ${s.value.kind} of ${s.value.who}, the replay answers ${kind} of ${who}`); return { g, bad } }
      each({ ...s.value, answer: v }, g); s = it.next(v ?? undefined)
    }
    if (t.s !== undefined && t.s !== checksum(g)) { bad.push(`turn ${n + 1} ends differently from when it was played`); return { g, bad } }
  }
  return { g, bad }
}
