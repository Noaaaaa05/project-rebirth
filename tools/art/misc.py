"""ロゴ・装備アイコン・エフェクト素材・アプリアイコン。"""
import sys
from lib import *
from head import ribbon
import head as HD
from hero import trim
from PIL import Image
import os, tempfile

SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')
FONT = os.environ.get('ART_FONT', 'GrenzeGotisch-Bold.ttf')  # ロゴ用。@fontsource/grenze-gotisch の 700 を ttf にしたもの


def text_path(s, size, x=0, y=0, track=0, skip=None):
    tf = skia.Typeface.MakeFromFile(FONT)
    f = skia.Font(tf, size)
    out = skia.Path(); pos = []
    for ch in s:
        g = f.textToGlyphs(ch)
        p = f.getPath(g[0])
        w = f.getWidths(g)[0]
        if p and ch != skip:
            q = skia.Path(p); m = skia.Matrix(); m.setTranslate(x, y); q.transform(m); out.addPath(q)
        pos.append((ch, x, w)); x += w + track
    return out, x - track, pos


# ---------------------------------------------------------------- ロゴ
class Silver(Light):
    key_dir = (-.35, -.8, .5); key = hexc('#eaf0ff')[:3] * .92; amb = hexc('#46548e')[:3] * .85
    rim = hexc('#59b4ff')[:3]; rim2 = hexc('#9d86ff')[:3] * .4; up = hexc('#2f7dff')[:3] * .6


def logo(s=1.0):
    A = Art(1200, 520, s, light=Silver(), line=3)
    p, w, pos = text_path('Rebirth', 330, 0, 0, 4, skip='i')
    ox = 600 - w / 2; oy = 372
    M = mat(1, 1, ox, oy)
    big = xf(p, M)
    # i の位置に剣を通す
    ix = [q for q in pos if q[0] == 'i'][0]; cx = ox + ix[1] + ix[2] / 2 + 2
    A.flat(big, '#59b4ff', a=.55, blur=26, mode='glow'); A.flat(big, '#3a5dff', a=.5, blur=60, mode='glow')
    q, w2, _ = text_path('Project', 104, 0, 0, 16)
    q = xf(q, mat(1, 1, 600 - w2 / 2 - 210, 112))
    A.flat(q, '#59b4ff', a=.4, blur=14, mode='glow')
    A.part(q, '#c2cde6', r=6, spec=.8, gloss=8, metal=True, line=2.2, shadow=.5)
    A.part(big, '#c2cde6', r=15, spec=.9, gloss=8, metal=True, k=1.0, line=3.2, shadow=.6,
           paint=lambda c: c.drawRect(skia.Rect.MakeLTRB(0, 0, 1200, 520), skia.Paint(Shader=lin((0, 120), (0, 400), [('#ffffff', .5), ('#9fb4e6', .1), ('#2a3a86', .55)], [0, .5, 1]))))
    # 剣
    A.flat(ribbon([(cx, 20), (cx, 500)], [22, 6]), '#8fd4ff', a=.8, blur=18, mode='glow')
    B = smooth([(cx - 11, 150, 'c'), (cx + 11, 150, 'c'), (cx + 9, 420), (cx, 512, 'c'), (cx - 9, 420)])
    A.part(B, '#dfe9ff', r=9, k=.7, spec=.6, metal=True, line=3)
    A.flat(ribbon([(cx, 160), (cx, 470)], [3.5, 1]), '#3fa9ff', a=.95)
    A.part(ribbon([(cx, 60), (cx, 146)], [11, 12]), '#1a1c30', r=5, line=2.4)
    A.part(smooth([(cx, 30, 'c'), (cx + 13, 48), (cx, 66, 'c'), (cx - 13, 48)]), '#d2ab62', r=8, spec=1, metal=True)
    for s_ in (-1, 1):
        A.part(smooth([(cx, 136, 'c'), (cx + s_ * 30, 144), (cx + s_ * 66, 118, 'c'), (cx + s_ * 52, 158), (cx + s_ * 22, 166), (cx, 178, 'c')]), '#d2ab62', r=9, spec=1, metal=True, line=2.6)
    A.part(poly([(cx, 138), (cx + 11, 154), (cx, 172), (cx - 11, 154)]), '#2f86ff', r=6, spec=1.2, line=1.6)
    A.flat(ellipse(cx, 154, 8, 11), '#c8f0ff', a=.9, blur=4)
    A.grade(contrast=1.1, grain=.004)
    return A


