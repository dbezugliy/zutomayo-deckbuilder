// A match between two phones. Both run the same rules from the same shuffle, so the only thing sent is what each
// player answers. Answers are numbered, and every few seconds each phone says how many it has, so anything lost on
// the way is sent again.
import { check } from '../rules.js'
import { Relay } from './relay.js'

export const PROTO = 2
/** Makes a friend's answer safe to hand to the rules, which check the rest themselves. */
export function tidy(kind, v, byId) {
  if (['mulligan', 'set', 'pick', 'sort'].includes(kind)) return Array.isArray(v) ? v.filter(Number.isInteger).slice(0, 40) : []
  if (kind === 'swap' || kind === 'keep') return typeof v === 'boolean' ? v : kind === 'swap'
  if (kind === 'name') return typeof v === 'string' && Object.hasOwn(byId, v) ? v : '1st_1'
  if (kind === 'time') return Number.isInteger(v) && v >= 0 && v < 18 ? v : 0
  if (kind === 'number') return Number.isInteger(v) && v >= 0 && v <= 5 ? v : 0
  if (kind === 'blind') return Number.isInteger(v) && v >= 0 && v < 40 ? v : 0
  return Number.isInteger(v) ? v : undefined
}
const BEAT = 4000, GONE = 14000
/**
 * me: { name, ids, free }. on(what, detail) tells the screen: 'ready' when a match can start, 'lost' and 'back' for
 * the connection, 'gone' when the friend has left, 'quit' when they gave up, 'again' when they want a rematch,
 * 'refused' when it can't work, 'split' if the phones ever disagree, 'relays' with how many relays are connected.
 */
export class Room {
  constructor(role, code, me, byId, on) {
    Object.assign(this, { role, me, byId, on, seat: role === 'host' ? 0 : 1, m: 0, foe: 'Friend', foeIds: null, foeId: null, up: false, ended: false }); this.fresh()
    this.relay = new Relay(code, role, (o, id) => { if (!this.ended && o && typeof o === 'object') this.read(o, id) }, n => { if (this.ended) return; this.on('relays', n); this.pulse() })
    this.beat = setInterval(() => { this.pulse(); if (this.up && Date.now() - this.last > GONE) { this.up = false; if (this.m) this.on('lost') } }, BEAT)
  }
  fresh() { this.sent = []; this.got = []; this.wait = []; this.sums = new Map(); this.again = [false, false]; this.gaveUp = false }
  tell(o) { if (!this.ended) this.relay.tell(o) }
  /** What this phone knows. Until the friend has answered it introduces itself instead. */
  pulse() {
    if (this.m) this.tell({ t: 'p', m: this.m, have: this.have(), again: this.again[0], quit: this.gaveUp })
    else if (this.role === 'join') this.hello()
    else this.tell({ t: 'who' }) // A friend who connected first said hello to nobody, so ask.
  }
  have() { let k = 0; while (k in this.got) k++; return k }
  hello() { this.tell({ t: 'hi', v: PROTO, cards: Object.keys(this.byId).length, name: this.me.name, ids: this.me.ids, sticker: this.me.sticker }) }
  legal(ids) { if (!Array.isArray(ids) || ids.length !== 20 || ids.some(id => typeof id !== 'string' || !Object.hasOwn(this.byId, id))) return false; const cards = {}; for (const id of ids) cards[id] = (cards[id] || 0) + 1; return check({ cards, pool: 'all' }, this.byId, {}).legal }

