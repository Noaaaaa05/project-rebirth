"""第一章「灰哭の森」の魔物。左右対称を軸に、非対称の傷や光で崩す。"""
import sys
from lib import *
from head import ribbon
import os, tempfile

SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')


class Dusk(Light):
    """魔物用: 主人公の青に対し、灰と紫の光で照らす。"""
    key = hexc('#cfd2ee')[:3] * 1.0
    amb = hexc('#544a78')[:3] * .95
    rim = hexc('#b48cff')[:3] * 1.0
    rim2 = hexc('#6f9dff')[:3] * .5
    up = hexc('#7a5cff')[:3] * .35


def both(A, cx, fn):
    """右半分の描画 fn を左右へ。行列ごと鏡映し、しわ・階調も反転させる。"""
    m = A.m
    R = skia.Matrix(); R.setScale(-1, 1, cx, 0)
    A.m = skia.Matrix.Concat(m, R)
    fn(lambda P: P)
    A.m = m
    fn(lambda P: P)


def eye_glow(A, P, col, core='#ffffff', b=14):
    A.flat(P, col, a=.55, blur=b * 2.2, mode='glow', em=.4)
    A.flat(P, col, a=.8, blur=b, mode='add', em=.7)
    A.flat(P, col, em=1.0)
    A.flat(P, core, a=.8, blur=3, clip=P, em=1.0)


def finish(A, warm='#b48cff', cool='#7fb4ff', low=None):
    if low:
        A.falloff(low[0], low[1], low[2], '#6b4dff', up=.4)
    A.rimlight(color=warm, d=(4, -3), blur=1.2, gain=.9, inner=9)
    A.rimlight(color=cool, d=(-3, -2), blur=1.2, gain=.55, inner=7)
    A.grade(contrast=1.12)
    return A


# ---------------------------------------------------------------- 影狼
def wolf(s=.6):
    A = Art(1000, 1000, s, light=Dusk(), line=2.6)
    F, D = '#2c2b3d', '#1a1927'
    rng = np.random.default_rng(2)
    def tuft(c, w, col=F, r=None, sw=.4):
        A.part(lock(c, w, root=.7, belly=.35, power=.8), col, r=r or w * .4, folds=[(ribbon(bez(c, 8)[1:7:2], [1, w * .1, 1]), -w * .12, w * .04)], line=2, sway=sw, rim=.6, amb=.85)
    # たてがみ(外→内)
    for ring, (R, n, L, w, col) in enumerate([(330, 17, 190, 110, D), (270, 15, 170, 100, '#232234'), (205, 13, 150, 92, F)]):
        for i in range(n):
            t = i / (n - 1)
            a = np.radians(-202 + 224 * t + rng.uniform(-3, 3))
            ox, oy = 500 + np.cos(a) * R * .72, 470 + np.sin(a) * R * .72
            dx, dy = np.cos(a), np.sin(a)
            LL = L * rng.uniform(.8, 1.2)
            tuft([(ox, oy), (ox + dx * LL * .5, oy + dy * LL * .5 - 10), (ox + dx * LL + 10, oy + dy * LL + 46)], w, col, sw=.55 - .15 * ring)
    # 胸毛
    for x, y, L, w in [(-150, 700, 230, 120), (150, 700, 230, 120), (-80, 740, 230, 120), (80, 740, 230, 120), (0, 760, 220, 120)]:
        tuft([(500 + x, y - 60), (500 + x * 1.1, y + L * .5), (500 + x * .7, y + L)], w, '#232234')
    def half(mx):
        # 耳
        A.part(mx(smooth([(560, 300), (610, 160), (690, 60, 'c'), (724, 190), (700, 330), (620, 380)])), F, r=40, line=2.6, rim=.7, sway=.12)
        A.part(mx(smooth([(610, 300), (646, 190), (684, 116, 'c'), (694, 220), (670, 320)])), '#4a2f55', r=30, rim=.3, shadow=.2, line=1.5)
        # 頬毛
        for c, w in (([(640, 430), (740, 470), (800, 580)], 100), ([(630, 480), (712, 560), (740, 680)], 96), ([(600, 540), (660, 640), (650, 760)], 86)):
            A.part(mx(lock(c, w, root=.8, belly=.3)), F, r=34, line=2.2, sway=.3, rim=.6, folds=[(ribbon(bez(c, 8)[1:7:2], [1, 9, 1]), -11, 4)])
    both(A, 500, half)
    # 頭
    A.part(smooth([(500, 300), (590, 320), (660, 400), (664, 480), (610, 560), (580, 680), (540, 740), (500, 752), (460, 740), (420, 680), (390, 560), (336, 480), (340, 400), (410, 320)]), F, r=90, k=.9, rim=.5,
           folds=[(ribbon([(500, 330), (500, 560)], [16, 34, 20]), 12, 9), (ribbon([(430, 420), (470, 520), (468, 620)], [1, 20, 1]), -14, 8), (ribbon([(570, 420), (530, 520), (532, 620)], [1, 20, 1]), -14, 8)])
    for i in range(26):   # 額の毛流れ
        x = rng.uniform(-110, 110); y = rng.uniform(320, 460)
        A.flat(ribbon([(500 + x, y), (500 + x * 1.12, y - 24), (500 + x * 1.2, y - 48)], [1, 4, 1]), '#8d88b8', a=.35, blur=1)
    # 口
    A.part(smooth([(430, 672), (500, 700), (570, 672), (560, 760), (530, 812), (500, 822), (470, 812), (440, 760)]), '#1b0f1d', r=20, rim=.2)
    A.part(smooth([(470, 770), (500, 760), (530, 770), (520, 806), (500, 812), (480, 806)]), '#8a3355', r=14, spec=.4, line=1.4)
    for x, L, w in ((-56, 78, 24), (56, 78, 24), (-30, 40, 16), (30, 40, 16), (-10, 26, 13), (10, 26, 13)):
        A.part(lock([(500 + x, 690), (500 + x * 1.02, 690 + L * .5), (500 + x * .92, 690 + L)], w, root=1), '#e9e6f5', r=8, spec=.4, line=1.6, sh_blur=2)
    for x, L in ((-44, 54), (44, 54), (-20, 26), (20, 26)):
        A.part(lock([(500 + x, 806), (500 + x, 806 - L * .5), (500 + x * 1.05, 806 - L)], 17, root=1), '#d6d2e8', r=7, spec=.4, line=1.6, sh_blur=2)
    # 鼻
    A.part(smooth([(456, 612), (500, 600), (544, 612), (530, 652), (500, 672), (470, 652)]), '#14121d', r=22, spec=.9, gloss=14, line=2)
    def eyes(mx):
        P = mx(smooth([(556, 494), (604, 452), (652, 436, 'c'), (632, 486), (588, 508)]))
        A.flat(mx(smooth([(536, 506), (590, 440), (672, 418, 'c'), (650, 500), (590, 526)])), '#0b0914', a=.9, blur=6)
        eye_glow(A, P, '#b06bff')
        A.flat(mx(ellipse(604, 474, 5, 15)), '#1a0633', clip=P)
        A.part(mx(lock([(540, 500), (600, 430), (690, 404)], 30, root=.5, belly=.4)), D, r=12, line=2)
    both(A, 500, eyes)
    # 額の古傷(光)
    for pts in ([(470, 350), (480, 400), (462, 450)], [(500, 340), (508, 396), (498, 440)]):
        A.flat(ribbon(pts, [1, 6, 1]), '#b06bff', a=.95, em=1); A.flat(ribbon(pts, [1, 20, 1]), '#b06bff', a=.4, blur=8, mode='add', em=.4)
    return finish(A, low=(620, 980, .35))


