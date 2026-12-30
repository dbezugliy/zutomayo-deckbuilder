// The match screen, seen from your side of the mat. The engine says what happens; this shows it and asks you.
import { cards, byId, state, save, newDeck, buzz, copy } from '../store.js'
import { h, icon, iconButton, button, layer, sheet, ask, toast, attr, stars } from '../ui.js'
import { thumb, backArt, still } from '../foil.js'
import { view } from '../viewer.js'
import { sfx } from '../sound.js'
import { byName } from '../filter.js'
import { newMatch, playTurn, card, attack, power, costOf, isNight, nightAt, priority, areaOn, SPACES } from './engine.js'
import { answer, think, buildDeck, mustPay, THEMES } from './ai.js'
import { cpuDeck } from './lobby.js'
import { flipCoin } from './coin.js'

const ME = 0, W = 100, H = 139.7
const name = i => card(i).name
/** The clock's marks: moon phases for night, suns for day, as on the official mat. */
function phase(p) {
  const s = (tag, a) => h(tag, a), g = []
  if (p === 0) g.push(s('circle', { cx: 12, cy: 12, r: 9 }), s('path', { d: 'M12 6l1.6 4.400L18 12l-4.400 1.600L12 18l-1.600-4.400L6 12l4.400-1.600z', class: 'cut' }))
  else if (p === 4 || p === 14) g.push(s('circle', { cx: 12, cy: 12, r: 7.5, class: 'new' }))
  else if (nightAt(p)) { const k = p < 9 ? p : 18 - p, x = [0, 5, 0, -5][k]; g.push(s('path', { d: `M12 3.500A8.500 8.500 0 0 0 12 20.500A${k === 2 ? 900 : Math.abs(x) + 6} 8.500 0 0 ${k === 1 ? 0 : 1} 12 3.500z`, transform: p > 9 ? 'matrix(-1 0 0 1 24 0)' : '' })) }
  else { const n = [2, 3, 4, 6, 8, 6, 4, 3, 2][p - 5]; g.push(s('circle', { cx: 12, cy: 12, r: p === 9 ? 5.5 : 4.5 })); for (let i = 0; i < n; i++) g.push(s('path', { d: 'M12 1.500l2 3.500h-4z', transform: `rotate(${i * 360 / n} 12 12)` })) }
  return h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, g)
}
export const spaceName = p => p === 0 ? 'midnight' : p === 9 ? 'noon' : nightAt(p) ? 'night' : 'day'

