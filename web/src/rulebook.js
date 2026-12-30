// The rules, to read and to search. The text is the same as in the zutomayo-card skill, which is written from the
// official Ground Rules, Floor Rules, Q&A and errata.
import { h, layer, iconButton, icon } from './ui.js'
import { cards, byId } from './store.js'
import { code } from './rules.js'
import { plain } from './filter.js'
import { view } from './viewer.js'
import skill from '../../claude-plugins/zutomayo-card/skills/zutomayo-card/SKILL.md?raw'
import rulings from '../../claude-plugins/zutomayo-card/skills/zutomayo-card/references/rulings.md?raw'
import floor from '../../claude-plugins/zutomayo-card/skills/zutomayo-card/references/tournament.md?raw'

const between = (t, a, b) => t.slice(t.indexOf('\n## ' + a) + 1, b ? t.indexOf('\n## ' + b) : undefined)
/** Markdown to sections of { title, items: [{ text, n }] }: headings, lists and paragraphs are all it uses. */
function sections(md, first) {
  const out = []; let sec = null
  for (const raw of md.split('\n')) {
    const l = raw.trim(); if (!l || l.startsWith('# ')) continue
    if (l.startsWith('## ')) { out.push(sec = { title: l.slice(3), items: [] }); continue }
    if (!sec) out.push(sec = { title: first, items: [] })
    const m = l.match(/^(?:- |(\d+)\. )(.*)$/); sec.items.push(m ? { text: m[2], n: m[1] || '•', deep: /^\s{2,}/.test(raw) } : { text: l })
  }
  return out
}
export const chapters = [
  { id: 'rules', label: 'Rules', list: sections(between(skill, 'Deck', 'Building decks')) },
  { id: 'qa', label: 'Q&A', list: sections(rulings, 'About these rulings') },
  { id: 'errata', label: 'Errata', list: cards.filter(c => c.errata).map(c => ({ title: `${code(c)} ${c.name}`, items: [{ text: `**Printed:** ${c.errata.printed}` }, { text: `**Now:** ${c.errata.now}` }] })) },
  { id: 'floor', label: 'Tournaments', list: sections(floor, 'Tournament rules') },
]
const byCode = Object.fromEntries(cards.map(c => [code(c), c]))
/** Bold text, card numbers that open the card, and the words being searched for. */
function rich(text, words) {
  const mark = t => { if (!words.length) return [t]; const re = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi'); return t.split(re).map((x, i) => i % 2 ? h('mark', {}, x) : x) }
  return text.replace(/`/g, '').split(/(\*\*.+?\*\*|\b[1-4]-\d{3}\b)/).map(t => t.startsWith('**') ? h('b', {}, mark(t.slice(2, -2))) : byCode[t] ? h('button', { class: 'ref', onclick: () => view(byCode[t]) }, t) : mark(t))
}
function book(back) {
  let at = 'rules', timer
  const body = h('div', { class: 'book-body' }), q = h('input', { type: 'search', placeholder: 'Search the rules', 'aria-label': 'Search the rules', oninput: () => { clearTimeout(timer); timer = setTimeout(draw, 120) }, onkeydown: e => e.key === 'Enter' && q.blur() })
  const tabs = h('div', { class: 'seg book-tabs', role: 'group', 'aria-label': 'Chapter' }), toc = h('div', { class: 'chips toc' })
  const el = h('section', { class: 'tab book' }, h('header', { class: 'bar' }, back && iconButton('back', 'Back', back), h('h1', {}, 'Rulebook')), h('div', { class: 'tools' }, h('label', { class: 'search' }, icon('search', 20), q)), h('div', { class: 'pad' }, tabs), toc, body)
  function draw() {
    const words = plain(q.value).split(' ').filter(w => w.length > 1), hit = t => { const p = plain(t); return words.every(w => p.includes(w)) }
    tabs.hidden = toc.hidden = words.length > 0; tabs.replaceChildren(...chapters.map(c => h('button', { 'aria-pressed': String(c.id === at), onclick: () => { at = c.id; draw(); el.scrollTop = 0 } }, c.label)))
    const block = (s, items) => h('article', { class: 'rule' }, h('h2', {}, rich(s.title, words)), h('div', {}, items.map(i => h('div', { class: 'item' + (i.deep ? ' deep' : '') + (i.n ? '' : ' plain') }, i.n && h('i', {}, i.n), h('p', {}, rich(i.text, words))))))
    let list
    if (words.length) {
      // A match in the heading shows the whole section, otherwise only the lines that match.
      list = chapters.flatMap(c => { const l = c.list.map(s => { const items = hit(s.title) ? s.items : s.items.filter(i => hit(s.title + ' ' + i.text)); return items.length && block(s, items) }).filter(Boolean); return l.length ? [h('h3', { class: 'chapter' }, c.label), ...l] : [] })
      if (!list.length) list = [h('div', { class: 'empty' }, h('p', {}, 'Nothing in the rules matches that. For what a card does, search the Gallery.'))]
    } else {
      const c = chapters.find(c => c.id === at); list = c.list.map(s => block(s, s.items)); toc.replaceChildren(...(c.list.length > 1 && at !== 'errata' ? c.list.map((s, i) => h('button', { class: 'chip', onclick: () => list[i].scrollIntoView({ behavior: 'smooth', block: 'start' }) }, s.title)) : []))
      list.push(h('p', { class: 'quiet small pad' }, 'Shortened and translated from the official Ground Rules 1.0.1, Floor Rules 1.0.2, Q&A and errata, read on 30 December 2026.'))
    }
    body.replaceChildren(...list)
  }
  draw(); return el
}
export const rules = () => book()
export const rulebook = () => { const box = h('div', { class: 'book-layer' }), close = layer(box, 'full'); box.append(book(() => close())) }
