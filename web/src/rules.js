// Deck rules and card lookups. No screen code here, so it can be tested on its own.
export const DECK_SIZE = 20, MAX_COPIES = 2, MIN_CHARACTERS = 10
export const SETS = [
  { n: 1, name: 'THE WORLD IS CHANGING', year: 2022 },
  { n: 2, name: 'ALL ALONG THE WATCHTOWER', year: 2023 },
  { n: 3, name: 'Off Minor', year: 2024 },
  { n: 4, name: 'Fantasy Is Reality', year: 2026 },
]
/** Announced, not out yet: only its pack can be shown. */
export const NEXT = { n: 5, name: 'Duet Suite', when: '15 January 2027' }
export const RARITIES = ['N', 'R', 'SR', 'UR', 'SE']
export const ATTRS = ['Darkness', 'Flame', 'Electric', 'Wind', 'Chaos']
export const KINDS = ['Character', 'Enchant', 'Area Enchant']

export const code = c => c.promo ? c.number : `${c.set}-${String(c.no).padStart(3, '0')}`
export const total = cards => Object.values(cards).reduce((a, n) => a + n, 0)

/** How many copies of a card this deck may hold. */
export const limit = (deck, id, owned) => deck.pool === 'mine' ? Math.min(MAX_COPIES, owned[id] || 0) : MAX_COPIES

export function addCard(deck, id, by, owned) {
  const now = deck.cards[id] || 0
  if (by > 0 && (total(deck.cards) >= DECK_SIZE || now >= limit(deck, id, owned))) return false
  const next = now + by
  if (next < 0) return false
  if (next) deck.cards[id] = next; else delete deck.cards[id]
  return true
}

/** What is wrong with a deck: errors make it illegal, tips are advice. */
export function check(deck, byId, owned) {
  const n = total(deck.cards), errors = [], tips = []
  if (n < DECK_SIZE) errors.push(`${DECK_SIZE - n} more ${DECK_SIZE - n === 1 ? 'card' : 'cards'} to add`)
  if (n > DECK_SIZE) errors.push(`${n - DECK_SIZE} too many`)
  if (Object.values(deck.cards).some(x => x > MAX_COPIES)) errors.push('More than 2 of the same card')
  const chars = Object.entries(deck.cards).reduce((a, [id, x]) => a + (byId[id].kind === 'Character' ? x : 0), 0)
  if (n >= DECK_SIZE && chars < MIN_CHARACTERS) tips.push(`Only ${chars} Characters. The official guide suggests at least ${MIN_CHARACTERS}.`)
  const missing = Object.entries(deck.cards).reduce((a, [id, x]) => a + Math.max(0, x - (owned[id] || 0)), 0)
  if (missing && deck.pool === 'mine') errors.push(`${missing} ${missing === 1 ? "card you don't" : "cards you don't"} own`)
  return { n, chars, missing, errors, tips, legal: !errors.length }
}

/** "4-061 x2" lists, for sharing decks and collections as plain text. */
export const toText = (cards, byId) => Object.entries(cards).filter(([id]) => byId[id]).map(([id, n]) => [byId[id], n])
  .sort((a, b) => a[0].set - b[0].set || a[0].no - b[0].no).map(([c, n]) => `${code(c)} x${n} ${c.name}`).join('\n')
export function fromText(text, byId) {
  const cards = {}
  for (const m of text.matchAll(/(?:^|[\s,;])([1-9])-(\d{1,3})(?:\s*[x×*]\s*(\d{1,3}))?/gm)) {
    const id = `${['', '1st', '2nd', '3rd', '4th'][m[1]] || m[1] + 'th'}_${+m[2]}`
    if (byId[id]) cards[id] = (cards[id] || 0) + (m[3] ? +m[3] : 1)
  }
  for (const id in cards) if (!cards[id]) delete cards[id]
  return cards
}

/**
 * One pack: 5 cards, at least 2 foil (R or better) and one of them SR or better, as printed on the product.
 * The exact odds are not published. These follow reported box openings: N N R R SR, or N N N R UR.
 */
export function openPack(set, cards, rnd = Math.random, best) {
  const used = new Set()
  const pick = r => {
    const pool = cards.filter(c => c.set === set && c.rarity === r && !used.has(c.id))
    const c = pool[Math.floor(rnd() * pool.length)]; used.add(c.id); return c
  }
  const roll = rnd()
  const top = best || (roll < .01 ? 'SE' : roll < .23 ? 'UR' : 'SR')
  return (top === 'SR' ? ['N', 'N', 'R', 'R', 'SR'] : ['N', 'N', 'N', 'R', top]).map(pick)
}

/** A booster box: 10 packs. Reported boxes hold about 2 URs and 8 SRs, and roughly 1 box in 10 has a secret card. */
export const BOX = 10
export function openBox(set, cards, rnd = Math.random) {
  const tops = [...Array(8).fill('SR'), 'UR', 'UR']; if (rnd() < .1) tops[0] = 'SE'
  for (let i = tops.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [tops[i], tops[j]] = [tops[j], tops[i]] }
  return tops.map(t => openPack(set, cards, rnd, t))
}
