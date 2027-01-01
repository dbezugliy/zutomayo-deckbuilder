// Stickers are who you are in a battle: yours on one side of the shield, your rival's on the other. Most are the official
// two-colour stickers from the card packs; then there are the BIG LOGO STICKERS of the ZUTOMAYO MART shop, cut out of its
// photos; and the person can have one printed from any card, with their own name on it. Decks have nothing to do with them.
import { h, seg, sheet, button } from './ui.js'
import { buzz, byId, cards, save, state } from './store.js'

/** The papers of the official stickers. */
export const PAPERS = [['violet', 'Violet', '#a884dc'], ['pink', 'Pink', '#ef86c4'], ['magenta', 'Magenta', '#ee3f86'], ['red', 'Red', '#ef4a38'], ['orange', 'Orange', '#f5923e'], ['yellow', 'Yellow', '#d6cb3c'], ['green', 'Green', '#45b97c'], ['aqua', 'Aqua', '#4cc3c0'], ['blue', 'Blue', '#48a4e4'], ['grey', 'Grey', '#aeb6ba'], ['cream', 'Cream', '#ece7d6']]
/** The pack stickers that the shop shows (sets 3, 5 and 1), with the colour of their paper. */
export const PACK = { '3-1': '#f4a962', '3-2': '#cbc049', '3-3': '#e7394f', '3-4': '#64ba87', '3-5': '#3cabe1', '3-6': '#a3adb2', '3-7': '#bd7eb5', '3-8': '#e63481', '3-9': '#5d59a5', '3-10': '#60c1c0', '5-1': '#e7e7e7', '5-2': '#e0c3d9', '5-3': '#edcdd0', '5-4': '#bcd9e3', '5-5': '#c7dbcf', '5-6': '#e7d9a5', '1-1': '#ee5140', '1-2': '#55b883', '1-3': '#e77fb9' }
/** Every set has ten, of its UR and SE cards. These are of the cards whose stickers no photo shows, made in the same way; their crops and papers are ours. */
export const MADE = { '1-4': '#8d78c6', '1-5': '#5cc4e6', '1-6': '#6cc24a', '1-7': '#f08a4b', '1-8': '#eceadb', '1-9': '#e2d83a', '1-10': '#2f9bd6', '2-1': '#e63481', '2-2': '#5d59a5', '2-3': '#64ba87', '2-4': '#bd7eb5', '2-5': '#a3adb2', '2-6': '#e7394f', '2-7': '#3cabe1', '2-8': '#f4a962', '2-9': '#cbc049', '2-10': '#60c1c0', '4-1': '#bcd9e3', '4-2': '#e0c3d9', '4-3': '#edcdd0', '4-4': '#e7d9a5', '4-5': '#c7dbcf', '4-6': '#e0c3d9', '4-7': '#e7e7e7', '4-8': '#edcdd0', '4-9': '#bcd9e3', '4-10': '#e7d9a5', '4-11': '#c7dbcf', '4-12': '#e0c3d9' }
const PAPER = { ...PACK, ...MADE }
/** The logo stickers by their number in the shop. */
export const SHOP = [2, 3, 9, 44, 36, 45, 43, 5, 6, 4, 34, 11, 10, 52, 30, 31, 25, 38, 26, 53, 54, 49, 50, 51, 32, 8, 7, 14, 15, 13, 16, 17, 18, 23, 24, 20, 19, 33, 21, 22, 48, 41, 42, 40, 27, 29, 35, 39, 12, 28, 37, 46, 47]
/** The computer's sticker, never the same as yours, and one for a rival whose sticker is not known yet. */
export const cpuSticker = () => ({ pack: look().pack === '3-1' ? '3-3' : '3-1' }), UNKNOWN = { art: '', paper: 'grey' }
const RANK = ['N', 'R', 'SR', 'UR', 'SE']
/** Makes sure that a sticker, saved or sent by another phone, is one that exists. */
export function tidySticker(v) {
  if (Object.hasOwn(PAPER, v?.pack)) return { pack: v.pack }; if (SHOP.includes(v?.shop)) return { shop: v.shop }
  return Object.hasOwn(byId, v?.art) && PAPERS.some(p => p[0] === v.paper) ? { art: v.art, paper: v.paper } : null
}
/** Your sticker: what you chose, or else the blue one. */
export const look = () => tidySticker(state.sticker) || { pack: '3-5' }
const print = id => `print/${id}.webp`, colour = paper => PAPERS.find(p => p[0] === paper)[2]
const wide = t => [...t].reduce((n, c) => n + (c.charCodeAt(0) > 0x2e80 ? 1.3 : .83), 0)
// The frame, the table and the word ZUTOMAYO are one picture: a phone makes very small text bigger than it was asked to.
const square = (head, src, hex) => h('span', { class: 'sticker', style: `--paper:${hex};--n:${Math.min(12.4, 77 / Math.max(1, wide(head))).toFixed(2)}` }, src ? h('img', { class: 'st-art', src, alt: '', draggable: false }) : h('span', { class: 'st-blank' }), head && h('b', {}, head), h('img', { class: 'st-frame', src: `sticker/frame${head ? '-own' : ''}.webp`, alt: '', draggable: false }))
/** A sticker as wide as the place it is put in. name is printed on those made from a card. */
export const sticker = ({ pack, shop, art, paper }, name) => pack ? square('', `sticker/p${pack}.webp`, PAPER[pack]) : shop ? h('span', { class: 'sticker st-logo' }, h('img', { src: `sticker/${shop}.webp`, alt: '', draggable: false })) : square(name || '', art && print(art), colour(paper))
export const mySticker = () => sticker(look(), state.name)

