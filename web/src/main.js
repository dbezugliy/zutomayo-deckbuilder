import '@fontsource-variable/archivo/wdth.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource/uncial-antiqua/latin-400.css'
import '@fontsource/permanent-marker/latin-400.css'
import './style.css'
import { h, icon, closeAll, sheet, seg, theme, setTheme, setColour, button, askText, toast } from './ui.js'
import { state, save, copy, restore, COLOURS } from './store.js'
import { gallery } from './gallery.js'
import { decks } from './decks.js'
import { packs } from './packs.js'
import { rules } from './rulebook.js'
import { lobby } from './battle/lobby.js'

const app = document.getElementById('app')
function swatches() { const el = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, COLOURS.map(([id, label, hex]) => h('button', { 'aria-label': label, 'aria-pressed': String(state.colour === id), style: `--c:${hex}`, onclick: () => { setColour(id); [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(COLOURS[i][0] === id))) } }))); return el }
const settings = () => sheet('Settings', close => [
  h('div', { class: 'scroll' },
  h('fieldset', {}, h('legend', {}, 'Theme'), seg([['dark', 'Midnight'], ['light', 'Silver'], ['auto', 'By time of day']], state.theme, setTheme, 'Theme')),
  h('fieldset', {}, h('legend', {}, 'Colour'), swatches()),
  h('fieldset', {}, h('legend', {}, 'Tilt the phone to move cards'), seg([[true, 'On'], [false, 'Off']], state.tilt, v => { state.tilt = v; save() }, 'Tilt the phone to move cards'), h('p', { class: 'quiet small' }, 'Uses the gyroscope. When it is off, you can still turn cards with your finger.')),
  h('fieldset', {}, h('legend', {}, 'Battle view'), seg([['orbit', 'Orbits'], ['stars', 'Stars'], ['paper', 'Paper'], ['2d', 'Flat'], ['3d', '3D'], ['live', 'Live']], state.view, v => { state.view = v; save() }, 'Battle view')),
  h('fieldset', {}, h('legend', {}, 'Battle speed'), seg([['slow', '0.5×'], ['auto', '1×'], ['fast', '2×'], ['step', 'Step']], state.pace, v => { state.pace = v; save() }, 'Battle speed'), h('p', { class: 'quiet small' }, 'Step waits for you to tap Next before each part of a turn, so you can read every card.')),
  h('fieldset', {}, h('legend', {}, 'New Character in battle'), seg([[false, 'Official rule'], [true, 'I choose']], state.free, v => { state.free = v; save() }, 'New Character in battle'), h('p', { class: 'quiet small' }, 'Official rule: a new Character always swaps in. I choose: swap it in, or send it to your Power Charger or Abyss instead. The CPU can do the same.')),
  h('fieldset', {}, h('legend', {}, 'Sounds'), seg([[true, 'On'], [false, 'Off']], state.sound, v => { state.sound = v; save() }, 'Sounds')),
  h('fieldset', {}, h('legend', {}, 'Backup'), h('p', { class: 'quiet' }, 'Your decks, owned cards and pulls as text.'), h('div', { class: 'row' }, button('Copy backup', () => { copy(JSON.stringify(state)); toast('Backup copied') }), button('Restore', () => { close(); askText('Paste your backup', '', 'Replace everything', t => { try { restore(t) } catch { toast('That is not a backup'); return false } location.reload() }, { many: true }) }))),
  h('p', { class: 'quiet small' }, 'A fan-made app that works offline; only a match against a friend uses the internet, with everything encrypted. Cards and art © ZUTOMAYO. English names are the ones printed on the cards; English effects are an unofficial translation of the current official text.')),
])
const screens = [['decks', 'Decks', decks], ['cards', 'Gallery', gallery], ['battle', 'Battle', lobby], ['packs', 'Packs', packs], ['book', 'Rules', rules]].map(([id, label, make]) => ({ id, label, make }))
const main = h('main'), nav = h('nav')
function go(s) {
  closeAll(); s.el ??= s.make(settings); s.el.draw?.(); main.replaceChildren(s.el); s.el.scrollTop = s.top || 0; s.el.onscroll = () => s.top = s.el.scrollTop
  nav.replaceChildren(...screens.map(x => h('button', { 'aria-current': x === s ? 'page' : undefined, onclick: () => go(x) }, icon(x.id), x.label)))
}
globalThis.setInsets = (t, b) => { document.documentElement.style.setProperty('--top', t + 'px'); document.documentElement.style.setProperty('--bottom', b + 'px') }
if (globalThis.Native) setInsets(Native.top(), Native.bottom())
addEventListener('keydown', e => { if (e.key === 'Escape') goBack() })
theme(); setInterval(theme, 60000); app.append(main, nav); go(screens[0])
