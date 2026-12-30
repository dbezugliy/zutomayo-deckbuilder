// Booster packs, for fun. Tear one open along any line, then go through the cards.
import { cards, state, save, buzz } from './store.js'
import { SETS, openPack } from './rules.js'
import { h, iconButton, button, layer } from './ui.js'
import { FoilCard, full, thumb, image, still } from './foil.js'
import { view } from './viewer.js'
import { sfx } from './sound.js'

const COVER = { 1: '1st_1', 2: '2nd_1', 3: '3rd_1', 4: '4th_1' }
const LIGHT = { N: ['#cfe0ff', [.3, .4, .6]], R: ['#7fd0ff', [.2, .7, 1]], SR: ['#c58bff', [.7, .35, 1]], UR: ['#ffd24a', [1, .72, .15]], SE: ['#ff6fb5', [1, .3, .7]] }
const wait = ms => new Promise(r => setTimeout(r, still() ? Math.min(ms, 60) : ms))

function face(set) {
  const s = SETS[set - 1]
  return h('div', { class: 'pack-face', style: `--art:url(${full(COVER[set])})` }, h('div', { class: 'pack-art' }), h('div', { class: 'pack-words' }, h('b', {}, s.name), h('span', {}, 'ZUTOMAYO CARD'), h('span', {}, '5 cards')))
}
function pack(set) {
  return h('div', { class: 'pack', 'data-set': set }, h('div', { class: 'pack-glow' }), h('div', { class: 'pack-body' }, face(set)), h('div', { class: 'pack-flap', hidden: true }, face(set)), h('div', { class: 'pack-edge' }))
}
export function packs(settings) {
  const el = h('section', { class: 'tab packs' }); let at = 4
  const got = n => cards.filter(c => c.set === n && state.packs.pulls[c.id]).length
  const row = h('div', { class: 'pack-row' }, SETS.map(s => h('button', { class: 'pack-pick', 'aria-label': `Open ${s.name}`, onclick: () => at === s.n ? opening(s.n, draw) : to(s.n) }, pack(s.n))))
  const words = h('div', { class: 'pack-info' }), to = n => row.children[n - 1].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  function draw() {
    const s = SETS[at - 1], all = cards.filter(c => c.set === at).length, n = state.packs.opened[at] || 0
    words.replaceChildren(h('h2', {}, s.name), h('p', {}, `Set ${s.n}, ${s.year}`), h('p', { class: 'quiet' }, n ? `${n} ${n === 1 ? 'pack' : 'packs'} opened, ${got(at)} of ${all} cards pulled` : 'No packs opened yet'), button('Open a pack', () => opening(at, draw), 'main big'))
    ;[...row.children].forEach((c, i) => c.classList.toggle('on', i + 1 === at))
  }
  row.onscroll = () => { const mid = row.scrollLeft + row.clientWidth / 2; let best = 0, d = 1e9;[...row.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (x < d) { d = x; best = i } }); if (best + 1 !== at) { at = best + 1; draw() } }
  el.append(h('header', { class: 'bar' }, h('h1', {}, 'Packs'), iconButton('gear', 'Settings', settings)), row, words, h('p', { class: 'quiet small pad' }, 'Just for fun: pulls do not change the cards you own. Each pack has at least 2 foils, one of them SR or better, like the real ones. The exact odds are not published, so these follow reported box openings. Set 5, Duet Suite, comes out on 15 January 2027.'))
  el.draw = () => { draw(); requestAnimationFrame(() => { row.scrollLeft = row.children[at - 1].offsetLeft + row.children[at - 1].offsetWidth / 2 - row.clientWidth / 2 }) }
  return el
}

