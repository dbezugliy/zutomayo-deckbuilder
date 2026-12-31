import { cards, byId, state, save } from '../store.js'
import { h, icon, iconButton, button, seg, sheet, toast } from '../ui.js'
import { copy } from '../store.js'
import { Room } from './net.js'
import { makeCode, readCode } from './relay.js'
import { check } from '../rules.js'
import { dial, autoBuild } from '../decks.js'
import { thumb } from '../foil.js'
import { buildDeck, THEMES } from './ai.js'
import { useCards } from './engine.js'
import { arena } from './arena.js'
import { replayList } from './replays.js'
useCards(cards)

const list = d => Object.entries(d.cards).flatMap(([id, n]) => Array(n).fill(id))
export const cpuDeck = level => { const t = level === 2 ? ['STUDY ME', 'TAIDADA', 'Darkness', 'Neko Reset', 'Mix', 'Wind'] : THEMES; const theme = t[Math.floor(Math.random() * t.length)]; return { theme, ids: buildDeck(cards, theme) } }

export function lobby(settings) {
  const el = h('section', { class: 'tab lobby' }); let chosen = null
  const start = d => { const cpu = cpuDeck(state.level); arena({ mine: { id: d.id, name: d.name, ids: list(d) }, cpu, level: state.level, g: null }, draw) }
  /** Opens a room and starts the match when a friend is in it. says(text) shows how it is going. */
  function room(role, code, d, close, says) {
    const deck = { id: d.id, name: d.name, ids: list(d) }, r = new Room(role, code, { name: state.name || (role === 'host' ? 'Player 1' : 'Player 2'), ids: deck.ids, free: state.free }, byId, (what, detail) => {
      if (what === 'relays') says(detail ? role === 'host' ? 'Waiting for your friend…' : 'Looking for your friend…' : 'Connecting…')
      if (what === 'refused') { says(detail); r.failed = true }
      if (what === 'ready') { r.started = true; close(); arena({ mine: deck, room: r, g: null }, draw) }
    }); return r
  }
  const who = () => { const f = h('input', { 'aria-label': 'Your name', placeholder: 'Your name', maxlength: 16, oninput: () => { state.name = f.value.trim(); save() } }); f.value = state.name; return f }
  function host(d) {
    const code = makeCode(), shown = `${code.slice(0, 4)} ${code.slice(4)}`, note = h('p', { class: 'net-note', role: 'status' }, 'Connecting…'); let r
    sheet('Host a game', close => { r = room('host', code, d, close, t => note.textContent = t); return [h('p', {}, 'Send your friend this code. They can be anywhere, as long as you are both online.'), h('div', { class: 'big-code', 'aria-label': `Code ${[...code].join(' ')}` }, shown), note, h('div', { class: 'row end' }, button('Cancel', () => close()), button('Copy code', () => { copy(shown); toast('Code copied') }, 'main'))] }, () => { if (!r.started) r.end() })
  }
  function join(d) {
    let r = null; const note = h('p', { class: 'net-note', role: 'status' }), f = h('input', { class: 'code-in', 'aria-label': 'Code', placeholder: 'ABCD EFGH', maxlength: 12, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' })
    sheet('Join a game', close => {
      const go = button('Join', () => { const code = readCode(f.value); if (!code) { note.textContent = 'A code has 8 letters and numbers. It never has 0, O, 1 or I in it.'; return } f.blur(); r?.end(false); go.disabled = true; note.textContent = 'Connecting…'; clearTimeout(slow); slow = setTimeout(() => { if (r && !r.started && !r.failed) note.textContent = 'Nobody with this code yet. Check it, and that your friend still has it on screen.' }, 12000); r = room('join', code, d, close, t => { note.textContent = t; if (r?.failed) go.disabled = false }) }, 'main'); let slow
      f.oninput = () => { go.disabled = false; note.textContent = '' }; f.onkeydown = e => e.key === 'Enter' && go.click(); setTimeout(() => f.focus(), 60)
      return [h('p', {}, 'Type the code from your friend\'s phone.'), f, note, h('div', { class: 'row end' }, button('Cancel', () => close()), go)]
    }, () => { if (r && !r.started) r.end() })
  }
  function draw() {
    const ready = state.decks.filter(d => check({ ...d, pool: 'all' }, byId, state.owned).legal); if (!ready.some(d => d.id === chosen)) chosen = ready[0]?.id
    const m = state.match, pickDeck = ready.find(d => d.id === chosen)
    el.replaceChildren(...[h('header', { class: 'bar' }, h('h1', {}, 'Battle'), iconButton('gear', 'Settings', settings)),
      m && h('div', { class: 'resume pad' }, h('div', {}, h('b', {}, 'Match in progress'), h('p', {}, `${m.mine.name}, turn ${m.g.turn + 1}. You ${m.g.p[0].hp} HP, CPU ${m.g.p[1].hp} HP.`)), button('Continue', () => arena(state.match, draw), 'main')),
      h('h3', { class: 'pad' }, 'Your deck'),
      ready.length ? h('div', { class: 'deck-list', role: 'radiogroup', 'aria-label': 'Your deck' }, ready.map(d => { const top = Object.keys(d.cards).sort((a, b) => 'N R SR UR SE'.split(' ').indexOf(byId[b].rarity) - 'N R SR UR SE'.split(' ').indexOf(byId[a].rarity))[0]; return h('button', { class: 'deck' + (d.id === chosen ? ' on' : ''), role: 'radio', 'aria-checked': String(d.id === chosen), onclick: () => { chosen = d.id; draw() } }, h('span', { class: 'cover', style: `background-image:url(${thumb(d.cover || top)})` }), h('span', { class: 'words' }, h('b', {}, d.name), h('span', {}, d.id === chosen ? 'Selected' : 'Tap to use')), dial(20, 48)) }))
        : h('div', { class: 'empty first' }, h('p', {}, state.decks.length ? 'None of your decks has 20 cards yet.' : 'You need a 20-card deck to battle.')),
      h('div', { class: 'row pad' }, button([icon('plus', 18), 'Auto-build a deck'], () => autoBuild(d => { chosen = d.id; draw() }), 'small')),
      h('h3', { class: 'pad' }, 'Opponent'), h('div', { class: 'pad rival' }, seg([['cpu', 'CPU'], ['friend', 'A friend']], state.rival, v => { state.rival = v; save(); draw() }, 'Opponent')),
      ...(state.rival === 'friend' ? [h('div', { class: 'pad' }, who(), h('p', { class: 'quiet' }, 'Play a friend on another phone, near or far. One of you hosts and sends the code, the other types it in.')),
        h('div', { class: 'pad pack-acts' }, h('button', { class: 'btn main big', disabled: !pickDeck, onclick: () => host(pickDeck) }, 'Host a game'), h('button', { class: 'btn main big', disabled: !pickDeck, onclick: () => join(pickDeck) }, 'Join a game'))]
        : [h('div', { class: 'pad' }, seg([[0, 'Easy'], [1, 'Normal'], [2, 'Hard']], state.level, v => { state.level = v; save() }, 'Difficulty'), h('p', { class: 'quiet' }, 'The CPU brings a deck you have not seen. It does not know yours either.')),
          h('div', { class: 'pad' }, h('button', { class: 'btn main big', disabled: !pickDeck, onclick: () => start(pickDeck) }, 'Start battle'))]), ...replayList(r => arena({ watch: r.rec, g: null }, draw), draw)].filter(Boolean))
  }
  el.draw = draw; draw(); return el
}
