"""Makes the one-colour prints for the deck stickers, after the official ZUTOMAYO stickers: the art of every card as
black ink on nothing, so that any paper colour can lie under it. Needs Pillow and numpy.

    python tools/build_prints.py      web/public/cards/full -> web/public/print
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter, ImageOps

WEB = Path(__file__).resolve().parent.parent / 'web'
FRAMED, FULL = (.108, .208, .895, .622), (.05, .135, .95, .60)  # Where the picture is on N and R cards, and on the rest.


def ink(path, box):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    art = im.crop((int(w * box[0]), int(h * box[1]), int(w * box[2]), int(h * box[3])))
    grey = ImageOps.autocontrast(art.convert('L').filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1)), cutoff=3)
    x = np.asarray(grey).astype(float)
    near = np.asarray(grey.filter(ImageFilter.GaussianBlur(45))).astype(float)
    dark = 1 / (1 + np.exp(np.clip((x - (.45 * np.median(x) + .55 * near - 4)) / 5, -40, 40)))
    out = np.zeros((*x.shape, 4), 'uint8')
    out[..., 3] = (dark * 255).astype('uint8')
    out[..., :3] = (18, 12, 24)
    return Image.fromarray(out).resize((360, round(360 * x.shape[0] / x.shape[1])), Image.LANCZOS)


def main():
    cards = json.loads((WEB / 'src/cards.json').read_text())
    to = WEB / 'public/print'
    to.mkdir(exist_ok=True)
    for c in cards:
        ink(WEB / f'public/cards/full/{c["id"]}.webp', FRAMED if c['rarity'] in ('N', 'R') else FULL).save(to / f'{c["id"]}.webp', quality=45, alpha_quality=60, method=4)
    print(len(cards), 'prints')


if __name__ == '__main__':
    main()