/** Falling sparks and streaks on their own canvas. */
function sparks() {
  const el = h('canvas', { class: 'sparks' }), c = el.getContext('2d'); let list = [], on = false
  const frame = () => {
    const r = Math.min(devicePixelRatio || 1, 2); if (el.width !== el.clientWidth * r) { el.width = el.clientWidth * r; el.height = el.clientHeight * r }
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, el.clientWidth, el.clientHeight); c.globalCompositeOperation = 'lighter'
    list = list.filter(p => (p.life -= .016) > 0); for (const p of list) { p.x += p.vx; p.y += p.vy; p.vx *= .975; p.vy = p.vy * .975 + p.g; p.a += p.va; const k = Math.min(1, p.life * 1.6) * (p.tw ? .55 + .45 * Math.sin(p.life * 22) : 1), s = p.s; c.globalAlpha = k; c.fillStyle = p.c; c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? s * .22 : s; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } c.fill(); c.restore() }
    if (list.length) requestAnimationFrame(frame); else { on = false; c.clearRect(0, 0, el.width, el.height) }
  }
  const burst = (x, y, n, colors, power = 9, size = 7) => { if (still()) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (.25 + Math.random()); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .05, a, va: (Math.random() - .5) * .1, s: size * (.4 + Math.random()), life: .7 + Math.random() * 1.1, c: colors[i % colors.length], tw: i % 2 }) } if (!on) { on = true; requestAnimationFrame(frame) } }
  return { el, burst }
}
const rainbow = ['#ff5f8f', '#ffd24a', '#6bffb0', '#66c8ff', '#c58bff', '#ffffff']