# ---------------------------------------------------------------- 灯喰い蛾
def moth(s=.6):
    A = Art(1100, 1000, s, light=Dusk(), line=2.4)
    cx = 550
    def wing(mx):
        # 後翅
        P = smooth([(570, 520), (690, 560), (820, 640), (850, 760), (790, 850), (740, 830), (716, 930, 'c'), (660, 820), (600, 700)])
        A.part(mx(P), '#4a3a63', r=60, k=.35, sway=.45, folds=[(ribbon([(580, 540), (690, 680), (760, 830)], [3, 8, 2]), 8, 3), (ribbon([(580, 540), (640, 700), (680, 830)], [3, 8, 2]), 8, 3), (ribbon([(580, 530), (740, 620), (830, 730)], [3, 8, 2]), 8, 3)])
        A.flat(mx(P), '#1a1330', a=.55, blur=26, stroke=60, clip=mx(P))
        # 前翅
        Q = smooth([(565, 470), (640, 330), (790, 190), (960, 130), (1050, 180, 'c'), (1030, 290), (1050, 380), (980, 470), (990, 540, 'c'), (870, 560), (760, 590), (640, 560)])
        A.part(mx(Q), '#6a5a86', r=70, k=.35, sway=.4, folds=[(ribbon([(575, 480), (770, 300), (1000, 190)], [4, 10, 3]), 9, 3), (ribbon([(575, 490), (800, 390), (1020, 300)], [4, 9, 2]), 9, 3), (ribbon([(575, 500), (800, 470), (980, 450)], [4, 9, 2]), 9, 3), (ribbon([(575, 510), (760, 540), (900, 550)], [4, 8, 2]), 8, 3)])
        A.flat(mx(Q), '#1c1433', a=.7, blur=22, stroke=64, clip=mx(Q))
        # 翅の縁の紋
        for i, t in enumerate(np.linspace(0, 1, 9)):
            x, y = bez([(700, 270), (960, 160), (1010, 380), (900, 540)], 60)[int(t * 59)]
            A.flat(mx(poly([(x, y - 11), (x + 9, y), (x, y + 11), (x - 9, y)])), '#ffcf7a', a=.75, em=.7)
        # 眼状紋(灯を閉じ込めた瞳)
        for ex, ey, r in ((850, 360, 74), (740, 720, 48)):
            A.flat(mx(ellipse(ex, ey, r, r * .92)), '#120c22', a=.95)
            A.flat(mx(ellipse(ex, ey, r, r * .92)), '#c9a2ff', a=.8, stroke=4, em=.5)
            A.flat(mx(ellipse(ex, ey, r * .68, r * .64)), rad((ex, ey), r * .7, ['#fff3cf', '#ffb84d', '#a13c22'], [0, .45, 1]), em=.95)
            A.flat(mx(ellipse(ex, ey, r * .2, r * .44)), '#1a0810')
            A.flat(mx(ellipse(ex, ey, r * 1.2, r * 1.1)), '#ffab45', a=.30, blur=26, mode='add', em=.3)
            A.flat(mx(ellipse(ex - r * .25, ey - r * .25, r * .12, r * .1)), '#fff', a=.95)
    both(A, cx, wing)
    # 腹
    for i in range(7):
        y = 580 + i * 44; w = 66 - i * 6.5
        A.part(smooth([(cx - w, y), (cx, y - 24), (cx + w, y), (cx + w * .8, y + 40), (cx, y + 52), (cx - w * .8, y + 40)]), '#5d4d6e' if i % 2 else '#37304d', r=30, line=2)
    # 胸の毛
    rng = np.random.default_rng(6)
    for i in range(34):
        a = rng.uniform(0, 2 * np.pi); r = rng.uniform(20, 78)
        x, y = cx + np.cos(a) * r, 500 + np.sin(a) * r * .8
        A.part(lock([(x, y - 20), (x + np.cos(a) * 20, y + 10), (x + np.cos(a) * 30, y + 52)], 30, root=.7), ['#d8cde6', '#b3a3c8', '#8c7ba6'][i % 3], r=10, line=1.2, sh_blur=3, rim=.4)
    def headp(mx):
        A.part(mx(ribbon(bez([(566, 396), (620, 290), (700, 250), (760, 280)], 8), [8, 6, 3])), '#8c7ba6', r=4, line=1.6)
        for i in range(9):
            x, y = bez([(566, 396), (620, 290), (700, 250), (760, 280)], 30)[8 + i * 2]
            A.flat(mx(ribbon([(x, y), (x + 8, y + 22), (x + 4, y + 44 - i * 2)], [3, 3, 1])), '#a693c2', a=.9)
    both(A, cx, headp)
    A.part(ellipse(cx, 432, 50, 46), '#7d6c96', r=36, line=2)
    def me(mx):
        P = mx(smooth([(566, 424), (590, 400), (612, 414), (604, 446), (578, 452)]))
        eye_glow(A, P, '#ffb347', b=8)
    both(A, cx, me)
    # 抱えた灯
    A.flat(ellipse(cx, 540, 26, 32), '#ffb347', a=.8, blur=26, mode='glow', em=.8)
    A.flat(smooth([(cx, 490, 'c'), (cx + 24, 536), (cx, 566), (cx - 24, 536)]), '#ffe2a6', em=1)
    return finish(A, warm='#ffc98a')