# ---------------------------------------------------------------- 装備アイコン (300x300)
class Icon(Light):
    amb = hexc('#6c75a8')[:3] * .95; rim = hexc('#9fc8ff')[:3] * .8


def base(glow=None):
    A = Art(300, 300, 1.0, light=Icon(), line=2.4)
    if glow:
        A.flat(ellipse(150, 150, 84, 84), glow, a=.42, blur=36, mode='glow')
    return A


def blade_icon(kind, B, T, g, wrap='#241a24'):
    A = base(g)
    A.m = mat(1, 1, 150, 150, rot=45)
    L, w = dict(plain=(150, 13), fang=(130, 20), rapier=(168, 7), lamp=(152, 15), thunder=(150, 24), king=(160, 25))[kind]
    top = -L
    if kind == 'fang':
        O = smooth([(-14, 40, 'c'), (-22, -20), (-30, -80), (26, top - 10, 'c'), (18, -60), (14, 40, 'c')])
    elif kind == 'thunder':
        O = poly([(-w * .7, 40), (-w, -20), (-w * .5, -34), (-w * 1.15, -80), (-w * .5, -92), (0, top - 12), (w * .8, -104), (w * .4, -70), (w * 1.1, -58), (w * .5, -14), (w * .7, 40)])
    elif kind == 'king':
        O = smooth([(-w * .5, 40, 'c'), (-w * .7, -30), (-w * 1.1, -50, 'c'), (-w * .7, -60, 'c'), (-w * .75, -100), (-w * 1.0, -116, 'c'), (-w * .5, -122, 'c'), (0, top - 8, 'c'), (w * .5, -122, 'c'), (w * 1.0, -116, 'c'), (w * .75, -100), (w * .7, -60, 'c'), (w * 1.1, -50, 'c'), (w * .7, -30), (w * .5, 40, 'c')])
    else:
        O = smooth([(-w * .7, 40, 'c'), (-w, 10), (-w * .8, top * .7), (0, top - 8, 'c'), (w * .8, top * .7), (w, 10), (w * .7, 40, 'c')])
    A.flat(O, g, a=.55, blur=14, mode='glow')
    A.part(O, B, r=w * .8, k=.7, spec=.6, metal=True, gloss=7)
    A.flat(clip_to(O, poly([(0, -260), (80, -260), (80, 60), (0, 60)])), '#0a0f2c', a=.34)
    A.flat(ribbon([(0, 34), (0, top * .8)], [w * .34, 1]), '#0a0f2c', a=.75)
    A.flat(ribbon([(0, 30), (0, top * .78)], [w * .18, 1]), g, a=1)
    A.flat(ribbon([(0, 30), (0, top * .78)], [w * .8, 2]), g, a=.5, blur=6, mode='add')
    A.part(ribbon([(0, 44), (0, 108)], [14, 13]), wrap, r=6)
    for y in range(54, 104, 11):
        A.flat(ribbon([(-7, y + 5), (7, y)], [2.6, 2.6]), T, a=.8)
    A.part(smooth([(0, 100, 'c'), (12, 114), (0, 132, 'c'), (-12, 114)]), T, r=8, spec=1, metal=True)
    gw = dict(plain=40, fang=30, rapier=30, lamp=52, thunder=48, king=62)[kind]
    for s in (-1, 1):
        up = -18 if kind in ('king', 'lamp') else (14 if kind == 'fang' else -4)
        A.part(smooth([(0, 30, 'c'), (s * gw * .5, 34), (s * gw, 34 + up, 'c'), (s * gw * .8, 50), (s * gw * .3, 56), (0, 66, 'c')]), T, r=9, spec=1, metal=True)
    if kind == 'rapier':
        A.flat(ellipse(0, 52, 24, 20), T, stroke=5); A.flat(ellipse(0, 52, 24, 20), '#fff', a=.4, stroke=1.5)
    A.part(poly([(0, 32), (10, 47), (0, 62), (-10, 47)]), g, r=6, spec=1.2, line=1.6)
    A.flat(ellipse(0, 47, 6, 8), '#ffffff', a=.7, blur=3)
    A.m = mat()
    return A


