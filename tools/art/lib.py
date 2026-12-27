"""原画エンジン: ベクター形状を「膨らませて」月光・逆光で照らし、セル画調に仕上げる。

各パーツは (輪郭パス, 地色, 膨らみ半径, しわ) を持ち、
 高さ場 → 法線 → 主光源/環境光/逆光 → 3階調セル陰影 の順で計算する。
"""
import math
import numpy as np
import skia
from scipy import ndimage as ndi


# ---------------------------------------------------------------- 色
def hexc(h, a=1.0):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return np.array([r, g, b, a], np.float32)


def sk(h, a=1.0):
    c = hexc(h, a)
    return skia.Color4f(float(c[0]), float(c[1]), float(c[2]), float(a))


# ---------------------------------------------------------------- パス
def smooth(pts, closed=True, tension=0.5):
    """Catmull-Rom で点列を滑らかに結ぶ。3要素目に 'c' を付けた点は角になる。"""
    n = len(pts)
    P = [np.array(p[:2], float) for p in pts]
    corner = [len(p) > 2 and p[2] == 'c' for p in pts]
    path = skia.Path()
    path.moveTo(*map(float, P[0]))
    segs = n if closed else n - 1
    for i in range(segs):
        p1, p2 = P[i], P[(i + 1) % n]
        p0 = P[(i - 1) % n] if (closed or i > 0) else p1
        p3 = P[(i + 2) % n] if (closed or i + 2 < n) else p2
        d = np.linalg.norm(p2 - p1)
        t1 = np.zeros(2) if corner[i] else (p2 - p0)
        t2 = np.zeros(2) if corner[(i + 1) % n] else (p3 - p1)
        def lim(t):
            m = np.linalg.norm(t)
            return t if m < 1e-6 else t / m * min(m, d * 2.0)
        c1 = p1 + lim(t1) * tension / 1.5
        c2 = p2 - lim(t2) * tension / 1.5
        path.cubicTo(*map(float, (*c1, *c2, *p2)))
    if closed:
        path.close()
    return path


def bez(ps, n=40):
    """任意次数のベジェ曲線を点列にする。"""
    ps = np.array(ps, float)
    t = np.linspace(0, 1, n)[:, None]
    k = len(ps) - 1
    out = np.zeros((n, 2))
    for i, p in enumerate(ps):
        out += math.comb(k, i) * (1 - t) ** (k - i) * t ** i * p
    return out


def lock(ctrl, width, root=0.55, belly=0.32, tip=0.0, n=36, power=0.85):
    """毛束・刃・しわに使う先細りの帯。ctrl はベジェ制御点。"""
    c = bez(ctrl, n)
    t = np.linspace(0, 1, n)
    d = np.gradient(c, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    up = np.clip(t / belly, 0, 1)
    up = up * up * (3 - 2 * up)
    dn = np.clip((1 - t) / (1 - belly), 0, 1) ** power
    w = width * 0.5 * np.where(t < belly, root + (1 - root) * up, tip + (1 - tip) * dn)
    a, b = c + nrm * w[:, None], c - nrm * w[:, None]
    path = skia.Path()
    path.moveTo(*map(float, a[0]))
    for p in a[1:]:
        path.lineTo(*map(float, p))
    for p in b[::-1]:
        path.lineTo(*map(float, p))
    path.close()
    return path


def poly(pts, closed=True):
    p = skia.Path()
    p.moveTo(*map(float, pts[0]))
    for q in pts[1:]:
        p.lineTo(*map(float, q))
    if closed:
        p.close()
    return p


def ellipse(cx, cy, rx, ry):
    p = skia.Path()
    p.addOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry))
    return p


def join(*paths):
    out = skia.Path()
    for p in paths:
        r = skia.Op(out, p, skia.PathOp.kUnion_PathOp)
        out = r if r is not None else out
    return out


def cut(a, b):
    r = skia.Op(a, b, skia.PathOp.kDifference_PathOp)
    return r if r is not None else a


def clip_to(a, b):
    r = skia.Op(a, b, skia.PathOp.kIntersect_PathOp)
    return r if r is not None else a


def mat(sx=1, sy=None, tx=0, ty=0, rot=0, px=0, py=0):
    m = skia.Matrix()
    m.setIdentity()
    m.preTranslate(tx, ty)
    if rot:
        m.preRotate(rot, px, py)
    m.preScale(sx, sy if sy is not None else sx)
    return m


def xf(path, m):
    p = skia.Path(path)
    p.transform(m)
    return p


