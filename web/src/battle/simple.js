// The three flat views, Orbits, Star chart and Paper theatre. They share one layout: the hours in an arch on top, the two Characters large
// in the middle, the zones above and below, HP down the sides. The two halves mirror each other: both 0s are at the far
// ends of the table, and the Attack that counts now is the one nearest to the middle.
import { h } from '../ui.js'
import { nightAt, SPACES } from './engine.js'
import { markSvg } from './marks.js'

export const WIDE = 390
/** Where everything goes on a field 390 wide and as high as the screen allows. */
export function plan(H) {
  const top = H < 500 ? 78 : 92, k = Math.max(.58, Math.min(1.12, (H - top - 40) / 500)), box = (x, y, w) => ({ x, y, w, h: w * 1.397, rot: 0 }), mid = (x, y, w) => box(x - w / 2, y, w)
  const spare = Math.max(0, H - top - 40 - 500 * k) / 4, z1 = 42 * k, z0 = 44 * k, c1 = 122 * k, c0 = 138 * k, pile = 38 * k
  const y1 = top + 2, y2 = y1 + z1 * 1.397 + 10 + spare, y3 = y2 + c1 * 1.397 + 12 * k + spare, y4 = y3 + c0 * 1.397 + 10 + spare, step1 = z1 + 8, step0 = z0 + 6
  const at = [
    { a: mid(190 - step0, y4, z0), b: mid(190, y4, z0), c: mid(190 + step0, y4, z0), deck: mid(314, y4, z0), pc: box(8, y4, z0), bz: mid(195, y3, c0), ab: box(195 - c0 / 2 - pile - 18, y3 + c0 * 1.397 - pile * 1.397 - 8, pile) },
    { a: mid(193 + step1, y1, z1), b: mid(193, y1, z1), c: mid(193 - step1, y1, z1), deck: mid(87, y1, z1), pc: box(WIDE - 26 - z1, y1, z1), bz: mid(195, y2, c1), ab: box(195 + c1 / 2 + 22, y2 + 16 * k, pile) },
  ]
  // The HP rows. Yours starts below their Power Charger and ends at the hand, theirs starts at the arch.
  const a1 = y1 + 14, b1 = y4 - 56, a0 = y1 + z1 * 1.397 + 52, b0 = H - 26, w = 150 * Math.min(1, k + .1)
  return { at, top, k, hp: [{ x: WIDE - 27, y: a0, h: b0 - a0 }, { x: 27, y: a1, h: b1 - a1 }], atk: [{ x: (195 + c0 / 2 + WIDE - 52) / 2, y: y3 + 4 }, { x: (195 - c1 / 2 + 50) / 2, y: y2 + c1 * 1.397 - w - 2 }], tall: w, middle: y3 - 6 * k, spread: 190 - step0 - z0 / 2 - 8 - z0 - 12 }
}