def coat_icon(col, T, g, style):
    A = base(g)
    lining = {'fur': '#3a3148', 'king': '#5a1f22'}.get(style, '#232a5a')
    A.part(smooth([(98, 90), (76, 180), (60, 262, 'c'), (110, 252), (150, 268, 'c'), (190, 252), (240, 262, 'c'), (224, 180), (202, 90)]), lining, r=24, folds=[(ribbon([(150 + x * .4, 120), (150 + x, 255)], [2, 14, 2]), -12, 4) for x in (-60, -20, 20, 60)])
    for s in (-1, 1):
        mx = (lambda P: P) if s > 0 else (lambda P: mirror(P, 150))
        A.part(mx(smooth([(196, 74), (228, 92), (258, 150), (262, 200, 'c'), (232, 206, 'c'), (222, 160), (206, 124)])), col, r=18, folds=[(mx(ribbon([(222, 120), (236, 150), (228, 186)], [2, 8, 1])), -8, 3)])
        A.part(mx(ribbon([(231, 200), (247, 203), (263, 196)], [10, 10, 10])), T, r=5, spec=.8, metal=True, line=1.4)
        A.part(mx(smooth([(160, 66), (200, 72), (214, 110), (208, 170), (232, 258, 'c'), (196, 248), (172, 262, 'c'), (164, 170)])), col, r=20, folds=[(mx(ribbon([(186, 130), (194, 190), (206, 250)], [2, 11, 2])), -10, 4), (mx(ribbon([(176, 140), (180, 200), (184, 252)], [2, 8, 2])), -8, 3)])
        A.part(mx(ribbon([(161, 70), (164, 170), (172, 258)], [4.5, 4.5, 4.5])), T, r=2.4, spec=.9, metal=True, line=1.2)
        if style == 'fur':
            for i in range(7):
                x, y = 160 + i * 11, 74 + (i - 3) ** 2 * 1.2
                A.part(mx(lock([(x, y - 14), (x + 4, y + 10), (x + 6, y + 36)], 20, root=.6)), ['#6a627c', '#857c98'][i % 2], r=8, line=1.4)
        elif style in ('plate', 'king'):
            for d in (18, 0):
                A.part(mx(smooth([(186, 72 + d), (214, 62 + d), (244, 84 + d), (252, 112 + d, 'c'), (222, 106 + d), (194, 112 + d, 'c')])), '#59617f' if style == 'plate' else '#4a3438', r=12, spec=.9, metal=True)
            if style == 'king':
                A.part(mx(lock([(222, 76), (246, 50), (250, 22)], 22, root=1)), '#3a2a30', r=9, spec=.6, metal=True)
        A.part(mx(smooth([(156, 92, 'c'), (188, 84), (202, 50, 'c'), (180, 58), (162, 74)])), col, r=11)
        A.part(mx(ribbon([(157, 90), (166, 72), (181, 58), (200, 51)], [4, 4, 4])), T, r=2, spec=.9, metal=True, line=1.2)
    A.part(ribbon([(92, 158), (150, 168), (208, 158)], [16, 16, 16]), '#2a1f26', r=7)
    A.part(poly([(150, 150), (166, 167), (150, 186), (134, 167)]), T, r=9, spec=1, metal=True); A.flat(poly([(150, 158), (158, 167), (150, 177), (142, 167)]), g)
    A.flat(ellipse(150, 167, 9, 9), '#fff', a=.5, blur=4)
    return A


