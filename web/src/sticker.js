// Deck stickers. Most are the official two-colour stickers from the card packs; then there are the BIG LOGO STICKERS of
// the ZUTOMAYO MART shop, cut out of its photos; and the person can have one printed from any card, with the deck's name
// on it. Each deck has one, and it can be changed.
import { h, seg, sheet, button } from './ui.js'
import { buzz, byId, cards, save } from './store.js'

/** The papers of the official stickers. */
export const PAPERS = [['violet', 'Violet', '#a884dc'], ['pink', 'Pink', '#ef86c4'], ['magenta', 'Magenta', '#ee3f86'], ['red', 'Red', '#ef4a38'], ['orange', 'Orange', '#f5923e'], ['yellow', 'Yellow', '#d6cb3c'], ['green', 'Green', '#45b97c'], ['aqua', 'Aqua', '#4cc3c0'], ['blue', 'Blue', '#48a4e4'], ['grey', 'Grey', '#aeb6ba'], ['cream', 'Cream', '#ece7d6']]
/** The stickers from the packs of sets 3, 1 and 5, as far as the shop shows them, with the colour of their paper. */
export const PACK = { '3-1': '#f4a962', '3-2': '#cbc049', '3-3': '#e7394f', '3-4': '#64ba87', '3-5': '#3cabe1', '3-6': '#a3adb2', '3-7': '#bd7eb5', '3-8': '#e63481', '3-9': '#5d59a5', '3-10': '#60c1c0', '1-1': '#ee5140', '1-2': '#55b883', '1-3': '#e77fb9', '5-1': '#e7e7e7', '5-2': '#e0c3d9', '5-3': '#edcdd0', '5-4': '#bcd9e3', '5-5': '#c7dbcf', '5-6': '#e7d9a5' }
/** The logo stickers by their number in the shop. */
export const SHOP = [2, 3, 9, 44, 36, 45, 43, 5, 6, 4, 34, 11, 10, 52, 30, 31, 25, 38, 26, 53, 54, 49, 50, 51, 32, 8, 7, 14, 15, 13, 16, 17, 18, 23, 24, 20, 19, 33, 21, 22, 48, 41, 42, 40, 27, 29, 35, 39, 12, 28, 37, 46, 47]
export const CPU = { pack: '3-1' }, FRIEND = { pack: '1-1' }
const HOME = { Darkness: 'violet', Flame: 'red', Electric: 'yellow', Wind: 'green', Chaos: 'grey' }, RANK = ['N', 'R', 'SR', 'UR', 'SE']
/** The cards of a deck, the most beautiful first; the cover card always leads. */
export const best = d => Object.keys(d.cards).sort((a, b) => (b === d.cover) - (a === d.cover) || RANK.indexOf(byId[b].rarity) - RANK.indexOf(byId[a].rarity))
/** What is on a deck's sticker: what was chosen, or else an official one, always the same for the same deck. */
export function look(d) {
  if (SHOP.includes(d.sticker?.shop)) return { shop: d.sticker.shop }
  const packs = Object.keys(PACK); if (PACK[d.sticker?.pack]) return { pack: d.sticker.pack }
  if (!d.sticker) return { pack: packs[[...d.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % packs.length] }
  return printed(d)
}
function printed(d) {
  const many = {}; for (const id in d.cards) { const a = byId[id].attr; many[a] = (many[a] || 0) + d.cards[id] }
  const main = Object.keys(many).sort((a, b) => many[b] - many[a])[0], own = d.sticker || {}
  return { art: byId[own.art] ? own.art : best(d)[0] || '', paper: PAPERS.some(p => p[0] === own.paper) ? own.paper : HOME[main] || 'violet' }
}
const print = id => `print/${id}.webp`, colour = paper => PAPERS.find(p => p[0] === paper)[2]
const wide = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1.3 : .83), 0)
const table = () => h('span', { class: 'st-table', 'aria-hidden': 'true' }, ['NIGHT', 'Character', 'Flame', 'Darkness', 'DAY', 'Enchant', 'Electric', 'Wind'].map((t, i) => h('i', {}, i % 4 ? t : h('u', {}, t))))
/** The same table with what is in a deck. */
export function deckTable(d) {
  const each = Object.entries(d.cards).map(([id, n]) => [byId[id], n]), sum = f => each.reduce((a, [c, n]) => a + (f(c) ? n : 0), 0), attr = a => sum(c => c.attr === a)
  const cells = [[h('u', {}, 'NIGHT')], ['Character', sum(c => c.kind === 'Character')], ['Flame', attr('Flame')], ['Darkness', attr('Darkness')], [h('u', {}, 'DAY')], ['Enchant', sum(c => c.kind !== 'Character')], ['Electric', attr('Electric')], ['Wind', attr('Wind')]]
  return h('div', { class: 'deck-table' }, cells.map(([t, n]) => h('i', {}, t, n === undefined ? '' : h('b', {}, n))))
}
const square = (head, src, hex) => h('span', { class: 'sticker', style: `--paper:${hex};--n:${Math.min(12.4, 77 / Math.max(1, wide(head))).toFixed(2)}` }, h('b', {}, head), h('span', { class: 'st-art' }, src && h('img', { src, alt: '', draggable: false })), table())
/** A sticker as wide as the place it is put in. */
export const sticker = (name, { pack, shop, art, paper }) => pack ? square('ZUTOMAYO', `sticker/p${pack}.webp`, PACK[pack]) : shop ? h('span', { class: 'sticker st-logo' }, h('img', { src: `sticker/${shop}.webp`, alt: '', draggable: false })) : square(name, art && print(art), colour(paper))
export const stickerFor = d => sticker(d.name, look(d))

