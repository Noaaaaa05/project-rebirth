"""背景。空気遠近・霧・光芒を重ねる。すべて 1000x2160 の縦長。"""
import sys
from lib import *
from head import ribbon
from PIL import Image
import os, tempfile

SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')
W, H = 1000, 2160
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def C(h):
    return hexc(h)[:3]


def ramp(stops):
    ys = [s[0] for s in stops]
    cs = np.array([C(s[1]) for s in stops])
    y = np.arange(H) / H
    return np.stack([np.interp(y, ys, cs[:, i]) for i in range(3)], 1)[:, None, :].repeat(W, 1).astype(np.float32)


def draw(fn, blur=0):
    s = skia.Surface.MakeRaster(skia.ImageInfo.MakeN32Premul(W, H))
    c = s.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0))
    fn(c)
    a = s.toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float32) / 255
    a[..., :3] *= a[..., 3:4]
    if blur:
        a = ndi.gaussian_filter(a, (blur, blur, 0))
    return a


def mask(paths, blur=0):
    P = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, 1))
    return draw(lambda c: [c.drawPath(p, P) for p in paths], blur)[..., 3]


def comp(img, m, col, a=1.0):
    m = (m * a)[..., None]
    return img * (1 - m) + col * m


def glow(img, x, y, r, col, a=1.0, ry=None, p=2.0):
    d = np.sqrt(((XX - x) / r) ** 2 + ((YY - y) / (ry or r)) ** 2)
    return img + C(col) * (np.exp(-d ** p) * a)[..., None]


def rim(img, m, dx, dy, col, a, blur=1.2):
    e = np.clip(m - ndi.shift(m, (dy, dx), order=1, mode='nearest'), 0, 1)
    e = ndi.gaussian_filter(e, blur) * m
    n = fbm(H, W, 90, 3, seed=int(abs(dx * 13 + dy * 7)) + 1)
    return img + C(col) * (e * a * (.3 + n))[..., None]


def spire(x, base, w, h, rng, pinn=True):
    """尖塔。先端の十字・小尖塔・控え壁つき。"""
    out = []
    bh = h * .45
    out.append(poly([(x - w / 2, base), (x - w / 2, base - bh), (x - w * .36, base - bh - 14), (x, base - h), (x + w * .36, base - bh - 14), (x + w / 2, base - bh), (x + w / 2, base)]))
    out.append(poly([(x - 1.6, base - h - 26), (x + 1.6, base - h - 26), (x + 2, base - h + 12), (x - 2, base - h + 12)]))
    out.append(poly([(x - 8, base - h - 16), (x + 8, base - h - 16), (x + 8, base - h - 13), (x - 8, base - h - 13)]))
    if pinn:
        for s in (-1, 1):
            px = x + s * w * .46
            out.append(poly([(px - w * .09, base), (px - w * .09, base - bh - 10), (px, base - bh - h * .2), (px + w * .09, base - bh - 10), (px + w * .09, base)]))
        for k in np.linspace(.12, .8, 7):   # クロケット(葉飾り)
            for s in (-1, 1):
                qx, qy = x + s * w * .36 * (1 - k), base - bh - 14 - (h - bh - 14) * k
                out.append(poly([(qx, qy), (qx + s * 7, qy - 6), (qx + s * 1, qy - 10)]))
    return out


def arch_window(x, y, w, h):
    return smooth([(x - w / 2, y, 'c'), (x - w / 2, y - h * .6), (x, y - h, 'c'), (x + w / 2, y - h * .6), (x + w / 2, y, 'c')])


def ridge(y, amp, scale, seed):
    n = fbm(4, W, scale, 5, seed=seed)[0]
    pts = [(0, H)] + [(x, y - (n[x] - .5) * 2 * amp) for x in range(0, W, 3)] + [(W, y - (n[-1] - .5) * 2 * amp), (W, H)]
    return poly(pts)


def mist(img, y, th, col, a, seed, sc=420):
    n = fbm(H, W, sc, 5, seed=seed, sx=2.2, sy=.7)
    d = np.exp(-((YY - y) / th) ** 2)
    return comp(img, np.clip(d * ss(.25, .8, n) * a, 0, 1), C(col))