export function arena(match, done) {
  let g = match.g, gone = false, chosen = [], picking = null, fast = false, lookDecks = Array.from({ length: 14 }, (_, i) => buildDeck(cards, THEMES[i % THEMES.length]))
  const log = [], els = new Map()
  // The mat. Slots are empty boxes; cards are laid over them and glide from one to the next.
  const slot = (w, k, label) => h('div', { class: `slot ${k}`, 'data-w': w, 'data-k': k, onclick: () => (k === 'ab' || k === 'pc') && pile(w, k) }, h('span', {}, label))
  const side = w => h('div', { class: 'side ' + (w ? 'them' : 'me') }, ...[slot(w, 'ab', 'Abyss'), slot(w, 'bz', 'Battle'), slot(w, 'pc', 'Power'), slot(w, 'a', 'A'), slot(w, 'b', 'B'), slot(w, 'c', 'Area'), slot(w, 'deck', 'Deck'), h('div', { class: 'atk' }, h('b'), h('span'))])
  const status = w => h('div', { class: 'status ' + (w ? 'them' : 'me') }, h('b', { class: 'who' }, w ? 'CPU' : 'You'), h('div', { class: 'hp', role: 'img' }, h('i'), h('b')), h('span', { class: 'pow' }), h('span', { class: 'left' }))
  const st = [status(0), status(1)], sides = [side(0), side(1)], medal = h('div', { class: 'medal' }), ghost = h('div', { class: 'medal ghost', hidden: true })
  const dialRow = h('div', { class: 'chronos', role: 'img' }, Array.from({ length: SPACES }, (_, p) => h('div', { class: nightAt(p) ? 'n' : 'd' }, phase(p))), ghost, medal), timeWord = h('p', { class: 'time' })
  const hand = h('div', { class: 'hand' }), say = h('div', { class: 'say' }), acts = h('div', { class: 'acts' }), board = h('div', { class: 'cards' }), banner = h('div', { class: 'banner', 'aria-live': 'polite' }), theirs = h('div', { class: 'their-hand' })
  const speed = h('button', { class: 'ib text', 'aria-label': 'Fast animations', 'aria-pressed': 'false', onclick: () => { fast = !fast; speed.setAttribute('aria-pressed', String(fast)) } }, '2×')
  const el = h('div', { class: 'arena' }, h('div', { class: 'top' }, iconButton('more', 'Match menu', () => menu()), st[1], speed), theirs, sides[1], h('div', { class: 'mid' }, dialRow, timeWord), sides[0], st[0], say, hand, acts, board, banner)
  const close = layer(el, 'full arena-layer', () => { gone = true; removeEventListener('resize', place); done() }); el.parentNode.back = () => { menu(); return true }
  addEventListener('resize', place)
  let hurry; const wait = ms => still() ? new Promise(r => setTimeout(r, Math.min(ms, 250))) : new Promise(r => { const t = setTimeout(r, fast ? ms * .42 : ms); hurry = () => { clearTimeout(t); r() } })
  board.onclick = e => { if (e.target === board) hurry?.() }; banner.onclick = () => hurry?.()

  function node(i) {
    let n = els.get(i.u); if (n) return n
    n = h('div', { class: 'bc' }, h('div', { class: 'in' }, h('img', { src: thumb(i.id), alt: '', draggable: 'false' }), h('div', { class: 'bk' })), h('div', { class: 'tag' })); n.i = i; n.onclick = e => { e.stopPropagation(); tap(i) }
    n.style.transform = n.from || ''; els.set(i.u, n); board.append(n); return n
  }
  const rect = q => { const a = q.getBoundingClientRect(), b = board.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height } }
  function put(i, r, { up = true, z = 1, rot = 0, dim } = {}) { const n = node(i); n.style.transform = `translate(${r.x}px,${r.y}px) rotate(${rot}deg) scale(${r.w / W})`; n.style.zIndex = z; n.classList.toggle('down', !up); n.classList.toggle('dim', !!dim); n.seen = true; n.up = up }
  function place() {
    if (gone) return; for (const n of els.values()) n.seen = false
    for (const w of [0, 1]) {
      const p = g.p[w], at = k => rect(sides[w].querySelector(`[data-k="${k}"]`)), hide = w && picking?.kind !== 'done'
      p.deck.slice(0, 3).reverse().forEach((i, k) => { const r = at('deck'); put(i, { ...r, x: r.x + k * 1.500, y: r.y - k * 1.500 }, { up: false, z: k }) })
      p.ab.slice(-3).forEach((i, k) => { const r = at('ab'); put(i, { ...r, x: r.x + k * 2, y: r.y - k * 2 }, { z: k + 1 }) })
      const pr = at('pc'), step = p.pc.length > 1 ? Math.min(13, (pr.w - pr.h / 1.397) / (p.pc.length - 1)) : 0; p.pc.forEach((i, k) => put(i, { ...pr, w: pr.h / 1.397, x: pr.x + k * step }, { z: k + 1 }))
      for (const k of ['bz', 'a', 'b', 'c']) if (p[k]) put(p[k], at(k), { z: k === 'bz' ? 30 : 20, up: !(p[k].hiddenNow) })
      for (const i of p.extra || []) put(i, at('b'), { z: 22 })
      if (w) { const r = rect(theirs), cw = r.h / 1.397; p.hand.forEach((i, k) => put(i, { x: r.x + r.w / 2 + (k - p.hand.length / 2) * cw * .55, y: r.y, w: cw }, { up: false, z: k })) }
    }
    const r = rect(hand), mine = g.p[ME].hand.filter(i => !chosen.includes(i.u) || picking?.kind === 'mulligan'), cw = Math.min((r.h - 14) / 1.4, 92), gap = mine.length > 1 ? Math.min(cw * 1.04, (r.w - cw) / (mine.length - 1)) : 0, x0 = r.x + (r.w - cw - gap * (mine.length - 1)) / 2
    mine.forEach((i, k) => { const m = k - (mine.length - 1) / 2, lift = picking?.kind === 'mulligan' && chosen.includes(i.u) ? -14 : 0; put(i, { x: x0 + k * gap, y: r.y + 6 + Math.abs(m) * 2 + lift, w: cw }, { z: 40 + k, rot: m * 1.500, dim: picking && ['set', 'first'].includes(picking.kind) && card(i).cost > power(g, ME) }) })
    if (picking && picking.kind !== 'mulligan') chosen.forEach((u, k) => { const i = g.p[ME].hand.find(x => x.u === u); if (i) put(i, rect(sides[0].querySelector(`[data-k="${picking.kind === 'first' ? 'bz' : k ? 'b' : 'a'}"]`)), { z: 45 }) })
    for (const [u, n] of els) if (!n.seen) { n.remove(); els.delete(u) }
    paint()
  }
  function paint() {
    for (const w of [0, 1]) {
      const p = g.p[w], s = st[w], v = attack(g, w), pow = power(g, w), poor = p.bz && pow < costOf(g, w, p.bz)
      s.querySelector('.hp i').style.width = p.hp + '%'; s.querySelector('.hp b').textContent = p.hp; s.querySelector('.hp').setAttribute('aria-label', `${p.hp} HP`); s.querySelector('.hp').classList.toggle('low', p.hp <= 30)
      s.querySelector('.pow').textContent = `✦ ${pow}`; s.querySelector('.pow').setAttribute('aria-label', `${pow} Power`); s.querySelector('.left').textContent = `Deck ${p.deck.length}`; s.classList.toggle('first', g.turn > 0 && priority(g) === w); s.querySelector('.who').textContent = `${w ? 'CPU' : 'You'} ${g.night === w ? '☾' : '☀'}`
      const a = sides[w].querySelector('.atk'); const shut = g.p.some(x => x.bz?.hiddenNow); a.querySelector('b').textContent = g.turn && !shut ? v : ''; a.querySelector('span').textContent = !g.turn || shut ? '' : !p.bz ? 'No Character' : poor ? `Needs ✦${costOf(g, w, p.bz)}` : 'Attack'; a.classList.toggle('zero', !v)
      if (p.c) node(p.c).classList.toggle('dim', !areaOn(g, w))
    }
    medal.style.left = `${(g.pos + .5) / SPACES * 100}%`; dialRow.setAttribute('aria-label', `Clock: ${spaceName(g.pos)}`); timeWord.textContent = `Turn ${Math.max(1, g.turn)}, ${spaceName(g.pos)}`; el.classList.toggle('day', !isNight(g))
    const mv = picking && ['set', 'first'].includes(picking.kind) ? chosen.reduce((a, u) => a + card(g.p[ME].hand.find(i => i.u === u)).clock, 0) : 0; ghost.hidden = !mv; ghost.style.left = `${((g.pos + mv) % SPACES + .5) / SPACES * 100}%`
  }
  // Reading a card, and choosing from the hand.
  function tell(i) {
    const c = card(i), w = g.p[ME].hand.includes(i) ? ME : null, need = w === ME ? mustPay(i) : 0, have = g.p[ME].ab.length
    say.replaceChildren(h('button', { class: 'about', onclick: () => view(c) }, attr(c.attr, 22), h('div', {}, h('b', {}, c.name), h('p', {}, [c.kind === 'Character' ? `Night ${c.night}, Day ${c.day}. ` : c.kind + '. ', `Cost ${c.cost ? '✦' + c.cost : 0}, clock ${c.clock}${c.power ? `, gives ✦${c.power}` : ''}.`]), c.effect && h('p', { class: 'fx' }, c.effect.replace('\n', ' ')), w === ME && c.cost > power(g, ME) && h('p', { class: 'warn' }, `You have ✦${power(g, ME)}, so ${c.kind === 'Character' ? 'it would have 0 Attack and no effect' : 'its effect would not work'}.`), need > have && h('p', { class: 'warn' }, `You would lose: it needs ${need} cards in your Abyss, and you have ${have}.`))))
  }
  function tap(i) {
    const n = els.get(i.u); if (!n) return
    if (picking && g.p[ME].hand.includes(i)) {
      if (chosen.includes(i.u)) chosen = chosen.filter(u => u !== i.u)
      else { if (picking.max && chosen.length >= picking.max) chosen.pop(); chosen.push(i.u) }
      buzz(6); sfx.tick(); tell(i); picking.draw(); return place()
    }
    if (n.up) tell(i); else if (g.p[0].deck.includes(i) || g.p[1].deck.includes(i)) toast('Decks are face down')
  }
  const pile = (w, k) => { const l = g.p[w][k]; if (l.length) sheet(`${w ? 'CPU' : 'Your'} ${k === 'ab' ? 'Abyss' : 'Power Charger'}`, () => h('div', { class: 'grid scroll' }, [...l].reverse().map(i => h('button', { class: 'pic', 'aria-label': name(i), onclick: () => view(card(i), l.map(card)) }, h('img', { src: thumb(i.id), alt: '' }))))) }

  // Questions. Each returns a promise with the answer.
  const setAsk = a => new Promise(r => {
    const first = a.kind === 'first', p = g.p[ME], max = first ? 1 : a.max; chosen = []
    const zero = p.hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    const tip = first ? zero ? 'Choose your first card. A Character with Power Cost 0 can attack right away.' : 'You have no Character with Power Cost 0. You still have to set 1 card, and your Attack is 0 this turn, so the CPU hits you with its full Attack. A card with Send to Power (✦) is a good pick: an Enchant goes straight to your Power Charger.'
      : max > 1 ? 'You lost the last battle, so you may set 1 or 2 cards. The first goes in A.' : 'Set 1 card.'
    const ok = h('button', { class: 'btn main', onclick: go }, 'Set'), hint = button('Hint', () => { const u = think(g, ME, max, 1, lookDecks); chosen = u; tell(p.hand.find(i => i.u === u[0])); picking.draw(); place() })
    picking = { kind: a.kind, max, draw: () => { ok.disabled = !chosen.length; ok.textContent = chosen.length ? `Set ${chosen.length === 1 ? 'this card' : 'both cards'}` : 'Tap a card' } }
    say.replaceChildren(h('p', { class: 'tip' }, tip)); acts.replaceChildren(hint, ok); picking.draw(); place()
    function go() {
      const bad = chosen.map(u => p.hand.find(i => i.u === u)).find(i => mustPay(i) > p.ab.length && card(i).cost <= power(g, ME) && !(chosen.length > 1 && card(i).kind === 'Character' && i.u !== chosen[0] && card(p.hand.find(x => x.u === chosen[0])).kind === 'Character'))
      const send = () => { const c = chosen; chosen = []; picking = null; acts.replaceChildren(); say.replaceChildren(); r(first ? c[0] : c) }
      bad ? ask('This card loses the game', `${name(bad)} needs ${mustPay(bad)} cards in your Abyss, and you have ${p.ab.length}. If you can't pay, you lose.`, 'Set it anyway', send) : send()
    }
  })
  const mulligan = () => new Promise(r => {
    const ok = h('button', { class: 'btn main', onclick: () => { const c = chosen; chosen = []; picking = null; acts.replaceChildren(); say.replaceChildren(); r(c) } }); chosen = []
    const zero = g.p[ME].hand.some(i => card(i).kind === 'Character' && !card(i).cost)
    picking = { kind: 'mulligan', draw: () => { ok.textContent = chosen.length ? `Redraw ${chosen.length}` : 'Keep this hand' } }; picking.draw()
    say.replaceChildren(h('p', { class: 'tip' }, `You are the ${g.night === ME ? 'night ☾' : 'day ☀'} side: your effects go first while it is ${g.night === ME ? 'night' : 'day'}. Tap any cards you want to redraw. You can do this once.${zero ? '' : ' You have no Character with Power Cost 0, so redrawing is a good idea.'}`)); acts.replaceChildren(ok); place()
  })
  /** A panel that must be answered. It can be folded down to look at the mat. */
  const panel = (title, fill) => new Promise(r => { const box = h('div', { class: 'panel', role: 'dialog', 'aria-label': title }), end = v => { box.remove(); r(v) }; const fold = h('button', { class: 'fold', onclick: () => { box.classList.toggle('low'); fold.textContent = box.classList.contains('low') ? 'Show' : 'See the mat' } }, 'See the mat'); box.append(h('header', {}, h('h2', {}, title), fold), h('div', { class: 'panel-body' }, fill(end))); el.append(box) })
  const TITLES = { pay: a => `Pay with ${a.min === a.max ? a.min : a.min + ' or more'} Abyss ${a.max === 1 ? 'card' : 'cards'}`, copy: () => 'Use which Enchant from your Abyss?', 'copy-shade': a => `Use the effect of ${a.max > 1 ? '1 or 2 of these' : 'which card'}?`, 'hand-abyss': () => 'Put into your Abyss', 'hand-bottom': () => 'Put on the bottom of your deck', 'swap-out': () => 'Give up which card from your hand?', 'swap-in': () => 'Take which card from your Abyss?', 'charger-back': () => "Remove which card from the CPU's Power Charger?", 'abyss-back': () => "Return which card from the CPU's Abyss?", extra: () => 'Use an extra Enchant?', charge: () => 'Put a card into your Power Charger?', force: () => 'Which Character must the CPU fight with?' }
  const pick = a => panel(TITLES[a.why]?.(a) || 'Choose', end => {
    let got = []; const ok = h('button', { class: 'btn main', onclick: () => end(got) }), draw = () => { ok.disabled = got.length < a.min; ok.textContent = got.length ? `Choose ${got.length}` : a.min ? `Choose ${a.min}` : 'None'; tiles.forEach(t => { const k = got.indexOf(t.u); t.classList.toggle('on', k >= 0) }) }
    const about = h('p', { class: 'quiet' }), tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : a.max === 1 ? [i.u] : got.length < a.max ? [...got, i.u] : got; about.textContent = `${name(i)}. ${card(i).effect || (card(i).kind === 'Character' ? `Night ${card(i).night}, Day ${card(i).day}.` : '')}`; draw() } }, h('img', { src: thumb(i.id), alt: '' })); t.u = i.u; return t }); draw()
    return [h('div', { class: 'grid' }, tiles), about, h('div', { class: 'row end' }, ok)]
  })
  const orderAsk = a => autoOrder ? Promise.resolve(answer(a, g)) : panel('Which effect first?', end => [h('div', { class: 'rows' }, a.from.map(i => h('button', { class: 'pick-row', onclick: () => end(i.u) }, h('img', { src: thumb(i.id), alt: '' }), h('div', {}, h('b', {}, name(i)), h('span', {}, card(i).effect.replace('\n', ' ')))))), h('div', { class: 'row end' }, button('Decide for me this turn', () => { autoOrder = true; end(answer(a, g)) }))])
  let autoOrder = false
  const number = a => panel('Advance the clock by', end => h('div', { class: 'chips big' }, Array.from({ length: a.max + 1 }, (_, n) => h('button', { class: 'chip', onclick: () => end(n) }, phase((g.pos + n) % SPACES), `${n}, ${spaceName((g.pos + n) % SPACES)}`))))
  const time = () => panel('Set the clock to', end => h('div', { class: 'chips big' }, Array.from({ length: SPACES }, (_, p) => h('button', { class: 'chip', 'aria-label': `Space ${p}, ${spaceName(p)}`, onclick: () => end(p) }, phase(p)))))
  const nameAsk = a => panel(`Name a card for Attack +${a.n}`, end => { const rows = h('div', { class: 'rows short' }), q = h('input', { type: 'search', placeholder: 'Card name', 'aria-label': 'Card name' }), draw = () => { const seen = new Set(), l = (q.value.trim() ? byName(cards, q.value) : [...g.p[1].pc, ...g.p[1].ab, g.p[1].bz].filter(Boolean).map(card)).filter(c => !seen.has(c.ja) && seen.add(c.ja)).slice(0, 25); rows.replaceChildren(...(l.length ? l.map(c => h('button', { class: 'pick-row', onclick: () => end(c.id) }, h('img', { src: thumb(c.id), alt: '' }), h('div', {}, h('b', {}, c.name)))) : [h('p', { class: 'quiet' }, 'Type a name to search.')])) }; q.oninput = draw; draw(); return [h('p', { class: 'quiet' }, '1 random card from the CPU\'s hand is revealed. The whole name has to match, with the song.'), q, rows] })
  const keep = a => panel('Keep your Character?', end => [h('p', {}, `Moon reflected on the water lets you leave ${name(a.i)} out and keep the Character you have.`), h('div', { class: 'row end' }, button('Keep the old one', () => end(true)), button('Swap in the new one', () => end(false), 'main'))])
  const sort = a => panel('Put these back on top of their deck', end => { let got = []; const tiles = a.from.map(i => { const t = h('button', { class: 'pic', 'aria-label': name(i), onclick: () => { got = got.includes(i.u) ? got.filter(u => u !== i.u) : [...got, i.u]; draw() } }, h('img', { src: thumb(i.id), alt: '' }), h('span', { class: 'own' })); t.u = i.u; return t }), ok = h('button', { class: 'btn main', onclick: () => end(got) }, 'Done'), draw = () => { ok.disabled = got.length < a.from.length; tiles.forEach(t => { const k = got.indexOf(t.u); t.lastChild.textContent = k < 0 ? '' : k ? k + 1 : 'Top'; t.lastChild.hidden = k < 0 }) }; draw(); return [h('p', { class: 'quiet' }, 'Tap them in order. The first is what the CPU draws next.'), h('div', { class: 'grid' }, tiles), h('div', { class: 'row end' }, ok)] })
  const mine = a => ({ set: setAsk, first: setAsk, mulligan, pick, order: orderAsk, number, time, name: nameAsk, keep, sort })[a.kind](a)
  const cpu = async a => { if (a.kind !== 'set' && a.kind !== 'first') return answer(a, g); await wait(260); const u = think(g, 1, a.kind === 'set' ? a.max : 1, match.level, lookDecks); return a.kind === 'set' ? u : u[0] }

  // What happened.
  const line = t => { log.push(`Turn ${g.turn}: ${t}`) }, who = w => w ? 'CPU' : 'You'
  async function say1(title, text, ms = 1100, cls = '') { banner.className = 'banner in ' + cls; banner.replaceChildren(h('b', {}, title), text ? h('p', {}, text) : ''); await wait(ms); banner.classList.remove('in') }
  const pop = (n, text, cls) => { const t = n.querySelector('.tag'); t.textContent = text; t.className = 'tag ' + cls; void t.offsetWidth; t.classList.add('go') }
  function float(w, text, cls) { const f = h('div', { class: 'float ' + cls }, text), r = rect(st[w].querySelector('.hp')); f.style.left = r.x + r.w / 2 + 'px'; f.style.top = r.y + (w ? 34 : 0) + 'px'; board.append(f); setTimeout(() => f.remove(), 1200) }
  const show = {
    async redraw(e) { line(`${who(e.w)} redrew ${e.n}`); place(); if (e.w) await say1(`CPU redraws ${e.n}`, '', 700) },
    async reveal(e) { for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k] && (e.first || k !== 'bz')) p[k].hiddenNow = true; place(); await wait(520); await say1('Yaa!', '', 380, 'shout'); for (const p of g.p) for (const k of ['bz', 'a', 'b']) if (p[k]) delete p[k].hiddenNow; sfx.flip(); buzz(14); place()
      for (const w of [0, 1]) line(`${who(w)} set ${(e.first ? [g.p[w].bz] : [g.p[w].a, g.p[w].b]).filter(Boolean).map(name).join(' and ')}`); await wait(850) },
    async clock(e) { const was = nightAt(e.from); for (const p of e.path) { medal.style.left = `${(p + .5) / SPACES * 100}%`; sfx.tick(); await wait(e.path.length > 9 ? 55 : 95) } paint(); line(`Clock moves to ${spaceName(e.to)}`); if (was !== nightAt(e.to)) await say1(nightAt(e.to) ? 'Night falls' : 'Day breaks', '', 620, 'shout'); else await wait(150) },
    async enter(e) { place(); await wait(280) }, async area(e) { place(); await wait(280) }, async move(e) { place(); await wait(190) }, async gone(e) { place(); await wait(220) }, async return() { place(); await wait(300) },
    async draw(e) { place(); sfx.slide(); await wait(150) }, async kept(e) { line(`${who(e.w)} kept the old Character`) },
    async ends(e) { pop(node(e.i), 'Ends', 'bad'); line(`${name(e.i)} ends`); await wait(420) },
    async weak(e) { pop(node(e.i), `Needs ✦${e.need}`, 'bad'); line(`${name(e.i)} has too little Power`); await wait(650) }, async negated(e) { pop(node(e.i), 'Negated', 'bad'); line(`${name(e.i)} is negated`); await wait(650) }, async negate(e) { await say1(`${e.w ? "The CPU's" : 'Your'} Enchants are negated`, '', 800) },
    async fx(e) { const n = node(e.i); n.classList.add('glow'); line(`${who(e.w)}: ${name(e.i)}`); await say1(name(e.i), card(e.i).effect.split('\n')[0], 1250, e.w ? 'them' : 'me'); n.classList.remove('glow') },
    async after(e) { paint(); for (const w of [0, 1]) { const d = e.now[w] - e.before[w]; if (d && g.p[w].bz) { pop(node(g.p[w].bz), (d > 0 ? '+' : '') + d, d > 0 ? 'good' : 'bad'); if (d > 0) sfx.good(); await wait(420) } } },
    async copy(e) { await say1(`Copies ${name(e.x)}`, card(e.x).effect.split('\n')[0], 1100, e.w ? 'them' : 'me') }, async use(e) { place(); await say1(`Extra Enchant: ${name(e.i)}`, card(e.i).effect, 1100, e.w ? 'them' : 'me') },
    async force(e) { place(); await say1(`${who(e.w)} must fight with ${name(e.i)}`, '', 900) }, async attr(e) { await say1(`${e.w ? "CPU's" : 'Your'} Character is now ${e.a}`, '', 700) }, async cannot(e) { await say1(`${who(e.w)} can't pay`, '', 900) }, async late(e) { await say1(e.k === 'burst' ? 'Miserable liberation' : 'Location of the bomb', '', 700) },
    async top(e) { await say1(`${e.w ? "CPU's" : 'Your'} top card: ${name(e.i)}`, `Cost ${stars(card(e.i).cost)}, Send to Power ${card(e.i).power ? stars(card(e.i).power) : 'none'}`, 1200) },
    async guess(e) { await say1(`${who(e.w)} named ${byId[e.name].name}`, `Revealed: ${name(e.i)}. ${e.hit ? 'A match!' : 'No match.'}`, 1500) },
    async hand(e) { if (e.w === ME) return e.by === ME ? say1('You reveal your cards', '', 600) : say1('The CPU sees your hand', '', 800); await panel("The CPU's cards", end => [h('div', { class: 'grid' }, e.cards.map(i => h('button', { class: 'pic', 'aria-label': name(i), onclick: () => view(card(i)) }, h('img', { src: thumb(i.id), alt: '' })))), h('div', { class: 'row end' }, button('Continue', () => end(), 'main'))]) },
    async hp(e) { paint(); if (!e.n) return; float(e.w, (e.n > 0 ? '+' : '') + e.n, e.n > 0 ? 'good' : 'bad'); line(`${who(e.w)} ${e.n > 0 ? 'recover' : 'lose'}${e.w ? 's' : ''} ${Math.abs(e.n)} HP`); if (e.n < 0) { sfx.hit(-e.n); buzz(Math.min(120, 20 - e.n)); el.classList.remove('shake'); void el.offsetWidth; if (!still()) el.classList.add('shake') } await wait(700) },
    async battle(e) { paint(); line(`Battle: you ${e.a[0]}, CPU ${e.a[1]}`); el.classList.add('clash'); await say1(`${e.a[0]} : ${e.a[1]}`, 'You : CPU', 1000, 'score'); el.classList.remove('clash') },
    async tie() { await say1('A draw', 'Both sides may set 1 card next turn.', 900) }, async lost(e) { await say1(e.w ? 'You win this battle' : 'CPU wins this battle', e.cut ? `Damage ${e.raw}, reduced by ${e.cut}` : `Damage ${e.raw}`, 750, e.w ? 'me' : 'them') },
    async over() { place() }, async turn() { place() },
  }
  async function play() {
    match.g = g; state.match = match; save(); place(); await wait(200)
    if (!g.turn && !match.flipped) { const now = g; await flipCoin(el, g.night === ME, () => fast); if (gone || g !== now) return; match.flipped = true; save() }
    while (!gone && g.over === null) {
      const now = g, it = playTurn(g); autoOrder = false; let s = it.next()
      while (!s.done) {
        const v = s.value; let a; if (v.t === 'ask') a = await (v.who === ME ? mine(v) : cpu(v)); else await show[v.e](v)
        if (gone || g !== now) return; s = it.next(a)
      }
      place(); if (g.over === null) { match.g = g; save() }
    }
    if (!gone) result()
  }
  const clear = () => { el.querySelectorAll('.panel,.result,.coin').forEach(x => x.remove()); for (const n of els.values()) n.remove(); els.clear(); log.length = 0; chosen = []; picking = null; acts.replaceChildren(); say.replaceChildren(); banner.classList.remove('in') }
  const fresh = cpuToo => { if (cpuToo) match.cpu = cpuDeck(match.level); match.flipped = false; g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0); clear(); play() }
  function result() {
    state.match = null; const r = state.record, won = g.over === ME; g.over === 'draw' ? r.drawn++ : won ? r.won++ : r.lost++; save(); won ? sfx.win() : sfx.lose(); buzz(won ? 120 : 40)
    const why = { hp: won ? 'The CPU has no HP left.' : 'You have no HP left.', deck: g.over === 'draw' ? 'Neither deck has enough cards to draw.' : won ? 'The CPU ran out of cards.' : 'You ran out of cards.', pay: won ? "The CPU couldn't pay for its card." : "You couldn't pay for your card.", quit: 'You gave up.' }[g.why]
    el.append(h('div', { class: 'result ' + (won ? 'won' : '') }, h('div', {}, h('h2', {}, g.over === 'draw' ? 'Draw' : won ? 'You win' : 'You lose'), h('p', {}, `${why} ${g.turn} ${g.turn === 1 ? 'turn' : 'turns'}, ${g.p[0].hp} HP to ${g.p[1].hp}.`),
      button('Rematch, same decks', () => fresh(false), 'main big'), button('Play a new CPU deck', () => fresh(true), 'big'), button("See the CPU's deck", theirDeck, 'big'), button('Quit', () => close(), 'big'))))
  }
  const theirDeck = () => sheet(`CPU deck: ${match.cpu.theme}`, shut => [h('div', { class: 'grid scroll' }, match.cpu.ids.map(id => byId[id]).sort((a, b) => a.cost - b.cost).map((c, _, l) => h('button', { class: 'pic', 'aria-label': c.name, onclick: () => view(c, l) }, h('img', { src: thumb(c.id), alt: '' })))), h('div', { class: 'row end' }, button('Save it to my decks', () => { const d = newDeck(`CPU ${match.cpu.theme}`, 'all'); for (const id of match.cpu.ids) d.cards[id] = (d.cards[id] || 0) + 1; save(); shut(); toast('Saved to your decks') }, 'main'))])
  const menu = () => sheet('Match', shut => h('div', { class: 'menu' }, [
    ['Restart this match', () => fresh(false)], ['Play a new CPU deck', () => fresh(true)],
    ['What happened so far', () => sheet('What happened', () => h('div', { class: 'scroll log' }, log.length ? [...log].reverse().map(t => h('p', {}, t)) : h('p', { class: 'quiet' }, 'Nothing yet.')))], ['How a turn works', help],
    ['Leave, and continue later', () => close()], ['Give up', () => ask('Give up?', 'This counts as a loss.', 'Give up', () => { g = { ...g, over: 1, why: 'quit' }; clear(); place(); result() })],
  ].map(([t, f]) => h('button', { onclick: () => { shut(); f() } }, t))))
  if (!g) { g = newMatch([match.mine.ids, match.cpu.ids], (Math.random() * 2 ** 31) | 0) }
  document.documentElement.style.setProperty('--back', `url(${backArt().toDataURL('image/webp', .8)})`)
  requestAnimationFrame(play)
}
const help = () => sheet('How a turn works', () => h('ol', { class: 'scroll steps' }, [
  'Both players set cards face down: 1 if you won the last battle or drew, 1 or 2 if you lost.', 'Cards turn over, and the clock moves by all their clock numbers added up.', 'A new Character replaces the one in your Battle Zone. A new Area Enchant replaces the old one. If you set two, slot A is the one used.',
  'Effects happen, first for the side the clock is on. A card works only if your Power is at least its Power Cost. Power is not used up.', 'Characters fight with their Night or Day Attack. The lower one loses the difference as HP. A Character you can\'t pay for has 0 Attack.',
  'Used cards go to the Power Charger if they have Send to Power (✦), or to the Abyss if not. You draw as many cards as you set.', 'You lose at 0 HP, or when you have to draw and can\'t.'].map(t => h('li', {}, t))))