/** Lets the person choose the art and the paper of a deck's sticker. changed() is called after each choice. */
export function changeSticker(d, changed) {
  sheet('Your sticker', close => {
    let from = 'pack'; const show = h('div', { class: 'st-show' }), papers = h('div', { class: 'st-papers', role: 'group', 'aria-label': 'Paper' }), arts = h('div', { class: 'st-arts', role: 'group', 'aria-label': 'Picture' })
    const mine = best(d), every = [...cards].sort((a, b) => RANK.indexOf(b.rarity) - RANK.indexOf(a.rarity)).map(c => c.id)
    const mark = () => { const now = look(d), own = printed(d); show.replaceChildren(stickerFor(d)); papers.hidden = from !== 'own'; arts.className = 'st-arts st-of-' + from; arts.style.setProperty('--paper', colour(own.paper)); for (const b of papers.children) b.setAttribute('aria-pressed', String(b.paper === now.paper)); for (const b of arts.children) b.setAttribute('aria-pressed', String(b.pack ? b.pack === now.pack : b.shop ? b.shop === now.shop : b.art === now.art)) }
    const choose = part => { d.sticker = part.shop || part.pack ? part : { ...printed(d), ...part }; d.edited = Date.now(); save(); buzz(8); mark(); changed() }
    const list = () => { arts.replaceChildren(...from === 'pack' ? Object.keys(PACK).map(n => { const b = h('button', { 'aria-label': `Sticker ${n.replace('-', ', number ')}`, onclick: () => choose({ pack: n }) }, sticker('', { pack: n })); b.pack = n; return b }) : from === 'shop' ? SHOP.map(n => { const b = h('button', { 'aria-label': `Logo sticker ${n}`, onclick: () => choose({ shop: n }) }, h('img', { src: `sticker/${n}.webp`, alt: '', loading: 'lazy', draggable: false })); b.shop = n; return b }) : [...mine, ...every.filter(id => !d.cards[id])].map(id => { const b = h('button', { 'aria-label': byId[id].name, onclick: () => choose({ art: id }) }, h('img', { src: print(id), alt: '', loading: 'lazy', draggable: false })); b.art = id; return b })); mark() }
    papers.append(...PAPERS.map(([id, label, hex]) => { const b = h('button', { 'aria-label': label, style: `--paper:${hex}`, onclick: () => choose({ paper: id }) }); b.paper = id; return b }))
    { const now = look(d); from = now.pack ? 'pack' : now.shop ? 'shop' : 'own' }
    list()
    return [h('div', { class: 'st-top' }, show, papers), seg([['pack', 'Card packs'], ['shop', 'Logos'], ['own', 'Your cards']], from, v => { from = v; list(); arts.scrollTop = 0 }, 'Stickers'), arts,
      h('div', { class: 'row end' }, button('Automatic', () => { delete d.sticker; save(); mark(); changed() }), button('Done', () => close(), 'main'))]
  })
}
