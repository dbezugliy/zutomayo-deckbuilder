// Everything the person makes: decks, their cards, pulls and settings. Kept in one file on the phone.
import all from './cards.json'
import mine from './my-cards.json' // The cards in the photos of 30 December 2026.
export const cards = all
export const byId = Object.fromEntries(all.map(c => [c.id, c]))

const fresh = () => ({ v: 2, owned: { ...mine }, decks: [], packs: { opened: {}, pulls: {} }, theme: 'dark', sound: true, level: 1, record: { won: 0, lost: 0, drawn: 0 }, match: null })
/** Accepts any saved text, keeps what makes sense and drops cards that do not exist. */
export function clean(raw) {
  const s = { ...fresh(), ...(raw && typeof raw === 'object' ? raw : {}) }
  const counts = o => Object.fromEntries(Object.entries(o || {}).filter(([id, n]) => byId[id] && Number.isInteger(n) && n > 0))
  // Version 1 followed the time of day unless told otherwise. Dark is the default now.
  if (raw && (raw.v || 1) < 2) { s.theme = raw.theme === 'day' ? 'light' : 'dark'; s.v = 2 }
  s.owned = counts(s.owned)
  s.packs = { opened: s.packs?.opened || {}, pulls: counts(s.packs?.pulls) }
  s.decks = (Array.isArray(s.decks) ? s.decks : []).filter(d => d && d.id).map(d => ({ id: String(d.id), name: String(d.name || 'Deck'), pool: d.pool === 'mine' ? 'mine' : 'all', cover: byId[d.cover] ? d.cover : '', cards: counts(d.cards), edited: d.edited || 0 }))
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
