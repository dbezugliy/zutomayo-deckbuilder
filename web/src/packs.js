// Booster packs, with the real printed fronts. Tear one open along any line, then swipe through the cards.
import { cards, state, save, buzz } from './store.js'
import { SETS, NEXT, BOX, openPack, openBox } from './rules.js'
import { h, iconButton, button, layer } from './ui.js'
import { FoilCard, full, thumb, image, still } from './foil.js'
import { view, explain } from './viewer.js'
import { sfx } from './sound.js'

const LIGHT = { N: ['#cfe0ff', [.3, .4, .6]], R: ['#7fd0ff', [.2, .7, 1]], SR: ['#c58bff', [.7, .35, 1]], UR: ['#ffd24a', [1, .72, .15]], SE: ['#ff6fb5', [1, .3, .7]] }
const wait = ms => new Promise(r => setTimeout(r, still() ? Math.min(ms, 60) : ms))

const front = n => `packs/${n}.webp`
const face = n => [h('img', { class: 'pack-img', src: front(n), alt: '', draggable: 'false' }), h('div', { class: 'pack-shine', style: `-webkit-mask-image:url(${front(n)});mask-image:url(${front(n)})` })]
const pack = n => h('div', { class: 'pack', 'data-set': n }, h('div', { class: 'pack-glow' }), h('div', { class: 'pack-body' }, face(n)), h('div', { class: 'pack-flap', hidden: true }, face(n)), h('div', { class: 'pack-edge' }))
export function packs(settings) {
  const el = h('section', { class: 'tab packs' }); let at = 4
  const row = h('div', { class: 'pack-row' }, SETS.map(s => h('button', { class: 'pack-pick', 'aria-label': `Open ${s.name}`, onclick: () => at === s.n ? opening(s.n, draw) : to(s.n) }, pack(s.n))), h('button', { class: 'pack-pick', 'aria-label': NEXT.name, onclick: () => to(NEXT.n) }, pack(NEXT.n)))
  const words = h('div', { class: 'pack-info' }), to = n => row.children[n - 1].scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  function draw() {
    ;[...row.children].forEach((c, i) => c.classList.toggle('on', i + 1 === at))
    if (at === NEXT.n) return words.replaceChildren(h('h2', { class: 'one' }, NEXT.name), h('p', {}, `Set ${NEXT.n}, out ${NEXT.when}`), h('div', { class: 'pack-acts' }, h('button', { class: 'btn big', disabled: true }, 'Not out yet')))
    const s = SETS[at - 1]
    words.replaceChildren(h('h2', { class: 'one' }, s.name), h('p', {}, `Set ${s.n}, ${s.year}`), h('div', { class: 'pack-acts' }, button('Open pack', () => opening(at, draw), 'main big'), button('Open box', () => boxScene(at, draw), 'main big')))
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
/** A booster box: turn it any way you like, lift the lid, and the ten packs come out together. */
function boxScene(set, done) {
  const packs = openBox(set, cards), news = record(set, packs), opened = new Set(), fx = sparks(); let over = false, state_ = 'shut', lift = 0
  const side = cls => h('div', { class: 'bx ' + cls }), printed = () => h('span', { class: 'bx-name' }, SETS[set - 1].name), lid = h('div', { class: 'bx-lid' }, h('i'), h('i', {}, printed()), h('b', { class: 't' }), h('b', { class: 'l' }), h('b', { class: 'r' }), h('div', { class: 'bx-tuck' }, h('i'), h('i'))), box = h('div', { class: 'bx-box', style: `--c:${BOXES[set]};--front:url(${new URL(`packs/box${set}.webp`, document.baseURI)});--back-art:url(${new URL(`packs/back${set}.webp`, document.baseURI)})` }, side('front'), side('back'), side('left'), side('right'), h('div', { class: 'bx floor' }, printed()), h('div', { class: 'bx-in' }), h('div', { class: 'bx-ear l' }), h('div', { class: 'bx-ear r' }), h('div', { class: 'bx-rim' }), ['f', 'b', 'l', 'r'].map(k => h('div', { class: 'bx-wall ' + k })), h('div', { class: 'bx-packs' }, packs.map((_, i) => h('i', { style: `--i:${i};background-image:url(${new URL(front(set), document.baseURI)})` }))), lid)
  const hint = h('p', { class: 'hint' }, 'Turn it to look around. Swipe up to open.'), title = h('h2', { class: 'box-title' }, SETS[set - 1].name), grid = h('div', { class: 'box-packs' }), foot = h('div', { class: 'row box-foot' })
  const stage = h('div', { class: 'opening boxing', style: `--glow:#ffe9a8` }, title, h('div', { class: 'bx-hold' }, box), grid, foot, fx.el, hint, iconButton('close', 'Close', () => close(), 'x')); const close = layer(stage, 'full dark', () => { over = true; done() })
  box.tabIndex = 0; box.setAttribute('role', 'button'); box.setAttribute('aria-label', 'Open the box'); box.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') open() }
  let from = null, way = '', turn = -26, tip = -14
  const pose = () => { box.style.setProperty('--ry', `${turn}deg`); box.style.setProperty('--rx', `${tip}deg`); box.style.setProperty('--lid', `${-lift * 118}deg`); box.style.setProperty('--open', lift); box.style.setProperty('--ears', Math.max(0, (lift - .3) / .7)) }; pose()
  stage.addEventListener('pointerdown', e => { if (state_ === 'shut' && !from && !e.target.closest('button')) { from = [e.clientX, e.clientY, turn, tip, e.pointerId]; way = '' } })
  // The first movement decides: straight up lifts the lid, anything else turns the box, and it stays how it is left.
  stage.addEventListener('pointermove', e => {
    if (!from || state_ !== 'shut' || e.pointerId !== from[4]) return; const dx = e.clientX - from[0], dy = e.clientY - from[1]
    if (!way) { if (Math.hypot(dx, dy) < 9) return; way = -dy > Math.abs(dx) * 1.5 ? 'open' : 'turn'; box.classList.add('now'); hint.classList.add('gone') }
    if (way === 'turn') { turn = from[2] + dx * .6; tip = Math.max(-80, Math.min(80, from[3] - dy * .4)); return pose() }
    const was = lift; lift = Math.max(0, Math.min(1, (-dy - 14) / 200)); if (Math.floor(lift * 10) > Math.floor(was * 10)) { sfx.crackle(); buzz(6); const b = lid.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height / 2, 3, ['#fff', BOXES[set]], 3, 3) } pose(); if (lift > .6) open()
  })
  const drop = e => { if (!from || e.pointerId !== from[4]) return; from = null; if (state_ !== 'shut') return; box.classList.remove('now'); if (lift) { lift = 0; sfx.press() } pose(); hint.classList.remove('gone') }
  stage.addEventListener('pointerup', drop); stage.addEventListener('pointercancel', drop)
  async function open() {
    if (state_ !== 'shut') return; state_ = 'opening'; from = null; box.classList.remove('now'); hint.classList.add('gone'); sfx.rip(); buzz(40)
    // The lid swings back and we lean over to look inside, where the ten packs stand in a row.
    lift = 1; turn = Math.round(turn / 360) * 360; tip = -40; pose(); await wait(650); if (over) return; sfx.good(); box.classList.add('lift'); sfx.slide(); buzz(20); await wait(520); if (over) return
    // The packs fly out one at a time, front to back: up out of the box, then over to their place. A tap hurries them.
    draw(); grid.classList.add('live'); stage.classList.add('dealing'); const tiles = [...grid.children], inside = [...box.querySelectorAll('.bx-packs i')]; for (const g of tiles) g.style.visibility = 'hidden'
    let quick = false; const rush = () => { quick = true }; stage.addEventListener('pointerdown', rush); await wait(420); if (over) return
    const fly = async i => {
      const p = inside[i], g = tiles[i]; p.classList.add('up'); sfx.slide(); buzz(10); await wait(quick ? 90 : 270); if (over) return
      const a = p.getBoundingClientRect(), q = g.getBoundingClientRect(); p.style.visibility = 'hidden'; g.style.visibility = ''; g.style.zIndex = 40 - i; g.style.transition = 'none'
      const from = `translate(${a.left + a.width / 2 - q.left - q.width / 2}px,${a.top + a.height / 2 - q.top - q.height / 2}px) scale(${a.width / q.width})`, turn_ = (i % 2 ? 1 : -1) * 7
      if (!still()) await g.animate([{ transform: from }, { transform: `translate(${(a.left + a.width / 2 - q.left - q.width / 2) * .45}px,${(a.top - q.top) * .35 - 40}px) scale(1.28) rotate(${turn_}deg)`, offset: .5, easing: 'ease-in' }, { transform: 'none' }], { duration: quick ? 220 : 430, easing: 'cubic-bezier(.3,.7,.4,1)' }).finished.catch(() => {})
      if (over) return; g.style.zIndex = ''; sfx.tick(); const m = g.getBoundingClientRect(); fx.burst(m.left + m.width / 2, m.top + m.height / 2, 5, ['#ffe9a8', '#fff', BOXES[set]], 4, 4)
    }
    const all_ = []; for (let i = 0; i < tiles.length; i++) { all_.push(fly(i)); await wait(quick ? 60 : 230); if (over) return } await Promise.all(all_); stage.removeEventListener('pointerdown', rush); if (over) return
    stage.classList.add('dealt'); buzz(30); sfx.good(); await wait(260); if (over) return; state_ = 'packs'; foot.classList.add('live')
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
  // Everything torn off so far, and the tear in progress, are cut out of the pack by clip paths that chain together.
  const holes = [], rims = [], uid = 'c' + Math.random().toString(36).slice(2, 8), clips = h('div', { class: 'clips' }); wrap.append(clips)
  const dOf = p => 'M' + p.map(([x, y]) => `${x.toFixed(4)} ${y.toFixed(4)}`).join('L') + 'Z', ALL = 'M0 0H1V1H0Z', lineOf = p => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x * 100} ${y * 198}`).join('')
  function show(piece) {
    const cuts = holes.map((q, i) => `<clipPath id="${uid}h${i}" clipPathUnits="objectBoundingBox"${i ? ` clip-path="url(#${uid}h${i - 1})"` : ''}><path d="${ALL}${dOf(q)}" clip-rule="evenodd"/></clipPath>`).join(''), rest = holes.length ? ` clip-path="url(#${uid}h${holes.length - 1})"` : ''
    clips.innerHTML = `<svg width="0" height="0">${cuts}<clipPath id="${uid}b" clipPathUnits="objectBoundingBox"${rest}><path d="${ALL}${piece ? dOf(piece) : ''}" clip-rule="evenodd"/></clipPath>${piece ? `<clipPath id="${uid}f" clipPathUnits="objectBoundingBox"${rest}><path d="${dOf(piece)}"/></clipPath>` : ''}</svg>`
    body.style.clipPath = `url(#${uid}b)`; flap.hidden = !piece; if (piece) flap.style.clipPath = glowEl.style.clipPath = `url(#${uid}f)`; glowEl.style.opacity = piece ? 1 : 0
    // A bright rim of bare paper along both sides of the tear.
    const line = piece ? lineOf(path) : ''; edge.innerHTML = `<svg viewBox="0 0 100 198">${rims.map(l => `<path d="${l}" stroke="#fff" stroke-width=".9" opacity=".8"/>`).join('')}${line && `<path d="${line}" stroke="${glow}" stroke-width="5" opacity=".55" style="filter:blur(2px)"/><path d="${line}" stroke="#fff" stroke-width="1.1"/>`}</svg>`
  }
  const within = ([x, y], q) => { let on = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i][1] > y !== q[j][1] > y && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) on = !on; return on }
  /** A card comes out only when one whole side of the pack is open, near enough. */
  const roomy = () => [k => [k, .006], k => [k, .994], k => [.006, k], k => [.994, k]].some(side => { let n = 0; for (let k = .0125; k < 1; k += .025) if (holes.some(q => within(side(k), q))) n++; return n / 40 >= .84 })
  const at = e => { const b = wrap.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height] }
  /** How far across the pack a point is, from the edge where the tear began. */
  const far = q => ({ left: q[0], right: 1 - q[0], top: q[1], bottom: 1 - q[1] })[start]
  const whole = () => { path = null; last = 0; flap.style.transition = flap.style.transform = ''; flap.style.opacity = 1; show(); light.style.opacity = 0; hint.classList.remove('gone') }
  /** Draws the tear as it is now, however long or short. */
  function fold() {
    const q = path.at(-1), { piece, hinge } = loose(); show(piece); const gone = far(q), flat = start === 'left' || start === 'right', up = path[0][flat ? 1 : 0] < .5, turn = Math.min(1, gone * 1.25)
    flap.style.transformOrigin = `${(q[0] + hinge[0]) * 50}% ${(q[1] + hinge[1]) * 50}%`
    flap.style.transform = flat ? `perspective(900px) rotateY(${(start === 'left' ? 1 : -1) * turn * 46}deg) rotateZ(${(start === 'left' ? 1 : -1) * (up ? 1 : -1) * turn * 15}deg)` : `perspective(900px) rotateX(${(start === 'top' ? -1 : 1) * turn * 40}deg) rotateZ(${(start === 'top' ? 1 : -1) * (up ? -1 : 1) * turn * 11}deg)`
    const b = wrap.getBoundingClientRect(), o = holder.getBoundingClientRect(); light.style.opacity = gone * .9; light.style.left = `${b.left - o.left + q[0] * b.width}px`; light.style.top = `${b.top - o.top + q[1] * b.height}px`; return gone
  }
  let away = [0, -1], piecesOff = false
  holder.onpointerdown = e => { if (ripped || piecesOff || holder.on) return; holder.setPointerCapture(e.pointerId); holder.on = at(e); speed = 0; was = null; hint.classList.add('gone') }
  holder.onpointermove = e => {
    const p = at(e); if (ripped || piecesOff) return; if (!holder.on) { wrap.style.setProperty('--ry', `${(p[0] - .5) * 14}deg`); return }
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
    trail.style.opacity = 0; holder.on = null; if (ripped || piecesOff) return; if (!path || path.length < 2) { path = null; hint.classList.remove('gone'); return }
    const gone = far(path.at(-1)); if (e.type === 'pointerup' && (gone > .72 || (speed > .6 && gone > .14))) return rip()
    // Not far enough: the paper settles back.
    const mine = path, step = Math.max(1, Math.ceil(path.length / 11)); while (path === mine && !holder.on && path.length > 1 && !over) { path.splice(-step); if (path.length < 2) break; fold(); await new Promise(requestAnimationFrame) } if (path === mine && !ripped && !holder.on) { sfx.press(); whole() }
  }
  wrap.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !ripped) { start = 'left'; path = [[0, .1], ...rough([0, .1], [1, .1])]; rip() } }; wrap.tabIndex = 0; wrap.setAttribute('role', 'button'); wrap.setAttribute('aria-label', 'Tear the pack open')

  async function rip() {
    if (ripped || piecesOff) return; piecesOff = true; trail.style.opacity = 0; hint.classList.add('gone'); sfx.rip(); buzz(40)
    // Finish the tear at the edge it was heading for, then let the smaller piece fly.
    const [x, y] = path.at(-1), d = { left: x, right: 1 - x, top: y, bottom: 1 - y }; const ends = { left: [0, y], right: [1, y], top: [x, 0], bottom: [x, 1] }, to = Object.keys(d).filter(k => k !== start).sort((a, b) => d[a] - d[b])[0], over_ = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }[start]
    path.push(...rough(path.at(-1), ends[d[to] < .03 ? to : over_])); const s = path[0], e = path.at(-1), one = [...path, ...round(e, s)], two = [...path, ...round(s, e).reverse()], piece = area(one) < area(two) ? one : two
    show(piece); const mid = piece.reduce((a, p) => [a[0] + p[0] / piece.length, a[1] + p[1] / piece.length], [0, 0]), go_ = [mid[0] - .5, mid[1] - .5], len = Math.hypot(...go_) || 1, b = wrap.getBoundingClientRect(), centre = path[path.length >> 1]
    holes.push(piece); rims.push(lineOf(path)); const open = roomy(); if (open) { ripped = true; stage.classList.add('torn') }
    flap.style.transition = 'transform .6s cubic-bezier(.25,.3,.7,1),opacity .4s .2s'; flap.style.transformOrigin = `${mid[0] * 100}% ${mid[1] * 100}%`; void flap.offsetWidth; flap.style.transform = `perspective(900px) translate(${go_[0] / len * 95}vw,${go_[1] / len * 62}vh) rotateX(${go_[1] * 90}deg) rotateZ(${(go_[0] || .3) * 90}deg)`; flap.style.opacity = 0; glowEl.style.opacity = 0
    if (!open) {
      // Only a corner is off, so the cards are still stuck inside.
      fx.burst(b.left + centre[0] * b.width, b.top + centre[1] * b.height, 10, [glow, '#fff'], 5, 4); light.style.opacity = 0; await wait(560); if (over) return; path = null; last = 0; piecesOff = false; whole(); hint.textContent = 'Not open enough yet. Tear off more.'; return
    }
    // Which way the cards come out: through the side that is open.
    away = Math.abs(go_[1]) * RATIO >= Math.abs(go_[0]) ? [0, Math.sign(go_[1]) || -1] : [Math.sign(go_[0]), 0]
    fx.burst(b.left + centre[0] * b.width, b.top + centre[1] * b.height, best === 'SR' ? 40 : 90, best === 'SE' ? rainbow : [glow, '#fff'], 11); go()
  }
  // The cards. The first slides out of the pack by itself. Dragging slowly only shifts it a little, so the borders of
  // the cards behind show; a quick swipe sends it off and the next one is there. Only the last can be turned.
  const RARE = ['SR', 'UR', 'SE'], SIZE = .74
  async function go() {
    let n = 0, busy = true
    const make = () => { const f = new FoilCard({ size: SIZE, zoom: false, onDrag: (dx, dy, e) => pull(f, dx, dy, e), onPinch: () => { if (f !== foil) return; if (foil.Z <= 1.05) settle(); foil.glide = .45 }, onZoom: big => { stage.classList.toggle('zoomed', big); if (big) hint.classList.add('gone') } }); f.fixed = true; f.idle = false; f.glide = .16; f.onFrame = () => { if (f === foil && !busy) peek.style.transform = `perspective(${sr.height * 2.3}px) rotateY(${f.ry}rad) rotateX(${-f.rx}rad)` }; f.el.setAttribute('aria-label', 'Card'); f.el.addEventListener('pointerup', () => drop(f)); f.el.addEventListener('pointercancel', () => drop(f)); return f }
    foil = make(); const peek = h('div', { class: 'peek' }), reveal = h('div', { class: 'reveal behind' }, peek, foil.el), sr = stage.getBoundingClientRect(), pr = wrap.getBoundingClientRect(); stage.insertBefore(reveal, holder)
    const cardH = sr.height * Math.min(1, sr.width / sr.height / .7157) * SIZE, cardW = cardH * .7157; Object.assign(peek.style, { width: `${cardW}px`, height: `${cardH}px` }); foil.el.style.zIndex = 11
    const tag = () => { const c = pulled[n]; label.replaceChildren(h('b', {}, c.name), h('span', { class: 'r' + c.rarity }, c.rarity), ...(fresh[n] ? [h('em', {}, 'New')] : []), iconButton('info', `What ${c.name} does`, () => explain(c))); label.classList.add('in') }
    /** Gets the next card ready, out of sight, and the borders of all that are left. */
    function lay() { const c = pulled[n + 1]; under.el.style.visibility = 'hidden'; under.level(); under.x = under.y = under.rz = under.rx = under.ry = 0; under.z = 1; under.ready = 0; if (c) under.show(c); peek.replaceChildren(...pulled.slice(n + 1).map((c, k) => h('img', { src: full(c.id), alt: '', style: `z-index:${9 - k}`, class: RARE.includes(c.rarity) ? 'rare' : '' }))) }
    let hx = 0, hy = 0, track = []
    const settle = () => { foil.tx = foil.ty = 0; hx = hy = 0; track = []; foil.glide = .2; foil.X = foil.Y = 0; foil.rz = 0; peek.classList.remove('on'); for (const i of peek.children) i.style.transform = '' }
    /** Finger speed over the last moments, in pixels per millisecond. */
    const pace = () => { const now = performance.now(), t = track.filter(q => now - q[2] < 90); if (t.length < 2) return 0; const a = t[0], b = t.at(-1); return Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(8, b[2] - a[2]) }
    function pull(f, dx, dy) {
      if (busy || f !== foil) return; hx += dx; hy += dy; track.push([hx, hy, performance.now()]); if (!foil.fixed) return; hint.classList.add('gone')
      const d = Math.hypot(hx, hy) || 1, ux = hx / d, uy = hy / d; if (d > 46 && pace() > .75) return next([ux, uy])
      // Held back: however far a slow finger goes, the card gives only this much.
      const give = 13 * Math.tanh(d / 70), u = 2 / sr.height; foil.glide = .5; foil.X = ux * give * u; foil.Y = -uy * give * u; foil.rz = -ux * give * .0011; foil.ty = .5 * Math.tanh(hx / 150); foil.tx = .42 * Math.tanh(hy / 150); peek.classList.add('on'); [...peek.children].forEach((i, k) => { i.style.transform = `translate(${-ux * give * (k * .48 - .1)}px,${-uy * give * (k * .48 - .1)}px)` })
    }
    function drop(f) { if (f !== foil || busy) return; if (foil.Z > 1.05) { hx = hy = 0; track = []; return } const d = Math.hypot(hx, hy), fast = pace(); if (!foil.fixed) { const dir = [hx / (d || 1), hy / (d || 1)]; hx = hy = 0; track = []; if (d > 70 && fast > .7) leave(dir); return } d > 26 && fast > .42 ? next([hx / d, hy / d]) : settle() }
    async function next(dir = [-1, 0]) {
      if (busy || over || n >= pulled.length - 1) return; busy = true; foil.canZoom = false; foil.Z = 1; stage.classList.remove('zoomed'); settle(); label.classList.remove('in'); sfx.slide(); buzz(8); n++; const c = pulled[n], rare = RARE.includes(c.rarity)
      const gone = foil; gone.glide = .19; gone.X = dir[0] * 2.6; gone.Y = -dir[1] * 2.6; gone.rz = -dir[0] * .4; gone.el.style.zIndex = 12; peek.firstChild?.remove()
      foil = under; under = gone; foil.el.style.zIndex = 11; foil.el.style.visibility = ''
      if (rare) shine(c); await wait(rare ? 620 : 210); if (over) return; if (n < pulled.length - 1) lay(); else gone.el.style.visibility = 'hidden'; arrive()
    }
    /** The last card goes the same way: a quick swipe and we are done with this pack. */
    async function leave(dir) { busy = true; foil.canZoom = false; foil.fixed = true; foil.glide = .19; foil.X = dir[0] * 2.6; foil.Y = -dir[1] * 2.6; foil.rz = -dir[0] * .4; label.classList.remove('in'); hint.classList.add('gone'); sfx.slide(); buzz(8); await wait(240); finish() }
    function arrive() {
      const c = pulled[n], end = n === pulled.length - 1; tag(); if (c.rarity === 'R') { foil.flash = .3; fx.burst(innerWidth / 2, innerHeight / 2, 12, [LIGHT.R[0], '#fff'], 6, 5); sfx.good() }
      if (end) { foil.fixed = false; foil.idle = true; hint.textContent = 'Drag slowly to turn it. Swipe it away to go on.'; stage.classList.add('last'); skip.textContent = inBox ? 'Back to the box' : 'Results' } else hint.textContent = 'Swipe to the next card'
      busy = false; foil.canZoom = true; hint.classList.remove('gone')
    }
    /** The good card: it swings into place while a white glare wipes across it, and the light comes up behind. */
    function shine(c) {
      const top = c.rarity !== 'SR'; bg.style.backgroundImage = `url(${full(c.id)})`; stage.classList.add('glory', c.rarity); foil.glare = performance.now(); foil.z = 1.1; foil.Z = 1; foil.glide = .1; if (!still()) { foil.ry = top ? -.95 : -.5; foil.rx = .12 }
      sfx.rare(c.rarity); buzz(top ? 90 : 45); const x = innerWidth / 2, y = innerHeight / 2; fx.burst(x, y, top ? 110 : 45, c.rarity === 'SE' ? rainbow : [LIGHT[c.rarity][0], '#fff'], top ? 15 : 10, top ? 9 : 7)
      const streak = h('i', { class: 'streak', style: `left:${x - cardW / 2 + 5}px;top:${y - cardH / 2}px` }); setTimeout(() => { if (!over) { stage.append(streak); setTimeout(() => streak.remove(), 900) } }, 420)
    }
    // It waits inside the pack, just narrower than the pack itself.
    foil.x = foil.X = (pr.left + pr.width / 2 - sr.left - sr.width / 2) * 2 / sr.height; foil.y = foil.Y = -(pr.top + pr.height / 2 - sr.top - sr.height / 2) * 2 / sr.height; foil.z = foil.Z = pr.width * .86 / cardW
    await Promise.all([foil.show(pulled[0]), wait(430)]); if (over) return
    stage.classList.add('out'); holder.style.transform = `translate(${-away[0] * 110}vw,${-away[1] * 100}vh)`; sfx.slide(); foil.glide = .085; foil.X = away[0] * .1; foil.Y = -away[1] * .16; await wait(300); if (over) return; foil.X = foil.Y = 0; foil.Z = 1; foil.glide = .13; await wait(400); if (over) return
    holder.remove(); reveal.classList.remove('behind'); under = make(); under.el.style.visibility = 'hidden'; reveal.append(under.el); lay(); arrive()
    addEventListener('keydown', stage.keys = e => { if (over) return removeEventListener('keydown', stage.keys); if (e.key === 'ArrowRight' || e.key === ' ') next() })
  }
  function finish() {
    if (over) return; over = true; quit(); if (inBox) return close(); stage.className = 'opening summary'; const again = () => { close(); opening(set, done) }
    stage.replaceChildren(bg, h('div', { class: 'sum' }, h('h2', {}, SETS[set - 1].name), h('div', { class: 'pulls' }, pulled.map((c, i) => h('button', { class: 'pull r' + c.rarity, style: `--d:${i * 70}ms`, 'aria-label': `${c.name}, ${c.rarity}`, onclick: () => view(c, pulled) }, h('img', { src: thumb(c.id), alt: '' }), h('span', {}, c.rarity), fresh[i] && h('em', {}, 'New')))), h('div', { class: 'row' }, button('Done', () => close()), button('Open another', again, 'main'))))
    bg.style.backgroundImage = `url(${full(pulled.at(-1).id)})`; bg.style.opacity = .35
  }
}
