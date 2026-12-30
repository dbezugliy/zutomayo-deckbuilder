import { state, save, buzz } from './store.js'
/** Makes an element: h('button', { class: 'x', onclick }, 'Text', child). */
export function h(tag, props = {}, ...kids) {
  const el = tag === 'svg' || tag === 'path' || tag === 'circle' || tag === 'g' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag)
  for (const [k, v] of Object.entries(props)) if (v === undefined || v === null || v === false) continue
    else if (k.startsWith('on')) el[k] = v; else if (k === 'style') el.style.cssText = v; else el.setAttribute(k, v === true ? '' : v)
  el.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return el
}
const P = {
  decks: 'M8 4h11v14H8zM5 7v14h11', cards: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', battle: 'M5 4l9 9M5 4v3l7 7M19 4l-9 9M19 4v3l-7 7M7 14.5l3 3M17 14.5l-3 3M5 20l3.5-3.5M19 20l-3.5-3.5', packs: 'M5 6l1.5-2 1.7 2 1.9-2L12 6l1.9-2 1.9 2 1.7-2L19 6v15H5zM5 9h14',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20', filter: 'M4 7h16M7 12h10M10 17h4', back: 'M14 5l-7 7 7 7', next: 'M10 5l7 7-7 7', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5', check: 'M5 12.5l4.5 4.5L19 7.5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', sort: 'M8 5v14M8 19l-3-3M8 19l3-3M16 19V5M16 5l-3 3M16 5l3 3',
}
export const icon = (name, size = 24) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true' }, h('path', { d: P[name] }))
const A = {
  Darkness: ['#7b3fd6', 'M12 5a7 7 0 1 0 7 7 7 7 0 0 0-7-7zM12 8.6a3.4 3.4 0 1 0 3.4 3.4A3.4 3.4 0 0 0 12 8.6z'], Flame: ['#e8542c', 'M12 4c1 3 5 5 5 9.500a5 5 0 0 1-10 0C7 11 9 10.500 9 8c1.500 1 2 2 2 3 1.500-2 1.500-4.500 1-7z'],
  Electric: ['#d9a800', 'M13.500 4L7 13h4l-1 7 7-10h-4.500z'], Wind: ['#1f9e55', 'M5 9.500c5 1 9 0 11-3M5 13c6 1.500 11 0 14-4M7 16.500c5 1.200 9 0 11.500-3'], Chaos: ['#6d7280', 'M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
}
export const attr = (a, size = 20) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'attr', role: 'img', 'aria-label': a }, h('circle', { cx: 12, cy: 12, r: 12, fill: A[a][0] }), h('path', { d: A[a][1], class: a === 'Wind' ? 'line' : 'fill', 'fill-rule': 'evenodd' }))
export const attrColor = a => A[a][0]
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
export function askText(title, value, yes, act, { many, hint } = {}) {
  sheet(title, close => {
    const f = h(many ? 'textarea' : 'input', { 'aria-label': title, rows: 7, placeholder: hint, maxlength: many ? undefined : 40 }); f.value = value
    const go = () => { if (f.value.trim() && act(f.value.trim()) !== false) close() }
    if (!many) f.onkeydown = e => e.key === 'Enter' && go()
    setTimeout(() => { f.focus(); f.select() }, 60); return [f, h('div', { class: 'row end' }, button('Cancel', () => close()), button(yes, go, 'main'))]
  })
}
let toastTimer
export function toast(text) { document.querySelector('.toast')?.remove(); clearTimeout(toastTimer); const t = h('div', { class: 'toast', role: 'status' }, text); document.getElementById('app').append(t); toastTimer = setTimeout(() => t.remove(), 2600) }
export const seg = (options, value, act, label) => { const el = h('div', { class: 'seg', role: 'group', 'aria-label': label }, options.map(([v, t]) => h('button', { 'aria-pressed': String(v === value), onclick: () => { [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v))); act(v) } }, t))); return el }

/** Minus, count, plus. get() reads the count, step(by) changes it and says whether it could. */
export function stepper(get, step, max, what) {
  const n = h('b'), draw = () => { const v = get(), m = max?.(); n.textContent = m === undefined ? v : `${v}/${m}`; el.classList.toggle('some', v > 0); less.disabled = !v; more.disabled = m !== undefined && v >= m }
  const go = by => e => { e.stopPropagation(); if (step(by)) buzz(8); draw() }
  const less = h('button', { 'aria-label': `One less ${what}`, onclick: go(-1) }, icon('minus', 20)), more = h('button', { 'aria-label': `One more ${what}`, onclick: go(1) }, icon('plus', 20))
  const el = h('div', { class: 'stepper' }, less, n, more); el.draw = draw; draw(); return el
}
/** Status bar icons: dark only while a light screen is showing. */
function bars() { const dark = open.some(i => /dark|arena/.test(i.box.className)); globalThis.Native?.day?.(document.documentElement.dataset.time === 'day' && !dark) }
export function theme() {
  const hr = new Date().getHours(), day = state.theme === 'light' || (state.theme === 'auto' && hr >= 6 && hr < 18)
  document.documentElement.dataset.time = day ? 'day' : 'night'
  bars()
}
export const setTheme = t => { state.theme = t; save(); theme() }