# ---------------------------------------------------------------- 朽ち鎧
def armor(s=.6):
    A = Art(1000, 1180, s, light=Dusk(), line=2.8)
    cx = 500
    ST, DK, TR = '#4a4c66', '#26263a', '#8f7a52'
    M = dict(spec=.7, gloss=11, metal=True)
    P = smooth([(300, 420), (240, 700), (180, 960), (230, 1120, 'c'), (300, 1060), (370, 1160, 'c'), (450, 1080), (520, 1170, 'c'), (590, 1070), (660, 1150, 'c'), (720, 1040), (800, 1100, 'c'), (790, 900), (740, 660), (700, 420)])
    A.part(P, '#2a1c38', r=60, sway=lambda a, b: np.repeat(ss(500, 1150, np.arange(b[1], b[3]) / a.s)[:, None], b[2] - b[0], 1).astype(np.float32),
           folds=[(ribbon([(x, 460), (x * 1.1 - 50, 760), (x * 1.2 - 100, 1100)], [4, 30, 4]), -30, 8) for x in (330, 420, 500, 580, 670)])
    def arm(mx):
        A.part(mx(smooth([(700, 430), (770, 480), (800, 600), (790, 700), (720, 700), (690, 560)])), DK, r=40, **M)
        A.part(mx(smooth([(712, 660), (806, 660), (830, 790), (800, 880), (730, 870), (700, 760)])), ST, r=36, **M, folds=[(ribbon([(760, 670), (768, 870)], [6, 6]), 9, 3)])
        for i in range(4):
            A.part(mx(lock([(740 + i * 20, 866), (742 + i * 22, 920), (728 + i * 22, 962)], 22, root=1, tip=.2)), DK, r=9, **M, line=2)
    both(A, cx, arm)
    # 大剣(杖のように突く)
    A.part(ribbon([(812, 470), (812, 890)], [18, 18]), '#241a24', r=8)
    A.part(smooth([(700, 520, 'c'), (770, 506), (854, 506), (924, 520, 'c'), (860, 556), (764, 556)]), TR, r=16, **M)
    A.part(smooth([(772, 556, 'c'), (852, 556, 'c'), (850, 900), (866, 1060), (812, 1172, 'c'), (762, 1070), (774, 900)]), '#5b5d78', r=30, k=.6, **M)
    A.flat(ribbon([(812, 580), (812, 1040)], [12, 3]), '#12101d', a=.9)
    A.flat(ribbon([(812, 590), (812, 1000)], [5, 1]), '#76ffd2', a=.9, em=1)
    # 胴
    A.part(smooth([(340, 440), (420, 410), (580, 410), (660, 440), (690, 560), (640, 720), (600, 800), (400, 800), (360, 720), (310, 560)]), ST, r=80, k=.9, **M,
           folds=[(ribbon([(500, 430), (500, 780)], [10, 10]), 16, 4), (ribbon([(360, 600), (430, 660), (494, 640)], [2, 14, 4]), -14, 4), (ribbon([(640, 600), (570, 660), (506, 640)], [2, 14, 4]), -14, 4)])
    # 胸の裂け目から漏れる魂火
    crack = smooth([(470, 520, 'c'), (500, 480), (520, 540), (556, 560, 'c'), (520, 600), (530, 680, 'c'), (490, 630), (440, 650, 'c'), (470, 580)])
    A.flat(crack, '#07060f'); A.flat(crack, '#3affc0', a=.7, blur=22, mode='glow', em=.6)
    A.flat(crack, rad((500, 575), 90, ['#eafff6', '#5cffc9', '#0f7a66'], [0, .4, 1]), em=1.0)
    for i in range(4):
        y = 800 + i * 50
        A.part(smooth([(380 - i * 14, y - 14), (500, y + 12), (620 + i * 14, y - 14), (632 + i * 14, y + 46), (500, y + 76), (368 - i * 14, y + 46)]), ST if i % 2 else DK, r=22, **M)
    def sh(mx):
        for i, d in enumerate((60, 30, 0)):
            A.part(mx(smooth([(600, 400 + d), (690, 360 + d), (780, 390 + d), (820, 480 + d, 'c'), (730, 476 + d), (640, 500 + d, 'c')])), ST, r=34, **M)
            A.part(mx(ribbon([(642, 496 + d), (730, 474 + d), (816, 478 + d)], [7, 7])), TR, r=3, **M, line=1.4)
        A.part(mx(lock([(740, 400), (800, 330), (820, 230)], 60, root=1)), DK, r=22, **M)
    both(A, cx, sh)
    # 兜
    A.part(smooth([(430, 440), (420, 330), (440, 230), (500, 190), (560, 230), (580, 330), (570, 440), (500, 480, 'c')]), ST, r=60, **M, folds=[(ribbon([(500, 200), (500, 460)], [14, 14]), 16, 4)])
    A.flat(smooth([(434, 316, 'c'), (494, 334), (494, 356), (440, 344)]), '#05040c'); A.flat(smooth([(566, 316, 'c'), (506, 334), (506, 356), (560, 344)]), '#05040c')
    for i in range(4):
        for s_ in (-1, 1):
            A.flat(ribbon([(500 + s_ * 16, 384 + i * 15), (500 + s_ * 46, 376 + i * 14)], [4, 4]), '#05040c')
    def hv(mx):
        A.part(mx(lock([(560, 260), (650, 220), (680, 100), (640, 20)], 54, root=1)), DK, r=20, **M)
        eye_glow(A, mx(smooth([(512, 340), (556, 324, 'c'), (548, 340), (520, 350)])), '#5cffc9', b=9)
    both(A, cx, hv)
    # 錆と欠け
    n = fbm(A.H, A.W, 60 * s, 4, seed=9)[..., None]
    A.rgb = A.rgb * (1 - ss(.62, .8, n) * .45) + hexc('#5a3420')[:3] * ss(.66, .85, n) * .18 * A.a[..., None]
    return finish(A, warm='#9fe8d6', low=(760, 1180, .45))


