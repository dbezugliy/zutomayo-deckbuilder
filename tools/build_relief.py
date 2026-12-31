"""Bakes the bumps and grooves of the deck case and the shelf. A height map is drawn for each; its slopes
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
# Deck case: ribbed plastic, the ribs exactly where the printed lines are, with a few hairline scratches.
CH, CW = 1020, 740; yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
for name, H in (('case', CH), ('flap', 665)):
    # The same 135 degree, 17 pixel stripes as the drawing, which are laid out from its corner.
    y, x = yy[:H], xx[:H]; d = (x + y) / np.sqrt(2); p = np.mod(d, 17); h = np.exp(-((p - .8) / 1.5) ** 2) * 1.7 + np.exp(-((p - 17.8) / 1.5) ** 2) * 1.7 + noise(H, CW, 1.2, None, False) * .07 + noise(H, CW, 40, None, False) * 1.6
    for i in range(16): a = rng.uniform(0, np.pi); c = rng.uniform((0, 0), (CW, H)); L = rng.uniform(30, 190); m = line((H, CW), [c, c + np.array([np.cos(a), np.sin(a)]) * L], 1, 1.); h -= cv2.GaussianBlur(m, (0, 0), .8) * rng.uniform(.6, 1.6)
    small = cv2.resize(h, (int(CW * .75), int(H * .75)), interpolation=cv2.INTER_AREA); save(name, small, 1.0)
# Shelf: cast concrete. The cloudy tone is the official site's own concrete; into it go air holes, a soft swell, the
# seams of the formwork and its round tie holes, all lit from above.
H, Wd = 640, 1280; yy, xx = np.mgrid[0:H, 0:Wd].astype(np.float32); photo = cv2.imread(str(W / 'case/concrete-photo.webp'), 0); photo = cv2.resize(photo, (Wd, int(photo.shape[0] * Wd / photo.shape[1])), interpolation=cv2.INTER_AREA)[:H].astype(np.float32)
k = np.clip(np.minimum.reduce([xx, Wd - 1 - xx]) / 90, 0, 1); k = k * k * (3 - 2 * k); photo = photo * k + photo[:, ::-1] * (1 - k) * .5 + photo * (1 - k) * .5; photo = (photo - photo.mean()) / photo.std()
h = noise(H, Wd, 60, 40) * 3.2 + noise(H, Wd, 7) * .30 + noise(H, Wd, 1.1) * .16
holes = np.zeros((H, Wd), np.float32)
for i in range(230): x, y = rng.uniform(4, Wd - 4), rng.uniform(4, H - 4); r = min(5.2, .8 + rng.exponential(1.1)); cv2.ellipse(holes, (int(x * 16), int(y * 16)), (int(r * 16), int(r * rng.uniform(.6, 1) * 16)), rng.uniform(0, 180), 0, 360, 1., -1, cv2.LINE_AA, 4)
holes = cv2.GaussianBlur(holes, (0, 0), .8); h -= holes * 3.4
ties = np.zeros((H, Wd), np.float32); [cv2.circle(ties, (x, y), 11, 1., -1, cv2.LINE_AA) for x in (160, 480, 800, 1120) for y in (107, 533)]; ties = cv2.GaussianBlur(ties, (0, 0), 1.6); h -= ties * 7
seam = np.zeros_like(yy); [seam.__iadd__(np.exp(-((xx - g) / 1.7) ** 2)) for g in (0, 320, 640, 960, 1280)]; [seam.__iadd__(np.exp(-((yy - g) / 1.7) ** 2)) for g in (0, 320, 640)]; h -= seam * 4.5
gx, gy = slopes(h.astype(np.float32), True); light = np.clip(.98 + gy * .34 + gx * .16, .45, 1.45); tone = 146 + photo * 13 + noise(H, Wd, 1) * 2.2 - holes * 26 - ties * 20 - seam * 34
cv2.imwrite(str(W / 'case/concrete.webp'), np.clip(np.dstack([tone * 1.02, tone * 1.0, tone * 1.0]) * light[..., None], 0, 255).astype('uint8'), [cv2.IMWRITE_WEBP_QUALITY, 84])
