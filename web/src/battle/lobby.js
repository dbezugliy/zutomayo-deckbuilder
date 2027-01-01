import { cards, byId, state, save } from '../store.js'
import { h, icon, iconButton, button, ask, sheet, toast } from '../ui.js'
import { changeSticker, cpuSticker, look, mySticker, sticker, tidySticker, UNKNOWN } from '../sticker.js'
import { best } from '../stats.js'
import { thumb } from '../foil.js'
import { versus, crest } from './versus.js'
import { Room } from './net.js'
import { makeCode, readCode } from './relay.js'
import { check } from '../rules.js'
import { dial, autoBuild } from '../decks.js'
import { buildDeck, THEMES } from './ai.js'
import { useCards } from './engine.js'
import { arena } from './arena.js'
import { replayList } from './replays.js'
useCards(cards)

const list = d => Object.entries(d.cards).flatMap(([id, n]) => Array(n).fill(id))
export const cpuDeck = level => { const t = level === 2 ? ['STUDY ME', 'TAIDADA', 'Darkness', 'Neko Reset', 'Mix', 'Wind'] : THEMES; const theme = t[Math.floor(Math.random() * t.length)]; return { theme, ids: buildDeck(cards, theme) } }

const LEVELS = ['Easy', 'Normal', 'Hard']
export function lobby(settings) {
  const el = h('section', { class: 'tab lobby dark-tab' }); let chosen = null, role = 'host', busy = false
  const mine = d => ({ id: d.id, name: d.name, ids: list(d) }), pause = ms => new Promise(r => setTimeout(r, ms))
  /** Against the computer: the slash comes down, the table is laid behind it, and it opens again. */
  async function start(d) {
    if (busy) return; busy = true; let off = false; const v = versus({ me: state.name || d.name, foe: 'CPU', sub: LEVELS[state.level], mine: mySticker(), theirs: sticker(cpuSticker()) }, () => { off = true; busy = false })
    await v.shut; if (off) return; const cpu = cpuDeck(state.level); await pause(40); arena({ mine: mine(d), cpu, level: state.level, g: null }, draw); await pause(1150); await v.open(); busy = false
  }
  /** Against a friend the slash stays down until both phones have found each other. */
  function connect(d, code) {
    if (busy) return; busy = true; let r = null
    const v = versus({ me: state.name || d.name, foe: '', sub: '', mine: mySticker() }, () => { busy = false; clearTimeout(slow); if (r && !r.started) r.end() })
    const slow = code && setTimeout(() => { if (r && !r.started && !r.failed) v.say('Nobody with this code yet. Check it, and that your friend still has it on screen.') }, 12000), hosting = !code; code ||= makeCode()
    v.say('Connecting…'); if (hosting) v.code(`${code.slice(0, 4)} ${code.slice(4)}`)
    r = new Room(hosting ? 'host' : 'join', code, { name: state.name || (hosting ? 'Player 1' : 'Player 2'), ids: list(d), free: state.free, sticker: look() }, byId, async (what, detail) => {
      if (what === 'relays') v.say(detail ? hosting ? 'Waiting for your friend…' : 'Looking for your friend…' : 'Connecting…')
      if (what === 'refused') { r.failed = true; v.say(detail) }
      if (what === 'ready') { r.started = true; clearTimeout(slow); arena({ mine: mine(d), room: r, g: null }, draw); v.met(r.foe, sticker(tidySticker(r.foeSticker) || UNKNOWN, r.foe)); await v.shut; await pause(1400); await v.open(); busy = false }
    })
  }
  function join(d) {
    const note = h('p', { class: 'net-note', role: 'status' }), f = h('input', { class: 'code-in', 'aria-label': 'Code', placeholder: 'ABCD EFGH', maxlength: 12, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false' })
    sheet('Join a game', close => {
      const go = button('Join', () => { const code = readCode(f.value); if (!code) { note.textContent = 'A code has 8 letters and numbers. It never has 0, O, 1 or I in it.'; return } f.blur(); close(); connect(d, code) }, 'main')
      f.oninput = () => { note.textContent = '' }; f.onkeydown = e => e.key === 'Enter' && go.click(); setTimeout(() => f.focus(), 60)
      return [h('p', {}, 'Type the code from your friend\'s phone.'), f, note, h('div', { class: 'row end' }, button('Cancel', () => close()), go)]
    })
  }
  const change = ready => sheet('Your deck', close => h('div', { class: 'scroll' }, h('div', { class: 'deck-list', role: 'radiogroup', 'aria-label': 'Your deck' }, ready.map(d => h('button', { class: 'deck' + (d.id === chosen ? ' on' : ''), role: 'radio', 'aria-checked': String(d.id === chosen), onclick: () => { chosen = d.id; close(); draw() } }, h('span', { class: 'cover', style: `background-image:url(${thumb(best(d)[0])})` }), h('span', { class: 'words' }, h('b', {}, d.name), h('span', {}, d.id === chosen ? 'Selected' : 'Tap to use')), dial(20, 48)))),
    ready.length < state.decks.length ? h('p', { class: 'quiet' }, 'Only decks with 20 cards can battle.') : '', h('div', { class: 'row end' }, button('Auto-build a deck', () => { close(); build() }))))
  const discard = () => ask('Discard this match?', `Your match with “${state.match.mine.name}” against the CPU will be gone.`, 'Discard', () => { state.match = null; save(); draw() })
  const build = () => autoBuild(d => { chosen = d.id; draw() })
  const replays = () => { if (!state.replays.length) return toast('No saved replays yet. You can save one from the three dots in a match.'); let shut; sheet('Saved replays', close => { shut = close; return h('div', { class: 'scroll' }, replayList(r => { close(); arena({ watch: r.rec, g: null }, draw) }, () => { shut(); draw() }).slice(1)) }) }
  /** A row of choices; stars(v) puts sparkles over them. */
  const choose = (label, options, on, act, stars) => h('div', { class: 'pick-one' + (stars ? ' starry' : ''), role: 'radiogroup', 'aria-label': label }, options.map(([v, t]) => h('button', { role: 'radio', 'aria-checked': String(v === on), onclick: () => { act(v); save(); draw() } }, stars && h('i', { 'aria-hidden': 'true' }, '✦'.repeat(stars(v))), t)))
  function draw() {
    const ready = state.decks.filter(d => check({ ...d, pool: 'all' }, byId, state.owned).legal); if (!ready.some(d => d.id === chosen)) chosen = ready[0]?.id
    const m = state.match, d = ready.find(d => d.id === chosen), friend = state.rival === 'friend', change_ = () => ready.length ? change(ready) : build()
    const name = h('input', { 'aria-label': 'Your name', placeholder: 'Your name', maxlength: 16, oninput: () => { state.name = name.value.trim(); save() } }); name.value = state.name
    const fight = () => { if (!d) return build(); if (!friend) start(d); else if (role === 'host') connect(d); else join(d) }
    el.classList.toggle('arrive', !el.isConnected) // Only when the tab is opened, not after every tap on it.
    el.replaceChildren(...[
      h('div', { class: 'duel' }, h('div', { class: 'duel-in' },
        h('img', { class: 'duel-girl luna', src: 'battle/luna.webp', alt: '', draggable: false }), h('img', { class: 'duel-girl sun', src: 'battle/sun.webp', alt: '', draggable: false }),
        h('img', { class: 'duel-orbs', src: 'battle/orbs.webp', alt: '', draggable: false }),
        h('button', { class: 'shield', onclick: fight, 'aria-label': d ? 'Battle. Tap to start' : 'Build a deck first' }, crest(), h('b', {}, 'BATTLE'), h('span', {}, !d ? 'Build a deck first' : !friend ? 'Tap to start' : role === 'host' ? 'Tap to host' : 'Tap to join'), h('em', {}, 'VS'))),
        h('button', { class: 'duelist duel-you', onclick: () => changeSticker(draw), 'aria-label': 'Your sticker. Change it' }, h('i', {}, 'YOU'), mySticker(), h('b', {}, d ? d.name : 'No deck yet')),
        h('div', { class: 'duelist duel-foe' }, h('i', {}, 'RIVAL'), sticker(friend ? UNKNOWN : cpuSticker()), h('b', {}, friend ? 'Human' : 'CPU'))),
      h('h1', { class: 'logo', 'aria-label': 'Battle' }), iconButton('gear', 'Settings', settings),
      m && h('div', { class: 'unfinished' }, h('button', { onclick: () => arena(state.match, draw) }, h('span', {}, `Match in progress, turn ${m.g.turn + 1}`), h('b', {}, 'Continue')), iconButton('close', 'Discard this match', discard)),
      choose('Opponent', [['cpu', 'CPU'], ['friend', 'Human']], state.rival, v => { state.rival = v }),
      friend ? h('div', { class: 'friend-row' }, name, choose('Host or join', [['host', 'Host'], ['join', 'Join']], role, v => { role = v })) : choose('Difficulty', LEVELS.map((t, k) => [k, t]), state.level, v => { state.level = v }, v => v + 1),
      h('div', { class: 'lobby-acts' }, h('button', { onclick: replays }, 'Replays'), h('button', { onclick: change_ }, ready.length ? 'Change deck' : 'Auto-build a deck'))].filter(Boolean))
  }
  el.draw = draw; draw(); return el
}