def moon(img, x, y, r, tint='#dfe8ff'):
    d = np.sqrt((XX - x) ** 2 + (YY - y) ** 2)
    img = img + C('#5d7fe0') * (np.exp(-(np.clip(d - r, 0, None) / (r * .95)) ** 1.0) * .60)[..., None]
    m = ss(r + 1.5, r - 1.5, d)
    n = fbm(H, W, 170, 6, seed=21); n2 = fbm(H, W, 60, 4, seed=22)
    z = np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))
    sh = np.clip(((x - XX) * .5 + (y - YY) * .45) / r * .42 + .86 + z * .1, .45, 1.15)
    face = (C(tint) * (1.06 - .30 * ss(.42, .78, n) - .10 * n2)[..., None]) * sh[..., None]
    rng = np.random.default_rng(4)
    for _ in range(22):   # クレーター
        a, q = rng.uniform(0, 6.28), rng.uniform(0, .86) * r
        cx, cy, cr = x + np.cos(a) * q, y + np.sin(a) * q, rng.uniform(5, 24)
        dd = np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)
        face += (np.exp(-((dd - cr) / 2.6) ** 2) * .035 - np.exp(-(dd / cr) ** 4) * .05)[..., None]
    return comp(img, m, np.clip(face, 0, 1))


def starfield(img, n, seed, ymax, a=1.0):
    rng = np.random.default_rng(seed)
    s = np.zeros((H, W), np.float32)
    ys = (rng.random(n) ** 1.3 * ymax).astype(int); xs = rng.integers(0, W, n)
    s[ys, xs] = rng.random(n) ** 5 * 1.0 + .10
    g = s + ndi.gaussian_filter(s, 1.0) * 3 + ndi.gaussian_filter(s ** 2, 3) * 20
    return img + (g * a)[..., None] * C('#cfdcff')


def finalize(img, vig=.55, grain=.010, cx=.5, cy=.42):
    d = np.sqrt(((XX / W - cx) / .78) ** 2 + ((YY / H - cy) / .72) ** 2)
    img = img * (1 - vig * ss(.35, 1.15, d))[..., None]
    img = img + ndi.gaussian_filter(np.random.default_rng(1).normal(0, grain, (H, W)), .6)[..., None] * 1.8
    return np.clip(img, 0, 1)


def save(img, name, a=None, q=84):
    arr = (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)
    im = Image.fromarray(arr if a is None else np.dstack([arr, (np.clip(a, 0, 1) * 255).astype(np.uint8)]))
    if '--final' in sys.argv:
        im.save(f'../../assets/bg/{name}.webp', quality=q, method=6)
    im.convert('RGBA').save(SC + f'bg_{name}.png')


