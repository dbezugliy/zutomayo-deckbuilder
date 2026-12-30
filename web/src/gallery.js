import { cards, byId, state, save, copy } from './store.js'
import { h, icon, seg, iconButton, sheet, button, askText, toast } from './ui.js'
import { browser, own } from './browse.js'
import { toText, fromText, total, code } from './rules.js'
import { byName } from './filter.js'
import { thumb } from './foil.js'

/** Type part of a name, see the matches, tap plus. */
export function quickAdd(done) {
  sheet('Add to my cards', () => {
    const rows = h('div', { class: 'rows scroll' }), q = h('input', { type: 'search', placeholder: 'Card name, like moonlight', 'aria-label': 'Card name' })
    const draw = () => {
      const t = q.value.trim(), hits = t ? byName(cards, t).slice(0, 30) : []
      rows.replaceChildren(...(hits.length ? hits.map(c => h('div', { class: 'pick-row' }, h('img', { src: thumb(c.id), alt: '' }), h('div', {}, h('b', {}, c.name), h('span', {}, `${c.rarity}, ${code(c)}, ${c.attr} ${c.kind}`)), own(c))) : [h('p', { class: 'quiet' }, t ? 'No card has that name.' : 'Several cards can share a name, so check the picture and number.')]))
    }
    q.oninput = draw; draw(); setTimeout(() => q.focus(), 60); return [q, rows]
  }, done)
}
export function gallery(settings) {
  let mine = false
  const el = h('section', { class: 'tab gallery' })
  const badge = c => { const n = h('span', { class: 'own' }); n.draw = () => { const v = state.owned[c.id]; n.textContent = v ? `×${v}` : ''; n.hidden = !v }; n.draw(); return n }
  const grid = browser({
    pool: () => mine ? cards.filter(c => state.owned[c.id]) : cards, badge, foot: own,
    empty: () => [h('h2', {}, 'No cards here yet'), h('p', {}, 'Add the cards you own, and decks can be built from just those.'), button('Add cards', () => quickAdd(draw), 'main')],
  })
  const line = h('div', { class: 'mine-line' }), sum = h('p')
  line.append(sum, h('div', { class: 'row' }, button([icon('plus', 18), 'Add cards'], () => quickAdd(draw), 'main small'), button('As a list', () => list(), 'small')))
  const say = () => { const kinds = Object.keys(state.owned).length; sum.textContent = `${total(state.owned)} cards, ${kinds} of ${cards.length} different. Use − to remove one.` }
  function draw() { el.classList.toggle('marking', mine); line.hidden = !mine; say(); grid.draw(); grid.tiles.forEach(t => t.querySelector('.own').draw()) }
  el.addEventListener('click', () => { if (mine) { say(); grid.tiles.forEach(t => t.querySelector('.own').draw()) } })
  function list() {
    sheet('My cards as a list', close => [h('p', {}, 'Copy your cards as text to keep a backup, or paste a list to set them. Each line is a card number and a count, like 4-061 x2.'),
      h('div', { class: 'row end' }, button('Paste a list', () => { close(); askText('Paste your cards', '', 'Use this list', text => { const got = fromText(text, byId); if (!Object.keys(got).length) { toast('No card numbers found'); return false } state.owned = got; save(); draw(); toast(`${total(got)} cards set`) }, { many: true, hint: '1-001 x2\n4-061' }) }), button('Copy list', () => { copy(toText(state.owned, byId)); close(); toast('Copied') }, 'main'))])
  }
  addEventListener('counts', () => { say(); if (mine) draw(); else grid.tiles.forEach(t => { t.querySelector('.own').draw(); t.querySelector('.stepper').draw() }) })
  el.append(h('header', { class: 'bar' }, h('h1', {}, 'Gallery'), iconButton('gear', 'Settings', settings)), h('div', { class: 'pad' }, seg([[false, 'All cards'], [true, 'My cards']], mine, v => { mine = v; draw(); el.scrollTop = 0 }, 'Which cards')), line, grid)
  draw(); return el
}