# ---------------------------------------------------------------- 涙晶
def crystal(s=.6):
    A = Art(900, 1040, s, light=Dusk(), line=2.4)
    cx, cy = 450, 520
    rng = np.random.default_rng(8)
    def gem(x, y, w, h, rot, col, big=False):
        m = A.m
        A.m = skia.Matrix.Concat(m, mat(1, 1, x, y, rot=rot))
        top, bot, L, R = (0, -h * .58), (0, h * .62), (-w * .5, -h * .16), (w * .5, -h * .12)
        L2, R2 = (-w * .42, h * .22), (w * .44, h * .18)
        c1, c2 = (-w * .10, -h * .20), (w * .06, h * .24)
        O = poly([top, R, R2, bot, L2, L])
        A.flat(O, col, a=.35, blur=26, mode='glow', em=.25)
        A.flat(O, '#0a0a1c', stroke=5)
        A.flat(O, col)
        for pts, c, a in (([top, L, c1], '#ffffff', .55), ([top, c1, R], '#ffffff', .22), ([L, c1, c2, L2], '#cfe0ff', .30), ([c1, R, R2, c2], '#120a3a', .30), ([L2, c2, bot], '#0e0833', .42), ([c2, R2, bot], '#0a0528', .66)):
            A.flat(poly(pts), c, a=a)
        for p, q in ((top, c1), (L, c1), (c1, R), (c1, c2), (L2, c2), (c2, R2), (c2, bot)):
            A.flat(poly([p, q], False), '#eaf3ff', a=.55, stroke=1.8 if not big else 2.6)
        A.m = m
    for i in range(9):
        a = np.radians(i * 40 + 12)
        r = 300 + rng.uniform(-30, 50)
        gem(cx + np.cos(a) * r, cy + np.sin(a) * r * 1.05, rng.uniform(56, 90), rng.uniform(130, 220), np.degrees(a) + 90 + rng.uniform(-16, 16), ['#4f6fd0', '#7a58c8', '#3d86c9'][i % 3])
    for i in range(7):
        a = np.radians(i * 51 + 30)
        gem(cx + np.cos(a) * 172, cy + np.sin(a) * 190, 110, 230, np.degrees(a) + 90, ['#5b7de0', '#8a66dc', '#4a9be0'][i % 3])
    gem(cx, cy, 330, 520, 4, '#5f7fe6', True)
    # 核の瞳
    E = smooth([(cx - 120, cy, 'c'), (cx - 50, cy - 62), (cx + 50, cy - 62), (cx + 120, cy, 'c'), (cx + 50, cy + 58), (cx - 50, cy + 58)])
    A.flat(E, '#0a0720', a=.95); A.flat(E, '#cfe6ff', stroke=5, em=.6)
    A.flat(ellipse(cx, cy - 2, 56, 56), rad((cx, cy), 58, ['#ffffff', '#ff8fd2', '#a02a8c', '#2c0a3c'], [0, .3, .7, 1]), clip=E, em=1.0)
    A.flat(ellipse(cx, cy - 2, 12, 46), '#14021f', clip=E); A.flat(ellipse(cx - 20, cy - 22, 9, 9), '#fff')
    A.flat(E, '#ff6fc4', a=.4, blur=34, mode='add', em=.35)
    # 涙
    A.flat(smooth([(cx + 4, cy + 80, 'c'), (cx + 26, cy + 130), (cx + 4, cy + 156), (cx - 18, cy + 130)]), '#d6efff', a=.9, em=.8)
    return finish(A, warm='#cfe0ff')