/** Lets the person choose their sticker. changed() is called after each choice. */
export function changeSticker(changed) {
  sheet('Your sticker', close => {
    const now = look(); let from = now.shop ? 'shop' : now.art ? 'own' : 'pack', own = now.art ? now : { art: '2nd_1', paper: 'violet' }
    const show = h('div', { class: 'st-show' }), papers = h('div', { class: 'st-papers', role: 'group', 'aria-label': 'Paper' }), arts = h('div', { class: 'st-arts', role: 'group', 'aria-label': 'Picture' })
    const every = [...cards].sort((a, b) => RANK.indexOf(b.rarity) - RANK.indexOf(a.rarity)).map(c => c.id)
    const mark = () => { const now = look(); show.replaceChildren(mySticker()); papers.hidden = from !== 'own'; arts.className = 'st-arts st-of-' + from; arts.style.setProperty('--paper', colour(own.paper)); for (const b of papers.children) b.setAttribute('aria-pressed', String(b.paper === own.paper)); for (const b of arts.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.pack ? b.pack === now.pack : b.shop ? b.shop === now.shop : b.art === now.art)) }
    const choose = v => { if (v.art || v.paper) own = v = { ...own, ...v }; state.sticker = v; save(); buzz(8); mark(); changed() }
    const one = (label, pic, v) => Object.assign(h('button', { 'aria-label': label, onclick: () => choose(v) }, pic), v), packs = of => Object.keys(of).map(n => one(`Sticker ${n.replace('-', ', number ')}`, sticker({ pack: n }), { pack: n })), pic = src => h('img', { src, alt: '', loading: 'lazy', draggable: false })
    const list = () => { arts.replaceChildren(...(from === 'pack' ? [...packs(PACK), h('p', {}, 'The other UR and SE cards, made in the same style'), ...packs(MADE)] : from === 'shop' ? SHOP.map(n => one(`Logo sticker ${n}`, pic(`sticker/${n}.webp`), { shop: n })) : every.map(id => one(byId[id].name, pic(print(id)), { art: id })))); mark() }
    papers.append(...PAPERS.map(([id, label, hex]) => Object.assign(h('button', { 'aria-label': label, style: `--paper:${hex}`, onclick: () => choose({ paper: id }) }), { paper: id })))
    list()
    return [h('div', { class: 'st-top' }, show, papers), seg([['pack', 'Card packs'], ['shop', 'Logos'], ['own', 'Any card']], from, v => { from = v; list(); arts.scrollTop = 0 }, 'Stickers'), arts, h('div', { class: 'row end' }, button('Done', () => close(), 'main'))]
  })
}
