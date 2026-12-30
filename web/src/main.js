import '@fontsource-variable/archivo/wdth.css'
import './style.css'
import { h, icon, closeAll, sheet, seg, theme, setTheme, button, askText, toast } from './ui.js'
import { state, save, copy, restore } from './store.js'
import { gallery } from './gallery.js'
import { decks } from './decks.js'
import { packs } from './packs.js'
import { lobby } from './battle/lobby.js'

const app = document.getElementById('app')
const settings = () => sheet('Settings', close => [
  h('fieldset', {}, h('legend', {}, 'Theme'), seg([['dark', 'Dark'], ['light', 'Light'], ['auto', 'By time of day']], state.theme, setTheme, 'Theme')),
  h('fieldset', {}, h('legend', {}, 'Sounds'), seg([[true, 'On'], [false, 'Off']], state.sound, v => { state.sound = v; save() }, 'Sounds')),
  h('fieldset', {}, h('legend', {}, 'Backup'), h('p', { class: 'quiet' }, 'Your decks, owned cards and pulls as text.'), h('div', { class: 'row' }, button('Copy backup', () => { copy(JSON.stringify(state)); toast('Backup copied') }), button('Restore', () => { close(); askText('Paste your backup', '', 'Replace everything', t => { try { restore(t) } catch { toast('That is not a backup'); return false } location.reload() }, { many: true }) }))),
  h('p', { class: 'quiet small' }, 'A fan-made app. Cards and art © ZUTOMAYO. English names are the ones printed on the cards; English effects are an unofficial translation of the current official text.'),
])
const screens = [['decks', 'Decks', decks], ['cards', 'Gallery', gallery], ['battle', 'Battle', lobby], ['packs', 'Packs', packs]].map(([id, label, make]) => ({ id, label, make }))
const main = h('main'), nav = h('nav')
function go(s) {
  closeAll(); s.el ??= s.make(settings); s.el.draw?.(); main.replaceChildren(s.el); s.el.scrollTop = s.top || 0; s.el.onscroll = () => s.top = s.el.scrollTop
  nav.replaceChildren(...screens.map(x => h('button', { 'aria-current': x === s ? 'page' : undefined, onclick: () => go(x) }, icon(x.id), x.label)))
}
globalThis.setInsets = (t, b) => { document.documentElement.style.setProperty('--top', t + 'px'); document.documentElement.style.setProperty('--bottom', b + 'px') }
if (globalThis.Native) setInsets(Native.top(), Native.bottom())
addEventListener('keydown', e => { if (e.key === 'Escape') goBack() })
theme(); setInterval(theme, 60000); app.append(main, nav); go(screens[0])
