// Booster packs, with the real printed fronts. Tear one open along any line, then swipe through the cards.
import { cards, state, save, buzz } from './store.js'
import { SETS, NEXT, BOX, openPack, openBox } from './rules.js'
import { h, iconButton, button, layer } from './ui.js'
import { FoilCard, full, thumb, image, still } from './foil.js'
import { view } from './viewer.js'
import { sfx } from './sound.js'

const LIGHT = { N: ['#cfe0ff', [.3, .4, .6]], R: ['#7fd0ff', [.2, .7, 1]], SR: ['#c58bff', [.7, .35, 1]], UR: ['#ffd24a', [1, .72, .15]], SE: ['#ff6fb5', [1, .3, .7]] }
const wait = ms => new Promise(r => setTimeout(r, still() ? Math.min(ms, 60) : ms))

const front = n => `packs/${n}.webp`
const face = n => [h('img', { class: 'pack-img', src: front(n), alt: '', draggable: 'false' }), h('div', { class: 'pack-shine', style: `-webkit-mask-image:url(${front(n)});mask-image:url(${front(n)})` })]
const pack = n => h('div', { class: 'pack', 'data-set': n }, h('div', { class: 'pack-glow' }), h('div', { class: 'pack-body' }, face(n)), h('div', { class: 'pack-flap', hidden: true }, face(n)), h('div', { class: 'pack-edge' }))
export function packs(settings) {
  const el = h('section', { class: 'tab packs' }); let at = 4
  const got = n => cards.filter(c => c.set === n && state.packs.pulls[c.id]).length
  const row = h('div', { class: 'pack-row' }, SETS.map(s => h('button', { class: 'pack-pick', 'aria-label': `Open ${s.name}`, onclick: () => at === s.n ? opening(s.n, draw) : to(s.n) }, pack(s.n))), h('button', { class: 'pack-pick', 'aria-label': NEXT.name, onclick: () => to(NEXT.n) }, pack(NEXT.n)))
  const words = h('div', { class: 'pack-info' }), to = n => row.children[n - 1].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  function draw() {
    ;[...row.children].forEach((c, i) => c.classList.toggle('on', i + 1 === at))
    if (at === NEXT.n) return words.replaceChildren(h('h2', {}, NEXT.name), h('p', {}, `Set ${NEXT.n}`), h('p', { class: 'quiet' }, `Comes out on ${NEXT.when}`), h('button', { class: 'btn big', disabled: true }, 'Not out yet'))
    const s = SETS[at - 1], all = cards.filter(c => c.set === at).length, n = state.packs.opened[at] || 0
    words.replaceChildren(h('h2', {}, s.name), h('p', {}, `Set ${s.n}, ${s.year}`), h('p', { class: 'quiet' }, n ? `${n} ${n === 1 ? 'pack' : 'packs'} opened, ${got(at)} of ${all} cards pulled` : 'No packs opened yet'), button('Open 1 pack', () => opening(at, draw), 'main big'), button(`Open a box, ${BOX} packs`, () => boxScene(at, draw), 'big'))
  }
  row.onscroll = () => { const mid = row.scrollLeft + row.clientWidth / 2; let best = 0, d = 1e9;[...row.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (x < d) { d = x; best = i } }); if (best + 1 !== at) { at = best + 1; draw() } }
  el.append(h('header', { class: 'bar' }, h('h1', {}, 'Packs'), iconButton('gear', 'Settings', settings)), row, words)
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