const R = 430, TOP = 33, rad = Math.PI / 180, STAR = 'M0 -10L2.3 -2.3L10 0L2.3 2.3L0 10L-2.3 2.3L-10 0L-2.3 -2.3Z'
const star = (x, y, s, c = 'currentColor') => `<path transform="translate(${x} ${y}) scale(${s})" d="${STAR}" fill="${c}"/>`
const arch = {
  orbit: `<g stroke="currentColor"><circle cx="195" cy="${TOP + R}" r="${R + 32}" stroke-width="1.1"/><circle cx="195" cy="${TOP + R}" r="${R + 28.5}" stroke-width=".9"/><circle cx="195" cy="${TOP + R}" r="${R - 30}" stroke-width="1.3" stroke-dasharray="1 5" opacity=".6"/></g>`,
  paper: '',
  stars: `<g stroke="currentColor"><circle cx="195" cy="${TOP + R}" r="${R + 34}"/><circle cx="195" cy="${TOP + R}" r="${R - 32}"/><circle cx="195" cy="${TOP + R}" r="${R}" stroke-width=".8" stroke-dasharray="2 4"/>${Array.from({ length: 73 }, (_, i) => { const a = (i - 36) * .72 * rad, l = i % 6 ? 4 : 9, q = r => `${(195 + r * Math.sin(a)).toFixed(1)} ${(TOP + R - r * Math.cos(a)).toFixed(1)}`; return `<path d="M${q(R + 34)}L${q(R + 34 - l)}" opacity=".75"/>` }).join('')}</g>`,
}
/** What is drawn on the table itself, around the middle. */
const table = {
  orbit: Array.from({ length: 6 }, (_, i) => `<ellipse rx="178" ry="64" transform="rotate(${i * 30})"/><ellipse rx="172" ry="58" transform="rotate(${i * 30})"/>`).join(''),
  paper: '',
  stars: [60, 118, 176, 236, 300].map(r => `<circle r="${r}"/>`).join('') + Array.from({ length: 12 }, (_, i) => `<path d="M0 0L${(420 * Math.cos(i * 30 * rad)).toFixed(1)} ${(420 * Math.sin(i * 30 * rad)).toFixed(1)}"/>`).join(''),
}
export const ground = () => { const el = h('div', { class: 'sk-ground', 'aria-hidden': 'true' }); el.skin = (name, y) => { el.style.top = y + 'px'; if (el.now !== name) { el.now = name; el.innerHTML = `<svg viewBox="-195 -320 390 640" fill="none" stroke="currentColor" stroke-width=".9">${table[name]}</svg>` } }; return el }
/** A night sky that is the same every time, as a picture for the background. */
export const sky = () => { let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">${Array.from({ length: 210 }, () => `<circle cx="${(r() * 390).toFixed()}" cy="${(r() * 844).toFixed()}" r="${(.35 + r() * .9).toFixed(1)}" fill="#fff" opacity="${(.25 + r() * .7).toFixed(2)}"/>`).join('')}</svg>`)}")` }

/** The hours. The present one is large in the middle; those to come wait on the right and pass over to the left. */
export function hours() {
  const art = (cls, p) => { const n = h('div', { class: 'hr ' + cls }); n.innerHTML = markSvg(p); return n }, marks = Array.from({ length: SPACES }, (_, p) => art(nightAt(p) ? 'night' : 'day', p)), lines = [4.5, 13.5].map(p => { const l = h('div', { class: 'hr-line' }); l.p = p; return l }), sum = h('b', { class: 'hr-sum' }), bow = h('div', { class: 'hr-arch' }), el = h('div', { class: 'hours', 'aria-hidden': 'true' }, bow, lines, marks, sum)
  // All of them stand on one round arch, with the present hour at the top of it.
  const near = p => ((p - now + 9 + SPACES * 3) % SPACES) - 9, turn = o => Math.sign(o) * (Math.abs(o) <= 1 ? Math.abs(o) * 10.6 : 10.6 + (Math.abs(o) - 1) * 4.85), place = o => { const a = turn(o) * rad; return [WIDE / 2 + R * Math.sin(a), TOP + R * (1 - Math.cos(a))] }; let now = 0, run = 0, look = ''
  function draw(t) {
    now = ((t % SPACES) + SPACES) % SPACES
    marks.forEach((m, p) => { const o = near(p), a = Math.abs(o), s = a >= 1 ? .46 : 1 - a * .54, [x, y] = place(o); m.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg) scale(${s})`; m.style.opacity = a > 4.8 ? 0 : a > 4.1 ? (4.8 - a) / .7 : 1; m.classList.toggle('now', a < .5) })
    lines.forEach(l => { const o = near(l.p), [x, y] = place(o); l.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${turn(o)}deg)`; l.style.opacity = Math.abs(o) > 4.4 ? 0 : 1 })
  }
  /** Moves on to space p, the short way round. */
  const go = (p, ms) => new Promise(done => {
    const from = now, d = ((p - from + SPACES * 1.5) % SPACES) - SPACES / 2, me = ++run, t0 = performance.now(); if (ms < 20) { draw(p); return done() }
    const step = t => { if (me !== run) return done(); const k = Math.min(1, Math.max(0, (t - t0) / ms)), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2; draw(from + d * e); k < 1 ? requestAnimationFrame(step) : done() }; requestAnimationFrame(step)
  })
  draw(0); return { el, draw, go, sum, skin(name) { if (look !== name) { look = name; bow.innerHTML = `<svg viewBox="0 0 390 110" fill="none">${arch[name]}</svg>` } }, get now() { return now } }
}

/** A paper lantern, lit or out. */
const lamp = (x, y, r, on) => `${on ? `<circle class="lamp-glow" cx="${x}" cy="${y}" r="${r * 2.1}" fill="url(#lampglow)"/>` : ''}<path d="M${x - r * .45} ${y - r}h${r * .9}v3h${-r * .9}zM${x - r * .45} ${y + r - 3}h${r * .9}v3h${-r * .9}z" fill="#3a1c1c"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * .9}" fill="${on ? 'var(--hp)' : 'var(--off)'}"/>${on ? `<ellipse cx="${x}" cy="${y}" rx="${r * .62}" ry="${r * .7}" fill="#ffd970"/>` : ''}<path d="M${x - r * .92} ${y - r * .3}Q${x} ${y - r * .05} ${x + r * .92} ${y - r * .3}M${x - r * .92} ${y + r * .3}Q${x} ${y + r * .55} ${x + r * .92} ${y + r * .3}" stroke="${on ? '#a8341a' : 'var(--rib)'}" stroke-opacity=".8"/>`
const GLOW = '<defs><radialGradient id="lampglow"><stop stop-color="#ffb84a" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient></defs>'
/** HP: planets on an orbit or stars in a constellation, one for every ten, lit as far as your HP goes. The present value
    is the large one. Your 0 is at the bottom, theirs at the top, as for two players who face each other. */