# ---------------------------------------------------------------- ホーム: 月夜の聖堂跡
def home():
    img = ramp([(0, '#04050f'), (.16, '#0a1030'), (.34, '#1b2360'), (.47, '#3a3383'), (.56, '#5a4a98'), (.63, '#2a2a5e'), (1, '#070814')])
    n = fbm(H, W, 520, 6, seed=1, sx=1.3); n2 = fbm(H, W, 300, 6, seed=2)
    img = comp(img, ss(.52, .92, n) * .55 * ss(1300, 300, YY), C('#3c4bb8'))
    img = comp(img, ss(.58, .95, n2) * .40 * ss(1250, 500, YY), C('#8a55c8'))
    img = starfield(img, 900, 3, 1150)
    img = moon(img, 640, 640, 286)
    # 月にかかる雲
    cl = fbm(H, W, 460, 6, seed=9, sx=2.6, sy=.62)
    band = np.exp(-((YY - 830) / 150) ** 2) + .55 * np.exp(-((YY - 520) / 60) ** 2)
    m = ss(.50, .86, cl) * band
    img = comp(img, np.clip(m, 0, 1) * .85, C('#232a66'))
    e = np.clip(m - ndi.shift(m, (7, 0), order=1), 0, 1)
    img += C('#a9c0ff') * (e * 1.7 * np.exp(-((XX - 620) / 420) ** 2))[..., None]
    # 遠山
    img = comp(img, mask([ridge(1120, 90, 260, 5)]), C('#2b2c6a')); img = mist(img, 1150, 80, '#5d58ad', .7, 11)
    # 遠景の大聖堂
    rng = np.random.default_rng(7)
    far = []
    for x, w, h in [(120, 60, 420), (206, 84, 600), (300, 56, 400), (372, 110, 760), (470, 60, 470), (560, 54, 380), (690, 60, 400), (770, 90, 560), (850, 56, 380), (930, 70, 450)]:
        far += spire(x, 1290, w, h, rng)
    far.append(poly([(60, 1290), (60, 1090), (960, 1090), (960, 1290)]))
    fm = mask(far)
    fade = np.stack([np.interp(np.arange(H), [500, 1000, 1290], [C('#1a1f52')[i], C('#25286a')[i], C('#4a4690')[i]]) for i in range(3)], 1)[:, None, :]
    img = comp(img, fm, fade)
    img = rim(img, fm, -2.2, 1.6, '#8fb0ff', .75)
    win = [arch_window(x, y, w, h) for x, y, w, h in [(206, 960, 15, 60), (372, 900, 20, 88), (372, 1050, 30, 96), (770, 990, 16, 64), (930, 1060, 12, 48), (120, 1080, 12, 48), (206, 1080, 18, 58), (770, 1090, 20, 60)]]
    wm = mask(win)
    img = comp(img, wm, C('#ffd89a') * .95); img += C('#ffb35a') * (ndi.gaussian_filter(wm, 12) * .9)[..., None]
    img = mist(img, 1240, 110, '#6a63b8', .85, 12); img = glow(img, 560, 1240, 620, '#5560c8', .30, ry=170)
    # 中景: 崩れたアーチと柱
    mid = []
    for s in (-1, 1):
        X = lambda v: 500 + s * v
        mid.append(poly([(X(500), 1500), (X(500), 760), (X(420), 790), (X(414), 860), (X(404), 1500)]))
        mid.append(poly([(X(330), 1460), (X(326), 1010), (X(296), 990), (X(286), 1026), (X(272), 1060), (X(268), 1460)]))
    for a0, a1, r in ((180, 232, 330), (-52, 0, 330)):
        p = skia.Path(); p.addArc(skia.Rect.MakeLTRB(500 - 460, 740, 500 + 460, 1500), a0, a1 - a0)
        q = skia.Path(); skia.Paint(Style=skia.Paint.kStroke_Style, StrokeWidth=52).getFillPath(p, q); mid.append(q)
    mm = mask(mid)
    nt = fbm(H, W, 70, 5, seed=14)
    mm = ss(.30, .55, mm * (.62 + .5 * nt))
    img = comp(img, mm, C('#0d0f2a') + C('#1c1f4d') * nt[..., None] * .8)
    img = rim(img, mm, -3 , 2, '#7fa8ff', .7); 
    img = mist(img, 1380, 90, '#4a4a9c', .55, 15)
    # 石の円壇(遠近)
    fy = 1440
    g = ss(fy - 100, fy + 20, YY)
    per = np.clip((YY - (fy - 170)) / 170, .02, None)
    u, v = (XX - 500) / (per * 150), 1 / per * 5.2
    tile = fbm(H, W, 34, 5, seed=16, sy=.35)
    floor = C('#10122c') + C('#2a2f66') * (tile * .55)[..., None]
    img = comp(img, ss(fy - 128, fy - 96, YY + (fbm(4, W, 60, 3, seed=2)[0] - .5) * 16), floor)
    def rings(c):
        for rx, w, col, a in ((560, 10, '#05060f', .8), (560, 3, '#5a6cc0', .5), (430, 8, '#05060f', .75), (430, 2, '#6f86d8', .55), (300, 7, '#05060f', .7), (300, 2, '#6f86d8', .5), (168, 5, '#05060f', .6)):
            c.drawPath(ellipse(500, fy, rx, rx * .27), skia.Paint(AntiAlias=True, Color4f=sk(col, a), Style=skia.Paint.kStroke_Style, StrokeWidth=w))
        for i in range(24):
            t = np.radians(i * 15 + 4)
            r0, r1 = (168, 560) if i % 2 == 0 else (300, 560)
            p = poly([(500 + np.cos(t) * r0, fy + np.sin(t) * r0 * .27), (500 + np.cos(t) * r1, fy + np.sin(t) * r1 * .27)], False)
            c.drawPath(p, skia.Paint(AntiAlias=True, Color4f=sk('#05060f', .65), Style=skia.Paint.kStroke_Style, StrokeWidth=5))
    r = draw(rings); img = img * (1 - r[..., 3:4]) + r[..., :3]
    img = glow(img, 500, fy, 430, '#2f6dff', .34, ry=120); img = glow(img, 500, fy, 220, '#7cc0ff', .22, ry=60)
    img = img * (1 - .72 * ss(fy + 60, fy + 420, YY))[..., None]
    img = finalize(img, .5, cy=.45)
    save(img, 'home')
    # 前景(視差用): 手前の柱と蔦
    fg = []
    fg.append(poly([(0, 0), (92, 0), (84, 420), (104, 460), (72, 520), (80, 1300), (118, 1360), (130, 1500), (0, 1560)]))
    fg.append(poly([(1000, 0), (930, 0), (938, 300), (906, 350), (934, 400), (926, 1250), (892, 1330), (880, 1500), (1000, 1560)]))
    rng = np.random.default_rng(12)
    for s, x0 in ((1, 60), (-1, 940)):
        for i in range(9):
            y = 120 + i * 40 + rng.uniform(-20, 20)
            L = rng.uniform(60, 170)
            fg.append(lock([(x0, y - 60), (x0 + s * L * .4, y), (x0 + s * L * .5, y + L)], 8, root=1))
            for k in range(5):
                q = bez([(x0, y - 60), (x0 + s * L * .4, y), (x0 + s * L * .5, y + L)], 12)[3 + k * 2 - 1]
                fg.append(lock([tuple(q), (q[0] + s * 10, q[1] + 6), (q[0] + s * 22, q[1] + 20)], 11, root=.3, belly=.5))
    f = mask(fg)
    nt = fbm(H, W, 60, 5, seed=31)
    f = f * 1.0
    col = np.zeros((H, W, 3), np.float32) + C('#070919') + C('#14183c') * nt[..., None] * .7
    col = rim(col, f, -4, 1, '#6f9cff', .55) if False else col
    eL = np.clip(f - ndi.shift(f, (0, -5), order=1, mode='nearest'), 0, 1); eR = np.clip(f - ndi.shift(f, (0, 5), order=1, mode='nearest'), 0, 1)
    edge = np.where(XX < 500, eL, eR)
    col += C('#5f8cf0') * (ndi.gaussian_filter(edge, 1.5) * .8 * (.2 + nt) * ss(1500, 700, YY))[..., None]
    f = f * ss(1560, 1380, YY)
    save(col, 'home_fg', f, q=78)


