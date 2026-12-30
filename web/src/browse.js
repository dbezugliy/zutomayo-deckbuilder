// The card grid with search and filters. The gallery and the deck editor both use it.
import { cards, state, save } from './store.js'
import { find, none, active, SORTS } from './filter.js'
import { SETS, RARITIES, ATTRS, KINDS, code } from './rules.js'
import { h, icon, iconButton, sheet, button, seg, attr, stepper } from './ui.js'
import { thumb } from './foil.js'
import { view } from './viewer.js'

export function tile(c, { list, foot, badge, onadd } = {}) {
  const img = h('img', { src: thumb(c.id), alt: c.name, loading: 'lazy', decoding: 'async', width: 400, height: 559 })
  const el = h('div', { class: 'tile' }, h('button', { class: 'pic', 'aria-label': `${c.name}, ${c.rarity}, ${code(c)}`, onclick: () => view(c, list?.() || [c], onadd) }, img, badge?.(c)), foot?.(c)); el.card = c; return el
}
export function filterSheet(f, done, from = cards) {
  const songs = [...new Set(cards.filter(c => c.song).map(c => c.song))].sort((a, b) => a.localeCompare(b))
  sheet('Filters', close => {
    const count = h('span'), draw = () => { const n = find(from, f).length; count.textContent = `Show ${n} ${n === 1 ? 'card' : 'cards'}` }
    const group = (title, key, options, label = v => v) => h('fieldset', {}, h('legend', {}, title), h('div', { class: 'chips' }, options.map(v => {
      const b = h('button', { class: 'chip', 'aria-pressed': String(f[key].includes(v)), onclick: () => { f[key] = f[key].includes(v) ? f[key].filter(x => x !== v) : [...f[key], v]; b.setAttribute('aria-pressed', String(f[key].includes(v))); draw() } }, label(v)); return b })))
    const song = h('select', { 'aria-label': 'Song', onchange: () => { f.song = song.value; draw() } }, h('option', { value: '' }, 'Any song'), songs.map(s => h('option', { value: s }, s))); song.value = f.song
    const upd = h('button', { class: 'chip', 'aria-pressed': String(f.updated), onclick: () => { f.updated = !f.updated; upd.setAttribute('aria-pressed', String(f.updated)); draw() } }, 'Changed since printing')
    draw()
    return [h('div', { class: 'scroll' },
      !from[0]?.promo && group('Set', 'set', SETS.map(s => s.n), n => `${n} · ${SETS[n - 1].name}`), group('Rarity', 'rarity', RARITIES, r => r === 'SE' ? 'SE, secret' : r), group('Attribute', 'attr', ATTRS, a => [attr(a, 18), a]), group('Type', 'kind', KINDS),
      group('Power Cost', 'cost', [0, 1, 2, 3, 4, 5, 6, 7, 8]), group('Clock', 'clock', [0, 1, 2, 3, 4, 5, 6]), group('Send to Power', 'power', [0, 1, 2], n => n ? '✦'.repeat(n) : 'None'),
      h('fieldset', {}, h('legend', {}, 'Effect'), seg([['', 'Any'], ['yes', 'Has effect'], ['no', 'No effect']], f.fx, v => { f.fx = v; draw() }, 'Effect')),
      h('fieldset', {}, h('legend', {}, 'Song'), song), h('fieldset', {}, h('legend', {}, 'Errata'), h('div', { class: 'chips' }, upd))),
      h('div', { class: 'row end' }, button('Clear', () => { const q = f.q, sort = f.sort, desc = f.desc; Object.assign(f, none(), { q, sort, desc }); close(); done() }), button(count, () => { close(); done() }, 'main'))]
  })
}
/** pool() gives the cards to look through; options go to each tile. */
export function browser({ pool = () => cards, empty, ...options }) {
  const f = none(); let shown = [], timer
  const grid = h('div', { class: 'grid' }), note = h('p', { class: 'count' })
  const q = h('input', { type: 'search', placeholder: 'Name, effect, song, 4-061', 'aria-label': 'Search cards', enterkeyhint: 'search', oninput: () => { clearTimeout(timer); timer = setTimeout(() => { f.q = q.value; draw() }, 120) }, onkeydown: e => e.key === 'Enter' && q.blur() })
  const dot = h('i'), fb = h('button', { class: 'ib', 'aria-label': 'Filters', onclick: () => filterSheet(f, draw, pool()) }, icon('filter'), dot)
  const sb = iconButton('sort', 'Sort', () => sheet('Sort by', close => [h('div', { class: 'chips' }, Object.entries(SORTS).map(([k, [t]]) => h('button', { class: 'chip', 'aria-pressed': String(f.sort === k), onclick: () => { f.sort = k; close(); draw() } }, t))), seg([[false, 'Low to high'], [true, 'High to low']], f.desc, v => { f.desc = v; draw() }, 'Order')]))
  const tiles = new Map()
  function draw() {
    shown = find(pool(), f); const n = active(f); dot.textContent = n || ''; fb.classList.toggle('on', !!n)
    note.textContent = shown.length === 1 ? '1 card' : `${shown.length} cards`
    // Tiles are kept, so pictures do not flicker while typing.
    const els = shown.map(c => { if (!tiles.has(c.id)) tiles.set(c.id, tile(c, { list: () => shown, ...options })); const t = tiles.get(c.id); t.querySelector('.stepper')?.draw(); return t })
    grid.replaceChildren(...(els.length ? els : [h('div', { class: 'empty' }, ...[empty && !pool().length ? empty() : [h('p', {}, 'No cards match.'), button('Clear search and filters', () => { q.value = ''; Object.assign(f, none()); draw() })]].flat())]))
  }
  const el = h('div', { class: 'browse' }, h('div', { class: 'tools' }, h('label', { class: 'search' }, icon('search', 20), q), sb, fb), note, grid)
  el.draw = draw; el.tiles = tiles; draw(); return el
}
/** How many of this card the person has. */
export const own = c => stepper(() => state.owned[c.id] || 0, by => {
  const n = (state.owned[c.id] || 0) + by; if (n < 0) return false
  if (n) state.owned[c.id] = n; else delete state.owned[c.id]
  save(); dispatchEvent(new Event('owned')); return true
}, undefined, c.name)