export function hpBar(w) {
  const lines = h('div', { class: 'hp-lines' }), n = h('b'), big = h('div', { class: 'hp-big' }, h('i'), n), who = h('span', { class: 'hp-who' }), el = h('div', { class: 'sk-hp ' + (w ? 'them' : 'me') }, lines, big, who), OFF = w ? [5, -11, 9, -7, 12, -4, 8, -12, 6, -9, 10] : [-6, 10, -9, 12, -5, 8, -12, 4, -10, 11, -7]; let h_ = 300, now = null, look = 'orbit'
  const y = v => (w ? v : 100 - v) / 100 * h_, x = v => { if (look === 'paper') return 0; if (look === 'stars') return OFF[v / 10]; const t = v / 100; return 2 * t * (1 - t) * (w ? 10 : -10) }
  function lay() {
    const cur = Math.max(0, Math.min(100, now ?? 100)), cx = look === 'orbit' ? 2 * cur / 100 * (1 - cur / 100) * (w ? 10 : -10) : 0, dots = Array.from({ length: 11 }, (_, i) => i * 10).filter(v => Math.abs(v - cur) > 6), P = v => `${x(v).toFixed(1)} ${y(v).toFixed(1)}`; let s
    if (look === 'paper') s = `${GLOW}<path d="M0 -14V${h_ + 8}" stroke="var(--string)" stroke-width="1.6"/>` + dots.filter(v => v && Math.abs(v - cur) > 9).map(v => lamp(0, y(v), Math.min(13, h_ / 10 * .36), v < cur)).join('')
    else if (look === 'orbit') { const b = w ? 10 : -10, curve = d => `<path d="M${d} ${y(0)}Q${d + b} ${h_ / 2} ${d} ${y(100)}" stroke="var(--ink-m)" stroke-width="${d ? .8 : 1.3}" opacity=".75"/>`; s = curve(0) + curve(w ? 4 : -4) + dots.map(v => `<circle cx="${x(v)}" cy="${y(v)}" r="${v < cur ? 5 : 3.4}" fill="${v < cur ? 'var(--hp)' : 'var(--deep)'}" stroke="var(--hp)" stroke-width="1.1"/>`).join('') } else {
      const lit = dots.filter(v => v < cur).map(P), off = dots.filter(v => v > cur).map(P), me = `0 ${y(cur).toFixed(1)}`; s = `<path d="M${[...lit, me].join('L')}" stroke="var(--hp)" stroke-width="1.5"/>${off.length ? `<path d="M${[me, ...off].join('L')}" stroke="var(--hp)" stroke-width=".9" stroke-dasharray="3 3" opacity=".5"/>` : ''}` + dots.map(v => v < cur ? star(x(v), y(v), .85, 'var(--lit)') : `<circle cx="${x(v)}" cy="${y(v)}" r="2.4" stroke="var(--hp)" opacity=".75"/>`).join('') }
    lines.innerHTML = `<svg viewBox="-30 0 60 ${h_}" style="height:${h_}px" fill="none">${s}</svg>`; big.style.transform = `translate(${cx.toFixed(1)}px,${y(cur).toFixed(1)}px)`
  }
  return { el, skin(name) { if (look !== name) { look = name; big.firstChild.innerHTML = name === 'paper' ? `<svg viewBox="-60 -60 120 120" fill="none">${GLOW}${lamp(0, 0, 27, true)}</svg>` : ''; lay() } },
    size(s) { h_ = s.h; el.style.setProperty('--end', h_ + (w ? 32 : 15) + 'px'); el.classList.remove('moving'); lay() },
    set(hp, name, first) { if (hp !== now) { el.classList.toggle('moving', now !== null); now = hp; lay() } n.textContent = hp; who.textContent = name; who.classList.toggle('short', name.length < 8); el.classList.toggle('low', hp <= 30); el.classList.toggle('first', first) } }
}
/** The two Attacks beside a Character. The one that counts now is large and nearest to the middle of the table. */
export const twoAttacks = () => h('div', { class: 'two' }, ['night', 'day'].map(n => { const p = h('p', { class: n }), em = h('em'); p.innerHTML = `<svg class="orb o" viewBox="-40 -40 80 80" fill="none"><ellipse rx="35" ry="11.5" transform="rotate(-18)" stroke="var(--ink-m)" stroke-width="1.2"/><circle r="23" class="disc" stroke="var(--ink-m)" stroke-width="1.2"/></svg><svg class="orb s" viewBox="-40 -40 80 80" fill="none"><circle r="31" stroke="var(--ink-m)" stroke-dasharray="14 4 2 4"/>${[45, 135, 225, 315].map(a => star(31 * Math.cos(a * rad), 31 * Math.sin(a * rad), .42, 'var(--lit)')).join('')}</svg><svg class="orb c" viewBox="-40 -40 80 80" fill="none">${n === 'day' ? `<path d="${Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 2 * Math.PI, q = i % 2 ? 28.5 : 38; return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}` }).join('')}Z" fill="var(--sun1)"/><circle r="25" fill="var(--sun2)"/>` : '<circle r="36" fill="var(--moon1)"/><g fill="var(--moon2)"><circle cx="-17" cy="-19" r="5.5"/><circle cx="18" cy="20" r="7"/><circle cx="23" cy="-15" r="3.6"/></g>'}</svg>${markSvg(n === 'night' ? 0 : 9, 'sign')}`; p.append(em); return p }))