/** Counts pulls and says which of them are new. */
function record(set, packs) {
  const news = packs.map(p => p.map(c => { const n = !state.packs.pulls[c.id]; state.packs.pulls[c.id] = (state.packs.pulls[c.id] || 0) + 1; return n }))
  state.packs.opened[set] = (state.packs.opened[set] || 0) + packs.length; save(); return news
}
const BOXES = { 1: '#4b2a9c', 2: '#d3296f', 3: '#2a8ea6', 4: '#262f77' }
/** A booster box: lift the lid, ten packs fly out, then open them one by one or all together. */
function boxScene(set, done) {
  const packs = openBox(set, cards), news = record(set, packs), opened = new Set(), fx = sparks(); let over = false, state_ = 'shut', lift = 0
  const side = cls => h('div', { class: 'bx ' + cls }), lid = h('div', { class: 'bx-lid' }, h('i'), h('i')), box = h('div', { class: 'bx-box', style: `--c:${BOXES[set]};--front:url(${new URL(`packs/box${set}.webp`, document.baseURI)})` }, side('front'), side('back'), side('left'), side('right'), side('floor'), h('div', { class: 'bx-in' }), lid)
  const hint = h('p', { class: 'hint' }, 'Swipe up to open the box'), title = h('h2', { class: 'box-title' }, SETS[set - 1].name), grid = h('div', { class: 'box-packs' }), foot = h('div', { class: 'row box-foot' })
  const stage = h('div', { class: 'opening boxing', style: `--glow:#ffe9a8` }, title, h('div', { class: 'bx-hold' }, box), grid, foot, fx.el, hint, iconButton('close', 'Close', () => close(), 'x')); const close = layer(stage, 'full dark', () => { over = true; done() })
  box.tabIndex = 0; box.setAttribute('role', 'button'); box.setAttribute('aria-label', 'Open the box'); box.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') open() }
  let from = null, turn = -26; const pose = () => { box.style.setProperty('--ry', `${turn}deg`); box.style.setProperty('--lid', `${-lift * 118}deg`) }; pose()
  stage.addEventListener('pointerdown', e => { if (state_ === 'shut' && !e.target.closest('button')) from = [e.clientX, e.clientY, turn] })
  // Sideways turns the box, up lifts the lid. Let go too soon and it falls shut.
  stage.addEventListener('pointermove', e => { if (!from || state_ !== 'shut') return; const dy = from[1] - e.clientY; turn = from[2] + (e.clientX - from[0]) * .5; const was = lift; lift = Math.max(0, Math.min(1, (dy - 12) / 210)); if (Math.floor(lift * 8) !== Math.floor(was * 8)) { sfx.press(); buzz(5) } box.classList.add('now'); hint.classList.add('gone'); pose(); if (lift > .62) open() })
  const drop = () => { if (!from) return; from = null; if (state_ !== 'shut') return; box.classList.remove('now'); lift = 0; turn = -26; pose(); hint.classList.remove('gone') }
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop)
  async function open() {
    if (state_ !== 'shut') return; state_ = 'opening'; from = null; box.classList.remove('now'); hint.classList.add('gone'); lift = 1; turn = 0; pose(); sfx.rip(); buzz(40); box.classList.add('open')
    await wait(480); if (over) return; const b = box.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top; fx.burst(x, y, 60, ['#ffe9a8', '#fff', BOXES[set]], 10, 7); sfx.good(); draw(); grid.classList.add('live')
    // The packs rise out of the box and land in two rows.
    ;[...grid.children].forEach((g, i) => { const r = g.getBoundingClientRect(); g.style.transition = 'none'; g.style.transform = `translate(${x - r.left - r.width / 2}px,${y + 40 - r.top}px) scale(.8)`; g.style.opacity = 0; void g.offsetWidth; g.style.transition = `transform .62s ${i * 75}ms cubic-bezier(.2,.9,.3,1.12),opacity .12s ${i * 75}ms`; g.style.transform = g.style.opacity = ''; setTimeout(() => { if (!over) { sfx.slide(); buzz(6) } }, i * 75) })
    stage.classList.add('dealt'); await wait(1450); if (over) return; state_ = 'packs'; foot.classList.add('live')
  }
  function draw() {
    grid.replaceChildren(...packs.map((p, i) => { const got = opened.has(i), best = p.at(-1); return h('button', { class: 'box-pack' + (got ? ' got r' + best.rarity : ''), 'aria-label': got ? `Pack ${i + 1}: ${best.name}, ${best.rarity}` : `Open pack ${i + 1}`, onclick: () => { if (state_ !== 'packs') return; if (got) return view(best, [...p].reverse()); opening(set, draw, { pulled: p, fresh: news[i], done: () => opened.add(i), label: `Pack ${opened.size + 1} of ${BOX}` }) } }, h('img', { src: got ? thumb(best.id) : front(set), alt: '' }), got && h('span', {}, best.rarity)) }))
    const left = BOX - opened.size; title.textContent = left === BOX || !left ? SETS[set - 1].name : `${left} ${left === 1 ? 'pack' : 'packs'} left`
    foot.replaceChildren(...(left ? [button(left === BOX ? 'Open all 10' : 'Open the rest', () => all()), button('Next pack', () => grid.children[packs.findIndex((_, i) => !opened.has(i))].click(), 'main')] : [button('See all 50 cards', () => all()), button('Done', () => close(), 'main')]))
  }
  function all() {
    packs.forEach((_, i) => opened.add(i)); sfx.rare('UR'); buzz(80); over = true; const order = ['SE', 'UR', 'SR', 'R', 'N'], list = packs.flatMap((p, i) => p.map((c, k) => ({ c, isNew: news[i][k] }))).sort((a, b) => order.indexOf(a.c.rarity) - order.indexOf(b.c.rarity) || a.c.no - b.c.no)
    stage.className = 'opening summary boxed'; stage.replaceChildren(h('div', { class: 'sum' }, h('h2', {}, SETS[set - 1].name), h('p', {}, order.map(r => [r, list.filter(x => x.c.rarity === r).length]).filter(x => x[1]).map(([r, n]) => `${n} ${r}`).join(', ')), h('div', { class: 'pulls' }, list.map(({ c, isNew }, i) => h('button', { class: 'pull r' + c.rarity, style: `--d:${Math.min(i, 14) * 40}ms`, 'aria-label': `${c.name}, ${c.rarity}`, onclick: () => view(c, list.map(x => x.c)) }, h('img', { src: thumb(c.id), alt: '', loading: 'lazy' }), h('span', {}, c.rarity), isNew && h('em', {}, 'New')))), h('div', { class: 'row' }, button('Done', () => close()), button('Open another box', () => { close(); boxScene(set, done) }, 'main'))))
  }
}