# ---------------------------------------------------------------- 骸の司祭(精鋭)
def priest(s=.6):
    A = Art(1060, 1260, s, light=Dusk(), line=2.8)
    cx = 530
    RB, RD, BN, GD = '#33244e', '#1d1530', '#cfc6b4', '#b8904a'
    sw = lambda y0, y1: (lambda a, b: np.repeat(ss(y0, y1, np.arange(b[1], b[3]) / a.s)[:, None], b[2] - b[0], 1).astype(np.float32))
    # 光背
    for r, w in ((268, 5), (236, 2.5), (300, 2.5)):
        A.flat(ellipse(cx, 330, r, r), '#c88cff', a=.9, stroke=w, mode='glow', em=.8)
    A.flat(ellipse(cx, 330, 268, 268), '#8a4dff', a=.4, stroke=26, blur=16, mode='glow', em=.4)
    for i in range(16):
        t = np.radians(i * 22.5)
        c, d = np.cos(t), np.sin(t); L = 74 if i % 2 == 0 else 40
        A.flat(lock([(cx + c * 300, 330 + d * 300), (cx + c * (300 + L * .5), 330 + d * (300 + L * .5)), (cx + c * (300 + L), 330 + d * (300 + L))], 18, root=1), '#c88cff', a=.95, mode='glow', em=.8)
    # 法衣
    A.part(smooth([(400, 440), (330, 640), (260, 900), (170, 1170, 'c'), (280, 1150), (350, 1230, 'c'), (450, 1160), (530, 1250, 'c'), (610, 1160), (710, 1230, 'c'), (780, 1150), (890, 1170, 'c'), (800, 900), (730, 640), (660, 440)]), RB, r=80, sway=sw(560, 1240),
           folds=[(ribbon([(530 + x * .4, 520), (530 + x * .8, 820), (530 + x * 1.2, 1190)], [4, 32, 4]), -34, 9) for x in (-260, -170, -80, 80, 170, 260)])
    A.part(smooth([(470, 460, 'c'), (590, 460, 'c'), (600, 800), (630, 1140, 'c'), (530, 1200, 'c'), (430, 1140, 'c'), (460, 800)]), RD, r=30, sway=sw(560, 1240))
    for x0, x1 in ((474, 436), (586, 624)):
        A.part(ribbon([(x0, 470), ((x0 + x1) / 2 + (8 if x0 < cx else -8), 800), (x1, 1136)], [9, 9, 9]), GD, r=4, spec=.9, metal=True, line=1.4, sway=sw(560, 1240))
    for i in range(5):
        y = 600 + i * 110
        A.flat(poly([(cx, y - 26), (cx + 15, y), (cx, y + 26), (cx - 15, y)]), '#c88cff', a=.9, em=.9, stroke=4)
        A.flat(ellipse(cx, y, 4, 4), '#efdcff', em=1)
    def arms(mx):
        A.part(mx(smooth([(650, 470), (730, 520), (800, 640), (900, 700), (940, 800, 'c'), (860, 830), (820, 900, 'c'), (740, 780), (680, 640)])), RB, r=46, sway=.25, folds=[(ribbon([(700, 540), (780, 680), (880, 780)], [3, 20, 3]), -22, 6), (ribbon([(690, 600), (750, 720), (820, 860)], [3, 18, 3]), -20, 6)])
        A.part(mx(ribbon([(822, 894), (862, 826), (938, 796)], [9, 9, 9])), GD, r=4, spec=.9, metal=True, line=1.4)
        # 骨の手
        for i, (tx, ty) in enumerate([(960, 640), (990, 676), (1000, 720), (980, 768)]):
            c = [(880, 760), (930, 730 + i * 8), (tx, ty)]
            A.part(ribbon(bez(c, 8), [15, 11, 13, 6]), BN, r=6, line=2)
        A.part(mx(smooth([(850, 740), (892, 728), (904, 776), (870, 796)])), BN, r=14, line=2)
    A_hand = arms
    both(A, cx, A_hand)
    # 浮かぶ紫焔
    for s_ in (-1, 1):
        x, y = cx + s_ * 424, 610
        A.flat(ellipse(x, y, 40, 50), '#8a4dff', a=.6, blur=34, mode='glow', em=.6)
        A.flat(smooth([(x, y - 80, 'c'), (x + 34, y + 4), (x, y + 44), (x - 34, y + 4)]), '#c88cff', a=.9, blur=3, mode='glow', em=1)
        A.flat(smooth([(x, y - 34, 'c'), (x + 15, y + 12), (x, y + 32), (x - 15, y + 12)]), '#fff', a=.95, mode='glow', em=1)
    # 襟・肩掛け
    A.part(smooth([(530, 560, 'c'), (380, 520), (320, 430), (400, 400), (530, 440), (660, 400), (740, 430), (680, 520)]), RD, r=40)
    A.part(ribbon([(322, 432), (384, 520), (530, 558), (676, 520), (738, 432)], [10, 10, 10]), GD, r=5, spec=.9, metal=True, line=1.6)
    # 髑髏
    A.part(smooth([(530, 196), (610, 214), (644, 290), (630, 366), (596, 396), (588, 452), (530, 472), (472, 452), (464, 396), (430, 366), (416, 290), (450, 214)]), BN, r=70, k=.85, folds=[(ribbon([(530, 210), (530, 300)], [2, 5, 1]), -8, 2), (ribbon([(446, 380), (480, 400), (476, 440)], [1, 12, 1]), -14, 4), (ribbon([(614, 380), (580, 400), (584, 440)], [1, 12, 1]), -14, 4)])
    def sk_(mx):
        O = mx(smooth([(548, 322), (580, 296), (616, 306), (618, 344), (584, 364), (552, 352)]))
        A.flat(O, '#0a0614'); A.flat(O, '#3a2440', a=.8, stroke=5)
        eye_glow(A, mx(ellipse(584, 330, 11, 11)), '#c88cff', b=10)
    both(A, cx, sk_)
    A.flat(smooth([(530, 360, 'c'), (546, 396), (530, 390), (514, 396)]), '#0a0614')
    for i in range(7):
        x = 482 + i * 16
        A.flat(ribbon([(x, 420), (x, 452)], [3, 3]), '#1a1018', a=.9)
    A.flat(ribbon([(474, 434), (530, 440), (586, 434)], [2, 4, 2]), '#1a1018')
    # 冠
    A.part(smooth([(414, 270), (420, 210), (400, 90, 'c'), (456, 150), (484, 40, 'c'), (512, 130), (530, -10 + 20, 'c'), (548, 130), (576, 40, 'c'), (604, 150), (660, 90, 'c'), (640, 210), (646, 270), (530, 232)]), GD, r=26, spec=1, gloss=9, metal=True)
    A.part(poly([(530, 150), (546, 186), (530, 222), (514, 186)]), '#a24dff', r=12, spec=1.2)
    A.flat(ellipse(530, 186, 12, 20), '#e6c8ff', a=.8, blur=7, em=1)
    return finish(A, low=(760, 1260, .35))


