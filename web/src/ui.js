import { state, save, buzz } from './store.js'
/** Makes an element: h('button', { class: 'x', onclick }, 'Text', child). */
export function h(tag, props = {}, ...kids) {
  const el = tag === 'svg' || tag === 'path' || tag === 'circle' || tag === 'g' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (v === undefined || v === null || v === false) continue
    else if (k.startsWith('on')) el[k] = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v)
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el
}
const P = {
  decks: 'M8 4h11v14H8zM5 7v14h11', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', battle: 'M5 4l9 9M5 4v3l7 7M19 4l-9 9M19 4v3l-7 7M7 14.5l3 3M17 14.5l-3 3M5 20l3.5-3.5M19 20l-3.5-3.5', book: 'M12 6c-2-1.500-5-2-8-1.500v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500v-13c-3-.5-6 0-8 1.500zM12 6v13', packs: 'M5 6l1.5-2 1.7 2 1.9-2L12 6l1.9-2 1.9 2 1.7-2L19 6v15H5zM5 9h14',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20', filter: 'M4 7h16M7 12h10M10 17h4', back: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  bulb: 'M9.500 18.500h5M10.500 21h3M12 3a6.300 6.300 0 0 0-3.900 11.200c.8.700 1.400 1.300 1.400 2.300h5c0-1 .6-1.600 1.400-2.300A6.300 6.300 0 0 0 12 3z',
  again: 'M19 12a7 7 0 1 1-2.200-5.100M19.500 3.500v4.500H15', shuffle: 'M4 7h3.500l9 10H20M4 17h3.500l2.500-2.800M13.500 9.800L16.500 7H20M17.500 4.500L20 7l-2.500 2.500M17.500 14.500L20 17l-2.500 2.500', film: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', log: 'M7 4h11v16H7zM4.500 8H9M4.500 12H9M4.500 16H9M12 9h3.500M12 13h3.500', help: 'M12 3.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM9.500 9.700a2.500 2.500 0 1 1 3.600 2.200c-.7.400-1.100.9-1.100 1.700M12 16.600h.01',
  info: 'M12 3.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17zM12 11v5.500M12 7.500h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', check: 'M5 12.5l4.5 4.5L19 7.5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', sort: 'M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3',
}
export const icon = (name, size = 24) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true' }, h('path', { d: P[name] }))
const A = { Darkness: '#8b3fc4', Flame: '#ee5426', Electric: '#d9b800', Wind: '#2f9e3f', Chaos: '#6d7280' }
/** The official attribute marks. */
export const attr = (a, size = 20) => h('img', { src: `art/${a.toLowerCase()}.webp`, width: size, height: size, class: 'attr', alt: a })
export const attrColor = a => A[a]
/** NIGHT and DAY in their orbits, as printed on the cards. */
export const orbit = n => h('span', { class: 'orbit ' + n, role: 'img', 'aria-label': n === 'night' ? 'Night' : 'Day' })
export const stars = n => n ? '✦'.repeat(n) : '0'
export const button = (label, onclick, kind = '') => h('button', { class: 'btn ' + kind, onclick }, label)
export const iconButton = (name, label, onclick, cls = '') => h('button', { class: 'ib ' + cls, 'aria-label': label, onclick }, icon(name))

// Screens on top of the tabs. The phone's back gesture closes the newest one.
const open = []
export function layer(el, cls = '', onclose) {
  const box = h('div', { class: 'layer ' + cls }, el); const item = { box, onclose }
  document.getElementById('app').append(box); open.push(item); bars()
  const close = () => { const i = open.indexOf(item); if (i < 0) return; open.splice(i, 1); bars(); onclose?.(); box.classList.add('out'); setTimeout(() => box.remove(), still() ? 0 : 200) }
  item.close = close; return close
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
globalThis.goBack = () => { const top = open.at(-1); if (!top) return false; if (!top.box.back?.()) top.close(); return true }
export const closeAll = () => { while (open.length) open.at(-1).close() }

/** A panel from the bottom. fill(close) returns its contents. */
export function sheet(title, fill, onclose) {
  const body = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title }); let close
  const wrap = h('div', { class: 'shade', onclick: e => e.target === wrap && close() }, body)
  close = layer(wrap, 'sheet-layer', onclose)
  body.append(h('header', {}, h('h2', {}, title), iconButton('close', 'Close', () => close())), ...[fill(close)].flat()); return close
}
export const ask = (title, text, yes, act) => sheet(title, close => [h('p', {}, text), h('div', { class: 'row end' }, button('Cancel', () => close()), button(yes, () => { close(); act() }, 'danger'))])
export function askText(title, value, yes, act, { many, hint, empty } = {}) {
  sheet(title, close => {
    const f = h(many ? 'textarea' : 'input', { 'aria-label': title, rows: 7, placeholder: hint, maxlength: many ? undefined : 40 }); f.value = value
    const go = () => { if ((empty || f.value.trim()) && act(f.value.trim()) !== false) close() }
    if (!many) f.onkeydown = e => e.key === 'Enter' && go()
    setTimeout(() => { f.focus(); f.select() }, 60); return [f, h('div', { class: 'row end' }, button('Cancel', () => close()), button(yes, go, 'main'))]
  })
}
let toastTimer
export function toast(text) { document.querySelector('.toast')?.remove(); clearTimeout(toastTimer); const t = h('div', { class: 'toast', role: 'status' }, text); document.getElementById('app').append(t); toastTimer = setTimeout(() => t.remove(), 2600) }
export const seg = (options, value, act, label) => { const el = h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([v, t]) => h('button', { 'aria-pressed': String(v === value), onclick: () => { [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); act(v) } }, t))); return el }

/** A line with a switch. set(on) is called with the new state. */
export const toggle = (label, about, on, set) => { const b = h('button', { class: 'toggle', role: 'switch', 'aria-checked': String(!!on), onclick: () => { on = !on; b.setAttribute('aria-checked', String(on)); buzz(8); set(on) } }, h('span', {}, h('b', {}, label), h('small', {}, about)), h('i', { 'aria-hidden': 'true' })); return b }
/** Minus, count, plus. get() reads the count, step(by) changes it and says whether it could. */
export function stepper(get, step, max, what) {
  const n = h('b'), draw = () => { const v = get(), m = max?.(); n.textContent = m === undefined ? v : `${v}/${m}`; el.classList.toggle('some', v > 0); less.disabled = !v; more.disabled = m !== undefined && v >= m }
  const go = by => e => { e.stopPropagation(); if (step(by)) buzz(8); draw() }
  const less = h('button', { 'aria-label': `One less ${what}`, onclick: go(-1) }, icon('minus', 20)), more = h('button', { 'aria-label': `One more ${what}`, onclick: go(1) }, icon('plus', 20))
  const el = h('div', { class: 'stepper' }, less, n, more); el.draw = draw; draw(); return el
}
/** Status bar icons: dark only while a light screen is showing. */
/** Tells the phone whether its own status icons lie on something light or dark. */
export function bars() { const dark = open.some(i => /dark|arena/.test(i.box.className)) || !!document.querySelector('main>.dark-tab'); globalThis.Native?.day?.(document.documentElement.dataset.time === 'day' && !dark) }
export function theme() {
  const hr = new Date().getHours(), day = state.theme === 'light' || (state.theme === 'auto' && hr >= 6 && hr < 18)
  document.documentElement.dataset.time = day ? 'day' : 'night'; document.documentElement.dataset.colour = state.colour
  bars()
}
export const setTheme = t => { state.theme = t; save(); theme() }
export const setColour = c => { state.colour = c; save(); theme() }
