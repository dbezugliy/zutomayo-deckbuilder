// Draws the paper theatre: torn paper hills by day and by night, and the curtain that hangs over them.
// node tools/paper.mjs <folder>   writes png files; turn them into public/paper/*.webp.
import { createRequire } from 'module'
const { chromium } = createRequire(import.meta.url)('playwright'), out = process.argv[2], range = (n, f) => Array.from({ length: n }, (_, i) => f(i))
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, jit = n => (rnd() - .5) * n
const LOOK = {
  day: { sky: ['#8fd0e8', '#cfe9e6', '#fbe6b8'], hills: ['#a9dccf', '#7cc5b0', '#f3b37a', '#e8875a', '#b9505a', '#6b2f55'], edge: '#fff', e: 1, cur: '#c23a3a', shade: .35, grain: .26 },
  night: { sky: ['#0f1338', '#232a66', '#3b3a7d'], hills: ['#2c3f7a', '#27356b', '#4a3a78', '#5a3468', '#6b2f52', '#2a1836'], edge: '#cfd3ff', e: .55, cur: '#6d1f3a', shade: .55, grain: .2 },
}
const grain = (w, h, o) => `<filter id="gr" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .1 0 0 0 0 .05 0 0 0 0 .1 1.5 1.5 0 0 -1.15"/></filter><rect width="${w}" height="${h}" filter="url(#gr)" opacity="${o}"/>`
/** The backdrop fills the whole screen behind the table. */
function hills(L, night) {
  const W = 420, H = 900, sh = `filter="url(#sh)"`, tear = (y, amp, f, s) => { seed = s; let d = `M-9 ${H + 9}V${y}`; for (let x = -9; x <= W + 9; x += 7) d += `L${x} ${(y + Math.sin(x / 62 + s) * amp + jit(3.4)).toFixed(1)}`; return `<g ${sh}><path d="${d}V${H + 9}Z" fill="${L.edge}" opacity="${L.e}" transform="translate(0 -3)"/><path d="${d}V${H + 9}Z" fill="${f}"/></g>` }
  seed = 5; const extra = night ? range(30, () => `<path transform="translate(${rnd() * W} ${120 + rnd() * 340}) scale(${.35 + rnd() * .5})" d="M0 -10L2.3 -2.3L10 0L2.3 2.3L0 10L-2.3 2.3L-10 0L-2.3 -2.3Z" fill="#ffe9a8" opacity="${.5 + rnd() * .5}"/>`).join('') : [[74, 226, 1], [352, 276, .8]].map(([x, y, s]) => `<g ${sh}><path transform="translate(${x} ${y}) scale(${s})" d="M-34 12C-46 12 -44 -4 -32 -4C-30 -18 -10 -20 -5 -9C4 -18 22 -12 20 -1C34 -4 38 12 26 12Z" fill="#fff"/></g>`).join('')
  return [W, H, `<defs><linearGradient id="s" x2="0" y2="1">${L.sky.map((c, i) => `<stop offset="${[0, .36, .66][i]}" stop-color="${c}"/>`).join('')}</linearGradient><filter id="sh" x="-.1" y="-.1" width="1.2" height="1.3"><feDropShadow dy="3" stdDeviation="3" flood-opacity="${L.shade}"/></filter></defs><rect width="${W}" height="${H}" fill="url(#s)"/>${extra}${[[246, 20], [346, 24], [452, 20], [560, 18], [676, 12], [790, 9]].map(([y, a], i) => tear(y, a, L.hills[i], [2, 5, 9, 12, 17, 23][i])).join('')}${grain(W, H, L.grain)}`]
}
/** The curtain belongs to the arch of the hours: its edge is a circle round (195, 463) of the table, radius 459. Here
    the table's (0, 0) is at (60, 130). */
function curtain(L, night) {
  const W = 510, H = 330, cx = 255, cy = 593, r = 459, at = a => [cx + r * Math.sin(a), cy - r * Math.cos(a)], x0 = 57, x1 = 453, yAt = x => cy - Math.sqrt(r * r - (x - cx) ** 2)
  const edge = `M0 0H${W}V${H}H${x1 + 26}C${x1 - 6} 262 ${x1 - 16} 224 ${x1 + 4} ${yAt(x1).toFixed(1)}A${r} ${r} 0 0 0 ${x0} ${yAt(x0).toFixed(1)}C${x0 + 12} 224 ${x0 + 2} 262 ${x0 - 30} ${H}H0Z`, bulbs = range(21, i => at((i - 10) * 2.45 * Math.PI / 180)).filter(([x]) => x > x0 - 4 && x < x1 + 8)
  return [W, H, `<defs><filter id="sh" x="-.1" y="-.1" width="1.2" height="1.3"><feDropShadow dy="4" stdDeviation="4" flood-opacity="${L.shade + .1}"/></filter><radialGradient id="g"><stop stop-color="#ffb84a" stop-opacity=".8"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient><clipPath id="c"><path d="${edge}"/></clipPath></defs><g filter="url(#sh)"><path d="${edge}" fill="${L.cur}"/></g><g clip-path="url(#c)">${range(13, i => `<path d="M${i * 42} -5Q${i * 42 + 5} 130 ${i * 42 - 2} ${H}" stroke="#000" stroke-opacity=".17" stroke-width="6"/><path d="M${i * 42 + 12} -5Q${i * 42 + 17} 130 ${i * 42 + 9} ${H}" stroke="#fff" stroke-opacity=".07" stroke-width="5"/>`).join('')}${grain(W, H, L.grain)}</g><path d="M${x0} ${yAt(x0)}A${r} ${r} 0 0 1 ${x1} ${yAt(x1)}" stroke="#ffd36a" stroke-width="5" stroke-linecap="round"/>${bulbs.map(([x, y]) => `${night ? `<circle cx="${x}" cy="${y}" r="9" fill="url(#g)"/>` : ''}<circle cx="${x}" cy="${y}" r="3" fill="#fff1c0"/>`).join('')}`]
}
const b = await chromium.launch()
for (const [name, L] of Object.entries(LOOK)) for (const [kind, f] of Object.entries({ hills, curtain })) { const [w, h, s] = f(L, name === 'night'), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); await p.setContent(`<body style="margin:0"><svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" style="display:block">${s}</svg>`); await p.screenshot({ path: `${out}/${kind}-${name}.png`, omitBackground: true }); await p.close() }
await b.close()
