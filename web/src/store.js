// Everything the person makes: decks, their cards, pulls and settings. Kept in one file on the phone.
import all from './cards.json'
import extra from './promos.json' // Limited cards: to look at only, never in decks or matches.
import mine from './my-cards.json' // The cards in the photos of 30 December 2026.
export const cards = all
export const promos = extra
export const byId = Object.fromEntries(all.map(c => [c.id, c]))
/** Enough of a look at a saved replay to keep it. */
const valid = r => Number.isFinite(r?.at) && Array.isArray(r.rec?.turns) && r.rec.start?.p?.length === 2
const known = { ...byId, ...Object.fromEntries(extra.map(c => [c.id, c])) }

/** The colours of the logo and of the five sets' boxes. */
export const COLOURS = [['purple', 'Logo purple', '#6a45c4'], ['magenta', 'Watchtower pink', '#d8307f'], ['cyan', 'Off Minor blue', '#2f93a8'], ['navy', 'Fantasy navy', '#3d4bb8'], ['lime', 'Duet lime', '#a5c52c']]
const fresh = () => ({ v: 8, owned: { ...mine }, decks: [], packs: { opened: {}, pulls: {} }, theme: 'dark', colour: 'purple', tilt: true, free: false, name: '', rival: 'cpu', view: 'paper', pace: 'auto', tutor: false, pointers: false, sound: true, level: 1, match: null, replays: [] })
/** Accepts any saved text, keeps what makes sense and drops cards that do not exist. */
export function clean(raw) {
  const s = { ...fresh(), ...(raw && typeof raw === 'object' ? raw : {}) }
  const counts = (o, in_ = byId) => Object.fromEntries(Object.entries(o || {}).filter(([id, n]) => in_[id] && Number.isInteger(n) && n > 0))
  // Version 1 followed the time of day unless told otherwise. Dark is the default now.
  if (raw && (raw.v || 1) < 2) { s.theme = raw.theme === 'day' ? 'light' : 'dark'; }
  if (raw && (raw.v || 1) < 4) s.free = false // The official rule became the default.
  if (raw && (raw.v || 1) < 8 && s.view === 'arch') s.view = 'paper' // Paper theatre became the first view.
  if (!['arch', 'paper', '2d', '3d', 'live'].includes(s.view)) s.view = 'paper' // Also for the views that are gone.
  if (!['slow', 'auto', 'fast', 'step'].includes(s.pace)) s.pace = 'auto'
  s.v = 8; delete s.record // Wins and losses are not kept.
  s.name = String(s.name || '').slice(0, 16)
  if (!COLOURS.some(c => c[0] === s.colour)) s.colour = 'purple'
  s.owned = counts(s.owned, known)
  s.replays = (Array.isArray(s.replays) ? s.replays : []).filter(valid).slice(0, 20)
  s.packs = { opened: s.packs?.opened || {}, pulls: counts(s.packs?.pulls) }
  s.decks = (Array.isArray(s.decks) ? s.decks : []).filter(d => d && d.id).map(d => ({ id: String(d.id), name: String(d.name || 'Deck'), pool: d.pool === 'mine' ? 'mine' : 'all', cover: byId[d.cover] ? d.cover : '', cards: counts(d.cards), edited: d.edited || 0, ...(d.sticker && typeof d.sticker === 'object' ? { sticker: d.sticker.pack ? { pack: String(d.sticker.pack) } : Number.isInteger(d.sticker.shop) ? { shop: d.sticker.shop } : { art: byId[d.sticker.art] ? d.sticker.art : '', paper: String(d.sticker.paper || '') } } : {}) }))
  return s
}
const native = globalThis.Native
const read = () => { try { return JSON.parse(native ? native.load() : localStorage.getItem('ztmy')) } catch { return null } }
export const state = clean(globalThis.localStorage || native ? read() : null)
let timer
const write = () => { clearTimeout(timer); timer = 0; const t = JSON.stringify(state); native ? native.save(t) : localStorage.setItem('ztmy', t) }
export const save = () => { clearTimeout(timer); timer = setTimeout(write, 150) }
globalThis.document?.addEventListener('visibilitychange', () => { if (timer) write() })
export function restore(text) { const s = clean(JSON.parse(text)); Object.assign(state, s); write() }

export const newDeck = (name, pool) => { const d = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, pool, cover: '', cards: {}, edited: Date.now() }; state.decks.unshift(d); save(); return d }
export const buzz = ms => { if (native) native.buzz(ms); else navigator.vibrate?.(ms) }
export const copy = text => { if (native) native.copy(text); else navigator.clipboard?.writeText(text) }
