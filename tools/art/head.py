"""主人公の頭部。頭部座標: 頭頂 y=-560 / 目 y=60 / 顎 y=440、中心 x=0。"""
import numpy as np
from lib import *
import os, tempfile
SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')

SKIN = '#e6cdc6'
SKIN_SH = '#8f82ad'
SKIN_DEEP = '#544e86'
HAIR = '#23263a'
HAIR_D = '#141624'
CX = -14  # わずかに左を向く


def face_path():
    return smooth([(-272, -120), (-276, 50), (-262, 170), (-226, 286), (-150, 388), (-66, 464), (-14, 484),
                   (36, 464), (118, 388), (200, 286), (242, 170), (262, 50), (266, -120), (180, -330), (-14, -390), (-190, -330)])


def eye_shapes(side, k=1.0):
    """side=-1: 向かって左(奥)、+1: 向かって右。k=開き具合。"""
    cx = CX + side * 134
    w = 84 if side > 0 else 77
    o = side
    inx, outx = cx - o * w, cx + o * w
    cy = 72
    top = cy - 33 * k
    bot = cy + 29 * (0.35 + 0.65 * k)
    inner, outer = (inx, cy + 24), (outx, cy - 14)
    up = [inner, (cx - o * w * .50, top + 13), (cx + o * w * .06, top), (cx + o * w * .60, top + 1), outer]
    lo = [outer, (cx + o * w * .66, bot - 14), (cx + o * w * .10, bot), (cx - o * w * .50, bot + 1), inner]
    pts = [(*up[0], 'c'), up[1], up[2], up[3], (*up[4], 'c'), lo[1], lo[2], lo[3]]
    return dict(shape=smooth(pts), cx=cx, cy=cy, w=w, o=o, up=up, lo=lo, top=top, bot=bot)


