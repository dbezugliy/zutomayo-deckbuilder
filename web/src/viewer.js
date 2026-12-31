// One card up close: turn it in the light, zoom in, read what it does.
import { h, layer, sheet, iconButton, attr, stars, orbit } from './ui.js'
import { FoilCard, thumb } from './foil.js'
import { SETS, code } from './rules.js'
import { own } from './browse.js'
import { sfx } from './sound.js'
import { buzz } from './store.js'

const stat = (label, value, cls = '') => h('div', { class: 'stat ' + cls }, h('dt', {}, label), h('dd', {}, value))
export function details(c) {
  return [h('div', { class: 'title' }, attr(c.attr, 26), h('div', {}, h('h2', {}, c.name), h('p', { class: 'ja', lang: 'ja' }, c.ja))),
    h('dl', { class: 'stats' }, c.night !== null && stat(orbit('night'), c.night, 'night'), c.day !== null && stat(orbit('day'), c.day, 'day'), stat('Clock', c.clock), stat('Power Cost', c.cost > 20 ? `✦ ×${c.cost}` : stars(c.cost)), stat('Send to Power', c.power ? stars(c.power) : 'None')),
    c.effect ? h('div', { class: 'effect' }, c.effect.split('\n').map(t => h('p', {}, t)), h('p', { class: 'ja', lang: 'ja' }, c.effectJa)) : h('p', { class: 'quiet' }, 'No effect.'),
    c.promo && h('p', { class: 'quiet small' }, 'A limited card: it can\'t be used in decks or battles here.'), c.errata && h('div', { class: 'errata' }, h('h3', {}, `Changed by errata, ${c.errata.date}`), h('p', {}, h('b', {}, 'Printed: '), c.errata.printed), h('p', {}, h('b', {}, 'Now: '), c.errata.now)),
    c.note && h('div', { class: 'errata' }, h('h3', {}, 'About the text'), h('p', {}, c.note)),
    h('dl', { class: 'facts' }, [['Type', c.kind], ['Attribute', c.attr], ['Rarity', c.rarity], c.promo ? ['Series', c.series] : ['Set', `${c.set} · ${SETS[c.set - 1].name}`], c.when && ['Given out', c.when], c.place && ['Where', c.place], ['Number', code(c)], c.song && ['Song', c.song === c.songJa ? c.song : `${c.song} · ${c.songJa}`], c.artist && ['Illustrator', c.artist], c.how && ['Note', c.how]].filter(Boolean).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))]
}
/** What a card does, on a panel over whatever is showing. */
export const explain = c => sheet(c.name, () => h('div', { class: 'scroll explain' }, details(c).filter(Boolean).slice(1)))
/** extra(card) may add a stepper for the deck being edited. quick: a look during a match, where a tap closes it again. */
export function view(card, list = [card], extra, quick) {
  const foil = new FoilCard({ size: .9, onTap: () => quick ? close() : el.classList.toggle('alone'), onFlip: () => { sfx.flip(); buzz(8) } })
  const info = h('div', { class: 'info' }), wash = h('div', { class: 'wash' }), acts = h('div', { class: 'acts' }); let i = Math.max(0, list.indexOf(card))
  const where = h('span', { class: 'quiet' }), prev = iconButton('back', 'Previous card', () => go(-1)), next = iconButton('next', 'Next card', () => go(1))
  const el = h('div', { class: 'viewer' }, wash, h('div', { class: 'stage' }, foil.el, iconButton('close', 'Close', () => close(), 'x')), h('div', { class: 'flick' }, prev, where, next), info)
  const go = by => { const n = i + by; if (n < 0 || n >= list.length) return; i = n; foil.level(); foil.ry = by * .9; foil.ready = 0; draw() }
  function draw() {
    const c = list[i]; foil.show(c); wash.style.backgroundImage = `url(${thumb(c.id)})`; where.textContent = list.length > 1 ? `${i + 1} of ${list.length}` : ''; prev.disabled = !i; next.disabled = i === list.length - 1
    acts.replaceChildren(...[extra && h('label', {}, 'In this deck', extra(c)), !quick && h('label', {}, 'I own', own(c))].filter(Boolean)); info.replaceChildren(acts, ...details(c).filter(Boolean)); info.scrollTop = 0
  }
  const keys = e => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
  addEventListener('keydown', keys)
  const close = layer(el, 'full', () => { removeEventListener('keydown', keys); foil.end(); dispatchEvent(new Event('counts')) })
  draw()
}