def twisted_tree(rng, x, base, h, w, lean=0.0, depth=6):
    out = []
    def branch(x, y, ang, L, w, d):
        n = 7; pts = [(x, y)]; a = ang
        for i in range(n):
            a += rng.uniform(-.20, .20) + (lean * .03)
            x += np.cos(a) * L / n; y += np.sin(a) * L / n
            pts.append((x, y))
        out.append(ribbon(pts, [w, w * .82, w * .66], n=26))
        if d <= 0 or w < 1.6:
            return
        k = 3 if d > 3 and rng.random() < .5 else 2
        for j in range(k):
            branch(x, y, a + rng.uniform(.25, .85) * (-1 if j % 2 else 1), L * rng.uniform(.62, .82), w * rng.uniform(.5, .66), d - 1)
    branch(x, base, -np.pi / 2 + lean * .2, h * .36, w, depth)
    for s in (-1, 1):   # 根
        for k in range(3):
            out.append(lock([(x, base - w * .8), (x + s * w * (.7 + k * .3), base - 6), (x + s * w * (1.4 + k * .7), base + 14 + k * 6)], w * .5, root=1, belly=.1))
    return out


# ---------------------------------------------------------------- 灰哭の森
def forest():
    img = ramp([(0, '#07060f'), (.18, '#1a1436'), (.36, '#43307a'), (.48, '#8468b4'), (.56, '#6b559c'), (.68, '#1e1836'), (1, '#07060e')])
    n = fbm(H, W, 420, 6, seed=41); img = comp(img, ss(.45, .9, n) * .5 * ss(1300, 300, YY), C('#6a4fae'))
    img = glow(img, 560, 900, 420, '#b9a4ff', .55); img = glow(img, 560, 900, 150, '#f0e8ff', .5)
    for layer, (cnt, base, hh, ww, col, seed, mc) in enumerate([(9, 1190, 900, 30, '#5b478c', 3, '#8b74c4'), (7, 1260, 1150, 48, '#3a2c66', 14, '#6d589f'), (5, 1350, 1500, 74, '#1e1738', 26, '#453870')]):
        rng = np.random.default_rng(seed)
        P = []
        for i in range(cnt):
            x = (i + .5) / cnt * 1100 - 50 + rng.uniform(-40, 40)
            if layer == 2 and 250 < x < 760:
                x = 120 if x < 500 else 900
            P += twisted_tree(rng, x, base + rng.uniform(-20, 20), hh * rng.uniform(.8, 1.15), ww * rng.uniform(.8, 1.2), lean=rng.uniform(-1, 1))
        P.append(ridge(base + 6, 22, 160, seed))
        m = mask(P)
        nt = fbm(H, W, 40, 4, seed=seed + 1, sx=.4, sy=2.5)
        img = comp(img, m, C(col) * (.75 + .5 * nt[..., None]))
        img = rim(img, m, -2 - layer, 1.5, '#cdb8ff', .55)
        img = mist(img, base - 40, 130, mc, .8 - layer * .12, seed + 5)
    # 光芒
    for a0, w, a in ((-.42, .05, .16), (-.24, .035, .13), (.10, .05, .14), (.30, .04, .12)):
        ang = np.arctan2(XX - 560, YY - 640)
        img += C('#cbb6ff') * (np.exp(-((ang - a0) / w) ** 2) * a * ss(640, 1000, YY) * ss(1650, 1000, YY))[..., None]
    # 地面と石畳
    fy = 1330
    tile = fbm(H, W, 46, 5, seed=52, sy=.35)
    img = comp(img, ss(fy, fy + 60, YY + (tile - .5) * 60), C('#14102a') + C('#3a2f5e') * (tile * .7)[..., None])
    img = glow(img, 520, 1430, 420, '#7d63cc', .32, ry=130)
    rng = np.random.default_rng(8)
    st = []
    for i in range(60):
        y = 1380 + rng.random() ** 1.5 * 700; k = (y - 1250) / 400
        x = 500 + rng.normal(0, 170) * k; w = rng.uniform(22, 60) * k
        st.append(smooth([(x - w, y), (x - w * .5, y - w * .3), (x + w * .6, y - w * .26), (x + w, y + 2), (x + w * .4, y + w * .3), (x - w * .6, y + w * .28)]))
    s = mask(st); img = comp(img, s, C('#1f1940') + C('#4b3f78') * tile[..., None], .85); img = rim(img, s, 0, 3, '#a892e8', .5)
    img = mist(img, 1420, 110, '#5e4c94', .5, 61)
    img = img * (1 - .72 * ss(1560, 2060, YY))[..., None]
    save(finalize(img, .55), 'forest')


