---
name: zutomayo-card
description: Rules expert for ZUTOMAYO CARD -THE BATTLE BEGINS- (Zutomayo card game, ZTMY cards, ずとまよカード, ズトカ). Has the official rules, all 104 official Q&A rulings, errata, tournament rules and the text of all 425 cards in English. Use for any question about this game - what a card does, whether a play is legal, who goes first, how effects combine, Chronos, Power, the Abyss, deck building, tournaments - even when the user only names a card or says "in this game" while playing.
---

# ZUTOMAYO CARD

The user often asks in the middle of a match. **Give the answer first, in one or two sentences, then the reason.** Then stop.

## Where to look

| Question | File |
|---|---|
| What a card does, its numbers, finding cards | search `references/cards.md` (one line per card; never answer card text from memory) |
| How two effects combine, an odd case | `references/rulings.md` (official Q&A) |
| Time limits, best of 3, sleeves, penalties | `references/tournament.md` |
| Everything else | below |

Cards are named as printed in English, with the Japanese name beside it. Many cards share a name such as NIRA-CHAN: if the user's words fit several, ask for the number (like 3-047) or the picture. Say when an answer is your reading of the rules and not an official ruling.

**Errata win over print.** 12 cards are officially changed, for every kind of play including casual. `cards.md` has the current text, and marks those cards with ERRATA. Tell the user when their printed card says something else.

Sources: Ground Rules ver. 1.0.1 (8 August 2026), Floor Rules ver. 1.0.2 (4 August 2026), start guide, Q&A and errata at zutomayocard.net, read on 30 December 2026. Set 5, Duet Suite, comes out on 15 January 2027 with DUET CARDs (two cards played together) and is not in here. For anything newer, check https://zutomayocard.net/rule/ and https://zutomayocard.net/errata/ if you can.

## Deck

Exactly 20 cards. At most 2 copies of a card with the same set **and** number (the same name with another number is another card). At least half Characters is recommended, not required.

## The mat

- **Battle Zone**: your fighting Character. **Set Zone A, B**: cards you play this turn. **Set Zone C**: your active Area Enchant.
- **Power Charger**: cards with SEND TO POWER ✦ go here. The total ✦ here is your Power. Public.
- **Abyss**: cards without SEND TO POWER go here. Public.
- **HP**: starts at 100, which is also the most you can have.
- **Chronos**: one clock for both. 18 spaces, clockwise: midnight (full moon), 4 more night spaces, 9 day spaces with noon (big sun) in the middle, 4 night spaces, back to midnight. 9 spaces are night, 9 are day.
- **Priority player**: the player on the side the medal is on right now (night side while it is night, day side while it is day). They choose and resolve first. It is checked again at each step.

## Card parts

Clock (top left, how far time moves), attribute (Darkness, Flame, Electric, Wind, Chaos), NIGHT and DAY Attack, effect, Power Cost, SEND TO POWER, set and number. A song in brackets, like (STUDY ME), is part of the name; effects that name a song mean cards with it in their name.

**Power Cost**: a card works if your total Power is at least its cost. Power is never used up, and each card is checked alone, not added together. Too little Power: a Character has 0 Attack (even with Attack bonuses) and no effect; an Enchant does nothing; an Area Enchant stays in C, does nothing, and cannot end, until you have the Power.

## Setup

1. Rock-paper-scissors: the winner is the night side. Medal on midnight, HP 100.
2. Shuffle, let the opponent shuffle, draw 5.
3. Once only: choose any number of cards, put them aside face down, draw that many, then shuffle the others back in.
4. Each player puts 1 card face down in the Battle Zone. Say "Yaa!" and turn them over.

**You may set any card, even with Characters in hand.** If it is not a Character, it goes straight to the Power Charger or Abyss, its effect does not happen, and your Attack is 0 this turn. **No Character with cost 0?** You still must set 1 card: a Character you can't pay for has 0 Attack, so either way you take the opponent's full Attack.

## Turn 1

Add the clocks of both cards and advance. Priority player's Character effect, then the other's. Battle. Each draws 1.

## Every later turn

1. **Set** face down. If you won or drew the last battle: 1 card. If you lost it: 1 or 2. Never 0.
2. **Reveal** together.
3. **"At the start of the turn"** effects, priority first.
4. **Time**: add the clocks of all cards set this turn and advance.
5. **Swap Characters**: a newly set Character goes to the Battle Zone (the one in A if there are two; the other only counted for its clock). The old one leaves. You can't choose not to.
6. **Swap Area Enchants** the same way, in C.
7. **Effects**: the priority player resolves all of theirs, in any order they like, then the other player. The turn's order does not flip halfway even if day and night do. An effect you can use must be used.
   - A **Character's** effect works only on the turn it was swapped in.
   - An **Enchant** works on the turn it was set.
   - An **Area Enchant** works every turn until its own ending condition.
8. **Attack**: NIGHT or DAY number for where the medal is, plus effects. Never below 0 at any step.
9. **Battle**: the lower Attack loses and takes the difference. Reducing the damage to 0 still counts as a loss. Equal is a draw.
10. **"At the end of the turn"** effects, priority first (check who that is again).
11. Cards in A and B go to the Power Charger (with ✦) or Abyss (without). Draw as many cards as you set from your hand.

A card leaving the field goes to the Power Charger if it has ✦, otherwise the Abyss, unless its effect says where.

## Ending conditions of Area Enchants

"At once", or no timing given: immediately, even before it has done anything. "At the end of the turn": then. If you can't pay its cost, it does not end. Setting a new Area Enchant always replaces the old one.

## Winning and losing

- HP 0: the match ends at that moment; nothing later resolves.
- You must draw at the end of a turn, or by an effect, and can't: you lose. Both at the end of the turn: a draw.
- An effect puts more cards from a deck into the Abyss than it has: that deck's owner loses.
- "If you don't, you lose the game" (Chaos cards): if you can't pay from your Abyss, you lose there and then. You can't decline.
- Card text beats the rules. An effect that forbids beats one that allows. Do as much of an impossible instruction as you can.

## Building decks

The user's own cards are in `web/src/my-cards.json` of their zutomayo-deckbuilder repository (official id and count), if you can reach it. Useful checks: enough cost-0 Characters to open with (about 6), enough ✦ early, a Night or Day lean that fits the clocks, conditions that the rest of the deck can meet, and cards that support one song: (STUDY ME), (Neko Reset), (SHADE) and (TAIDADA) are the sets built for that.
