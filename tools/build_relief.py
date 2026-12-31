"""Bakes the bumps and grooves of the booster box, packs, deck case and shelf. A height map is drawn for each; its slopes
to the right and down become two grey maps (128 is flat). relief.js lights them from the turn of the object. The shelf
never turns, so its light is baked in. Run: python3 tools/build_relief.py"""
import numpy as np, cv2, pathlib
rng = np.random.default_rng(31); W = pathlib.Path(__file__).parent.parent / 'web/public'
def noise(h, w, sx, sy=None, tile=True):
    a = rng.standard_normal((h, w)).astype(np.float32); a = cv2.GaussianBlur(np.tile(a, (3, 3)), (0, 0), sigmaX=sx, sigmaY=sy or sx)[h:2*h, w:2*w] if tile else cv2.GaussianBlur(a, (0, 0), sigmaX=sx, sigmaY=sy or sx); return (a - a.mean()) / a.std()
def slopes(h, wrap):
    if wrap: h = np.pad(h, 2, mode='wrap')
    x, y = cv2.Sobel(h, cv2.CV_32F, 1, 0) / 8, cv2.Sobel(h, cv2.CV_32F, 0, 1) / 8; return (x[2:-2, 2:-2], y[2:-2, 2:-2]) if wrap else (x, y)
def save(name, h, gain, wrap=False):
    for k, s in zip('xy', slopes(h.astype(np.float32), wrap)): cv2.imwrite(str(W / f'relief/{name}-{k}.webp'), np.clip(127.5 - s * gain * 127, 0, 255).astype('uint8'), [cv2.IMWRITE_WEBP_QUALITY, 80])
def line(shape, pts, width, power):
    m = np.zeros(shape, np.float32); cv2.polylines(m, [np.int32(np.array(pts) * 16)], False, power, width, cv2.LINE_AA, 4); return m
# Box: coated card. A fine woven tooth, soft pits, a few faint dents.
N = 384; yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); weave = np.sin(xx * 2 * np.pi / 4) * .5 + np.sin(yy * 2 * np.pi / 4) * .5
h = noise(N, N, 1.6) * .12 + noise(N, N, 4) * .45 + noise(N, N, 9, 3) * .35 + noise(N, N, 30) * 2.2 - np.clip(noise(N, N, 3.2) - 2.1, 0, 2) * 1.6; save('box', h, 1.0, True)
# Pack: foil film. Crimped seals with ridges at both ends, long wrinkles that run in from the seals, soft dents.
PH, PW = 950, 480; yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32); h = noise(PH, PW, 26, 60, False) * 3.4 + noise(PH, PW, 9, 22, False) * .8
for i in range(46):
    top = i % 2; x = rng.uniform(10, PW - 10); y = 118 if top else PH - 66; L = rng.uniform(60, 330) * (1 if top else -1); b = rng.normal(0, 38); pts = [(x + b * t ** 1.5 + rng.normal(0, 1.6), y + L * t) for t in np.linspace(0, 1, 12)]; m = line((PH, PW), pts, 2, 1.); m = cv2.GaussianBlur(m, (0, 0), rng.uniform(1.6, 4.2)); m *= rng.uniform(1.5, 4.5) * rng.choice([1, 1, -1]) / max(m.max(), .05); fade = np.clip(1 - np.abs(yy - y) / abs(L), 0, 1); h += m * fade
seal = ((yy < 112) | (yy > PH - 60)).astype(np.float32); seal = cv2.GaussianBlur(seal, (0, 0), 1.5); h = h * (1 - seal * .75) + seal * (np.sin(yy * 2 * np.pi / 12) * .9); save('pack', h, 1.1)
# Deck case: ribbed plastic, the ribs exactly where the printed lines are, with a few hairline scratches.
CH, CW = 1020, 740; yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
for name, H in (('case', CH), ('flap', 665)):
    # The same 135 degree, 17 pixel stripes as the drawing, which are laid out from its corner.
    y, x = yy[:H], xx[:H]; d = (x + y) / np.sqrt(2); p = np.mod(d, 17); h = np.exp(-((p - .8) / 1.5) ** 2) * 1.7 + np.exp(-((p - 17.8) / 1.5) ** 2) * 1.7 + noise(H, CW, 1.2, None, False) * .07 + noise(H, CW, 40, None, False) * 1.6
    for i in range(16): a = rng.uniform(0, np.pi); c = rng.uniform((0, 0), (CW, H)); L = rng.uniform(30, 190); m = line((H, CW), [c, c + np.array([np.cos(a), np.sin(a)]) * L], 1, 1.); h -= cv2.GaussianBlur(m, (0, 0), .8) * rng.uniform(.6, 1.6)
    small = cv2.resize(h, (int(CW * .75), int(H * .75)), interpolation=cv2.INTER_AREA); save(name, small, 1.0)
# Shelf: boards of old wood. The grain is cut in as grooves, with pores, knots and a gap between boards, lit from above.
H, Wd = 640, 1280; yy, xx = np.mgrid[0:H, 0:Wd].astype(np.float32); warp = noise(H, Wd, 150, 30) * 15 + noise(H, Wd, 60, 9) * 3
for kx, ky, r in ((330, 175, 44), (980, 470, 56), (700, 60, 30)): d = np.hypot((xx - kx) / 2.6, yy - ky); warp += np.exp(-(d / r) ** 2) * r * .9 * np.sign(yy - ky + .01)
wave = np.sin((yy + warp) * 2 * np.pi / 21.33); groove = np.clip(-wave, 0, 1) ** 2.2; fine = noise(H, Wd, 44, .8) * .5 + noise(H, Wd, 13, .7) * .4; pores = np.clip(noise(H, Wd, 11, .7) - 1.4, 0, 2)
gap = np.zeros_like(yy); [gap.__iadd__(np.exp(-((yy - g) / 2.2) ** 2)) for g in (0, 213, 427, 640)]
height = -groove * 1.9 + fine * .32 - pores * 1.0 - gap * 9 + noise(H, Wd, 90, 40) * 2; gx, gy = slopes(height.astype(np.float32), True); light = np.clip(.82 + gy * .46 + gx * .12, .3, 1.5); spec = np.clip(gy * 1.1 - .35, 0, 1) ** 1.5
tone = np.clip(.55 + wave * .10 + fine * .05 - pores * .10 + noise(H, Wd, 220, 70) * .07 + (np.floor(yy / 213.4) % 2) * .07 - gap * .5, 0, 1); lo, hi = np.array([20, 36, 66.]), np.array([90, 140, 204.])
im = (lo + (hi - lo) * tone[..., None]) * light[..., None] + spec[..., None] * np.array([90, 120, 140.]); cv2.imwrite(str(W / 'case/wood.webp'), np.clip(im, 0, 255).astype('uint8'), [cv2.IMWRITE_WEBP_QUALITY, 84])
