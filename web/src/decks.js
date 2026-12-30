import { cards, byId, state, save, newDeck, copy, buzz } from './store.js'
import { h, icon, iconButton, button, sheet, ask, askText, layer, seg, toast, stepper, attr, attrColor, stars } from './ui.js'
import { browser, tile } from './browse.js'
import { DECK_SIZE, ATTRS, KINDS, addCard, check, limit, total, toText, fromText } from './rules.js'
import { thumb } from './foil.js'
import { view } from './viewer.js'
import { buildDeck, STYLES, SONGS } from './battle/ai.js'

const coverOf = d => byId[d.cover] && d.cards[d.cover] ? d.cover : Object.keys(d.cards).sort((a, b) => ['N', 'R', 'SR', 'UR', 'SE'].indexOf(byId[b].rarity) - ['N', 'R', 'SR', 'UR', 'SE'].indexOf(byId[a].rarity))[0]
/** Twenty marks around a dial, one for each card in the deck. */
export function dial(n, size = 64) {
  const marks = Array.from({ length: DECK_SIZE }, (_, i) => { const a = i / DECK_SIZE * Math.PI * 2 - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return h('path', { d: `M${32 + c * 23} ${32 + s * 23}L${32 + c * 30} ${32 + s * 30}`, class: i < n ? 'on' : '' }) })
  return h('div', { class: 'dial', role: 'img', 'aria-label': `${n} of ${DECK_SIZE} cards`, style: `width:${size}px;height:${size}px` }, h('svg', { viewBox: '0 0 64 64' }, marks), h('b', {}, n))
}
export function decks(settings) {
  const el = h('section', { class: 'tab decks' })
  function draw() {
    const list = state.decks.map(d => {
      const c = check(d, byId, state.owned), cover = coverOf(d)
      return h('button', { class: 'deck', onclick: () => edit(d, draw) }, h('span', { class: 'cover', style: cover ? `background-image:url(${thumb(cover)})` : '' }),
        h('span', { class: 'words' }, h('b', {}, d.name), h('span', {}, d.pool === 'mine' ? 'From my cards' : 'From all cards'), h('span', { class: c.legal ? 'ok' : 'todo' }, c.legal ? 'Ready to play' : c.errors[0])), dial(c.n, 56))
    })
    el.replaceChildren(h('div', { class: 'logo', role: 'img', 'aria-label': 'ZUTOMAYO CARD' }), h('header', { class: 'bar' }, h('h1', {}, 'Decks'), iconButton('gear', 'Settings', settings)),
      list.length ? h('div', { class: 'deck-list' }, list) : h('div', { class: 'empty first' }, h('h2', {}, 'Build your first deck'), h('p', {}, '20 cards, with at most 2 of the same card.')),
      h('div', { class: 'row pad' }, button([icon('plus', 20), 'New deck'], () => create(draw), 'main'), button('Auto-build', () => autoBuild(d => { draw(); edit(d, draw) })), button('Paste a deck', () => askText('Paste a deck', '', 'Make this deck', text => {
        const got = fromText(text, byId); if (!Object.keys(got).length) { toast('No card numbers found'); return false }
        const d = newDeck('Pasted deck', 'all'); d.cards = Object.fromEntries(Object.entries(got).map(([id, n]) => [id, Math.min(2, n)])); save(); draw(); edit(d, draw)
      }, { many: true, hint: '4-061 x2\n1-001 x2' }))))
  }
  draw(); el.draw = draw; return el
}
/** Choose what kind of deck, look at what comes out, keep it or try again. done(deck) runs when it is saved. */
export function autoBuild(done) {
  const have = id => state.owned[id] || 0, mineCount = cards.reduce((a, c) => a + Math.min(2, have(c.id)), 0)
  const want = { pool: mineCount >= DECK_SIZE ? 'mine' : 'all', attrs: [], style: '', song: '' }; let ids = []
  sheet('Auto-build a deck', close => {
    const out = h('div', { class: 'auto-out' }), tip = h('p', { class: 'quiet small' }), about = h('p', { class: 'quiet small' })
    const make = () => {
      const mine = want.pool === 'mine', pool = mine ? cards.filter(c => have(c.id)) : cards; ids = buildDeck(pool, { attrs: want.attrs, style: want.style, song: want.song }, Math.random, mine ? have : undefined)
      const list = ids.map(id => byId[id]).sort((a, b) => a.cost - b.cost || a.set - b.set || a.no - b.no), home = want.attrs.length ? list.filter(c => want.attrs.includes(c.attr)).length : 0, songs = want.song ? list.filter(c => c.song === want.song).length : 0
      tip.textContent = mine ? `Uses only the ${mineCount} playable cards you own.` : `Uses all ${cards.length} cards.`; about.textContent = STYLES[want.style][1] + '.'
      const facts = [`${list.filter(c => c.kind === 'Character').length} Characters`, home && `${home} ${want.attrs.join(' and ')}`, songs && `${songs} (${want.song})`, `${list.filter(c => !c.cost).length} with cost 0`].filter(Boolean).join(', ')
      out.replaceChildren(h('p', {}, ids.length < DECK_SIZE ? `Only ${ids.length} cards fit. Add more cards to My cards, or use all cards.` : facts), h('div', { class: 'auto-grid' }, list.map(c => h('button', { class: 'pic', 'aria-label': c.name, onclick: () => view(c, list) }, h('img', { src: thumb(c.id), alt: '' })))))
      keep.disabled = ids.length < DECK_SIZE
    }
    const chips = (title, options, on, act) => { const box = h('div', { class: 'chips' }), draw = () => box.replaceChildren(...options.map(([v, l]) => h('button', { class: 'chip', 'aria-pressed': String(on(v)), onclick: () => { act(v); draw(); make() } }, l))); draw(); return h('fieldset', {}, h('legend', {}, title), box) }
    const keep = button('Save deck', () => {
      const label = [want.song || want.attrs.join(' + '), STYLES[want.style][0]].filter((x, i) => x && (i === 0 || want.style || !(want.song || want.attrs.length))).join(' '), d = newDeck(`${label} deck`, want.pool); for (const id of ids) d.cards[id] = (d.cards[id] || 0) + 1; save(); close(); done(d)
    }, 'main')
    make()
    return [h('div', { class: 'scroll' }, h('fieldset', {}, h('legend', {}, 'Cards to use'), seg([['mine', 'Only my cards'], ['all', 'All cards']], want.pool, v => { want.pool = v; make() }, 'Cards to use'), tip),
      chips('Element', [['', 'Any'], ...ATTRS.map(a => [a, [attr(a, 18), a]])], v => v ? want.attrs.includes(v) : !want.attrs.length, v => { want.attrs = !v ? [] : want.attrs.includes(v) ? want.attrs.filter(x => x !== v) : [...want.attrs, v].slice(-2) }),
      chips('Style', Object.entries(STYLES).map(([k, [l]]) => [k, l]), v => want.style === v, v => { want.style = v }), about,
      chips('Song', [['', 'Any'], ...SONGS.map(x => [x, x])], v => want.song === v, v => { want.song = v }), out), h('div', { class: 'row end' }, button('Shuffle again', () => { buzz(8); make() }), keep)]
  })
}
function create(done) {
  sheet('New deck', close => {
    const name = h('input', { value: `Deck ${state.decks.length + 1}`, 'aria-label': 'Deck name', maxlength: 40 }); let pool = 'all'
    const have = Object.keys(state.owned).length, tip = h('p', { class: 'quiet' })
    const say = () => tip.textContent = pool === 'all' ? `Choose from all ${cards.length} cards.` : have ? `Choose only from the ${have} different cards you own.` : 'You have not marked any cards yet. Do that in Gallery, My cards.'
    say(); const go = () => { const d = newDeck(name.value.trim() || 'Deck', pool); close(); done(); edit(d, done, true) }
    name.onkeydown = e => e.key === 'Enter' && go()
    return [name, seg([['all', 'All cards'], ['mine', 'Only my cards']], pool, v => { pool = v; say() }, 'Cards to build from'), tip, h('div', { class: 'row end' }, button('Cancel', () => close()), button('Create', go, 'main'))]
  })
}
function edit(d, done, adding = false) {
  const changed = () => { d.edited = Date.now(); save(); head() }
  const step = c => stepper(() => d.cards[c.id] || 0, by => { const ok = addCard(d, c.id, by, state.owned); if (ok) changed(); else if (by > 0 && total(d.cards) >= DECK_SIZE) toast('The deck already has 20 cards'); return ok }, () => Math.max(d.cards[c.id] || 0, limit(d, c.id, state.owned)), c.name)
  const top = h('div', { class: 'deck-head' }), list = h('div', { class: 'in-deck' })
  const pool = browser({ pool: () => d.pool === 'mine' ? cards.filter(c => state.owned[c.id] || d.cards[c.id]) : cards, foot: step, onadd: step, badge: c => d.pool === 'mine' && h('span', { class: 'own' }, `own ${state.owned[c.id] || 0}`),
    empty: () => [h('h2', {}, 'No cards marked yet'), h('p', {}, 'Mark the cards you own in Gallery, My cards. Or build this deck from all cards.'), button('Use all cards', () => setPool('all'), 'main')] })
  const name = h('button', { class: 'name', 'aria-label': 'Rename deck', onclick: () => askText('Rename deck', d.name, 'Save', v => { d.name = v; changed() }) })
  function setPool(p) { d.pool = p; changed(); pool.tiles.clear(); show(adding) }
  function head() {
    const c = check(d, byId, state.owned); name.textContent = d.name
    top.replaceChildren(dial(c.n, 72), h('div', {}, h('p', { class: c.legal ? 'ok' : 'todo' }, c.legal ? 'Ready to play' : c.errors.join('. ')), h('p', { class: 'quiet' }, `${c.chars} Characters, ${c.n - c.chars} Enchants`), c.tips.map(t => h('p', { class: 'tip' }, t))))
  }
  function deckList() {
    const all = Object.keys(d.cards).map(id => byId[id]).sort((a, b) => a.cost - b.cost || a.set - b.set || a.no - b.no)
    list.replaceChildren(...(all.length ? [...KINDS.map(k => { const g = all.filter(c => c.kind === k); return g.length && h('section', {}, h('h3', {}, `${k === 'Character' ? 'Characters' : k + 's'} · ${g.reduce((a, c) => a + d.cards[c.id], 0)}`), h('div', { class: 'grid' }, g.map(c => tile(c, { list: () => all, foot: step, onadd: step })))) }).filter(Boolean), numbers(d)] : [h('div', { class: 'empty' }, h('p', {}, 'No cards yet.'), button('Add cards', () => { show(true) }, 'main'))]))
  }
  const tabs = h('div', { class: 'pad' })
  function show(add) { adding = add; tabs.replaceChildren(seg([[false, 'Deck'], [true, 'Add cards']], add, show, 'View')); list.hidden = add; pool.hidden = !add; add ? pool.draw() : deckList(); body.scrollTop = 0 }
  const menu = () => sheet(d.name, close => h('div', { class: 'menu' },
    h('p', {}, 'Build from'), seg([['all', 'All cards'], ['mine', 'Only my cards']], d.pool, v => { setPool(v) }, 'Build from'),
    [['Choose cover card', () => { close(); cover() }], ['Copy as text', () => { copy(`${d.name}\n${toText(d.cards, byId)}`); close(); toast('Copied') }], ['Duplicate', () => { const n = newDeck(d.name + ' copy', d.pool); n.cards = { ...d.cards }; n.cover = d.cover; save(); close(); toast('Duplicated') }],
      ['Delete deck', () => { close(); ask('Delete this deck?', `“${d.name}” will be gone for good.`, 'Delete', () => { state.decks.splice(state.decks.indexOf(d), 1); save(); leave() }) }]].map(([t, f]) => h('button', { onclick: f }, t))))
  const cover = () => { const ids = Object.keys(d.cards); if (!ids.length) return toast('Add cards first'); sheet('Cover card', close => h('div', { class: 'grid scroll' }, ids.map(id => h('button', { class: 'pic', 'aria-label': byId[id].name, onclick: () => { d.cover = id; changed(); close() } }, h('img', { src: thumb(id), alt: '' }))))) }
  const body = h('div', { class: 'editor' }, h('header', { class: 'bar' }, iconButton('back', 'Back to decks', () => leave()), name, iconButton('more', 'Deck options', menu)), top, tabs, list, pool)
  const counts = () => { head(); if (!adding) deckList(); else pool.tiles.forEach(t => t.querySelector('.stepper')?.draw()) }
  addEventListener('counts', counts)
  const leave = layer(body, 'full', () => { removeEventListener('counts', counts); done() })
  head(); show(adding)
}
function numbers(d) {
  const each = Object.entries(d.cards).map(([id, n]) => [byId[id], n]), sum = f => each.reduce((a, [c, n]) => a + f(c) * n, 0)
  const chars = each.filter(([c]) => c.kind === 'Character'), cn = chars.reduce((a, [, n]) => a + n, 0) || 1, avg = k => Math.round(chars.reduce((a, [c, n]) => a + c[k] * n, 0) / cn)
  const costs = Array.from({ length: 9 }, (_, i) => sum(c => c.cost === i ? 1 : 0)), most = Math.max(1, ...costs), n = total(d.cards)
  return h('section', { class: 'numbers' }, h('h3', {}, 'Balance'),
    h('div', { class: 'attrs' }, ATTRS.map(a => [a, sum(c => c.attr === a ? 1 : 0)]).filter(x => x[1]).map(([a, x]) => h('span', { style: `flex:${x};--c:${attrColor(a)}` }, attr(a, 18), x))),
    h('dl', { class: 'stats' }, [['Avg Night', avg('night'), 'night'], ['Avg Day', avg('day'), 'day'], ['Avg clock', (sum(c => c.clock) / n).toFixed(1), ''], ['Send to Power', sum(c => c.power), '']].map(([a, b, c]) => h('div', { class: 'stat ' + c }, h('dt', {}, a), h('dd', {}, b)))),
    h('p', { class: 'quiet' }, 'Cards by Power Cost'), h('div', { class: 'curve' }, costs.map((x, i) => h('div', {}, h('b', {}, x || ''), h('i', { style: `height:${x / most * 56}px` }), h('span', {}, i)))))
}
