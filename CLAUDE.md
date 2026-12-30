# ZTMY Decks

- Questions about the card game (rules, rulings, what a card does): read `claude-plugins/zutomayo-card/skills/zutomayo-card/SKILL.md` first, and search its `references/cards.md` for card text.
- Structure, commands and how to add a set: `README.md`.
- `web/src/cards.json` and the skill's `cards.md` are generated. Change `data/` and run `tools/build_cards.py`, then `tools/build_skill.py`.
- Rule changes in `web/src/battle/engine.js` need a test in `web/test/battle.test.js` that names the official Q&A number.
- Keep the package `com.zutomayodecks.app`, the key alias `zutomayo` and the workflow file name: updates on the phone depend on them.