def ribbon(pts, widths, n=60):
    """点列を通る可変幅の線。"""
    pts = np.array(pts, float)
    t = np.linspace(0, len(pts) - 1, n)
    from scipy.interpolate import CubicSpline
    i = np.arange(len(pts))
    c = np.stack([CubicSpline(i, pts[:, 0])(t), CubicSpline(i, pts[:, 1])(t)], 1)
    w = np.interp(t, np.linspace(0, len(pts) - 1, len(widths)), widths) / 2
    d = np.gradient(c, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    nr = np.stack([-d[:, 1], d[:, 0]], 1)
    return poly(np.vstack([c + nr * w[:, None], (c - nr * w[:, None])[::-1]]))


def draw_eye(A, side, open_=1.0, iris=('#0b1a4e', '#1d5fd6', '#6fd0ff', '#dcf7ff')):
    e = eye_shapes(side, max(open_, .001))
    cx, cy, w, o = e['cx'], e['cy'], e['w'], e['o']
    if open_ > 0.15:
        S = e['shape']
        A.flat(S, '#c3cbe6')
        A.flat(S, lin((0, e['top']), (0, e['top'] + 60), [('#3b3f73', .95), ('#8c93c0', .0)]), clip=S)
        ix, iy, rx, ry = cx - o * 3 - 4, cy - 1, 37, 43
        I = ellipse(ix, iy, rx, ry)
        A.flat(I, '#070b22', clip=S)
        A.flat(ellipse(ix, iy, rx - 4, ry - 4), lin((0, iy - ry), (0, iy + ry), [iris[0], iris[1], iris[2]], [0.05, .5, 1]), clip=S, em=.55)
        A.flat(ellipse(ix, iy + 16, rx - 12, ry - 24), iris[2], a=.75, blur=7, clip=S, em=.9)
        # 虹彩の放射
        for a in np.linspace(20, 160, 13):
            r = np.radians(a)
            A.flat(poly([(ix + np.cos(r) * 15, iy + np.sin(r) * 17), (ix + np.cos(r) * 32, iy + np.sin(r) * 37)], False), iris[3], a=.42, stroke=2.2, clip=S)
        A.flat(ellipse(ix, iy - 1, 13, 17), '#040717', clip=S)
        A.flat(ellipse(ix, iy + 1, 6, 9), iris[2], a=.65, blur=2, clip=S, em=.9)
        A.flat(ellipse(ix, iy, rx - 2, ry - 2), '#9fe6ff', a=.55, stroke=2.2, clip=S, em=.4)
        A.flat(lin and smooth([(ix - 60, e['top'] - 20), (ix + 60, e['top'] - 20), (ix + 60, e['top'] + 26), (ix, e['top'] + 34), (ix - 60, e['top'] + 26)]), '#070a22', a=.62, blur=5, clip=S)
        A.flat(ellipse(ix - 14, iy - 13, 8.5, 9.5), '#ffffff', clip=S, em=.5)
        A.flat(ellipse(ix + 15, iy + 15, 4, 5), '#eafaff', a=.95, clip=S, em=.5)
        # 下まぶた
        l = e['lo']
        A.flat(ribbon([l[0], l[1], l[2], l[3]], [5, 5, 3, 1]), '#2a2140', a=.85)
        A.flat(ribbon([(p[0], p[1] + 9) for p in (l[1], l[2], l[3])], [1, 4, 1]), SKIN_SH, a=.5, blur=2)
        # 上まつげ
        u = e['up']
        flick = (u[4][0] + o * 26, u[4][1] - 16)
        A.flat(ribbon([(u[0][0] - o * 3, u[0][1] + 5), u[1], u[2], u[3], (u[4][0] + o * 4, u[4][1] + 1), flick], [3, 15, 21, 23, 17, 1]), '#07081a')
        A.flat(lock([(u[3][0] + o * 8, u[3][1] + 4), (u[4][0] + o * 4, u[4][1] + 12), (u[4][0] + o * 18, u[4][1] + 12)], 12), '#07081a')
        # 二重
        A.flat(ribbon([(u[1][0] - o * 4, u[1][1] - 18), (u[2][0], u[2][1] - 21), (u[3][0], u[3][1] - 17), (u[4][0] + o * 12, u[4][1] - 18)], [1, 4.5, 5, 1.5]), '#4a3a63', a=.9)
    else:
        y = cy + 30
        A.flat(ribbon([(cx - o * w, y - 6), (cx - o * w * .5, y + 12), (cx + o * w * .1, y + 18), (cx + o * w * .65, y + 10), (cx + o * (w + 16), y - 10)], [3, 13, 17, 15, 2]), '#07081a')
        for q in (.62, .86):
            bx, by = cx + o * w * q, y + 18 - 14 * q
            A.flat(lock([(bx, by - 4), (bx + o * 8, by + 10), (bx + o * 20, by + 14)], 8), '#07081a')
        A.flat(ribbon([(cx - o * w * .8, y - 40), (cx, y - 34), (cx + o * w * .9, y - 42)], [1, 4, 1]), '#4a3a63', a=.8)
    # 眉
    y0 = 22 if side > 0 else 18
    A.flat(ribbon([(cx - o * 88, y0 + 2), (cx - o * 34, y0 - 26), (cx + o * 44, y0 - 52), (cx + o * 116, y0 - 40)], [19, 26, 19, 2]), '#10121f')
    A.flat(ribbon([(cx - o * 80, y0 - 3), (cx - o * 34, y0 - 30), (cx + o * 40, y0 - 55)], [2, 5, 1]), '#4a5fa0', a=.55, blur=1.5)


def base_face(A):
    F = face_path()
    A.flat(F, '#05060f', stroke=max(6, 2.2 / A._k()))
    A.flat(F, SKIN)
    A.flat(F, lin((-280, 0), (300, 60), [('#fff3ea', .55), ('#fff3ea', 0), ('#8276ab', .55)], [0, .45, 1]), clip=F)
    shade = lambda p, a=.62, b=5, c=SKIN_SH: A.flat(p, c, a=a, blur=b, clip=F, mode='mul')
    # 髪の落ち影
    shade(smooth([(-330, -400), (330, -400), (330, 4), (238, 22), (190, -20), (120, 14), (60, -24), (0, 30), (-60, -10), (-130, 20), (-196, -14), (-250, 26), (-330, 6)]), .85, 6)
    # 右側の回り込み影(頬骨→顎の面)
    shade(smooth([(330, -60), (236, 40), (214, 128), (176, 214), (150, 262), (112, 352), (52, 430), (0, 500), (120, 520), (330, 330)]), .72, 5)
    shade(smooth([(330, 140), (236, 210), (176, 318), (96, 418), (50, 500), (330, 500)]), .5, 14, SKIN_DEEP)
    # 左頬のこけ
    shade(smooth([(-290, 170), (-236, 214), (-196, 300), (-130, 396), (-60, 470), (-160, 470), (-290, 330)]), .42, 10)
    # 目のくぼみ・鼻筋
    for s in (-1, 1):
        x = CX + s * 134
        shade(smooth([(x - 100, 44), (x, 8), (x + 100, 36), (x + 92, 78), (x, 62), (x - 92, 84)]), .55, 12)
    shade(smooth([(CX + 6, 70), (CX + 40, 60), (CX + 22, 130), (CX + 34, 226), (CX + 24, 246), (CX - 4, 246), (CX + 4, 190)]), .62, 4)
    shade(smooth([(CX - 26, 246), (CX, 258), (CX + 30, 246), (CX + 18, 276), (CX - 12, 276)]), .55, 5)
    A.flat(ribbon([(CX - 22, 240), (CX - 6, 249), (CX + 16, 243)], [1, 7, 1]), '#4d3556', a=.9)
    A.flat(ribbon([(CX - 6, 96), (CX - 10, 160), (CX - 12, 222)], [1, 7, 11]), '#fffaf4', a=.8, blur=4, clip=F)
    # 口
    A.flat(ribbon([(CX - 60, 338), (CX - 28, 336), (CX, 333), (CX + 30, 336), (CX + 62, 335)], [2, 6, 7.5, 6, 2]), '#43294a')
    shade(smooth([(CX - 36, 358), (CX, 366), (CX + 38, 358), (CX + 22, 380), (CX - 18, 380)]), .6, 5)
    A.flat(ribbon([(CX - 26, 351), (CX, 355), (CX + 24, 351)], [1, 7, 1]), '#ffe6de', a=.6, blur=3)
    A.flat(ellipse(CX - 150, 200, 56, 34), '#fffaf4', a=.5, blur=20, clip=F)


HAIR_BACK = [  # (制御点, 幅)
    ([(-150, -420), (-420, -300), (-420, 80), (-330, 330)], 210),
    ([(-190, -380), (-470, -200), (-400, 200), (-420, 420)], 150),
    ([(150, -420), (430, -330), (450, 60), (400, 380)], 230),
    ([(190, -380), (500, -200), (430, 240), (560, 470)], 160),
    ([(120, -300), (420, -40), (330, 300), (430, 560)], 150),
    ([(-120, -300), (-360, 0), (-300, 300), (-350, 520)], 130),
    ([(60, -200), (300, 100), (270, 360), (340, 610)], 140),
    ([(210, -360), (520, -260), (520, -20), (640, 120)], 90),
    ([(-210, -360), (-470, -300), (-470, -60), (-540, 90)], 80),
]

CROWN = (46, -520)

SPIKES = [  # 外へ跳ねる毛 (制御点, 幅)
    ([(0, -520), (-160, -680), (-330, -640), (-436, -500)], 120),
    ([(80, -520), (190, -700), (370, -690), (496, -560)], 124),
    ([(-120, -460), (-340, -570), (-470, -430), (-520, -250)], 130),
    ([(190, -460), (400, -570), (510, -440), (590, -290)], 132),
    ([(30, -540), (40, -690), (140, -740), (250, -712)], 84),
    ([(40, -540), (-20, -680), (-110, -720), (-220, -700)], 76),
]

HAIR_TOP = [
    ([CROWN, (-150, -630), (-390, -450), (-346, -40)], 250),
    ([CROWN, (230, -630), (440, -450), (380, -40)], 250),
    ([CROWN, (-80, -612), (-300, -530), (-366, -220)], 210),
    ([CROWN, (180, -612), (380, -530), (420, -220)], 210),
]

BANGS = [  # 前髪(奥→手前)。大きな束で流れを作る
    ([(-120, -460), (-380, -330), (-330, 60), (-296, 330)], 112),
    ([(200, -460), (430, -330), (340, 80), (322, 400)], 116),
    ([(-90, -480), (-350, -380), (-330, -90), (-262, 170)], 140),
    ([(180, -480), (410, -380), (356, -80), (286, 200)], 140),
    ([(130, -500), (350, -430), (330, -160), (232, 66)], 150),
    ([(-20, -510), (-270, -460), (-280, -160), (-214, 40)], 150),
    ([(100, -510), (250, -430), (240, -190), (160, 4)], 120),
    ([(20, -520), (-150, -440), (-190, -200), (-126, 10)], 132),
    ([(56, -524), (-10, -430), (-110, -210), (-36, 24)], 120),
    ([(64, -524), (100, -400), (-20, -160), (22, 176)], 92),
]

STRANDS = [
    ([(-20, -500), (-220, -420), (-330, -160), (-196, 96)], 20),
    ([(100, -510), (330, -400), (300, -80), (196, 110)], 22),
    ([(50, -520), (30, -380), (-90, -140), (-64, 96)], 16),
    ([(-100, -470), (-440, -330), (-400, 60), (-350, 380)], 22),
    ([(190, -460), (470, -330), (420, 100), (380, 460)], 22),
    ([(60, -520), (110, -380), (30, -160), (66, 70)], 20),
    ([(-60, -490), (-300, -420), (-300, -200), (-300, 60)], 14),
    ([(150, -490), (380, -400), (320, -200), (330, 90)], 14),
    ([(-10, -510), (-160, -420), (-220, -220), (-150, 60)], 12),
    ([(120, -505), (260, -420), (270, -240), (176, 60)], 12),
    ([(40, -520), (0, -400), (-60, -240), (-100, 40)], 10),
    ([(-180, -440), (-500, -300), (-450, 40), (-470, 240)], 18),
    ([(230, -440), (540, -300), (500, 60), (520, 300)], 18),
]


def hair_piece(A, ctrl, w, base=HAIR, r=None, sway0=0.0, sway1=1.0, line=None, sh=.45, n=40, root=.18, key=1.0):
    c = bez(ctrl, 30)
    P = lock(ctrl, w, root=root, belly=.42, power=.8, n=n)
    # 毛流れに沿った溝
    folds = []
    L = np.linalg.norm(c[-1] - c[0])
    rng = np.random.default_rng(int(abs(ctrl[0][0] * 7 + ctrl[-1][1] * 3 + w)))
    for q in np.linspace(-.32, .32, 3 if w > 60 else 1):
        d = np.gradient(c, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        nr = np.stack([-d[:, 1], d[:, 0]], 1)
        t = np.linspace(0, 1, 30)
        off = q * w * (1 - t) ** .8 + rng.normal(0, w * .03)
        cc = c + nr * off[:, None]
        folds.append((ribbon(cc[::5], [w * .05, w * .09, w * .05, 1]), -w * .10, w * .03))
    y0, y1 = min(c[0][1], c[-1][1]), max(c[0][1], c[-1][1])

    def sw(A_, box):
        x0, by0, x1, by1 = box
        yy = (np.arange(by0, by1) / A_.s)
        inv = skia.Matrix(); A_.m.invert(inv)
        ly = yy * inv.getScaleY() + inv.getTranslateY()
        t = np.clip((ly - y0) / max(1, y1 - y0), 0, 1) ** 1.6
        return np.repeat((sway0 + (sway1 - sway0) * t)[:, None], x1 - x0, 1).astype(np.float32)
    A.part(P, base, r=(r or w * .42), folds=folds, spec=.10, gloss=10, bands=.78, shadow=sh,
           sh_off=(6 * A._k(), 12 * A._k()), sh_blur=9 * A._k() + .6, sway=sw,
           line=line if line is not None else max(1.0, 3.4 * A._k()), rim=.22, amb=.62, key=key)
    return P


def hair_back(A):
    for c, w in HAIR_BACK:
        hair_piece(A, c, w, base=HAIR_D, sway0=.1, sway1=1.0)


def skull(A):
    A.part(smooth([(-300, -60), (-330, -260), (-230, -470), (30, -590), (290, -470), (386, -260), (350, -60), (200, -260), (30, -330), (-160, -260)]), HAIR_D, r=140, rim=.2, amb=.6, line=0)


def hair_front(A):
    for c, w in SPIKES:
        hair_piece(A, c, w, sway0=.0, sway1=.5)
    skull(A)
    for c, w in HAIR_TOP:
        hair_piece(A, c, w, sway0=0, sway1=.2, sh=.3)
    for c, w in BANGS:
        hair_piece(A, c, w, sway0=0, sway1=.65)
    for c, w in STRANDS:
        hair_piece(A, c, w, sway0=0, sway1=.8, r=w * .5, line=1.6 * A._k())
    # 天使の輪。細い筋を束ごとに長さを変えて並べる
    rng = np.random.default_rng(4)
    for c, w in BANGS[2:9] + HAIR_TOP[2:]:
        q = bez(c, 60)
        d = np.gradient(q, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True)
        nr = np.stack([-d[:, 1], d[:, 0]], 1)
        for j, off in enumerate(np.linspace(-.26, .26, 6)):
            i0 = 19 + int(rng.integers(0, 4)) + abs(j - 2); i1 = i0 + int(rng.integers(6, 13)) - abs(j - 2)
            i1 = max(i1, i0 + 5)
            qq = (q + nr * w * off)[i0:i1]
            A.flat(ribbon(qq[::max(1, len(qq) // 4)], [1, w * .07, w * .06, 1]), '#7fa6f5', a=.42, blur=1.6, mode='add')
        A.flat(ribbon(q[18:32:3], [1, w * .5, w * .4, 1]), '#3c5fb4', a=.20, blur=14, mode='add')


def ears(A):
    for s in (-1, 1):
        A.part(smooth([(s * 256, 20), (s * 300, 4), (s * 312, 60), (s * 290, 160), (s * 250, 190)]), '#cdaeb0', r=26, rim=.8, line=2)


def head(A, open_=1.0, back=True):
    if back:
        hair_back(A)
    ears(A)
    base_face(A)
    for s in (-1, 1):
        draw_eye(A, s, open_)
        if open_ > .15:
            A.flat(ellipse(CX + s * 134 - 4, 74, 40, 34), '#3fa9ff', a=.30, blur=26, mode='add')
    hair_front(A)


if __name__ == '__main__':
    import sys
    A = Art(1300, 1400, 0.6)
    A.m = mat(1, 1, 640, 760)
    head(A, float(sys.argv[1]) if len(sys.argv) > 1 else 1.0)
    A.rimlight(d=(8,-4))
    A.grade()
    preview(A, SC + 'head.png')
