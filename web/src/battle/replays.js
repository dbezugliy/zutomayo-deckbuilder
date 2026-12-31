// Saving, sending and listing replays.
import { state, save, copy } from '../store.js'
import { h, sheet, ask, askText, button, toast } from '../ui.js'
import { toText } from './replay.js'

const MOST = 20
const when = at => new Date(at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
export function saveReplay(rec, turn) {
  askText('Save a replay', '', 'Save', note => {
    const r = { at: Date.now(), turn, note: note.trim().slice(0, 4000), rec }; state.replays.unshift(r); state.replays.length = Math.min(MOST, state.replays.length); save(); setTimeout(() => replaySheet(r), 0)
  }, { many: true, hint: 'What looked wrong? You can leave this empty.', empty: true })
}
/** again() is called when the list may have changed. watch() plays it, where that is possible. */
export function replaySheet(r, { watch, again } = {}) {
  sheet('Replay', close => [h('p', {}, h('b', {}, `Against ${r.rec.foe}, up to turn ${r.turn}`), h('br'), when(r.at)), r.note && h('p', {}, `“${r.note}”`),
    h('p', { class: 'quiet' }, 'Copy it and paste it into your chat with Claude to have the rulings checked. Saved replays are listed under Battle.'),
    h('div', { class: 'menu' }, [['Copy to send', () => { copy(toText(r)); toast('Replay copied') }], globalThis.Native?.share && ['Share…', () => globalThis.Native.share(toText(r))], watch && ['Watch', () => { close(); watch() }], again && ['Delete', () => ask('Delete this replay?', 'It can\'t be brought back.', 'Delete', () => { state.replays = state.replays.filter(x => x !== r); save(); close(); again() })]].filter(Boolean).map(([t, f]) => h('button', { onclick: f }, t)))].filter(Boolean))
}
export const replayList = (watch, again) => state.replays.length ? [h('h3', { class: 'pad' }, 'Saved replays'), h('div', { class: 'pad menu replays' }, state.replays.map(r => h('button', { onclick: () => replaySheet(r, { watch: () => watch(r), again }) }, h('span', {}, `Against ${r.rec.foe}, turn ${r.turn}`), h('small', {}, when(r.at)))))] : []