# ---------------------------------------------------------------- 灰の玉座
def throne():
    img = ramp([(0, '#070509'), (.2, '#1c1020'), (.42, '#4a2230'), (.54, '#7a3a34'), (.62, '#2a141c'), (1, '#08060a')])
    n = fbm(H, W, 380, 6, seed=71); img = comp(img, ss(.4, .9, n) * .55, C('#2a1830'))
    img = glow(img, 500, 1020, 430, '#ff7a3c', .40); img = glow(img, 500, 1020, 170, '#ffd09a', .35)
    # 薔薇窓
    def rose(c):
        for r, w in ((230, 14), (150, 9), (70, 8)):
            c.drawPath(ellipse(500, 620, r, r), skia.Paint(AntiAlias=True, Color4f=sk('#120a10'), Style=skia.Paint.kStroke_Style, StrokeWidth=w))
        for i in range(12):
            t = np.radians(i * 30)
            c.drawPath(poly([(500 + np.cos(t) * 70, 620 + np.sin(t) * 70), (500 + np.cos(t) * 230, 620 + np.sin(t) * 230)], False), skia.Paint(AntiAlias=True, Color4f=sk('#120a10'), Style=skia.Paint.kStroke_Style, StrokeWidth=8))
            c.drawPath(ellipse(500 + np.cos(t + .26) * 188, 620 + np.sin(t + .26) * 188, 26, 26), skia.Paint(AntiAlias=True, Color4f=sk('#120a10'), Style=skia.Paint.kStroke_Style, StrokeWidth=5))
    d = np.sqrt((XX - 500) ** 2 + (YY - 620) ** 2); a = np.arctan2(YY - 620, XX - 500)
    seg = (np.floor(a / (np.pi / 6)) + np.floor(d / 78)) % 3
    glass = np.where((seg == 0)[..., None], C('#ff9a4a'), np.where((seg == 1)[..., None], C('#d8462a'), C('#7a4bd0'))) * (.5 + .6 * fbm(H, W, 40, 3, seed=3))[..., None]
    img = comp(img, ss(232, 226, d), glass * .85); r = draw(rose); img = img * (1 - r[..., 3:4]) + r[..., :3]
    img = glow(img, 500, 620, 330, '#ff8a4a', .22)
    # 列柱(奥→手前)
    for k, (dx, w, base, col) in enumerate([(250, 46, 1170, '#4a2530'), (340, 70, 1240, '#2d1722'), (456, 116, 1360, '#170d16')]):
        P = []
        for s in (-1, 1):
            x = 500 + s * dx
            P.append(poly([(x - w / 2, base), (x - w / 2, 0), (x + w / 2, 0), (x + w / 2, base)]))
            P.append(poly([(x - w * .78, base + 10), (x - w * .7, base - 30), (x + w * .7, base - 30), (x + w * .78, base + 10)]))
            q = skia.Path(); p = skia.Path(); p.addArc(skia.Rect.MakeLTRB(500 - dx, 330 - k * 110, 500 + dx, 330 - k * 110 + dx * 1.5), 180, 180)
            skia.Paint(Style=skia.Paint.kStroke_Style, StrokeWidth=w * .5).getFillPath(p, q); P.append(q)
        m = mask(P); nt = fbm(H, W, 60, 5, seed=80 + k, sx=.3, sy=3)
        flute = .85 + .25 * np.sin((XX - 500) / w * 14)
        img = comp(img, m, C(col) * ((.7 + .6 * nt) * flute)[..., None])
        eL = np.clip(m - ndi.shift(m, (0, -4), order=1, mode='nearest'), 0, 1); eR = np.clip(m - ndi.shift(m, (0, 4), order=1, mode='nearest'), 0, 1)
        img += C('#ff9a5a') * (ndi.gaussian_filter(np.where(XX < 500, eL, eR), 1.6) * .8)[..., None]
        img = mist(img, base - 60, 130, '#7a4038', .5, 90 + k)
    fy = 1250
    tile = fbm(H, W, 46, 5, seed=95, sy=.3)
    img = comp(img, ss(fy, fy + 50, YY + (tile - .5) * 24), C('#190f18') + C('#54303a') * (tile * .7)[..., None])
    def steps(c):
        for i in range(5):
            y = 1270 + i * 34; w = 210 + i * 70
            c.drawPath(poly([(500 - w, y), (500 + w, y), (500 + w + 22, y + 26), (500 - w - 22, y + 26)]), skia.Paint(AntiAlias=True, Color4f=sk(['#3a2028', '#301a22', '#28161e', '#20121a', '#1a0f16'][i])))
            c.drawPath(poly([(500 - w, y), (500 + w, y)], False), skia.Paint(AntiAlias=True, Color4f=sk('#ff9a5a', .5), Style=skia.Paint.kStroke_Style, StrokeWidth=2.5))
    r = draw(steps); img = img * (1 - r[..., 3:4]) + r[..., :3]
    img = glow(img, 500, 1330, 380, '#ff6a2c', .30, ry=120)
    img = img * (1 - .7 * ss(1540, 2060, YY))[..., None]
    save(finalize(img, .55), 'throne')