def mirror(path, cx):
    m = skia.Matrix()
    m.setScale(-1, 1, cx, 0)
    return xf(path, m)


# ---------------------------------------------------------------- ノイズ
def fbm(h, w, scale=120, octaves=5, seed=0, gain=0.5, sx=1.0, sy=1.0):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        s = scale / 2 ** o
        gh, gw = max(2, int(h / (s * sy)) + 3), max(2, int(w / (s * sx)) + 3)
        g = rng.random((gh, gw)).astype(np.float32)
        yy = np.linspace(0, min(gh - 1.001, h / (s * sy)), h)
        xx = np.linspace(0, min(gw - 1.001, w / (s * sx)), w)
        Y, X = np.meshgrid(yy, xx, indexing='ij')
        out += amp * ndi.map_coordinates(g, [Y, X], order=3, mode='nearest', prefilter=False)
        tot += amp
        amp *= gain
    out /= tot
    lo, hi = np.percentile(out, [0.5, 99.5])
    return np.clip((out - lo) / (hi - lo), 0, 1)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a + 1e-9), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- 照明
class Light:
    """場面共通の光。月光(左上)・群青の環境光・右奥からの逆光・足元の魔法陣光。"""
    key_dir = (-0.55, -0.62, 0.56)
    key = hexc('#dfe9ff')[:3] * 1.12
    amb = hexc('#5a679c')[:3] * 0.95
    rim_dir = (0.86, -0.32)
    rim = hexc('#6fb4ff')[:3] * 1.05
    rim2_dir = (-0.95, 0.0)
    rim2 = hexc('#9d86ff')[:3] * 0.45
    up = hexc('#3f8dff')[:3] * 0.30