  read(o, id) {
    // The first friend to arrive has the seat until the game is over.
    if (this.foeId && id !== this.foeId) { if (o.t === 'hi') this.tell({ t: 'no', to: id, why: 'Someone else is already playing with this code.' }); return }
    if (this.foeId) { this.last = Date.now(); if (!this.up) { this.up = true; if (this.m) this.on('back') } }
    if (o.t === 'no' && !this.m && (!o.to || o.to === this.relay.id)) { this.end(false); return this.on('refused', String(o.why || '').slice(0, 120)) }
    if (o.t === 'bye' && this.foeId) { this.end(false); return this.on('gone') }
    if (o.t === 'who' && this.role === 'join' && !this.m) return this.hello()
    if (o.t === 'hi') {
      if (this.foeId) { if (this.role === 'host' && this.m) this.deal(); return }
      const why = o.v !== PROTO || o.cards !== Object.keys(this.byId).length ? 'Both phones need the same version of the app.' : !this.legal(o.ids) ? 'That deck is not allowed.' : ''
      if (why) return this.tell({ t: 'no', to: id, why })
      this.meet(o, id); if (this.role === 'host') { this.hello(); this.go() }
    }
    if (o.t === 'go' && this.role === 'join' && Number.isInteger(o.seed) && Number.isInteger(o.m) && o.m > this.m && this.legal(o.ids) && o.v === PROTO) {
      if (!this.foeId) this.meet(o, id); this.m = o.m; this.seed = o.seed; this.free = !!o.free; this.fresh(); this.on('ready')
    }
    if (o.t === 'p') {
      if (this.role === 'host' && o.m < this.m) return this.deal()
      if (o.m !== this.m) return
      for (let k = Math.max(0, o.have | 0); k < this.sent.length && k < (o.have | 0) + 20; k++) this.tell({ t: 'a', m: this.m, k, v: this.sent[k] })
      if (o.again) this.want(1); if (o.quit && !this.foeQuit) { this.foeQuit = true; this.on('quit') }
    }
    if (o.t === 'a' && o.m === this.m && Number.isInteger(o.k) && o.k >= 0 && o.k < 5000 && !(o.k in this.got)) { this.got[o.k] = o.v; this.wait[o.k]?.(o.v) }
    if (o.t === 'sum' && o.m === this.m) this.compare(o.turn, 1, o.h)
  }
  meet(o, id) { this.foeId = id; this.foe = String(o.name || '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Friend'; this.foeIds = o.ids; this.foeSticker = o.sticker; this.up = true; this.last = Date.now() }
  /** The host deals: one number shuffles both decks the same way on both phones. */
  go() { this.m++; this.seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1; this.free = this.me.free; this.fresh(); this.foeQuit = false; this.deal(); this.on('ready') }
  deal() { this.tell({ t: 'go', v: PROTO, m: this.m, seed: this.seed, free: this.free, name: this.me.name, ids: this.me.ids, sticker: this.me.sticker }) }

  /** Your next answer, and the friend's answer number k. */
  mine(v) { const k = this.sent.push(v === undefined ? null : v) - 1; const m = this.m, say = () => { if (this.m === m) this.tell({ t: 'a', m, k, v: this.sent[k] }) }; say(); setTimeout(say, 600) } // Twice, so one lost message costs nobody a wait.
  theirs(k) { return k in this.got ? Promise.resolve(this.got[k]) : new Promise(r => { this.wait[k] = r }) }
  /** After each turn both phones compare sums of the whole match. */
  sum(turn, h) { this.tell({ t: 'sum', m: this.m, turn, h }); this.compare(turn, 0, h) }
  compare(turn, side, h) { const s = this.sums.get(turn) || []; s[side] = h; this.sums.set(turn, s); if (s[0] !== undefined && s[1] !== undefined && s[0] !== s[1]) this.on('split') }
  /** A rematch starts once both want one. */
  want(side = 0) { const news = !this.again[side]; this.again[side] = true; if (!side) this.pulse(); else if (news) this.on('again'); if (this.role === 'host' && this.again[0] && this.again[1]) this.go() }
  quit() { this.gaveUp = true; this.pulse() }
  end(bye = true) { if (this.ended) return; clearInterval(this.beat); if (bye && this.foeId) this.relay.tell({ t: 'bye' }).then(() => setTimeout(() => this.relay.end(), 400)); else setTimeout(() => this.relay.end(), 400); this.ended = true; this.up = false }
}