def acc_icon(kind):
    g = dict(ring='#c98a5a', tear='#8fd4ff', moth='#ffb84d', seal='#c88cff', ember='#ff7a3c')[kind]
    A = base(g)
    if kind == 'ring':
        O = cut(ellipse(150, 172, 66, 66), ellipse(150, 172, 45, 45)); A.part(O, '#b07a4c', r=11, spec=1, metal=True)
        A.part(smooth([(118, 104), (150, 76, 'c'), (182, 104), (170, 130), (130, 130)]), '#c98a5a', r=12, spec=1, metal=True)
        A.part(ellipse(150, 105, 16, 16), '#d8dbe8', r=14, spec=1.2)
    elif kind == 'tear':
        A.part(cut(ellipse(150, 74, 24, 24), ellipse(150, 74, 16, 16)), '#aebbd6', r=5, spec=1, metal=True)
        for x, y, h, w in ((150, 104, 124, 60), (102, 110, 74, 34), (198, 110, 74, 34)):
            P = smooth([(x, y, 'c'), (x + w * .5, y + h * .62), (x, y + h), (x - w * .5, y + h * .62)])
            A.flat(P, g, a=.6, blur=12, mode='glow'); A.part(P, '#6fb4f0', r=w * .5, spec=1.1, gloss=20)
            A.flat(poly([(x, y + 6), (x + w * .2, y + h * .6), (x, y + h - 4), (x - w * .22, y + h * .6)]), '#e8f7ff', a=.45)
        A.part(ribbon([(100, 108), (150, 92), (200, 108)], [6, 8, 6]), '#aebbd6', r=3, spec=1, metal=True, line=1.6)
    elif kind == 'moth':
        for s in (-1, 1):
            mx = (lambda P: P) if s > 0 else (lambda P: mirror(P, 150))
            A.part(mx(smooth([(154, 160), (190, 190), (214, 236), (176, 250), (156, 206)])), '#5a4a7a', r=20, k=.5)
            A.part(mx(smooth([(154, 150), (184, 92), (246, 58), (262, 110), (242, 156), (190, 172)])), '#7d6aa6', r=26, k=.5)
            A.flat(mx(ellipse(220, 112, 20, 19)), '#1a1030'); A.flat(mx(ellipse(220, 112, 13, 12)), rad((220, 112), 13, ['#fff3cf', '#ffb84d', '#a13c22'])); A.flat(mx(ellipse(190, 214, 9, 9)), '#ffb84d')
        A.part(ribbon([(150, 110), (150, 160), (150, 226)], [14, 22, 8]), '#c98a4a', r=9, spec=.8, metal=True)
        A.part(cut(ellipse(150, 84, 18, 18), ellipse(150, 84, 11, 11)), '#d2ab62', r=4, spec=1, metal=True)
        A.flat(ellipse(150, 150, 9, 14), '#fff0c0', a=.95, blur=2)
    elif kind == 'seal':
        for i in range(8):
            t = np.radians(i * 45 - 90); c, d = np.cos(t), np.sin(t); L = 112 if i % 2 == 0 else 86
            A.part(lock([(150 + c * 50, 154 + d * 50), (150 + c * 80, 154 + d * 80), (150 + c * L, 154 + d * L)], 26, root=1), '#c39a52', r=9, spec=1, metal=True)
        A.part(cut(ellipse(150, 154, 64, 64), ellipse(150, 154, 46, 46)), '#d2ab62', r=9, spec=1, metal=True)
        A.part(ellipse(150, 154, 46, 46), '#2a1a4a', r=40)
        E = smooth([(112, 154, 'c'), (150, 128), (188, 154, 'c'), (150, 180)]); A.flat(E, '#e9d8ff'); A.flat(ellipse(150, 154, 15, 15), '#7a2fd0', clip=E); A.flat(ellipse(150, 154, 5, 12), '#12041f')
        A.flat(E, g, a=.6, blur=14, mode='add')
    else:
        H_ = smooth([(150, 244, 'c'), (86, 180), (74, 126), (106, 92), (150, 116, 'c'), (194, 92), (226, 126), (214, 180)])
        A.flat(H_, g, a=.7, blur=22, mode='glow'); A.part(H_, '#2a1418', r=44)
        A.flat(H_, rad((150, 160), 80, ['#fff0d0', '#ffae4d', ('#d9431c', .9), ('#3a0a12', .1)], [0, .3, .65, 1]))
        for pts in ([(150, 160), (120, 140), (96, 120)], [(150, 160), (186, 150), (212, 124)], [(150, 160), (140, 196), (150, 236)], [(150, 160), (180, 188), (194, 200)], [(150, 160), (112, 178), (100, 190)]):
            A.flat(ribbon(pts, [8, 5, 1]), '#1a0709', a=.9); A.flat(ribbon(pts, [3, 2, 1]), '#fff0d0')
        for s in (-1, 1):
            A.part(lock([(150 + s * 30, 100), (150 + s * 50, 66), (150 + s * 40, 40)], 22, root=1), '#c39a52', r=8, spec=1, metal=True)
        A.part(ribbon([(108, 98), (150, 118), (192, 98)], [10, 12, 10]), '#c39a52', r=5, spec=1, metal=True)
    return A


