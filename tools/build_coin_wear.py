"""Bakes the light wear of the battle coin, the way games do it: a height map is drawn (pits, scratches, dents), its
slopes become a normal map, and separate masks say where it is rough, rubbed pale, dirty, or has lost print.
wear-n.webp holds slope x, slope y, roughness; wear-c.webp holds rubbed, dirt, lost print. Run: python3 tools/build_coin_wear.py"""
import numpy as np, cv2, pathlib
N = 1024; rng = np.random.default_rng(18); out = pathlib.Path(__file__).parent.parent / 'web/public/coin'
yy, xx = np.mgrid[0:N, 0:N]; X, Y = (xx + .5) / N * 2 - 1, 1 - (yy + .5) / N * 2; R = np.hypot(X, Y)
blur = lambda a, s: cv2.GaussianBlur(a.astype(np.float32), (0, 0), s)
def noise(s):
    a = blur(rng.standard_normal((N, N)), s); return (a - a.mean()) / a.std()
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
# Height: moulded clay is never smooth. Fine grain, small pits, gentle waves.
h = noise(1.1) * .055 + noise(2.6) * .10 + noise(9) * .16
pits = noise(1.9); h -= sm(2.0, 3.0, pits) * .9
# Scratches: mostly short and shallow, a few long ones. Each is slightly bent and fades at its ends.
line = np.zeros((N, N), np.float32)
for i in range(150):
    long_ = i < 13; L = rng.uniform(170, 420) if long_ else rng.uniform(16, 95); a = rng.uniform(0, np.pi * 2); r = np.sqrt(rng.uniform(0, 1)) * N / 2 * .97; t = rng.uniform(0, np.pi * 2)
    x, y = N / 2 + r * np.cos(t), N / 2 + r * np.sin(t); bend = rng.normal(0, .0016); one = np.zeros((N, N), np.uint8); deep = rng.uniform(.45, 1) if long_ else rng.uniform(.18, .75); k = 26; px = None
    for j in range(k + 1):
        q = (int(x * 16), int(y * 16)); f = max(0., np.sin(np.pi * j / k)) ** .6
        if px: cv2.line(one, px, q, int(255 * deep * f), 2 if long_ and deep > .8 else 1, cv2.LINE_AA, 4)
        px = q; x += np.cos(a) * L / k; y += np.sin(a) * L / k; a += bend * L / k * 4
    line = np.maximum(line, one.astype(np.float32) / 255)
line = blur(line, .8); h -= line * 1.5
# Knocks: soft dents, most of them near the rim, where a coin lands.
dent = np.zeros((N, N), np.float32)
for i in range(26):
    r = rng.uniform(.86, .99) if i < 19 else rng.uniform(.1, .8); t = rng.uniform(0, np.pi * 2); w = rng.uniform(.008, .022); st = rng.uniform(1, 2.4); dx, dy = X - r * np.cos(t), Y - r * np.sin(t); u, v = dx * np.cos(t) + dy * np.sin(t), -dx * np.sin(t) + dy * np.cos(t); dent = np.maximum(dent, np.exp(-(u / w) ** 2 - (v / w / st) ** 2) * rng.uniform(.5, 1))
h -= dent * 4.2
gx, gy = cv2.Sobel(h.astype(np.float32), cv2.CV_32F, 1, 0) / 8, cv2.Sobel(h.astype(np.float32), cv2.CV_32F, 0, 1) / 8
nx, ny = -gx, gy # up is +y
blot = noise(46) * .6 + noise(17) * .4
rim = sm(.945, .995, R + noise(7) * .008) + np.exp(-((R - .680) / .011) ** 2) * sm(-.4, 1.1, noise(12)) * .9
rough = np.clip(.62 + blot * .13 + line * .35 + dent * .1 - np.clip(rim, 0, 1) * .30, 0, 1)
rub = np.clip(rim * (.55 + .2 * noise(5)) + line * .75 + dent * .55, 0, 1)
dirt = np.clip((np.exp(-((R - .752) / .013) ** 2) + np.exp(-((R - .700) / .010) ** 2) * .8) * (.75 + .25 * noise(11)) + sm(1.1, 2.6, noise(30)) * .30 + sm(2.0, 3.0, pits) * .5, 0, 1)
lost = np.clip(line * 1.1 + sm(1.75, 2.3, noise(3.2) * .7 + noise(24) * .7) * .85, 0, 1)
S = 1.35; pack = lambda *c: np.dstack([np.clip(v * 255, 0, 255) for v in c][::-1]).astype(np.uint8)
cv2.imwrite(str(out / 'wear-n.webp'), pack(nx * S + .5, ny * S + .5, rough), [cv2.IMWRITE_WEBP_QUALITY, 90]); cv2.imwrite(str(out / 'wear-c.webp'), pack(rub, dirt, lost), [cv2.IMWRITE_WEBP_QUALITY, 86])
print('slopes', np.percentile(np.abs(nx), [50, 95, 99.9]).round(3))