class Art:
    """パーツを重ねていくキャンバス。座標は論理単位、scale で解像度を決める。"""

    def __init__(self, w, h, scale=1.0, light=None, line=2.2, org=(0, 0)):
        self.org = org  # 論理座標の原点を、画布の左上からどれだけ内側に置くか
        self.w, self.h, self.s = w, h, scale
        self.W, self.H = int(round(w * scale)), int(round(h * scale))
        self.rgb = np.zeros((self.H, self.W, 3), np.float32)   # premultiplied
        self.a = np.zeros((self.H, self.W), np.float32)
        self.em = np.zeros((self.H, self.W), np.float32)       # 発光マスク
        self.sway = np.zeros((self.H, self.W), np.float32)     # 揺れの強さ
        self.glow = np.zeros((self.H, self.W, 3), np.float32)   # 透明部へこぼれる光
        self.L = light or Light()
        self.line = line
        self.m = skia.Matrix()
        self.m.setIdentity()

    # -- 座標変換(頭部などを部品として埋め込むため)
    def T(self, p):
        return xf(p, self.m)

    def _k(self):
        return abs(self.m.getScaleX()) if self.m.getSkewX() == 0 else math.hypot(self.m.getScaleX(), self.m.getSkewX())

    def raster(self, draw, box):
        x0, y0, x1, y1 = box
        surf = skia.Surface.MakeRaster(skia.ImageInfo.MakeN32Premul(x1 - x0, y1 - y0))
        c = surf.getCanvas()
        c.clear(skia.Color4f(0, 0, 0, 0))
        c.translate(-x0, -y0)
        c.scale(self.s, self.s)
        c.translate(*self.org)
        c.concat(self.m)
        draw(c)
        arr = surf.toarray(colorType=skia.kRGBA_8888_ColorType).astype(np.float32) / 255
        # toarray は非乗算で返るため乗算済みに直す
        arr[..., :3] *= arr[..., 3:4]
        return arr

    def _box(self, path, pad):
        pad = pad * max(1.0, self._k())
        b = self.T(path).getBounds()
        ox, oy = self.org
        x0 = max(0, int((b.left() + ox - pad) * self.s)); y0 = max(0, int((b.top() + oy - pad) * self.s))
        x1 = min(self.W, int((b.right() + ox + pad) * self.s) + 1); y1 = min(self.H, int((b.bottom() + oy + pad) * self.s) + 1)
        return (x0, y0, x1, y1) if x1 - x0 > 1 and y1 - y0 > 1 else None

    def over(self, box, col, a):
        x0, y0, x1, y1 = box
        ia = 1 - a
        self.rgb[y0:y1, x0:x1] = col + self.rgb[y0:y1, x0:x1] * ia[..., None]
        self.a[y0:y1, x0:x1] = a + self.a[y0:y1, x0:x1] * ia
        self.em[y0:y1, x0:x1] *= ia
        self.sway[y0:y1, x0:x1] *= ia

    # -- 立体パーツ
    def part(self, path, color, r=26, folds=(), paint=None, spec=0.0, gloss=18, rim=1.0,
             line=None, line_col='#05060f', shadow=0.5, sh_off=(5, 9), sh_blur=8, k=1.0,
             bands=0.72, sway=0.0, amb=1.0, key=1.0, clip=None, tex=0.0, alpha=1.0, metal=False, seed=1):
        """path を地色 color で膨らませて描く。folds は (パス, 深さ[, ぼかし]) の列。"""
        lw = self.line if line is None else line
        kk = self._k()
        pad = 14 + sh_blur * 3 + abs(sh_off[1]) + lw * 2
        box = self._box(path, pad)
        if not box:
            return self
        s = self.s
        P = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, 1))
        M = self.raster(lambda c: c.drawPath(path, P), box)[..., 3]
        if clip is not None:
            M = M * self.raster(lambda c: c.drawPath(clip, P), box)[..., 3]
        # 落ち影(下にある絵だけを暗くする)
        if shadow > 0:
            sh = ndi.shift(M, (sh_off[1] * s, sh_off[0] * s), order=1)
            sh = ndi.gaussian_filter(sh, sh_blur * s) * shadow
            x0, y0, x1, y1 = box
            self.rgb[y0:y1, x0:x1] *= (1 - sh * (1 - M))[..., None]
        # 輪郭線
        if lw > 0:
            OP = skia.Paint(AntiAlias=True, Color4f=sk(line_col), Style=skia.Paint.kStroke_Style,
                            StrokeWidth=lw * 2 / kk, StrokeJoin=skia.Paint.kRound_Join)
            O = self.raster(lambda c: c.drawPath(path, OP), box)
            if clip is not None:
                O = O * self.raster(lambda c: c.drawPath(clip, P), box)[..., 3:4]
            self.over(box, O[..., :3], O[..., 3])
            if sway:
                x0, y0, x1, y1 = box
                self._put_sway(box, O[..., 3], sway)
        # 地色
        if callable(color):
            alb = self.raster(lambda c: (c.save(), c.clipPath(path, True), color(c), c.restore()), box)
            alb = alb[..., :3] / np.maximum(alb[..., 3:4], 1e-3)
        else:
            alb = np.ones((*M.shape, 3), np.float32) * hexc(color)[:3]
        if paint:
            pp = self.raster(lambda c: (c.save(), c.clipPath(path, True), paint(c), c.restore()), box)
            alb = pp[..., :3] + alb * (1 - pp[..., 3:4])
        # 高さ場
        R = max(1.5, r * kk * s)
        D = ndi.distance_transform_edt(np.pad(M, 1) > 0.5)[1:-1, 1:-1]
        t = np.clip(D / R, 0, 1)
        h = R * np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * k
        h = ndi.gaussian_filter(h, max(0.7, R * 0.10))
        for f in folds:
            fp, depth = f[0], f[1]
            fb = f[2] if len(f) > 2 else 4.0
            F = self.raster(lambda c: c.drawPath(fp, P), box)[..., 3]
            h = h + ndi.gaussian_filter(F, fb * kk * s) * depth * kk * s
        if tex > 0:
            h = h + (fbm(*M.shape, scale=26 * s, octaves=4, seed=seed) - .5) * tex * s
        gy, gx = np.gradient(h)
        nz = 1.0 / np.sqrt(gx * gx + gy * gy + 1)
        nx, ny = -gx * nz, -gy * nz
        L = self.L
        kd = np.array(L.key_dir) / np.linalg.norm(L.key_dir)
        diff = nx * kd[0] + ny * kd[1] + nz * kd[2]
        cel = 0.55 * ss(0.30, 0.42, diff) + 0.45 * ss(0.70, 0.80, diff)
        lit = bands * cel + (1 - bands) * np.clip(diff, 0, 1)
        col = alb * (L.amb * amb + L.key * lit[..., None] * key)
        # 下からの魔法陣光
        col += alb * L.up * np.clip(ny, 0, 1)[..., None] * 1.6
        # 逆光
        edge = 1 - nz
        rd = np.array(L.rim_dir) / np.linalg.norm(L.rim_dir)
        rl = ss(0.32, 0.62, (nx * rd[0] + ny * rd[1])) * ss(0.12, 0.35, edge) * rim
        col += (0.25 + alb * 1.1) * L.rim * rl[..., None]
        r2 = np.array(L.rim2_dir)
        rl2 = ss(0.45, 0.8, nx * r2[0] + ny * r2[1]) * rim
        col += (0.12 + alb) * L.rim2 * rl2[..., None]
        if spec > 0:
            hv = kd + np.array([0, 0, 1.0]); hv /= np.linalg.norm(hv)
            sp = np.clip(nx * hv[0] + ny * hv[1] + nz * hv[2], 0, 1) ** gloss
            if metal:  # 金属は帯状の映り込みを足す
                sp = sp + 0.55 * ss(0.86, 0.97, np.sin(h / (3.2 * s) + nx * 7) * .5 + .5) * (1 - nz * .6)
            col += (alb * .6 + .4) * L.key * (sp * spec)[..., None]
        col = np.clip(col, 0, 1.0)
        A = M * alpha
        self.over(box, col * A[..., None], A)
        if sway:
            self._put_sway(box, M, sway)
        return self

    def _put_sway(self, box, M, sway):
        x0, y0, x1, y1 = box
        v = sway(self, box) if callable(sway) else sway
        self.sway[y0:y1, x0:x1] = self.sway[y0:y1, x0:x1] * (1 - M) + M * v

    # -- 平塗り・ぼかし・発光
    def flat(self, path, color, a=1.0, blur=0.0, clip=None, stroke=None, mode='over', em=0.0, cap=True):
        pad = 6 + blur * 3 + (stroke or 0)
        box = self._box(path, pad)
        if not box:
            return self
        kw = dict(AntiAlias=True, Color4f=sk(color, a) if isinstance(color, str) else skia.Color4f(1, 1, 1, a))
        if not isinstance(color, str):
            kw['Shader'] = color
        if stroke:
            kw.update(Style=skia.Paint.kStroke_Style, StrokeWidth=stroke,
                      StrokeCap=skia.Paint.kRound_Cap if cap else skia.Paint.kButt_Cap, StrokeJoin=skia.Paint.kRound_Join)
        if blur:
            kw['MaskFilter'] = skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur)
        p = skia.Paint(**kw)

        def draw(c):
            if clip is not None:
                c.clipPath(clip, True)
            c.drawPath(path, p)
        S = self.raster(draw, box)
        x0, y0, x1, y1 = box
        if mode == 'over':
            self.over(box, S[..., :3], S[..., 3])
        elif mode == 'atop':
            ba = self.a[y0:y1, x0:x1][..., None]
            self.rgb[y0:y1, x0:x1] = S[..., :3] * ba + self.rgb[y0:y1, x0:x1] * (1 - S[..., 3:4])
        elif mode == 'mul':
            f = 1 - S[..., 3:4] + S[..., :3]
            self.rgb[y0:y1, x0:x1] *= f
        elif mode == 'add':
            self.rgb[y0:y1, x0:x1] = np.minimum(1, self.rgb[y0:y1, x0:x1] + S[..., :3] * self.a[y0:y1, x0:x1][..., None])
        elif mode == 'glow':  # 透明部にも光をこぼす
            self.glow[y0:y1, x0:x1] = np.minimum(1, self.glow[y0:y1, x0:x1] + S[..., :3])
        if em:
            self.em[y0:y1, x0:x1] = np.maximum(self.em[y0:y1, x0:x1], S[..., 3] * em)
        return self

    def rimlight(self, color='#7fc0ff', d=(7, -3), blur=2.0, gain=0.9, mask=None, inner=0.0):
        """全体シルエットの縁だけに逆光を入れる。d は光源側への向きと太さ。"""
        M = np.clip(self.a, 0, 1) if mask is None else mask
        off = ndi.shift(M, (-d[1] * self.s, -d[0] * self.s), order=1, mode='nearest')
        e = np.clip(M - off, 0, 1)
        e = ndi.gaussian_filter(e, blur * self.s) * M
        e = np.clip(e * 1.5, 0, 1)
        n = fbm(self.H, self.W, scale=90 * self.s, octaves=3, seed=11)   # 光の途切れで硬さを消す
        e = e * (0.25 + 0.95 * ss(.25, .7, n))
        if inner:   # 布の内側へ柔らかく回り込む光
            soft = np.clip(M - ndi.shift(ndi.gaussian_filter(M, inner * self.s), (-d[1] * 3 * self.s, -d[0] * 3 * self.s), order=1, mode='nearest'), 0, 1)
            e = e + soft * M * .28
        c = hexc(color)[:3]
        self.rgb = np.minimum(M[..., None], self.rgb + (c * .9 + self.rgb * .8) * (e * gain)[..., None])
        return self

    def merge(self, other, a=1.0):
        A = other.a * a
        self.over((0, 0, self.W, self.H), other.rgb * a, A)
        self.em = np.maximum(self.em, other.em * a)
        self.sway = np.where(other.a > .02, other.sway, self.sway)
        return self

    # -- 仕上げ
    def falloff(self, y0, y1, v, color=None, up=0.0):
        """縦方向の明暗。視線を上半身へ集め、足元には魔法陣の青を回す。"""
        yy = np.arange(self.H) / self.s - self.org[1]
        t = ss(y0, y1, yy)[:, None, None]
        base = self.rgb
        self.rgb = base * (1 - t * (1 - v))
        if color is not None:
            lum = base.mean(-1, keepdims=True)
            self.rgb = np.minimum(self.a[..., None], self.rgb + hexc(color)[:3] * (lum * 1.4 + .02) * t * up)
        return self

    def grade(self, contrast=1.06, sat=1.08, grain=0.012, seed=3):
        a = np.maximum(self.a, 1e-4)[..., None]
        c = np.clip(self.rgb / a, 0, 1.6)
        lum = (c * [0.3, 0.55, 0.15]).sum(-1, keepdims=True)
        c = lum + (c - lum) * sat
        c = np.clip((c - .18) * contrast + .18, 0, 1)
        n = np.random.default_rng(seed).normal(0, grain, c.shape[:2])
        c = np.clip(c + ndi.gaussian_filter(n, .7)[..., None] * 1.6, 0, 1)
        self.rgb = (c * a).astype(np.float32) * (self.a[..., None] > 1e-3)
        return self

    def final(self):
        """乗算済み RGB とアルファ。光は「明るさ=不透明度」に変換して合成する。"""
        a = np.clip(self.a, 0, 1)
        g = np.clip(self.glow, 0, 1)
        ga = g.max(-1) * (1 - a)
        rgb = self.rgb + g * (1 - a[..., None]) + g * a[..., None] * .35
        return np.clip(rgb, 0, 1), np.clip(a + ga, 0, 1)

    def rgba(self):
        rgb, a = self.final()
        c = np.where(a[..., None] > 1e-3, rgb / np.maximum(a, 1e-3)[..., None], 0)
        return (np.clip(np.dstack([c, a]), 0, 1) * 255 + .5).astype(np.uint8)


