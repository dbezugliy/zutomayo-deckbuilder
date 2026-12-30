"""Writes the skill's card list from the same data as the app. Run after build_cards.py."""
import json
from pathlib import Path
R = Path(__file__).resolve().parent.parent
C = json.loads((R / 'web/src/cards.json').read_text('utf8'))
SETS = {1: 'THE WORLD IS CHANGING (30 September 2022)', 2: 'ALL ALONG THE WATCHTOWER (June 2023)', 3: 'Off Minor (October 2024)', 4: 'Fantasy Is Reality (February 2026)'}
out = ['# All 425 cards, sets 1 to 4', '', 'number | name | Japanese name | rarity | attribute | type | clock | Night/Day Attack | Power Cost | SEND TO POWER | effect. "-" is no effect.', 'Effects are unofficial translations of the current official Japanese text, with errata applied. Numbers above 104 are secret cards.', '']
for s in SETS:
    out += [f'## Set {s}: {SETS[s]}', '']
    for c in (c for c in C if c['set'] == s):
        atk = f"{c['night']}/{c['day']}" if c['night'] is not None else '-'
        fx = c['effect'].replace('\n', ' ') or '-'
        if 'errata' in c: fx += f" [ERRATA {c['errata']['date']}. Printed: {c['errata']['printed']} Now: {c['errata']['now']}]"
        if 'note' in c: fx += f" [NOTE: {c['note']}]"
        out.append(f"{s}-{c['no']:03} | {c['name']} | {c['ja']} | {c['rarity']} | {c['attr']} | {c['kind']} | clock {c['clock']} | {atk} | cost {c['cost']} | ✦{c['power']} | {fx}")
    out.append('')
p = R / 'claude-plugins/zutomayo-card/skills/zutomayo-card/references/cards.md'
p.write_text('\n'.join(out), 'utf8'); print(len(out), p.stat().st_size)