# ---------------------------------------------------------------- 灰冠の巨王(首領)
def boss(s=.6):
    A = Art(1500, 1500, s, light=Dusk(), line=3.4)
    cx = 750
    ST, DK, GD, BN = '#3b3a50', '#1f1d2c', '#a8823f', '#bdb3a2'
    M = dict(spec=.7, gloss=10, metal=True)
    sw = lambda y0, y1, v=1: (lambda a, b: np.repeat(ss(y0, y1, np.arange(b[1], b[3]) / a.s)[:, None] * v, b[2] - b[0], 1).astype(np.float32))
    # 外套の闇
    A.part(smooth([(420, 560), (240, 760), (110, 1080), (30, 1420, 'c'), (170, 1370), (250, 1500, 'c'), (1250, 1500, 'c'), (1330, 1370), (1470, 1420, 'c'), (1390, 1080), (1260, 760), (1080, 560)]), '#191425', r=120, sway=sw(700, 1500, .8),
           folds=[(ribbon([(750 + x * .6, 700), (750 + x, 1050), (750 + x * 1.2, 1460)], [4, 40, 4]), -42, 12) for x in (-560, -470, -380, 380, 470, 560)])
    # 角冠(枝角)
    def antler(mx):
        main = [(850, 330), (960, 220), (1130, 250), (1250, 90)]
        A.part(mx(ribbon(bez(main, 9), [70, 62, 50, 36, 6])), '#4a4258', r=26, spec=.35, folds=[(ribbon(bez(main, 8), [1, 9, 6, 1]), -10, 3)])
        for t, c, w in ((.30, [(0, 0), (30, -70), (0, -170)], 44), (.52, [(0, 0), (50, -80), (50, -190)], 40), (.72, [(0, 0), (90, 10), (170, -50)], 34), (.44, [(0, 0), (60, 40), (150, 30)], 32)):
            o = bez(main, 60)[int(t * 59)]
            A.part(mx(lock([(o[0] + p[0], o[1] + p[1]) for p in c], w, root=1, belly=.1)), '#4a4258', r=16, spec=.35)
        # 灰火
        for t in (.98, .3, .52):
            o = bez(main, 60)[int(t * 59)]
            if t < .9:
                o = o + np.array([0 if t < .4 else 50, -180])
            P = mx(smooth([(o[0], o[1] - 60, 'c'), (o[0] + 22, o[1]), (o[0], o[1] + 24), (o[0] - 22, o[1])]))
            A.flat(P, '#ff7a3c', a=.7, blur=22, mode='glow', em=.7); A.flat(P, '#ffb27a', a=.9, blur=2, mode='glow', em=1)
    both(A, cx, antler)
    # 腕
    def arm(mx):
        A.part(mx(smooth([(1100, 620), (1220, 700), (1290, 860), (1290, 1010), (1180, 1020), (1100, 860)])), DK, r=70, **M)
        A.part(mx(smooth([(1140, 940), (1310, 930), (1340, 1120), (1300, 1260), (1170, 1250), (1120, 1100)])), ST, r=64, **M, folds=[(ribbon([(1226, 950), (1236, 1240)], [10, 10]), 16, 5), (ribbon([(1130, 1040), (1230, 1080), (1330, 1040)], [4, 12, 4]), -12, 4)])
        A.part(mx(ribbon([(1142, 946), (1226, 966), (1310, 936)], [16, 18, 16])), GD, r=8, **M, line=2)
        for i in range(4):
            c = [(1180 + i * 36, 1230), (1176 + i * 42, 1320), (1130 + i * 44, 1400)]
            A.part(mx(ribbon(bez(c, 6), [48, 44, 36, 8])), DK, r=18, **M)
    both(A, cx, arm)
    # 胴
    A.part(smooth([(470, 620), (620, 560), (880, 560), (1030, 620), (1080, 820), (1000, 1080), (960, 1300), (540, 1300), (500, 1080), (420, 820)]), ST, r=150, k=.9, **M,
           folds=[(ribbon([(750, 600), (750, 1280)], [18, 18]), 26, 7), (ribbon([(500, 860), (620, 960), (740, 930)], [4, 22, 6]), -24, 7), (ribbon([(1000, 860), (880, 960), (760, 930)], [4, 22, 6]), -24, 7), (ribbon([(520, 1060), (640, 1130), (740, 1110)], [4, 18, 6]), -20, 6), (ribbon([(980, 1060), (860, 1130), (760, 1110)], [4, 18, 6]), -20, 6)])
    # 炉心(灰の下の熾火)
    core = smooth([(750, 740, 'c'), (830, 820), (812, 920), (750, 1010, 'c'), (688, 920), (670, 820)])
    A.part(xf(core, mat(1.24, 1.2, -180, -172)), GD, r=22, **M)
    A.flat(core, '#0d0508'); A.flat(core, '#ff5a24', a=.6, blur=40, mode='glow', em=.6)
    A.flat(core, rad((750, 870), 130, ['#fff0d0', '#ffae4d', '#d9431c', '#3a0a12'], [0, .3, .65, 1]), em=1)
    for pts in ([(690, 800), (610, 740), (560, 760), (500, 700)], [(810, 800), (890, 740), (940, 760), (1000, 700)], [(700, 930), (620, 1000), (600, 1080), (540, 1140)], [(800, 930), (880, 1000), (900, 1080), (960, 1140)], [(750, 1010), (740, 1100), (762, 1180), (750, 1280)]):
        A.flat(ribbon(pts, [10, 7, 6, 1]), '#0d0508', a=.95); A.flat(ribbon(pts, [6, 4, 3, 1]), '#ff9a4a', em=1); A.flat(ribbon(pts, [26, 20, 14, 2]), '#ff5a24', a=.4, blur=10, mode='add', em=.5)
    # 肩
    def sh(mx):
        for i, d in enumerate((110, 56, 0)):
            A.part(mx(smooth([(930, 560 + d), (1060, 490 + d), (1220, 520 + d), (1320, 660 + d, 'c'), (1180, 650 + d), (1010, 700 + d, 'c')])), ST if i % 2 == 0 else DK, r=60, **M)
            A.part(mx(ribbon([(1014, 694 + d), (1180, 646 + d), (1312, 655 + d)], [13, 13, 13])), GD, r=6, **M, line=2)
        for c, w in (([(1120, 540), (1230, 440), (1250, 300)], 100), ([(1210, 560), (1330, 500), (1390, 390)], 80), ([(1030, 530), (1090, 440), (1080, 350)], 74)):
            A.part(mx(lock(c, w, root=1, belly=.1)), DK, r=34, **M)
    both(A, cx, sh)
    # 首元の毛皮(灰)
    rng = np.random.default_rng(3)
    for ring in range(3):
        n = 15 - ring * 2
        for i in rng.permutation(n):
            t = (i + rng.uniform(-.2, .2)) / (n - 1); x = 500 + 500 * t; y = 560 + 70 * np.sin(np.pi * t) - ring * 34
            L = rng.uniform(130, 190); o = (x - 750)
            A.part(lock([(x - o * .1, y - 70), (x + o * .10, y + L * .3), (x + o * .22, y + L)], 96, root=.35, belly=.4), ['#4c4760', '#3b374c', '#5d5772'][int(rng.integers(3))], r=30, line=2.4, sway=.25, rim=.5,
                   folds=[(ribbon([(x, y - 30), (x + o * .10, y + L * .4), (x + o * .19, y + L * .85)], [1, 9, 1]), -11, 3)])
    # 髑髏の顔
    A.part(smooth([(750, 230), (860, 250), (912, 350), (896, 460), (850, 510), (836, 600), (750, 650, 'c'), (664, 600), (650, 510), (604, 460), (588, 350), (640, 250)]), BN, r=100, k=.85,
           folds=[(ribbon([(626, 480), (680, 510), (676, 590)], [2, 20, 2]), -24, 6), (ribbon([(874, 480), (820, 510), (824, 590)], [2, 20, 2]), -24, 6), (ribbon([(700, 260), (690, 320), (712, 380)], [1, 7, 1]), -12, 2), (ribbon([(820, 270), (806, 330), (830, 372)], [1, 7, 1]), -12, 2)])
    def f(mx):
        O = mx(smooth([(772, 418), (822, 372), (882, 372, 'c'), (874, 432), (826, 466), (782, 456)]))
        A.flat(O, '#07040b'); A.flat(O, '#2a1a26', a=.9, stroke=7)
        eye_glow(A, mx(smooth([(796, 426), (836, 396), (866, 392, 'c'), (850, 426), (816, 442)])), '#ff7a3c', '#fff1d8', 16)
        A.part(mx(lock([(756, 420), (820, 350), (920, 336)], 44, root=.6, belly=.4)), BN, r=16, line=2.6)
    both(A, cx, f)
    A.flat(smooth([(750, 462, 'c'), (776, 520), (750, 508), (724, 520)]), '#07040b')
    A.flat(ribbon([(676, 562), (750, 574), (824, 562)], [3, 6, 3]), '#160c12')
    for i in range(9):
        x = 682 + i * 17
        A.flat(ribbon([(x, 540), (x + (x - 750) * -.02, 598)], [4, 4]), '#160c12', a=.95)
    # 冠
    A.part(smooth([(586, 330), (590, 250), (560, 120, 'c'), (640, 190), (670, 70, 'c'), (716, 170), (750, 20, 'c'), (784, 170), (830, 70, 'c'), (860, 190), (940, 120, 'c'), (910, 250), (914, 330), (750, 276)]), '#6d5a3a', r=34, spec=.9, gloss=9, metal=True)
    A.part(ribbon([(588, 322), (750, 270), (912, 322)], [18, 20, 18]), GD, r=8, **M, line=2)
    A.part(poly([(750, 170), (774, 220), (750, 266), (726, 220)]), '#e8481f', r=16, spec=1.2)
    A.flat(ellipse(750, 216, 18, 28), '#ffc08a', a=.8, blur=10, em=1)
    # 灰がこびりついた質感
    n = fbm(A.H, A.W, 70 * s, 5, seed=5)[..., None]
    g = ss(.60, .82, n) * .22
    A.rgb = A.rgb * (1 - g) + hexc('#8b879a')[:3] * g * A.rgb.mean(-1, keepdims=True) * 1.6
    A.falloff(980, 1500, .30, '#ff6a2c', up=.4)
    A.rimlight(color='#ff9d66', d=(6, -4), blur=1.6, gain=.9, inner=12)
    A.rimlight(color='#8f9dff', d=(-5, -3), blur=1.6, gain=.6, inner=10)
    A.grade(contrast=1.14)
    return A


ALL = dict(wolf=wolf, moth=moth, armor=armor, crystal=crystal, priest=priest, boss=boss)
if __name__ == '__main__':
    preview(ALL[sys.argv[1]](.5), SC + f'm_{sys.argv[1]}.png', bg='#1c1a30')