ITEMS = dict(
    w_traveler=lambda: blade_icon('plain', '#9aa4bc', '#8b7a66', '#7f95c8'), w_fang=lambda: blade_icon('fang', '#6a6488', '#5a5270', '#b06bff'),
    w_tear=lambda: blade_icon('rapier', '#a8d0f0', '#aebbd6', '#6fd0ff'), w_lamp=lambda: blade_icon('lamp', '#d8d2c0', '#c39a52', '#ffb84d'),
    w_thunder=lambda: blade_icon('thunder', '#8c96d8', '#8f9bb8', '#c9b4ff'), w_king=lambda: blade_icon('king', '#7a6a72', '#c39a52', '#ff7a3c'),
    a_traveler=lambda: coat_icon('#3a3844', '#8b7a66', '#7f95c8', 'plain'), a_fur=lambda: coat_icon('#26243a', '#6a627c', '#b06bff', 'fur'), a_lamp=lambda: coat_icon('#3a3058', '#c39a52', '#ffb84d', 'plain'),
    a_soul=lambda: coat_icon('#22262e', '#aebbd6', '#5cffc9', 'plate'), a_king=lambda: coat_icon('#221820', '#c39a52', '#ff7a3c', 'king'),
    c_ring=lambda: acc_icon('ring'), c_tear=lambda: acc_icon('tear'), c_moth=lambda: acc_icon('moth'), c_seal=lambda: acc_icon('seal'), c_ember=lambda: acc_icon('ember'))


