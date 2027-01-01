// What is in a deck, in numbers.
import { h } from './ui.js'
import { byId } from './store.js'

const RANK = ['N', 'R', 'SR', 'UR', 'SE']
/** The cards of a deck, the most beautiful first; the cover card always leads. */
export const best = d => Object.keys(d.cards).sort((a, b) => (b === d.cover) - (a === d.cover) || RANK.indexOf(byId[b].rarity) - RANK.indexOf(byId[a].rarity))
/** The table printed on the official deck case, with what is in a deck. */
export function deckTable(d) {
  const each = Object.entries(d.cards).map(([id, n]) => [byId[id], n]), sum = f => each.reduce((a, [c, n]) => a + (f(c) ? n : 0), 0), attr = a => sum(c => c.attr === a)
  const cells = [[h('u', {}, 'NIGHT')], ['Character', sum(c => c.kind === 'Character')], ['Flame', attr('Flame')], ['Darkness', attr('Darkness')], [h('u', {}, 'DAY')], ['Enchant', sum(c => c.kind !== 'Character')], ['Electric', attr('Electric')], ['Wind', attr('Wind')]]
  return h('div', { class: 'deck-table' }, cells.map(([t, n]) => h('i', {}, t, n === undefined ? '' : h('b', {}, n))))
}
/** What decides battles: how hard the Characters hit at night and by day, what the cards cost, how much Power the deck makes, and how far the clock turns. */
export function numbersOf(d) {
  const each = Object.entries(d.cards).map(([id, n]) => [byId[id], n]), chars = each.filter(([c]) => c.kind === 'Character'), sum = (l, f) => l.reduce((a, [c, n]) => a + f(c) * n, 0), of = l => sum(l, () => 1) || 1
  return { night: Math.round(sum(chars, c => c.night) / of(chars)), day: Math.round(sum(chars, c => c.day) / of(chars)), cost: sum(each, c => c.cost) / of(each), free: sum(each, c => c.cost ? 0 : 1), power: sum(each, c => c.power), clock: sum(each, c => c.clock) / of(each) }
}
export function deckStats(d) {
  const n = numbersOf(d), row = (name, value, cls = '') => h('div', { class: cls }, h('dt', {}, name), h('dd', {}, value))
  return h('dl', { class: 'deck-stats' }, row(h('span', { class: 'mark night', role: 'img', 'aria-label': 'Average Attack at night' }), n.night, 'big'), row(h('span', { class: 'mark day', role: 'img', 'aria-label': 'Average Attack by day' }), n.day, 'big'), row('Power made', `${n.power} ✦`), row('Average cost', `${n.cost.toFixed(1)} ✦`), row('Cost nothing', n.free), row('Clock per card', n.clock.toFixed(1)))
}
