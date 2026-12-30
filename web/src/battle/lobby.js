import { cards, byId, state, save, newDeck } from '../store.js'
import { h, icon, iconButton, button, seg, toast } from '../ui.js'
import { check, total } from '../rules.js'
import { dial } from '../decks.js'
import { thumb } from '../foil.js'
import { buildDeck, THEMES } from './ai.js'
import { useCards } from './engine.js'
import { arena } from './arena.js'
useCards(cards)

const list = d => Object.entries(d.cards).flatMap(([id, n]) => Array(n).fill(id))
export const cpuDeck = level => { const t = level === 2 ? ['STUDY ME', 'TAIDADA', 'Darkness', 'Neko Reset', 'Mix', 'Wind'] : THEMES; const theme = t[Math.floor(Math.random() * t.length)]; return { theme, ids: buildDeck(cards, theme) } }

export function lobby(settings) {
  const el = h('section', { class: 'tab lobby' }); let chosen = null
  const start = d => { const cpu = cpuDeck(state.level); arena({ mine: { id: d.id, name: d.name, ids: list(d) }, cpu, level: state.level, g: null }, draw) }
  function make() {
    const have = id => state.owned[id] || 0, enough = total(Object.fromEntries(Object.entries(state.owned).map(([k, n]) => [k, Math.min(2, n)]))) >= 20
    const pool = enough ? cards.filter(c => have(c.id)) : cards, count = a => pool.filter(c => c.attr === a).length
    const theme = enough ? ['Darkness', 'Flame', 'Electric', 'Wind'].sort((a, b) => count(b) - count(a))[Math.floor(Math.random() * 2)] : THEMES[Math.floor(Math.random() * THEMES.length)]
    const ids = buildDeck(pool, theme, Math.random, enough ? have : undefined), d = newDeck(`Quick ${theme}`, enough ? 'mine' : 'all')
    for (const id of ids) d.cards[id] = (d.cards[id] || 0) + 1; save(); chosen = d.id; draw(); toast(enough ? 'Made from cards you own' : 'Made from all cards')
  }
  function draw() {
    const ready = state.decks.filter(d => check({ ...d, pool: 'all' }, byId, state.owned).legal); if (!ready.some(d => d.id === chosen)) chosen = ready[0]?.id
    const r = state.record, m = state.match, pickDeck = ready.find(d => d.id === chosen)
    el.replaceChildren(...[h('header', { class: 'bar' }, h('h1', {}, 'Battle'), iconButton('gear', 'Settings', settings)),
      m && h('div', { class: 'resume pad' }, h('div', {}, h('b', {}, 'Match in progress'), h('p', {}, `${m.mine.name}, turn ${m.g.turn + 1}. You ${m.g.p[0].hp} HP, CPU ${m.g.p[1].hp} HP.`)), button('Continue', () => arena(state.match, draw), 'main')),
      h('h3', { class: 'pad' }, 'Your deck'),
      ready.length ? h('div', { class: 'deck-list', role: 'radiogroup', 'aria-label': 'Your deck' }, ready.map(d => { const top = Object.keys(d.cards).sort((a, b) => 'N R SR UR SE'.split(' ').indexOf(byId[b].rarity) - 'N R SR UR SE'.split(' ').indexOf(byId[a].rarity))[0]; return h('button', { class: 'deck' + (d.id === chosen ? ' on' : ''), role: 'radio', 'aria-checked': String(d.id === chosen), onclick: () => { chosen = d.id; draw() } }, h('span', { class: 'cover', style: `background-image:url(${thumb(d.cover || top)})` }), h('span', { class: 'words' }, h('b', {}, d.name), h('span', {}, d.id === chosen ? 'Selected' : 'Tap to use')), dial(20, 48)) }))
        : h('div', { class: 'empty first' }, h('p', {}, state.decks.length ? 'None of your decks has 20 cards yet.' : 'You need a 20-card deck to battle.')),
      h('div', { class: 'row pad' }, button([icon('plus', 18), 'Make me a quick deck'], make, 'small')),
      h('h3', { class: 'pad' }, 'Opponent'), h('div', { class: 'pad' }, seg([[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], state.level, v => { state.level = v; save() }, 'Difficulty'), h('p', { class: 'quiet' }, 'The CPU brings a deck you have not seen. It does not know yours either.')),
      h('div', { class: 'pad' }, h('button', { class: 'btn main big', disabled: !pickDeck, onclick: () => start(pickDeck) }, 'Start battle')),
      r.won + r.lost + r.drawn > 0 && h('p', { class: 'quiet pad' }, `${r.won} won, ${r.lost} lost${r.drawn ? `, ${r.drawn} drawn` : ''}`)].filter(Boolean))
  }
  el.draw = draw; draw(); return el
}