def lin(p0, p1, cols, pos=None):
    return skia.GradientShader.MakeLinear([skia.Point(*p0), skia.Point(*p1)],
                                          [int(sk(*(c if isinstance(c, tuple) else (c,))).toColor()) for c in cols], pos)


def rad(c, r, cols, pos=None):
    return skia.GradientShader.MakeRadial(skia.Point(*c), r,
                                          [int(sk(*(k if isinstance(k, tuple) else (k,))).toColor()) for k in cols], pos)


def preview(art, path, bg='#1a2147', size=None):
    from PIL import Image
    rgb, a = art.final()
    c = rgb + hexc(bg)[:3] * (1 - a)[..., None]
    im = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8))
    if size:
        im.thumbnail(size)
    im.save(path)


def export(art, path, q=86, box=None, maps=True, mapq=80):
    """色(webp)と動き用マップ(R=揺れ G=発光)を書き出す。"""
    from PIL import Image
    x = art.rgba()
    if box:
        x0, y0, x1, y1 = [int(round(v * art.s)) for v in box]
        x = x[y0:y1, x0:x1]
    Image.fromarray(x, 'RGBA').save(path + '.webp', quality=q, method=6, alpha_quality=92)
    if maps:
        sw = ndi.gaussian_filter(np.clip(art.sway, 0, 1), 9 * art.s)
        sw = np.maximum(sw, ndi.maximum_filter(sw, int(14 * art.s)) * (art.a < .5))   # 輪郭の外へも揺れを広げる
        sw = ndi.gaussian_filter(sw, 5 * art.s)
        em = ndi.gaussian_filter(np.clip(art.em, 0, 1), .8)
        m = np.dstack([sw, em, np.zeros_like(sw)])
        if box:
            m = m[y0:y1, x0:x1]
        im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8), 'RGB')
        im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        im.save(path + '.map.webp', quality=mapq, method=6)
    return x.shape[1], x.shape[0]
