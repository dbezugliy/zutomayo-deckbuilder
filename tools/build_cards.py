"""Builds web/src/cards.json from the official card data and the English text in data/."""
import json, re, sys
from pathlib import Path
R = Path(__file__).resolve().parent.parent
D = R / 'data'

def lines(name):
    out = {}
    for l in (D / name).read_text('utf8').splitlines():
        if l and l[0] != '#':
            k, v = l.split(' ', 1); out[k] = v.strip()
    return out

raw = json.loads((D / 'official_cards.json').read_text('utf8'))
raw.sort(key=lambda c: (c['id'][0], int(c['id'].split('_')[1])))
norm = lambda s: re.sub(r'\s', '', s).replace('(', '（').replace(')', '）')
names, effects = lines('names.en.txt'), lines('effects.en.txt')
errata = json.loads((D / 'errata.json').read_text('utf8'))
notes = json.loads((D / 'text_changes.json').read_text('utf8'))
by = {c['id']: c for c in raw}
name_of = {norm(by[i]['title']): n for i, n in names.items()}
fx = lambda c: norm(c['effect']).replace('バトル終了まで', 'ゲーム終了まで')
effect_of = {fx(by[i]): e.replace(' / ', '\n') for i, e in effects.items()}
ATTR = {'闇': 'Darkness', '炎': 'Flame', '電気': 'Electric', '風': 'Wind', 'カオス': 'Chaos'}

songs = {}
for c in raw:
    if c['songs']:
        m = re.search(r'\(([^()]*)\)$', name_of.get(norm(c['title']), ''))
        if m and c['title'].rstrip('）)').endswith(c['songs']): songs[c['songs']] = m[1]

cards, bad = [], []
for c in raw:
    n = name_of.get(norm(c['title'])); e = effect_of.get(fx(c)) if c['effect'] else ''
    if n is None or e is None: bad.append((c['id'], c['title'], c['effect'])); continue
    num = lambda v: None if v == '' else int(v)
    card = dict(id=c['id'], set=int(c['id'][0]), no=int(c['id'].split('_')[1]), name=n, ja=c['title'].strip(), rarity=c['rare'],
        attr=ATTR[c['type']], kind=c['class'], clock=int(c['clock']), night=num(c['night_attack']), day=num(c['noon_attack']),
        cost=int(c['cost']), power=int(c['power']), effect=e, effectJa=c['effect'], song=songs.get(c['songs'], c['songs']), songJa=c['songs'], artist=c['illustrator'])
    if c['id'] in errata: card['errata'] = errata[c['id']]
    if c['id'] in notes: card['note'] = notes[c['id']]
    cards.append(card)
if bad: sys.exit('No English for:\n' + '\n'.join(map(str, bad)))
(R / 'web/src').mkdir(parents=True, exist_ok=True)
(R / 'web/src/cards.json').write_text('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False, separators=(',', ':')) for c in cards) + '\n]\n', 'utf8')
print(len(cards), 'cards,', len(songs), 'songs')
if '-v' in sys.argv: print(songs, sorted({c['songs'] for c in raw} - set(songs)))
