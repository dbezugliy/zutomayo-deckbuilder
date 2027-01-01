# ZTMY

A deck builder for ZUTOMAYO CARD on Android: every card of sets 1 to 4 in English and 62 promo cards, deck building by hand or automatically from all cards or only your own, battles against a computer player or a friend on the official mat (flat or 3D), booster packs and boxes to open, and a searchable rulebook. Works offline. Only a match against a friend goes online, and that is the only thing the internet permission is for.

Fan-made. Cards and art © ZUTOMAYO.

## Install and update on the phone

1. Run `setup-signing.ps1` once and back up the folder it creates. Losing that key means uninstalling the app to update it.
2. On GitHub: Settings, Secrets and variables, Actions. Add `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD` from the matching .txt files.
3. On the phone: in Obtainium, tap Add App and paste the repository URL.

Every update after that: commit, push, then push a version tag. GitHub Actions tests, builds, signs and publishes the APK, and Obtainium offers it. Decks are kept.

    git tag v1.0.1
    git push origin v1.0.1

Or without a computer: on GitHub, open Actions, Android release, Run workflow, and type the version.

## Where things are

- `data/`: the official Japanese card data, English names (as printed), English effects, errata. After a change run `python3 tools/build_cards.py` and `python3 tools/build_skill.py`.
- `web/src/battle/engine.js`: the rules of a match. It follows the official rules, and Settings can turn on one house rule: a new Character may be sent away instead of swapped in (`g.free`). `conditions.js` reads the regular effects from their English text, `ai.js` is the computer player, `arena.js` the screen, `coin.js` the coin flip (the Chronos Medal, with its logo and words taken from photos of a real one).
- `web/src/battle/replay.js`: a saved match is its start plus every answer. `node tools/replay.mjs file.txt` (in `web/`) prints one turn by turn and says whether the rules still play it the same way.
- `tools/build_relief.py` and `web/src/relief.js`: bumps for the deck case and an earlier shelf. Nothing uses them at the moment.
- `tools/build_coin_wear.py`: bakes the coin's scratches, knocks and dirt into `web/public/coin/wear-*.webp`.
- `web/src/battle/simple.js`: the two flat views, Arch and Paper theatre: one layout, two drawings (`web/tools/paper.mjs` makes the theatre's pictures). `marks.js` has the clock's symbols as shapes. The other three views share the mat's layout in `arena.js`.
- `web/src/sticker.js`: the player's sticker, shown in battle and sent to a human rival: the official ones from the card packs and the shop, more in the same style (`web/public/sticker/`), or a print of any card (`web/public/print/`, made by `tools/build_prints.py`; run it when a set is added).
- `web/src/case.js`: the decks page, a black menu of all decks with the chosen one's case: tilt it, swipe up to open it. `web/tools/case.mjs` draws the case's faces after the official product photos.
- `web/src/battle/field.js`: the immersive view, made with three.js and only loaded when it is chosen. `arena.js` tells it which cards stand where (`sync`) and what happens (`hour`, `effect`, `strike`, `clash`).
- `web/src/battle/net.js` and `relay.js`: playing a friend. Both phones run the same rules from the same shuffle and only send each other their choices, encrypted with the code, through free public MQTT relays (`RELAYS`). No server or account is needed. Those relays promise nothing, so several are used at once; the **Online check** workflow on GitHub plays real matches over each one and says which work. Raise `PROTO` when a change to the rules would make two versions disagree.
- `web/src/foil.js`: the card shader. Every set has its own foils; `FOILS` lists them, matched to photos of real cards. `lean.js`: tilting the phone. `packs.js`: opening packs and boxes. `rulebook.js`: the rules, read from the skill's text. `browse.js`, `gallery.js`, `decks.js`, `viewer.js`: the rest.
- `web/src/promos.json`: limited cards, for the gallery only. They never go into decks or matches.
- `web/src/my-cards.json`: the cards the app starts with as owned.
- `app/`: the Android shell, which shows the bundled screens and saves to a file.
- `claude-plugins/`: two Claude skills, the game's rules and the set-up of new Android apps.

## Adding a set

Add the cards to `data/official_cards.json` (same fields), their names and new effects to `data/*.en.txt`, pictures to `web/public/cards/full` (700 x 978) and `thumb` (400 wide), and the set to `SETS` in `web/src/rules.js`. `npm test` names every effect that has no rule yet.

It also needs a pack and a box front in `web/public/packs`, a box colour in `packs.js`, and its foils in `foil.js`.

## Development

    cd web && npm ci
    npm run dev      # http://localhost:5198
    npm test
    npm run build && cd .. && ./gradlew assembleDebug    # "ZTMY (test)", installs next to the release

Card data and pictures come from https://zutomayocard.net, by way of https://github.com/park001024/zutomayo-card-db. The mat is drawn from the official field mat PDF, and the card back, logo, attribute marks and textures from the official site; pack and box fronts are the official shop's product photos (the box of set 1 and the promo cards come from https://uribimog.com).