def items(final=False):
    ims = []
    for k, f in ITEMS.items():
        A = f(); A.rimlight(d=(2, -1.4), blur=.6, gain=.6); A.grade(contrast=1.1, grain=.004)
        im = Image.fromarray(A.rgba())
        if final:
            im.resize((224, 224), Image.LANCZOS).save(f'../../assets/items/{k}.webp', quality=86, method=6)
        ims.append(im)
    s = Image.new('RGBA', (300 * 8, 600), '#12152c')
    for i, im in enumerate(ims):
        s.alpha_composite(im, (i % 8 * 300, i // 8 * 300))
    s.resize((1200, 300), Image.LANCZOS).save(SC + 'items.png')


# ---------------------------------------------------------------- 宝箱
def chest(open_):
    A = Art(520, 520, 1.0, light=Icon(), line=3)
    W_, D_, T = '#3a2f52', '#2a2140', '#c39a52'
    M = dict(spec=1, metal=True)
    if open_:
        A.flat(ellipse(260, 250, 150, 90), '#ffd89a', a=.8, blur=50, mode='glow')
        A.part(smooth([(96, 250, 'c'), (84, 150), (120, 78), (260, 52), (400, 78), (436, 150), (424, 250, 'c')]), D_, r=40)
        A.part(ribbon([(96, 246), (86, 150), (122, 82), (260, 56), (398, 82), (434, 150), (424, 246)], [14] * 7), T, r=6, **M)
        A.part(ellipse(260, 262, 164, 34), '#120c1c', r=10); A.flat(ellipse(260, 262, 150, 26), rad((260, 262), 150, ['#ffffff', '#ffe2a6', '#ff9a4a']), a=.95)
        for x, y, r in ((190, 246, 17), (238, 236, 20), (292, 240, 18), (334, 250, 15), (264, 254, 15)):
            A.part(ellipse(x, y, r, r * .8), '#e8c06a', r=9, line=2, **M)
        for x, y in ((214, 220), (306, 222)):
            A.part(poly([(x, y - 24), (x + 17, y - 6), (x, y + 22), (x - 17, y - 6)]), '#6fb4ff', r=10, spec=1.2, line=2)
    y0 = 262
    A.part(smooth([(92, y0, 'c'), (428, y0, 'c'), (412, 432, 'c'), (260, 448), (108, 432, 'c')]), W_, r=46, folds=[(ribbon([(100, y0 + d), (260, y0 + d + 8), (420, y0 + d)], [3, 3, 3]), -8, 1.5) for d in (56, 112)])
    if not open_:
        A.part(smooth([(86, 264, 'c'), (90, 170), (150, 122), (260, 108), (370, 122), (430, 170), (434, 264, 'c'), (260, 276)]), W_, r=60, folds=[(ribbon([(104, 210), (260, 184), (416, 210)], [3, 3, 3]), -8, 1.5)])
        A.part(ribbon([(86, 262), (260, 274), (434, 262)], [20, 22, 20]), T, r=9, **M)
        for x in (150, 370):
            A.part(ribbon([(x, 126), (x - (12 if x < 260 else -12), 180), (x - (14 if x < 260 else -14), 264)], [20, 20, 20]), T, r=8, **M)
    else:
        A.part(ribbon([(88, 264), (260, 296), (432, 264)], [18, 20, 18]), T, r=8, **M)
    for x in (150, 370):
        A.part(ribbon([(x - (14 if x < 260 else -14), 276), (x - (8 if x < 260 else -8), 438)], [20, 20]), T, r=8, **M)
    A.part(ribbon([(108, 428), (260, 444), (412, 428)], [18, 20, 18]), T, r=8, **M)
    A.part(smooth([(218, 262, 'c'), (260, 246, 'c'), (302, 262, 'c'), (296, 322), (260, 352, 'c'), (224, 322)]), T, r=16, **M)
    E = smooth([(230, 296, 'c'), (260, 276), (290, 296, 'c'), (260, 316)]); A.flat(E, '#0a1030'); A.flat(ellipse(260, 296, 11, 11), '#8fdcff', clip=E); A.flat(E, '#59b4ff', a=.7, blur=10, mode='add')
    A.rimlight(d=(3, -2), blur=1, gain=.8); A.grade(contrast=1.1, grain=.004)
    return A


# ---------------------------------------------------------------- エフェクト
def white(w, h, fn):
    s = skia.Surface.MakeRaster(skia.ImageInfo.MakeN32Premul(w, h)); c = s.getCanvas(); c.clear(skia.Color4f(0, 0, 0, 0)); fn(c)
    return s.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 3].astype(np.float32) / 255


def rune(c, rng, x, y, s, rot, a):
    """オリジナルの刻印文字。3x3 の格子点を結んで作る。"""
    G = [(i, j) for i in (-1, 0, 1) for j in (-1.4, 0, 1.4)]
    c.save(); c.translate(x, y); c.rotate(rot)
    P = skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, a), Style=skia.Paint.kStroke_Style, StrokeWidth=s * .28, StrokeCap=skia.Paint.kSquare_Cap)
    p = skia.Path(); p.moveTo(0, -1.4 * s); p.lineTo(0, 1.4 * s)
    for _ in range(int(rng.integers(2, 4))):
        a0, b0 = G[int(rng.integers(9))], G[int(rng.integers(9))]
        p.moveTo(a0[0] * s * .8, a0[1] * s); p.lineTo(b0[0] * s * .8, b0[1] * s)
    c.drawPath(p, P); c.restore()