function opening(set, done) {
  const pulled = openPack(set, cards), best = pulled.at(-1).rarity, fresh = pulled.map(c => !state.packs.pulls[c.id])
  state.packs.opened[set] = (state.packs.opened[set] || 0) + 1; for (const c of pulled) state.packs.pulls[c.id] = (state.packs.pulls[c.id] || 0) + 1; save()
  pulled.forEach(c => image(full(c.id)).catch(() => {}))
  const [glow, glowRgb] = LIGHT[best], fx = sparks(), wrap = pack(set), hint = h('p', { class: 'hint' }, 'Tear it open any way you like'), trail = h('div', { class: 'trail' }), light = h('div', { class: 'leak' }), bg = h('div', { class: 'reveal-bg' }), label = h('div', { class: 'pull-label', 'aria-live': 'polite' })
  const holder = h('div', { class: 'pack-hold' }, light, wrap, trail)
  const skip = h('button', { class: 'skip', onclick: () => finish() }, 'Skip')
  const stage = h('div', { class: 'opening', style: `--glow:${glow}` }, bg, h('div', { class: 'rays' }), holder, fx.el, label, hint, skip, iconButton('close', 'Close', () => close(), 'x'))
  let foil, over = false; const close = layer(stage, 'full dark', () => { over = true; foil?.end(); done() })

  // Tearing. The finger draws the tear: it starts at whichever edge is nearest, goes where the finger goes,
  // and the piece on the shorter side folds back from the paper that still holds.
  const [glowEl, body, flap, edge] = ['glow', 'body', 'flap', 'edge'].map(k => wrap.querySelector('.pack-' + k)), RATIO = 1.62
  let path = null, start = '', ripped = false, last = 0
  const poly = p => p.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(',')
  const area = p => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y }, 0)) / 2
  const inside = v => Math.max(0, Math.min(1, v))
  /** How far along the edge a point is, clockwise from the top left corner, and the corners passed between two points. */
  const lap = ([x, y]) => y <= 0 ? x : x >= 1 ? 1 + y : y >= 1 ? 3 - x : 4 - y
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]]
  const round = (from, to) => { let a = lap(from), b = lap(to); if (b <= a) b += 4; return [1, 2, 3, 4, 5, 6, 7].filter(c => c > a && c < b).map(c => CORNERS[c % 4]) }
  /** Torn paper is never a clean line. */
  function rough([x, y], [u, v]) { const n = Math.max(1, Math.round(Math.hypot(u - x, (v - y) * RATIO) / .022)), out = []; for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? (Math.random() - .5) * .016 : 0; out.push([x + (u - x) * k + j * (v - y ? 1 : .3), y + (v - y) * k + j * .7]) } return out }
  /** The piece coming loose while the tear is still going: back to the edge straight from the tip. */
  function loose() { const [x, y] = path.at(-1), s = path[0]; const hinge = start === 'left' || start === 'right' ? [x, s[1] < .5 ? 0 : 1] : [s[0] < .5 ? 0 : 1, y], corner = start === 'left' || start === 'right' ? [start === 'left' ? 0 : 1, hinge[1]] : [hinge[0], start === 'top' ? 0 : 1]; return { piece: [...path, hinge, corner], hinge } }
  function show(piece, done) {
    body.style.clipPath = `polygon(evenodd,0% 0%,100% 0%,100% 100%,0% 100%,0% 0%,${poly([...piece, piece[0]])},0% 0%)`; flap.hidden = false; flap.style.clipPath = `polygon(${poly(piece)})`; glowEl.style.clipPath = `polygon(${poly(piece)})`; glowEl.style.opacity = 1
    // A bright rim of bare paper along both sides of the tear.
    const line = path.map(([x, y], i) => `${i ? 'L' : 'M'}${x * 100} ${y * 162}`).join('')
    edge.innerHTML = `<svg viewBox="0 0 100 162"><path d="${line}" stroke="${glow}" stroke-width="5" opacity=".55" style="filter:blur(2px)"/><path d="${line}" stroke="#fff" stroke-width="1.1"/></svg>`
  }
  const at = e => { const b = wrap.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
  holder.onpointerdown = e => { if (ripped) return; holder.setPointerCapture(e.pointerId); holder.on = at(e); hint.classList.add('gone') }
  holder.onpointermove = e => {
    const p = at(e); if (ripped) return; if (!holder.on) { wrap.style.setProperty('--ry', `${(p[0] - .5) * 14}deg`); return }
    if (!path) {
      // Swiping in from outside starts where the finger crosses the edge; starting on the pack starts at the nearest one.
      const o = holder.on, from = [inside(o[0]), inside(o[1])], out = o[0] < 0 || o[0] > 1 || o[1] < 0 || o[1] > 1, moved = Math.hypot(p[0] - o[0], (p[1] - o[1]) * RATIO)
      if (moved < .04) return; const go = [p[0] - o[0], (p[1] - o[1]) * RATIO], flat = Math.abs(go[0]) > Math.abs(go[1])
      if (out && (p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1)) { holder.on = p; return }
      start = out ? o[0] < 0 ? 'left' : o[0] > 1 ? 'right' : o[1] < 0 ? 'top' : 'bottom' : flat ? go[0] > 0 ? 'left' : 'right' : go[1] > 0 ? 'top' : 'bottom'
      const slope = flat ? go[1] / RATIO / go[0] : go[0] / (go[1] / RATIO)
      path = [start === 'left' ? [0, inside(from[1] - (out ? 0 : from[0] * slope))] : start === 'right' ? [1, inside(from[1] + (out ? 0 : (1 - from[0]) * slope))] : start === 'top' ? [inside(from[0] - (out ? 0 : from[1] * slope)), 0] : [inside(from[0] + (out ? 0 : (1 - from[1]) * slope)), 1]]
      if (start === 'left' || start === 'right') path[0][1] = Math.max(.03, Math.min(.97, path[0][1])); else path[0][0] = Math.max(.05, Math.min(.95, path[0][0]))
    }
    const tip = path.at(-1), way = { left: p[0] - tip[0], right: tip[0] - p[0], top: p[1] - tip[1], bottom: tip[1] - p[1] }[start]; if (way < .014) return
    const q = [inside(p[0]), inside(p[1])]; path.push(...rough(tip, q)); const { piece, hinge } = loose(); show(piece)
    const gone = { left: q[0], right: 1 - q[0], top: q[1], bottom: 1 - q[1] }[start], flat = start === 'left' || start === 'right', up = path[0][flat ? 1 : 0] < .5
    flap.style.transformOrigin = `${(q[0] + hinge[0]) * 50}% ${(q[1] + hinge[1]) * 50}%`; const turn = Math.min(1, gone * 1.25)
    flap.style.transform = flat ? `perspective(900px) rotateY(${(start === 'left' ? 1 : -1) * turn * 46}deg) rotateZ(${(start === 'left' ? 1 : -1) * (up ? 1 : -1) * turn * 15}deg)` : `perspective(900px) rotateX(${(start === 'top' ? -1 : 1) * turn * 40}deg) rotateZ(${(start === 'top' ? 1 : -1) * (up ? -1 : 1) * turn * 11}deg)`
    light.style.opacity = gone * .9; light.style.left = `${e.clientX - holder.getBoundingClientRect().left}px`; light.style.top = `${e.clientY - holder.getBoundingClientRect().top}px`
    Object.assign(trail.style, { left: `${e.clientX}px`, top: `${e.clientY}px`, opacity: 1 }); if (gone - last > .07) { last = gone; sfx.crackle(); buzz(6); fx.burst(e.clientX, e.clientY, 5, [glow, '#fff'], 4, 4) }
    // Through to another edge: the far side, or a corner torn off.
    if (gone > .95 || (gone > .22 && (flat ? q[1] <= .012 || q[1] >= .988 : q[0] <= .012 || q[0] >= .988))) rip()
  }
  holder.onpointerup = holder.onpointercancel = () => {
    trail.style.opacity = 0; holder.on = null; if (!path || ripped) { if (!ripped) hint.classList.remove('gone'); return }
    if (last > .6) return rip(); path = null; last = 0; flap.hidden = true; flap.style.transform = body.style.clipPath = edge.innerHTML = ''; glowEl.style.opacity = light.style.opacity = 0; hint.classList.remove('gone')
  }
  wrap.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !ripped) { start = 'left'; path = [[0, .1], ...rough([0, .1], [1, .1])]; rip() } }; wrap.tabIndex = 0; wrap.setAttribute('role', 'button'); wrap.setAttribute('aria-label', 'Tear the pack open')

  async function rip() {
    if (ripped) return; ripped = true; trail.style.opacity = 0; hint.classList.add('gone'); sfx.rip(); buzz(40)
    // Finish the tear at the edge it was heading for, then let the smaller piece fly.
    const [x, y] = path.at(-1), d = { left: x, right: 1 - x, top: y, bottom: 1 - y }; const ends = { left: [0, y], right: [1, y], top: [x, 0], bottom: [x, 1] }, to = Object.keys(d).filter(k => k !== start).sort((a, b) => d[a] - d[b])[0], far = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[start]
    path.push(...rough(path.at(-1), ends[d[to] < .03 ? to : far])); const s = path[0], e = path.at(-1), one = [...path, ...round(e, s)], two = [...path, ...round(s, e).reverse()], piece = area(one) < area(two) ? one : two
    show(piece); const mid = piece.reduce((a, p) => [a[0] + p[0] / piece.length, a[1] + p[1] / piece.length], [0, 0]), away = [mid[0] - .5, mid[1] - .5], len = Math.hypot(...away) || 1, b = wrap.getBoundingClientRect(), centre = path[path.length >> 1]
    flap.style.transition = 'transform .6s cubic-bezier(.25,.3,.7,1),opacity .5s .12s'; flap.style.transformOrigin = `${mid[0] * 100}% ${mid[1] * 100}%`; requestAnimationFrame(() => { flap.style.transform = `perspective(900px) translate(${away[0] / len * 95}vw,${away[1] / len * 62}vh) rotateX(${away[1] * 90}deg) rotateZ(${(away[0] || .3) * 90}deg)`; flap.style.opacity = 0 })
    Object.assign(light.style, { opacity: 1, left: `${b.left - holder.getBoundingClientRect().left + centre[0] * b.width}px`, top: `${b.top - holder.getBoundingClientRect().top + centre[1] * b.height}px` }); stage.classList.add('torn'); fx.burst(b.left + centre[0] * b.width, b.top + centre[1] * b.height, best === 'SR' ? 40 : 90, best === 'SE' ? rainbow : [glow, '#fff'], 11)
    await wait(520); if (over) return; stage.classList.add('drop'); await wait(260); if (over) return; go()
  }
  function go() {
    holder.remove(); let n = 0, busy = false
    foil = new FoilCard({ size: .74, zoom: false, onTap: () => next() }); foil.glide = .13
    const behind = h('div', { class: 'behind' }, pulled.slice(1).map((_, i) => h('i', { style: `--k:${i + 1}` })))
    stage.insertBefore(h('div', { class: 'reveal' }, behind, foil.el), fx.el); foil.el.setAttribute('aria-label', 'Card. Tap for the next one.')
    let down = null
    foil.el.addEventListener('pointerdown', e => down = [e.clientX, e.clientY, e.timeStamp]); foil.el.addEventListener('pointerup', e => { if (down && down[1] - e.clientY > 90 && e.timeStamp - down[2] < 350) next() })
    const tag = c => { label.replaceChildren(h('b', {}, c.name), h('span', { class: 'r' + c.rarity }, c.rarity), ...(fresh[n] ? [h('em', {}, 'New')] : [])); label.classList.add('in') }
    async function put() {
      busy = true; const c = pulled[n], big = ['SR', 'UR', 'SE'].includes(c.rarity), centre = [innerWidth / 2, innerHeight * .5]
      ;[...behind.children].forEach((x, i) => x.hidden = i >= pulled.length - 1 - n); label.classList.remove('in')
      foil.level(); foil.ready = 0; await foil.show(c); if (over) return
      foil.y = n ? -.12 : -1.6; foil.Y = 0; foil.x = foil.X = 0; foil.z = n ? .93 : .6; foil.Z = 1
      if (!big) { foil.face = foil.faceNow = 0; if (c.rarity === 'R') { foil.flash = .35; fx.burst(...centre, 12, [LIGHT.R[0], '#fff'], 6, 5) } sfx.slide(); tag(c); await wait(180); busy = false; return }
      // The good card comes face down, with its colour at the edges. Then it turns over.
      stage.classList.add('hush'); foil.idle = false; foil.face = foil.faceNow = Math.PI; foil.glow = LIGHT[c.rarity][1]; sfx.slide(); buzz(20); hint.textContent = 'Tap to turn it over'; hint.classList.remove('gone'); busy = false; turnOver = () => flip(c, centre)
    }
    let turnOver = null
    async function flip(c, centre) {
      turnOver = null; busy = true; hint.classList.add('gone'); const top = c.rarity !== 'SR'; bg.style.backgroundImage = `url(${full(c.id)})`
      if (top) { foil.Z = .86; for (let i = 0; i < 5 && !over; i++) { buzz(12 + i * 6); foil.rz = (i % 2 ? 1 : -1) * .02 * (i + 1); await wait(110) } foil.rz = 0 }
      if (over) return; foil.soft = .1; foil.face = 0; sfx.flip(); await wait(260); if (over) return
      foil.flash = 1; stage.classList.remove('hush'); stage.classList.add('glory', c.rarity); sfx.rare(c.rarity); buzz(top ? 120 : 50); fx.burst(...centre, top ? 150 : 60, c.rarity === 'SE' ? rainbow : [LIGHT[c.rarity][0], '#fff'], top ? 15 : 10, top ? 10 : 7)
      if (top && !still()) {
        // Into the picture: close on the art, drift across it, and back out to the whole card.
        foil.glide = .06; foil.Z = 2.5; foil.X = .28; foil.Y = -.75; await wait(900); if (over) return; foil.glide = .022; foil.X = -.3; foil.Y = -.25; await wait(1700); if (over) return; foil.glide = .07; foil.level(); fx.burst(...centre, 60, c.rarity === 'SE' ? rainbow : ['#fff', LIGHT[c.rarity][0]], 9, 6); await wait(500)
      } else await wait(420)
      if (over) return; foil.glide = .13; foil.idle = true; tag(c); hint.textContent = 'Drag the card to move the light'; hint.classList.remove('gone'); busy = false
    }
    async function next() {
      if (busy || over) return; if (turnOver) return turnOver()
      if (n === pulled.length - 1) return finish(); busy = true; hint.classList.add('gone'); buzz(8); foil.glide = .2; foil.Y = 2.4; foil.X = .5; foil.rz = -.25; await wait(190); foil.rz = 0; foil.glide = .13; if (over) return; n++; put()
    }
    put()
  }
  function finish() {
    if (over) return; over = true; foil?.end(); foil = null; stage.className = 'opening summary'; const again = () => { close(); opening(set, done) }
    stage.replaceChildren(bg, h('div', { class: 'sum' }, h('h2', {}, SETS[set - 1].name), h('div', { class: 'pulls' }, pulled.map((c, i) => h('button', { class: 'pull r' + c.rarity, style: `--d:${i * 70}ms`, 'aria-label': `${c.name}, ${c.rarity}`, onclick: () => view(c, pulled) }, h('img', { src: thumb(c.id), alt: '' }), h('span', {}, c.rarity), fresh[i] && h('em', {}, 'New')))), h('div', { class: 'row' }, button('Done', () => close()), button('Open another', again, 'main'))))
    bg.style.backgroundImage = `url(${full(pulled.at(-1).id)})`; bg.style.opacity = .35
  }
}