/** One pack. inBox brings cards that were already drawn, for a pack from a box. */
function opening(set, done, inBox) {
  const pulled = inBox?.pulled || openPack(set, cards), best = pulled.at(-1).rarity, fresh = inBox?.fresh || record(set, [pulled])[0]
  pulled.forEach(c => image(full(c.id)).catch(() => {}))
  const [glow, glowRgb] = LIGHT[best], fx = sparks(), wrap = pack(set), hint = h('p', { class: 'hint' }, 'Swipe across the pack to tear it open'), trail = h('div', { class: 'trail' }), light = h('div', { class: 'leak' }), bg = h('div', { class: 'reveal-bg' }), label = h('div', { class: 'pull-label', 'aria-live': 'polite' })
  const holder = h('div', { class: 'pack-hold' }, light, wrap, trail)
  const skip = h('button', { class: 'skip', onclick: () => finish() }, 'Skip')
  const stage = h('div', { class: 'opening', style: `--glow:${glow}` }, bg, h('div', { class: 'rays' }), holder, fx.el, label, hint, skip, iconButton('close', 'Close', () => close(), 'x'))
  let foil, under, over = false; const quit = () => { foil?.end(); under?.end(); foil = under = null }, close = layer(stage, 'full dark', () => { over = true; quit(); inBox?.done(); done() })

  // Tearing. The finger draws the tear: it starts at whichever edge is nearest, goes where the finger goes,
  // and the piece on the shorter side folds back from the paper that still holds.
  const [glowEl, body, flap, edge] = ['glow', 'body', 'flap', 'edge'].map(k => wrap.querySelector('.pack-' + k)), RATIO = 1.98
  let path = null, start = '', ripped = false, last = 0, speed = 0, was = null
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
    const line = path.map(([x, y], i) => `${i ? 'L' : 'M'}${x * 100} ${y * 198}`).join('')
    edge.innerHTML = `<svg viewBox="0 0 100 198"><path d="${line}" stroke="${glow}" stroke-width="5" opacity=".55" style="filter:blur(2px)"/><path d="${line}" stroke="#fff" stroke-width="1.1"/></svg>`
  }
  const at = e => { const b = wrap.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
  /** How far across the pack a point is, from the edge where the tear began. */
  const far = q => ({ left: q[0], right: 1 - q[0], top: q[1], bottom: 1 - q[1] })[start]
  const whole = () => { path = null; last = 0; flap.hidden = true; flap.style.transform = body.style.clipPath = edge.innerHTML = ''; glowEl.style.opacity = light.style.opacity = 0; hint.classList.remove('gone') }
  /** Draws the tear as it is now, however long or short. */
  function fold() {
    const q = path.at(-1), { piece, hinge } = loose(); show(piece); const gone = far(q), flat = start === 'left' || start === 'right', up = path[0][flat ? 1 : 0] < .5, turn = Math.min(1, gone * 1.25)
    flap.style.transformOrigin = `${(q[0] + hinge[0]) * 50}% ${(q[1] + hinge[1]) * 50}%`
    flap.style.transform = flat ? `perspective(900px) rotateY(${(start === 'left' ? 1 : -1) * turn * 46}deg) rotateZ(${(start === 'left' ? 1 : -1) * (up ? 1 : -1) * turn * 15}deg)` : `perspective(900px) rotateX(${(start === 'top' ? -1 : 1) * turn * 40}deg) rotateZ(${(start === 'top' ? 1 : -1) * (up ? -1 : 1) * turn * 11}deg)`
    const b = wrap.getBoundingClientRect(), o = holder.getBoundingClientRect(); light.style.opacity = gone * .9; light.style.left = `${b.left - o.left + q[0] * b.width}px`; light.style.top = `${b.top - o.top + q[1] * b.height}px`; return gone
  }
  holder.onpointerdown = e => { if (ripped || holder.on) return; holder.setPointerCapture(e.pointerId); holder.on = at(e); speed = 0; was = null; hint.classList.add('gone') }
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
    const px = far(p) * (start === 'left' || start === 'right' ? wrap.offsetWidth : wrap.offsetHeight); if (was) speed = speed * .55 + (px - was[0]) / Math.max(1, e.timeStamp - was[1]) * .45; was = [px, e.timeStamp]
    const way = far(p) - far(path.at(-1)); Object.assign(trail.style, { left: `${e.clientX}px`, top: `${e.clientY}px`, opacity: 1 })
    if (way < -.012 && path.length > 1) {
      // Going back along the tear closes it again, all the way to where it began.
      while (path.length > 1 && far(path.at(-1)) > Math.max(0, far(p))) path.pop()
      if (path.length < 2) { const o = path; whole(); path = o; hint.classList.add('gone'); return }
      const gone = fold(); if (last - gone > .07) { last = gone; sfx.press(); buzz(4) } return
    }
    if (way < .014) return
    const q = [inside(p[0]), inside(p[1])]; path.push(...rough(path.at(-1), q)); const gone = fold(), flat = start === 'left' || start === 'right'
    if (gone - last > .07) { last = gone; sfx.crackle(); buzz(6); fx.burst(e.clientX, e.clientY, 5, [glow, '#fff'], 4, 4) }
    // Through to another edge: the far side, or a corner torn off.
    if (gone > .95 || (gone > .22 && (flat ? q[1] <= .012 || q[1] >= .988 : q[0] <= .012 || q[0] >= .988))) rip()
  }
  holder.onpointerup = holder.onpointercancel = async e => {
    trail.style.opacity = 0; holder.on = null; if (ripped) return; if (!path || path.length < 2) { path = null; hint.classList.remove('gone'); return }
    const gone = far(path.at(-1)); if (e.type === 'pointerup' && (gone > .72 || (speed > .6 && gone > .14))) return rip()
    // Not far enough: the paper settles back.
    const mine = path, step = Math.max(1, Math.ceil(path.length / 11)); while (path === mine && !holder.on && path.length > 1 && !over) { path.splice(-step); if (path.length < 2) break; fold(); await new Promise(requestAnimationFrame) } if (path === mine && !ripped && !holder.on) { sfx.press(); whole() }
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
  // The cards. Each lies face up under the one before it: swipe the front one away to get to the next. Only the
  // last one can be turned and looked at. Something rare waits as a glowing white card.
  const RARE = ['SR', 'UR', 'SE']
  function go() {
    holder.remove(); let n = 0, busy = true
    const make = () => { const f = new FoilCard({ size: .74, zoom: false, onDrag: (dx, dy) => pull(f, dx, dy) }); f.fixed = true; f.glide = .16; f.el.setAttribute('aria-label', 'Card'); f.el.addEventListener('pointerup', () => drop(f)); f.el.addEventListener('pointercancel', () => drop(f)); return f }
    foil = make(); under = make(); const box = h('div', { class: 'reveal' }, under.el, foil.el); stage.insertBefore(box, fx.el)
    const tag = () => { const c = pulled[n]; label.replaceChildren(h('b', {}, c.name), h('span', { class: 'r' + c.rarity }, c.rarity), ...(fresh[n] ? [h('em', {}, 'New')] : [])); label.classList.add('in') }
    const lay = async () => { under.level(); under.ready = 0; under.x = under.X = under.y = under.Y = under.rz = 0; under.z = under.Z = .965; under.veil = 0; under.el.style.zIndex = 9; const c = pulled[n + 1]; under.el.hidden = !c; if (!c) return; if (RARE.includes(c.rarity)) { under.veil = 1; under.glow = LIGHT[c.rarity][1]; stage.classList.add('near') } await under.show(c) }
    let hx = 0, hy = 0, t0 = 0
    const pull = (f, dx, dy) => { if (busy || f !== foil || !foil.fixed) return; if (!t0) t0 = performance.now(); hx += dx; hy += dy; const u = 2 / foil.el.clientHeight; foil.X = hx * u; foil.Y = -hy * u * .7; foil.rz = -hx * .0011; foil.glide = .6; hint.classList.add('gone') }
    const drop = f => { if (f !== foil || !foil.fixed) return; const far = Math.hypot(hx, hy), fast = far / Math.max(1, performance.now() - t0), dir = [hx / (far || 1), hy / (far || 1)]; hx = hy = 0; t0 = 0; foil.glide = .2; if (busy) return; if (far > innerWidth * .2 || (far > 24 && fast > .45)) return next(dir); foil.X = foil.Y = 0; foil.rz = 0 }
    async function next(dir = [-1, 0]) {
      if (busy || over || n >= pulled.length - 1) return; busy = true; label.classList.remove('in'); sfx.slide(); buzz(8)
      const gone = foil; gone.glide = .2; gone.X = dir[0] * 2.4; gone.Y = -dir[1] * 2.6; gone.rz = -dir[0] * .35; n++
      const now = under; now.el.style.zIndex = 11; gone.el.style.zIndex = 12; now.Z = 1; foil = now; under = gone; await wait(RARE.includes(pulled[n].rarity) ? 330 : 190); if (over) return
      await arrive(); if (over) return; lay()
    }
    async function arrive() {
      const c = pulled[n], end = n === pulled.length - 1, centre = [innerWidth / 2, innerHeight * .5]
      if (RARE.includes(c.rarity)) await shine(c, centre); else { if (c.rarity === 'R') { foil.flash = .35; fx.burst(...centre, 12, [LIGHT.R[0], '#fff'], 6, 5); sfx.good() } tag(); busy = false }
      if (over) return; if (end) { foil.fixed = false; hint.textContent = 'Drag the card to turn it in the light'; stage.classList.add('last'); skip.textContent = inBox ? 'Back to the box' : 'Results' } else hint.textContent = 'Swipe to the next card'
      hint.classList.remove('gone')
    }
    async function shine(c, centre) {
      const top = c.rarity !== 'SR'; bg.style.backgroundImage = `url(${full(c.id)})`
      if (top) for (let i = 0; i < 6 && !over; i++) { buzz(10 + i * 8); foil.rz = (i % 2 ? 1 : -1) * .012 * (i + 1); await wait(85) }
      if (over) return; foil.rz = 0; foil.veil = 0; foil.flash = 1; foil.glow = [0, 0, 0]; stage.classList.remove('near'); stage.classList.add('glory', c.rarity); sfx.rare(c.rarity); buzz(top ? 120 : 50); fx.burst(...centre, top ? 150 : 60, c.rarity === 'SE' ? rainbow : [LIGHT[c.rarity][0], '#fff'], top ? 15 : 10, top ? 10 : 7)
      if (top && !still()) {
        // Into the picture: close on the art, drift across it, and back out to the whole card.
        foil.glide = .06; foil.Z = 2.4; foil.X = .28; foil.Y = -.7; await wait(850); if (over) return; foil.glide = .022; foil.X = -.3; foil.Y = -.25; await wait(1300); if (over) return; foil.glide = .08; foil.level(); fx.burst(...centre, 60, c.rarity === 'SE' ? rainbow : ['#fff', LIGHT[c.rarity][0]], 9, 6); await wait(420)
      } else await wait(300)
      if (over) return; foil.glide = .16; tag(); busy = false
    }
    addEventListener('keydown', stage.keys = e => { if (over) return removeEventListener('keydown', stage.keys); if (e.key === 'ArrowRight' || e.key === ' ') next() })
    // The first card rises out of the pack.
    ;(async () => { await foil.show(pulled[0]); if (over) return; foil.el.style.zIndex = 11; foil.y = -1.5; foil.Y = 0; foil.z = .6; foil.Z = 1; sfx.slide(); lay(); await wait(360); if (!over) arrive() })()
  }
  function finish() {
    if (over) return; over = true; quit(); if (inBox) return close(); stage.className = 'opening summary'; const again = () => { close(); opening(set, done) }
    stage.replaceChildren(bg, h('div', { class: 'sum' }, h('h2', {}, SETS[set - 1].name), h('div', { class: 'pulls' }, pulled.map((c, i) => h('button', { class: 'pull r' + c.rarity, style: `--d:${i * 70}ms`, 'aria-label': `${c.name}, ${c.rarity}`, onclick: () => view(c, pulled) }, h('img', { src: thumb(c.id), alt: '' }), h('span', {}, c.rarity), fresh[i] && h('em', {}, 'New')))), h('div', { class: 'row' }, button('Done', () => close()), button('Open another', again, 'main'))))
    bg.style.backgroundImage = `url(${full(pulled.at(-1).id)})`; bg.style.opacity = .35
  }
}