def circle_tex(which, n=1024):
    rng = np.random.default_rng(17 if which else 5); R = n / 2
    S = lambda w, a=1: skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, a), Style=skia.Paint.kStroke_Style, StrokeWidth=w)
    F = lambda a=1: skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, a))
    pt = lambda r, t: (float(R + np.cos(np.radians(t)) * r), float(R + np.sin(np.radians(t)) * r))

    def outer(c):
        for r, w, a in ((490, 5, 1), (476, 2, .7), (404, 3, .9), (394, 1.5, .5)):
            c.drawCircle(R, R, r, S(w, a))
        for i in range(48):
            t = i * 7.5
            if i % 12 == 0:
                x, y = pt(440, t); c.drawCircle(x, y, 34, S(3)); c.drawCircle(x, y, 24, S(1.6, .7)); c.drawPath(poly([pt(440 + 22, t), pt(440, t + 1.8), pt(440 - 22, t), pt(440, t - 1.8)]), F(.95))
            elif i % 12 not in (1, 11):
                x, y = pt(440, t); rune(c, rng, x, y, 13, t + 90, .9)
        for i in range(120):
            c.drawPath(poly([pt(476, i * 3), pt(490 if i % 5 else 500, i * 3)], False), S(1.5, .7))
        for i in range(4):
            t = i * 90
            c.drawPath(smooth([(*pt(511, t), 'c'), (*pt(494, t + 3), 'c'), (*pt(480, t), 'c'), (*pt(494, t - 3), 'c')]), F())

    def inner(c):
        for r, w, a in ((372, 4, 1), (360, 1.5, .6), (250, 2.5, .9), (242, 1.2, .5), (120, 3, 1), (110, 1.2, .6)):
            c.drawCircle(R, R, r, S(w, a))
        for k in (0, 1):
            for j in range(3):
                c.drawPath(poly([pt(360, 30 * k + j * 30 + a) for a in (0, 90, 180, 270)]), S(2.4 if k == 0 else 1.3, .85 if k == 0 else .45))
        for i in range(8):
            t = i * 45 + 22.5
            c.drawPath(lock([pt(124, t), pt(180, t), pt(244, t)], 22, root=1), F(.55)); x, y = pt(305, t); c.drawCircle(x, y, 17, S(2)); rune(c, rng, x, y, 6.5, t + 90, .95)
        for i in range(36):
            x, y = pt(262, i * 10); c.drawCircle(x, y, 2.6, F(.8))
        E = smooth([(R - 96, R, 'c'), (R - 40, R - 44), (R + 40, R - 44), (R + 96, R, 'c'), (R + 40, R + 44), (R - 40, R + 44)])   # 覚醒の瞳
        c.drawPath(E, S(4)); c.drawCircle(R, R, 34, S(4)); c.drawPath(poly([(R, R - 30), (R + 9, R), (R, R + 30), (R - 9, R)]), F())
    a = white(n, n, inner if which else outer)
    return np.clip(a + ndi.gaussian_filter(a, 5) * .7 + ndi.gaussian_filter(a, 14) * .5, 0, 1)