# ---------------------------------------------------------------- 夜営の焚き火(空腹の画面)
def camp():
    img = ramp([(0, '#070914'), (.2, '#10142c'), (.42, '#242046'), (.55, '#3d2a3c'), (.68, '#1c1218'), (1, '#0a0709')])
    img = starfield(img, 800, 15, 900, .9)
    n = fbm(H, W, 420, 6, seed=101); img = comp(img, ss(.55, .95, n) * .4 * ss(1000, 200, YY), C('#34346e'))
    for layer, (cnt, base, col, seed, h0) in enumerate([(26, 1010, '#1d1c3c', 3, 330), (18, 1060, '#15132a', 5, 470), (9, 1130, '#0c0a16', 9, 760)]):
        rng = np.random.default_rng(seed); P = [ridge(base, 14, 120, seed)]
        for i in range(cnt):
            x = (i + .5) / cnt * 1080 - 40 + rng.uniform(-16, 16); h = h0 * rng.uniform(.6, 1.15); w = h * .17
            if layer == 2 and 240 < x < 760:
                continue
            for k in range(11):   # 針葉樹
                y0 = base - h * (k / 11); ww = w * (1 - k / 11.5) * rng.uniform(.8, 1.15)
                P.append(poly([(x - ww, y0 + 14), (x - ww * .3, y0 - h * .05), (x, y0 - h * .15), (x + ww * .3, y0 - h * .05), (x + ww, y0 + 14), (x + ww * .3, y0 + 4), (x, y0 + 10), (x - ww * .3, y0 + 4)]))
        m = mask(P); img = comp(img, m, C(col)); img = rim(img, m, 0, 3, '#ff9a52', .10 + .16 * layer)
        img = mist(img, base - 10, 60, '#3a2c44', .5, seed + 40)
    fy = 1100
    tile = fbm(H, W, 40, 5, seed=111, sy=.4)
    img = comp(img, ss(fy, fy + 40, YY + (tile - .5) * 34), C('#120c10') + C('#4a2f28') * (tile * .6)[..., None])
    img = glow(img, 500, 1190, 520, '#ff7a2c', .40, ry=190); img = glow(img, 500, 1190, 240, '#ffb45c', .40, ry=90)
    img = glow(img, 500, 1040, 420, '#ff7a3a', .16)
    rng = np.random.default_rng(6)
    A = Art(W, H, 1.0, line=2.4)
    A.L.key = hexc('#ffb878')[:3] * 1.0; A.L.amb = hexc('#4a3346')[:3]; A.L.key_dir = (0, -.5, .6); A.L.rim = hexc('#ff9a4a')[:3]; A.L.up = hexc('#000000')[:3]
    for i in range(13):
        t = np.radians(i * 27.7); x, y = 500 + np.cos(t) * 128, 1214 + np.sin(t) * 40
        w = rng.uniform(26, 36)
        A.part(smooth([(x - w, y + 8), (x - w * .7, y - w * .5), (x + w * .3, y - w * .62), (x + w, y - 2), (x + w * .8, y + w * .4), (x - w * .5, y + w * .5)]), '#4a4350', r=20)
    for c, w in (([(420, 1226), (500, 1190), (580, 1160)], 34), ([(580, 1228), (500, 1192), (424, 1158)], 34), ([(470, 1236), (500, 1180), (520, 1130)], 30)):
        A.part(ribbon(c, [w, w, w * .8]), '#4a2c20', r=16, folds=[(ribbon(c, [3, 5, 2]), -7, 2)])
        A.flat(ribbon(c[1:] + [c[2]] if False else [c[1], ((c[1][0] + c[2][0]) / 2, (c[1][1] + c[2][1]) / 2), c[2]], [10, 8, 4]), '#ff8a3c', a=.7, blur=5, mode='add')
    rgb, a = A.final(); img = rgb + img * (1 - a[..., None])
    # 小鍋と三脚
    B = Art(W, H, 1.0, line=2.4, light=A.L)
    B.part(ribbon([(720, 1250), (706, 1130)], [9, 7]), '#2a1f22', r=4); B.part(ribbon([(850, 1250), (858, 1130)], [9, 7]), '#2a1f22', r=4)
    B.part(smooth([(690, 1150), (780, 1166), (874, 1150), (866, 1220), (820, 1256), (744, 1256), (698, 1220)]), '#30303e', r=40, spec=.5)
    B.part(ellipse(782, 1150, 94, 18), '#5a4a4a', r=10, spec=.4); B.flat(ellipse(782, 1152, 80, 12), '#c98a4a')
    rgb, a = B.final(); img = rgb + img * (1 - a[..., None])
    img = img * (1 - .66 * ss(1380, 1900, YY))[..., None]
    save(finalize(img, .5, cy=.5), 'camp')


if __name__ == '__main__':
    for n in [a for a in sys.argv[1:] if not a.startswith('--')] or ['home', 'forest', 'throne', 'camp']:
        globals()[n]()
