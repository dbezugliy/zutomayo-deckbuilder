// Booster packs, for fun. Swipe along the top to tear one open, then go through the cards.
import { cards, state, save, buzz } from './store.js'
import { SETS, openPack } from './rules.js'
import { h, iconButton, button, layer } from './ui.js'
import { FoilCard, full, thumb, image, still } from './foil.js'
import { view } from './viewer.js'
import { sfx } from './sound.js'

const COVER = { 1: '1st_1', 2: '2nd_1', 3: '3rd_1', 4: '4th_1' }
const LIGHT = { N: ['#cfe0ff', [.3, .4, .6]], R: ['#7fd0ff', [.2, .7, 1]], SR: ['#c58bff', [.7, .35, 1]], UR: ['#ffd24a', [1, .72, .15]], SE: ['#ff6fb5', [1, .3, .7]] }
const wait = ms => new Promise(r => setTimeout(r, still() ? Math.min(ms, 60) : ms))
const SLICES = 16

function face(set) {
  const s = SETS[set - 1]
  return h('div', { class: 'pack-face', style: `--art:url(${full(COVER[set])})` }, h('div', { class: 'pack-art' }), h('div', { class: 'pack-words' }, h('b', {}, s.name), h('span', {}, 'ZUTOMAYO CARD'), h('span', {}, '5 cards')))
}
function pack(set) {
  const top = h('div', { class: 'pack-top' }, Array.from({ length: SLICES }, (_, i) => h('i', { style: `--i:${i};--n:${SLICES}` }, face(set))))
  return h('div', { class: 'pack', 'data-set': set }, h('div', { class: 'pack-body' }, face(set)), top)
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
  const [glow, glowRgb] = LIGHT[best], fx = sparks(), wrap = pack(set), hint = h('p', { class: 'hint' }, 'Swipe across the top'), trail = h('div', { class: 'trail' }), light = h('div', { class: 'leak' }), bg = h('div', { class: 'reveal-bg' }), label = h('div', { class: 'pull-label', 'aria-live': 'polite' })
  const holder = h('div', { class: 'pack-hold' }, light, wrap, trail)
  const skip = h('button', { class: 'skip', onclick: () => finish() }, 'Skip')
  const stage = h('div', { class: 'opening', style: `--glow:${glow}` }, bg, h('div', { class: 'rays' }), holder, fx.el, label, hint, skip, iconButton('close', 'Close', () => close(), 'x'))
  let foil, over = false; const close = layer(stage, 'full dark', () => { over = true; foil?.end(); done() })

  // Tearing: each slice of the strip curls up as the finger passes it.
  let torn = 0, from = null, dir = 1, ripped = false
  const slices = [...wrap.querySelectorAll('.pack-top > i')]
  const show = p => { slices.forEach((s, i) => { const k = dir > 0 ? i : SLICES - 1 - i, t = Math.max(0, Math.min(1, p * (SLICES + 2) - k)); s.style.setProperty('--t', t) }); light.style.opacity = p; light.style.clipPath = dir > 0 ? `inset(0 ${(1 - p) * 100}% 0 0)` : `inset(0 0 0 ${(1 - p) * 100}%)` }
  holder.onpointerdown = e => { const b = wrap.getBoundingClientRect(); if (ripped || e.clientY > b.top + b.height * .45) return; holder.setPointerCapture(e.pointerId); from = e.clientX; dir = e.clientX < b.left + b.width / 2 ? 1 : -1; hint.classList.add('gone') }
  let last = 0
  holder.onpointermove = e => {
    const b = wrap.getBoundingClientRect(); wrap.style.setProperty('--ry', `${(e.clientX - b.left - b.width / 2) / b.width * 14}deg`); if (from === null || ripped) return
    const p = Math.max(0, Math.min(1, (e.clientX - from) * dir / (b.width * .8))); if (p <= torn) return; torn = p; show(p)
    Object.assign(trail.style, { left: `${e.clientX}px`, top: `${b.top + b.height * .095}px`, opacity: 1 }); if (p - last > .07) { last = p; sfx.crackle(); buzz(6); fx.burst(e.clientX, b.top + b.height * .1, 5, [glow, '#fff'], 4, 4) }
    if (p > .93) rip()
  }
  holder.onpointerup = holder.onpointercancel = () => { trail.style.opacity = 0; if (from !== null && !ripped) { from = null; if (torn > .55) rip(); else { torn = last = 0; show(0); hint.classList.remove('gone') } } }
  wrap.onkeydown = e => (e.key === 'Enter' || e.key === ' ') && rip(); wrap.tabIndex = 0; wrap.setAttribute('role', 'button'); wrap.setAttribute('aria-label', 'Tear the pack open')

  async function rip() {
    if (ripped) return; ripped = true; trail.style.opacity = 0; hint.classList.add('gone'); show(1); sfx.rip(); buzz(40); stage.classList.add('torn')
    const b = wrap.getBoundingClientRect(); fx.burst(b.left + b.width / 2, b.top + b.height * .1, best === 'SR' ? 40 : 90, best === 'SE' ? rainbow : [glow, '#fff'], 11)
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
