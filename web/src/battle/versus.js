// The slash before a match: the day side and the night side cut across the screen and meet, stay shut while the match is
// being made, and slide apart onto the table.
import { h, layer, button, toast } from '../ui.js'
import { buzz, copy } from '../store.js'
import { still } from '../foil.js'
import { sfx } from '../sound.js'

/** The shield of the official championship, without its words. */
export const crest = () => { const n = document.createElement('div'); n.className = 'crest'; n.innerHTML = '<svg viewBox="0 0 330 410" fill="none" aria-hidden="true"><path d="M4 4H326V214C326 322 214 372 165 404C116 372 4 322 4 214Z" fill="#1b1720"/><path d="M12 12H318V212C318 312 212 362 165 393C118 362 12 312 12 212Z" stroke="#fff" stroke-width="5"/><path d="M30 292L318 12M28 292H302" stroke="#fff" stroke-width="4"/></svg>'; return n }
const pause = ms => new Promise(r => setTimeout(r, still() ? 0 : ms))

/**
 * me and foe are the names, sub is a line under the rival's. gone() is called when it was called off (or is over).
 * shut resolves when the two halves have met; open() slides them apart and takes everything away.
 */
export function versus({ me, foe, sub }, gone) {
  const side = (cls, label, name, girl, more) => { const b = h('b', {}, name); return { b, el: h('div', { class: 'vs-half ' + cls }, h('img', { src: `battle/${girl}.webp`, alt: '', draggable: false }), h('div', { class: 'vs-who' }, h('i', {}, label), b, more)) } }
  const note = h('p', { role: 'status' }, sub), you = side('mine', 'YOU', me, 'luna'), them = side('theirs', 'RIVAL', foe, 'sun', note), vs = h('div', { class: 'vs' }, 'VS'), code = h('div', { class: 'vs-code' }), acts = h('div', { class: 'vs-acts' })
  const el = h('div', { class: 'versus' + (foe ? '' : ' alone') }, them.el, you.el, h('div', { class: 'vs-cut' }), vs, code, acts); let over = false
  const close = layer(el, 'versus-layer dark', () => { if (!over) { over = true; gone?.() } }); if (!foe) acts.append(button('Cancel', () => close()))
  sfx.slide(); const shut = pause(330).then(() => { if (over) return; sfx.hit(70); buzz(35); el.classList.add('met') }).then(() => pause(260))
  return {
    shut, say: t => { note.textContent = t },
    code(text) { code.replaceChildren(h('p', {}, 'Send your friend this code'), h('strong', { 'aria-label': `Code ${[...text.replace(' ', '')].join(' ')}` }, text)); acts.append(button('Copy code', () => { copy(text); toast('Code copied') }, 'main')) },
    met(name) { them.b.textContent = name; note.textContent = ''; code.replaceChildren(); acts.replaceChildren(); el.classList.remove('alone'); sfx.good(); buzz(20) },
    async open() { if (over) return; over = true; el.classList.add('part'); sfx.rip(); buzz(20); await pause(480); el.parentNode?.remove(); close() },
  }
}