def fx_atlas():
    """512 格子 x 4 列 x 2 行 → 半分に縮小して 1024x512。"""
    T = np.zeros((1024, 2048), np.float32)
    y, x = np.mgrid[0:512, 0:512].astype(np.float32); u, v = (x - 256) / 256, (y - 256) / 256; d = np.sqrt(u * u + v * v); a = np.arctan2(v, u)
    edge = ss(1.0, .82, d)
    put = lambda i, m: T.__setitem__((slice(i // 4 * 512, i // 4 * 512 + 512), slice(i % 4 * 512, i % 4 * 512 + 512)), np.clip(m, 0, 1))
    put(0, (np.exp(-(d * 3.0) ** 1.5) * .9 + np.exp(-(d * 9) ** 2) * .5) * edge)                                                    # 0 光球
    put(1, (np.exp(-(np.abs(u) * 60) ** .9) * np.exp(-(np.abs(v) * 3.6) ** 1.6) + np.exp(-(np.abs(v) * 60) ** .9) * np.exp(-(np.abs(u) * 5) ** 1.6) + np.exp(-(d * 8) ** 1.6)) * edge)  # 1 星
    n = fbm(512, 512, 150, 6, seed=3); put(2, ss(.95, .15, d + (n - .5) * .7) * (.35 + .65 * n) * edge)                               # 2 煙
    r0 = np.sqrt((u + .18) ** 2 + v ** 2)                                                                                            # 3 斬撃(三日月)
    cres = ss(.80, .76, d) * ss(.50, .80, r0) * ss(-.6, .5, u) ; n2 = fbm(512, 512, 90, 5, seed=8, sx=3, sy=.3)
    put(3, cres * (.55 + .6 * n2) + np.exp(-((d - .765) / .012) ** 2) * ss(-.2, .6, u))
    put(4, np.exp(-((d - .78) / .035) ** 2) + np.exp(-(np.clip(.78 - d, 0, 1) / .16) ** 1.2) * .35 * (d < .78))                       # 4 衝撃波
    put(5, np.exp(-(np.abs(v) * 26) ** 1.3 * (1 + 4 * np.abs(u) ** 2)) * (1 - np.abs(u)) ** 1.4 * edge ** .2)                         # 5 光条
    fl = ss(1.0, .2, np.sqrt((u * (1.7 + 1.1 * np.clip(-v, 0, 1) * 2)) ** 2 + ((v - .12) * 1.12) ** 2)); put(6, fl * (.55 + .45 * ss(.9, -.2, d)))   # 6 炎
    sh = white(512, 512, lambda c: c.drawPath(smooth([(256, 70, 'c'), (330, 210), (300, 430, 'c'), (220, 400), (190, 220)]), skia.Paint(AntiAlias=True, Color4f=skia.Color4f(1, 1, 1, 1)))); put(7, sh * (.5 + .5 * ss(140, 360, x)))   # 7 破片
    return T


def tex_save(a, name, size, q=88):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize(size, Image.LANCZOS)
    o = Image.merge('RGBA', [Image.new('L', im.size, 255)] * 3 + [im])
    o.save(f'../../assets/fx/{name}.webp', quality=q, method=6, alpha_quality=88)


# ---------------------------------------------------------------- アプリアイコン
def icon():
    A = Art(1024, 1024, 1.0, line=4)
    A.a[:] = 1
    y, x = np.mgrid[0:1024, 0:1024].astype(np.float32); d = np.sqrt((x - 512) ** 2 + (y - 500) ** 2)
    n = fbm(1024, 1024, 320, 6, seed=5)
    A.rgb = hexc('#05060f')[:3] + hexc('#28348c')[:3] * (np.exp(-(d / 420) ** 2) * (.5 + .7 * n))[..., None] + hexc('#5a3aa0')[:3] * (ss(.55, .95, n) * .35 * np.exp(-(d / 600) ** 2))[..., None]
    c = np.asarray(Image.fromarray((circle_tex(0) * 255).astype(np.uint8)).resize((900, 900), Image.LANCZOS)).astype(np.float32) / 255
    A.rgb[62:962, 62:962] += hexc('#6fa8ff')[:3] * (c * .42)[..., None]
    A.m = mat(3.7, 3.7, 512 - 134 * 3.7 + 14 * 3.7 + 6, 505 - 72 * 3.7)
    e = HD.eye_shapes(1, 1.25)
    A.flat(e['shape'], '#3f8dff', a=.8, blur=16, mode='add'); 
    HD.draw_eye(A, 1, 1.22)
    A.flat(ellipse(HD.CX + 134 - 6, 72, 44, 44), '#6fd0ff', a=.55, blur=20, mode='add')
    A.m = mat()
    return A


if __name__ == '__main__':
    what = sys.argv[1]
    if what == 'logo':
        A = logo(.8); preview(A, SC + 'logo.png', bg='#080a18'); Image.fromarray(A.rgba()).save('../../assets/ui/logo.webp', quality=88, method=6)
    if what == 'items':
        items(True)
    if what == 'chest':
        for i in (0, 1):
            A = chest(i); Image.fromarray(A.rgba()).resize((400, 400), Image.LANCZOS).save(f'../../assets/ui/chest{i}.webp', quality=86, method=6); preview(A, SC + f'chest{i}.png')
    if what == 'fx':
        tex_save(circle_tex(0), 'circle_o', (768, 768)); tex_save(circle_tex(1), 'circle_i', (768, 768)); tex_save(fx_atlas(), 'atlas', (1024, 512))
        P = lambda f: Image.open(f'../../assets/fx/{f}.webp').convert('RGBA')
        s = Image.new('RGBA', (1800, 512), '#0a0d1f'); s.alpha_composite(P('circle_o').resize((380, 380)), (0, 0)); s.alpha_composite(P('circle_i').resize((380, 380)), (390, 0)); s.alpha_composite(P('atlas'), (776, 0)); s.save(SC + 'fx.png')
    if what == 'icon':
        A = icon(); im = Image.fromarray(A.rgba()).convert('RGB')
        for n, f in ((512, 'icon-512'), (192, 'icon-192'), (180, 'apple-touch-icon'), (32, 'favicon-32')):
            im.resize((n, n), Image.LANCZOS).save(f'../../assets/icons/{f}.png', optimize=True)
        k = Image.new('RGB', (1024, 1024), '#070a1c'); k.paste(im.resize((840, 840), Image.LANCZOS), (92, 92)); k.resize((512, 512), Image.LANCZOS).save('../../assets/icons/icon-maskable-512.png', optimize=True)
        im.resize((400, 400)).save(SC + 'icon.png')
