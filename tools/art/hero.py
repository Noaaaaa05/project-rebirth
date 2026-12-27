"""主人公の全身像(正面)。form=1..4 で衣装・武器・翼が進化する。"""
import sys
from lib import *
import head as HD
from head import ribbon
import os, tempfile
SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')

W, H = 1180, 1600
COAT = '#1a1a22'
LINING = '#2b2358'
VEST = '#232748'
PANTS = '#15161f'
LEATHER = '#2a2129'
SILVER = '#7d88a6'
GOLD = '#c39a52'
GLOVE = '#15161f'

FORMS = {
    1: dict(trim=SILVER, blade='#8f9dbd', glow='#59b4ff', pauldron=0, cape=False, runes=0.0, wings=0),
    2: dict(trim=SILVER, blade='#a9bbe0', glow='#59b4ff', pauldron=1, cape=True, runes=.8, wings=0),
    3: dict(trim=GOLD, blade='#c6d4f2', glow='#7cc8ff', pauldron=2, cape=True, runes=1.0, wings=1),
    4: dict(trim='#e2c27c', blade='#e6edff', glow='#a9dcff', pauldron=2, cape=True, runes=1.0, wings=2, lining='#2446a8'),
}


def grad_sway(y0, y1, v=1.0, pw=1.5):
    def f(A, box):
        yy = np.arange(box[1], box[3]) / A.s - A.org[1]
        t = np.clip((yy - y0) / (y1 - y0), 0, 1) ** pw * v
        return np.repeat(t[:, None], box[2] - box[0], 1).astype(np.float32)
    return f


def fold(pts, w=10, d=-12, b=4):
    ws = [1, w, w * .8, 1] if len(pts) > 2 else [1, w, 1]
    return (ribbon(pts, ws), d, b)


def trim(A, pts, w=5, col=SILVER, widths=None, sway=0.0):
    A.part(ribbon(pts, widths or [w, w]), col, r=w * .5, spec=.9, gloss=10, metal=True, shadow=.35, sh_off=(2, 3), sh_blur=2, line=1.2, rim=.8, sway=sway)


def coat_back(A, F):
    sw = grad_sway(660, 1420, 1.0)
    outer = smooth([(430, 560), (396, 800), (352, 1080), (306, 1306, 'c'), (380, 1344), (446, 1316), (490, 1396, 'c'), (574, 1352), (652, 1388), (730, 1420, 'c'),
                    (802, 1350), (886, 1356), (972, 1300, 'c'), (1036, 1300), (1120, 1216, 'c'), (1020, 1072), (880, 880), (740, 700), (668, 560)])
    A.part(outer, F.get('lining', LINING), r=46, k=.7, amb=.6, key=.6, rim=.4, sway=sw, folds=[
        fold([(470, 720), (440, 1000), (400, 1330)], 34, -30, 9), fold([(560, 760), (570, 1060), (560, 1360)], 40, -34, 10), fold([(600, 760), (640, 1060), (660, 1380)], 26, 22, 8),
        fold([(640, 760), (720, 1040), (790, 1370)], 40, -38, 9), fold([(670, 700), (830, 1000), (930, 1330)], 36, -34, 8), fold([(690, 700), (880, 960), (1060, 1280)], 30, -30, 8)])
    trim(A, [(306, 1300), (380, 1336), (444, 1310), (486, 1388)], 5, F['trim'], sway=sw)


def legs(A, F):
    # 奥(向かって右)の脚
    for side, pts, boot in (
        (1, [(596, 700), (628, 860), (648, 1040), (664, 1200)], [(652, 1050), (668, 1180), (686, 1330), (694, 1420)]),
        (-1, [(506, 700), (492, 870), (482, 1050), (476, 1200)], [(482, 1054), (474, 1190), (464, 1340), (460, 1430)])):
        A.part(ribbon(pts, [128, 122, 92, 84]), PANTS, r=44, k=.8, rim=.5, folds=[
            fold([(pts[0][0] - 40, 760), (pts[1][0], 800), (pts[1][0] + 44, 860)], 13, -13), fold([(pts[1][0] + 40, 900), (pts[1][0], 950), (pts[2][0] - 40, 980)], 12, -12),
            fold([(pts[2][0] - 40, 1000), (pts[2][0], 1030), (pts[2][0] + 40, 1020)], 10, -12)])
        # ブーツ
        kx = pts[2][0]
        A.part(ribbon(boot, [92, 100, 80, 74]), LEATHER, r=36, spec=.35, gloss=14, rim=.5, folds=[
            fold([(boot[2][0] - 40, 1350), (boot[2][0], 1372), (boot[2][0] + 40, 1352)], 10, -12), fold([(boot[2][0] - 36, 1310), (boot[2][0] + 4, 1330), (boot[2][0] + 40, 1306)], 9, -10)])
        fx, fy = boot[3]
        o = side
        foot = smooth([(fx - 38, fy - 44), (fx - 42 + o * 2, fy + 6), (fx - 40 + o * 14, fy + 58), (fx - 22 + o * 26, fy + 98), (fx + 6 + o * 30, fy + 108), (fx + 32 + o * 26, fy + 94), (fx + 44 + o * 14, fy + 54), (fx + 42 + o * 2, fy + 4), (fx + 38, fy - 44)])
        A.part(xf(foot, mat(1, 1, 3, 9)), '#08080e', r=8, rim=.4)
        A.part(foot, LEATHER, r=30, k=1.1, spec=.45, gloss=12, rim=.5, folds=[fold([(fx - 40, fy - 6), (fx + 2, fy + 12), (fx + 42, fy - 8)], 9, -11), fold([(fx - 38, fy + 18), (fx + 4 + o * 6, fy + 34), (fx + 42, fy + 16)], 8, -8)])
        A.part(smooth([(fx - 30 + o * 18, fy + 60), (fx + 4 + o * 20, fy + 46, 'c'), (fx + 38 + o * 16, fy + 58), (fx + 30 + o * 26, fy + 92), (fx + 6 + o * 30, fy + 106), (fx - 20 + o * 26, fy + 94)]), '#3c4259', r=20, spec=.8, gloss=11, metal=True, rim=.6)
        # 膝当て・ベルト
        A.part(smooth([(kx - 46, 1032), (kx, 1006, 'c'), (kx + 50, 1032), (kx + 44, 1090), (kx + 4, 1134, 'c'), (kx - 40, 1090)]), '#30364c', r=24, spec=.7, gloss=12, metal=True, rim=.6)
        A.flat(ribbon([(kx, 1022), (kx + 2, 1120)], [3, 3]), F['trim'], a=.9)
        for yy in (1180, 1262):
            bx = np.interp(yy, [1050, 1420], [boot[0][0], boot[3][0]])
            A.part(ribbon([(bx - 50, yy - 4), (bx, yy + 8), (bx + 50, yy - 4)], [17, 17, 17]), '#16131d', r=7, spec=.3)
            A.part(smooth([(bx - 12 + o * 14, yy - 6, 'c'), (bx + 12 + o * 14, yy - 6, 'c'), (bx + 12 + o * 14, yy + 18, 'c'), (bx - 12 + o * 14, yy + 18, 'c')]), F['trim'], r=5, spec=.9, metal=True, line=1.2)


def torso(A, F):
    body = smooth([(452, 372), (440, 470), (462, 600), (452, 720), (552, 748), (650, 720), (636, 600), (664, 470), (648, 372), (550, 350)])
    A.part(body, VEST, r=70, k=.75, rim=.3, folds=[fold([(500, 560), (540, 590), (600, 566)], 12, -10), fold([(490, 640), (550, 668), (620, 640)], 12, -10),
                                                   (ribbon([(552, 400), (552, 720)], [5, 5]), -10, 2)])
    # 胸筋の面・ボタン・飾り紐
    A.flat(smooth([(474, 440), (546, 430), (540, 510), (490, 520)]), '#5a68a8', a=.26, blur=14, mode='add')
    for y in (452, 500, 548, 596):
        for x in (530, 578):
            A.part(ellipse(x, y, 6.5, 6.5), F['trim'], r=5, spec=1, gloss=8, metal=True, line=1.4, sh_off=(2, 3), sh_blur=2)
        A.part(ribbon([(530, y), (554, y + 5), (578, y)], [3, 4, 3]), F['trim'], r=2, spec=.6, line=1, sh_blur=2, sh_off=(1, 2))
    # 襟元
    A.part(smooth([(506, 316), (548, 352, 'c'), (594, 316), (604, 380), (552, 424, 'c'), (498, 380)]), '#dfe4f2', r=18, rim=.2)
    A.part(smooth([(528, 356), (549, 366), (572, 356), (564, 386), (572, 432), (550, 456, 'c'), (530, 432), (538, 386)]), '#30407f', r=12, spec=.3)
    A.part(smooth([(549, 362, 'c'), (562, 378, 'c'), (549, 396, 'c'), (536, 378, 'c')]), '#59b4ff', r=8, spec=1.2, metal=True, line=1.6)
    A.flat(ellipse(549, 379, 8, 10), '#9fe0ff', a=.8, blur=5, em=.9)


def neck(A):
    A.part(smooth([(512, 270), (508, 330), (498, 356), (550, 388), (604, 356), (590, 330), (586, 270)]), HD.SKIN, r=30, k=.6, rim=.4)
    A.flat(smooth([(500, 262), (600, 262), (600, 318), (556, 330), (506, 306)]), HD.SKIN_DEEP, a=.8, blur=5, mode='mul')


def coat_front(A, F):
    T = F['trim']
    sw = grad_sway(700, 1420, .95)
    # 裾(左右)。風は向かって左から右へ
    Ltail = smooth([(446, 610), (426, 760), (400, 960), (372, 1130), (330, 1290, 'c'), (388, 1326), (440, 1290), (484, 1330, 'c'), (492, 1140), (506, 920), (518, 740), (512, 640)])
    Rtail = smooth([(596, 640), (600, 740), (632, 900), (684, 1080), (752, 1300, 'c'), (826, 1246), (902, 1276), (962, 1210, 'c'), (1020, 1216), (1090, 1140, 'c'), (980, 1010), (850, 870), (730, 730), (652, 610)])
    A.part(Ltail, COAT, r=40, k=.9, sway=sw, rim=.45, spec=.12, gloss=8, folds=[fold([(470, 660), (450, 900), (400, 1290)], 26, -28, 7), fold([(500, 700), (482, 960), (452, 1290)], 20, -22, 6), fold([(446, 760), (416, 960), (360, 1230)], 16, -16, 5), fold([(486, 740), (464, 960), (424, 1260)], 14, 14, 5)])
    trim(A, [(515, 700), (506, 900), (490, 1140), (481, 1326)], 5, T, sway=sw)
    trim(A, [(480, 1322), (440, 1282), (388, 1317), (335, 1284)], 5, T, sway=sw)
    A.part(Rtail, COAT, r=44, k=.9, sway=sw, rim=.5, spec=.12, gloss=8, folds=[fold([(640, 660), (740, 900), (850, 1250)], 30, -32, 7), fold([(620, 700), (690, 960), (780, 1260)], 24, -26, 6), fold([(660, 690), (820, 920), (950, 1210)], 28, -30, 6),
        fold([(630, 690), (720, 940), (815, 1240)], 16, 18, 5), fold([(680, 690), (860, 900), (1040, 1150)], 26, -26, 6), fold([(660, 700), (790, 920), (900, 1230)], 14, 16, 5)])
    trim(A, [(601, 740), (634, 900), (686, 1080), (753, 1294)], 5, T, sway=sw)
    trim(A, [(753, 1290), (826, 1237), (902, 1267), (961, 1202)], 5, T, sway=sw)
    trim(A, [(961, 1203), (1018, 1207), (1084, 1138)], 5, T, sway=sw)
    # 裾の紋様(発光)
    if F['runes']:
        for pts in ([(780, 1240), (740, 1130), (690, 1000)], [(836, 1212), (800, 1130), (750, 1030)], [(920, 1210), (880, 1120), (820, 1020)], [(396, 1270), (420, 1160), (446, 1040)]):
            A.flat(ribbon(pts, [1, 4, 1]), F['glow'], a=.9 * F['runes'], em=1.0)
            A.flat(ribbon(pts, [1, 14, 1]), F['glow'], a=.35 * F['runes'], blur=7, mode='add', em=.4)
    # 前身頃
    Lp = smooth([(470, 342), (408, 372), (396, 470), (436, 600), (440, 690, 'c'), (512, 712, 'c'), (508, 600), (506, 500), (520, 420), (500, 352)])
    Rp = smooth([(626, 342), (694, 372), (706, 470), (660, 600), (658, 690, 'c'), (594, 712, 'c'), (596, 600), (600, 500), (580, 420), (598, 352)])
    A.part(Lp, COAT, r=48, k=.8, folds=[fold([(420, 440), (456, 500), (500, 520)], 14, -12), fold([(440, 560), (470, 610), (506, 620)], 13, -12), fold([(412, 420), (450, 470), (490, 470)], 10, -8)])
    A.part(Rp, COAT, r=48, k=.8, folds=[fold([(690, 440), (650, 500), (606, 520)], 14, -12), fold([(660, 560), (630, 610), (600, 620)], 13, -12)])
    # 返し襟(ラペル)
    Ll = smooth([(486, 340, 'c'), (440, 410), (428, 470, 'c'), (462, 474), (452, 500, 'c'), (512, 600, 'c'), (518, 480), (524, 400)])
    Rl = smooth([(612, 340, 'c'), (660, 410), (672, 470, 'c'), (640, 474), (650, 500, 'c'), (592, 600, 'c'), (584, 480), (576, 400)])
    for P, pts in ((Ll, [(482, 346), (438, 410), (430, 468), (462, 474), (454, 500), (511, 597)]), (Rl, [(616, 346), (662, 410), (670, 468), (640, 474), (648, 500), (593, 597)])):
        A.part(P, '#23273d', r=16, k=.7, sh_blur=7)
        for i in range(len(pts) - 1):
            trim(A, [pts[i], ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2), pts[i + 1]], 4.5, T)
    # 斜めのベルトと腰帯
    A.part(ribbon([(420, 430), (520, 560), (640, 664)], [20, 20, 20]), LEATHER, r=9, spec=.4)
    A.part(ribbon([(438, 648), (550, 676), (662, 648)], [40, 42, 40]), LEATHER, r=16, spec=.4)
    trim(A, [(438, 632), (550, 659), (662, 632)], 3.5, T); trim(A, [(438, 665), (550, 694), (662, 665)], 3.5, T)
    A.part(smooth([(524, 652, 'c'), (578, 652, 'c'), (588, 678), (551, 712, 'c'), (514, 678)]), T, r=11, spec=1.0, metal=True)
    A.part(smooth([(551, 660, 'c'), (567, 678, 'c'), (551, 700, 'c'), (535, 678, 'c')]), '#2f86ff', r=8, spec=1.2, line=1.5)
    A.flat(ellipse(551, 679, 11, 12), '#8fdcff', a=.7, blur=6, em=1.0)
    # 垂れベルト
    A.part(ribbon([(612, 684), (640, 760), (664, 850)], [16, 17, 14]), LEATHER, r=8, spec=.4, sway=.15)
    A.part(ribbon([(490, 690), (470, 770), (462, 840)], [14, 15, 12]), LEATHER, r=7, spec=.4, sway=.15)


def collar(A, F):
    T = F['trim']
    for P, pts in ((smooth([(520, 372, 'c'), (452, 356), (436, 300), (452, 236, 'c'), (486, 262), (508, 312)]), [(521, 368), (507, 312), (485, 262), (454, 238)]),
                   (smooth([(578, 372, 'c'), (648, 356), (668, 300), (652, 236, 'c'), (614, 262), (590, 312)]), [(577, 368), (591, 312), (615, 262), (650, 238)])):
        A.part(P, '#1f2236', r=20, k=.8, rim=.9)
        trim(A, pts, 5, T)


def sleeve(A, F, outline, folds):
    A.part(smooth(outline), COAT, r=42, k=.95, rim=.5, spec=.12, gloss=8, folds=[fold(p, w, d, 4) for p, w, d in folds])


def arm_sword(A, F):
    """剣を持つ右腕(向かって左)。"""
    T = F['trim']
    sleeve(A, F, [(486, 350), (424, 352), (372, 382), (346, 440), (334, 530), (308, 640), (284, 726), (380, 748), (404, 650), (430, 560), (462, 480), (486, 420)], [
        ([(338, 520), (372, 556), (426, 560)], 16, -18), ([(328, 560), (366, 600), (416, 596)], 15, -16), ([(318, 604), (356, 640), (404, 636)], 14, -16), ([(306, 650), (346, 676), (394, 670)], 13, -14),
        ([(300, 690), (340, 712), (386, 704)], 12, -12), ([(352, 440), (398, 470), (452, 470)], 13, -11), ([(380, 384), (404, 440), (398, 520)], 12, 10)])
    sword(A, F)
    # 手(柄を握る)
    A.part(smooth([(300, 752), (346, 746), (360, 790), (346, 842), (318, 852), (292, 828), (290, 786)]), GLOVE, r=20, spec=.3)
    for i in range(4):
        y = 780 + i * 17
        A.part(ribbon([(292 + i * 2, y), (316 + i, y + 5), (342, y - 1)], [15, 17, 14]), '#1d1f2b', r=8, spec=.35, line=1.6, sh_blur=2, sh_off=(1, 3))
    # 袖口
    A.part(smooth([(286, 700), (330, 712), (380, 706), (386, 762), (334, 776), (278, 760)]), '#23273d', r=18, k=.9)
    trim(A, [(279, 756), (334, 771), (386, 758)], 6, T); trim(A, [(287, 704), (330, 715), (380, 709)], 4, T)
    A.part(ellipse(334, 738, 9, 9), T, r=7, spec=1, metal=True, line=1.5)


def arm_light(A, F):
    """灯を掲げる左腕(向かって右)。"""
    T = F['trim']
    sleeve(A, F, [(612, 350), (676, 352), (728, 382), (762, 452), (794, 530), (828, 566), (868, 552), (886, 636), (850, 676), (786, 690), (738, 640), (690, 556), (646, 480), (612, 420)], [
        ([(780, 530), (770, 590), (736, 636)], 17, -18), ([(800, 556), (796, 620), (770, 684)], 16, -18), ([(826, 566), (828, 620), (806, 686)], 14, -14), ([(752, 480), (730, 540), (690, 556)], 14, -14),
        ([(748, 440), (710, 474), (654, 480)], 13, -11), ([(716, 386), (700, 440), (716, 520)], 12, 10)])
    # 手: 上向きの掌
    for ctrl, w in (([(944, 588), (986, 584), (1006, 560), (1010, 534)], 21), ([(944, 598), (990, 600), (1018, 574), (1024, 546)], 21)):
        A.part(lock(ctrl, w, root=.95, belly=.45, tip=.6), '#1a1c27', r=9, spec=.35, line=1.8, sh_blur=2, sh_off=(1, 3))
    A.part(smooth([(864, 570), (896, 566), (940, 572), (966, 588), (950, 614), (906, 626), (866, 616)]), GLOVE, r=18, spec=.3)
    for ctrl, w in (([(930, 606), (984, 616), (1016, 596), (1030, 568)], 21), ([(916, 616), (968, 632), (1002, 618), (1018, 594)], 20), ([(886, 584), (902, 566), (902, 546), (914, 524)], 22)):
        A.part(lock(ctrl, w, root=.9, belly=.45, tip=.6), '#1d1f2b', r=9, spec=.35, line=1.8, sh_blur=2, sh_off=(1, 3))
    # 袖口
    A.part(smooth([(822, 560), (866, 540), (888, 572), (894, 616), (880, 654), (834, 672), (816, 620)]), '#23273d', r=20, k=.9)
    trim(A, [(866, 543), (888, 576), (892, 616), (878, 652)], 5, T); trim(A, [(824, 562), (818, 616), (836, 670)], 4, T)


def sword(A, F):
    m = A.m
    A.m = skia.Matrix.Concat(m, mat(1, 1, 322, 806, rot=9.5))
    g, B, T = F['glow'], F['blade'], F['trim']
    tier = 1 + F['pauldron']
    L = 600 + 30 * tier
    bw = 21 + 3 * tier
    # 刀身
    outline = smooth([(-bw * .72, 74, 'c'), (-bw, 120), (-bw * .92, L * .55), (-bw * .8, L * .84), (0, L + 40, 'c'), (bw * .8, L * .84), (bw * .92, L * .55), (bw, 120), (bw * .72, 74, 'c')])
    A.flat(outline, g, a=.35, blur=16, mode='glow', em=.0)
    half = clip_to(outline, poly([(-60, 0), (0, 0), (0, L + 60), (-60, L + 60)]))
    A.part(outline, B, r=bw * .8, k=.55, spec=.5, gloss=6, metal=True, rim=.4, line=2.4)
    A.flat(half, '#0c1330', a=.42)
    A.flat(ribbon([(-bw * .86, 130), (-bw * .80, L * .6), (-2, L + 30)], [2.5, 2.5, 1]), '#ffffff', a=.85)
    A.flat(ribbon([(bw * .90, 130), (bw * .84, L * .6), (2, L + 30)], [3.5, 3.5, 1]), g, a=.9, em=.7)
    # 樋(ふくろ)と刻印
    A.flat(ribbon([(0, 92), (0, L * .72)], [7, 1.5]), '#0a1030', a=.9)
    A.flat(ribbon([(0, 100), (0, L * .70)], [3.5 + F['runes'] * 2, 1]), g, a=.95, em=1.0)
    A.flat(ribbon([(0, 100), (0, L * .70)], [16, 3]), g, a=.35 + .2 * F['runes'], blur=7, mode='add', em=.4)
    if F['runes']:
        for i in range(6):
            y = 150 + i * 56
            A.flat(poly([(-7, y), (0, y - 9), (7, y), (0, y + 9)]), g, a=.95, em=1.0)
    # 柄・鍔
    A.part(ribbon([(0, -74), (0, 62)], [17, 19]), '#1a1622', r=8, spec=.3)
    for y in range(-64, 56, 13):
        A.flat(ribbon([(-9, y + 7), (9, y)], [3, 3]), '#4c5678', a=.9)
    A.part(smooth([(0, -104, 'c'), (13, -84), (0, -68, 'c'), (-13, -84)]), T, r=9, spec=1, metal=True)
    gw = 52 + 14 * tier
    for s in (-1, 1):
        A.part(smooth([(0, 52, 'c'), (s * gw * .5, 58), (s * gw, 40 - tier * 6, 'c'), (s * gw * .82, 78), (s * gw * .34, 88), (0, 104, 'c')]), T, r=11, spec=1, gloss=9, metal=True, rim=.6)
    A.part(smooth([(0, 58, 'c'), (12, 74, 'c'), (0, 94, 'c'), (-12, 74, 'c')]), '#2f86ff', r=7, spec=1.2, line=1.6)
    A.flat(ellipse(0, 76, 8, 11), '#a8e6ff', a=.8, blur=5, em=1.0)
    A.m = m


def pauldron(A, F, side):
    T = F['trim']
    mx = lambda P: P if side < 0 else mirror(P, 550)
    n = F['pauldron']
    for i, (dy, k) in enumerate([(56, .82), (28, .92), (0, 1.0)][-(n + 1):]):
        P = smooth([(452, 352 + dy), (400, 348 + dy), (350 - 6 * k, 392 + dy), (336 - 8 * k, 452 + dy, 'c'), (380, 448 + dy), (440, 452 + dy, 'c'), (462, 400 + dy)])
        A.part(mx(P), '#2e3449', r=26, spec=.75, gloss=10, metal=True, k=.9, rim=.6)
        e = [(330, 450 + dy), (380, 446 + dy), (440, 450 + dy)]
        trim(A, [(p[0] if side < 0 else 1100 - p[0], p[1]) for p in e], 6, T)
    if n >= 2:   # 肩から反り上がる刃
        for pts, w in (([(420, 372), (360, 330), (322, 296), (268, 292)], 46), ([(400, 398), (346, 372), (310, 352), (262, 356)], 34)):
            A.part(mx(lock(pts, w, root=1.0, belly=.2)), '#3b425c', r=13, spec=1, metal=True, rim=.7)
            c = bez([(q[0], q[1] - 6) for q in pts], 12)
            trim(A, [(q[0] if side < 0 else 1100 - q[0], q[1]) for q in c[2:11:4]], 4, T, widths=[2, 5, 2])
    A.part(mx(ellipse(404, 398, 11, 11)), '#2f86ff', r=9, spec=1.2)
    A.flat(mx(ellipse(404, 398, 9, 9)), '#a8e6ff', a=.8, blur=5, em=1.0)


def cape(A, F):
    sw = grad_sway(380, 1300, 1.0, 1.3)
    P = smooth([(560, 360), (700, 372), (820, 520), (930, 760), (1050, 1010), (1120, 1150, 'c'), (1030, 1120), (1010, 1200, 'c'), (930, 1130), (880, 1220, 'c'), (800, 1060), (720, 800), (640, 560)])
    A.part(P, F.get('lining', '#1d1a4a'), r=50, k=.8, sway=sw, amb=.8, folds=[fold([(700, 420), (830, 720), (1010, 1100)], 34, -34, 9), fold([(680, 460), (780, 800), (900, 1150)], 32, -32, 9), fold([(730, 420), (900, 700), (1070, 1080)], 26, -24, 8)])
    trim(A, [(700, 374), (822, 522), (932, 762), (1052, 1012), (1116, 1144)], 5, F['trim'], sway=sw)
    # 首元の布
    A.part(smooth([(440, 350), (500, 380), (560, 396), (640, 376), (700, 344), (690, 402), (610, 436), (540, 440), (470, 412)]), F.get('lining', '#262263'), r=22, folds=[fold([(450, 372), (540, 412), (660, 380)], 14, -14)])


def wings(A, F):
    """光の翼。翼骨の弧に沿って風切羽・雨覆を並べる。"""
    big = F['wings'] == 2
    k = .92 if big else .80
    for s in (-1, 1):
        bone = bez([(0, 0), (60 * k, -200 * k), (190 * k, -330 * k), (340 * k, -270 * k)], 60)
        base = np.array([552, 470])
        def feather(t, ang, L, w, tone, z=.9):
            o = bone[int(t * 59)]
            r = np.radians(ang)
            d = np.array([np.cos(r), np.sin(r)])
            b = np.array([0, 1.0])
            c = [o, o + d * L * .38, o + d * L * .75 + b * L * .10, o + d * L + b * L * .26]
            c = [(base[0] + s * q[0], base[1] + q[1]) for q in c]
            P = lock(c, w, root=.35, belly=.62, power=.62)
            A.flat(P, F['glow'], a=.16, blur=12, mode='glow')
            A.part(P, tone, r=w * .5, k=.6, spec=.25, amb=1.0, rim=.6, line=1.3, line_col='#1c2f66', sway=.25 + .5 * t, alpha=z, shadow=.45, sh_off=(3, 6), sh_blur=5)
            A.flat(ribbon(bez(c, 12)[1:11:3], [2, 2.6, 1]), '#eaf6ff', a=.75, em=.55)
        n = 10 if big else 8
        for i in range(n):          # 初列・次列風切
            t = i / (n - 1)
            feather(.98 - .84 * t, 24 + 62 * t ** .85, (440 - 130 * t) * k, 54, '#6f97de')
        for i in range(n - 1):      # 大雨覆
            t = i / (n - 2)
            feather(.97 - .80 * t, 34 + 52 * t, (235 - 60 * t) * k, 46, '#93b9f2')
        for i in range(n - 1):      # 小雨覆
            t = i / (n - 2)
            feather(.95 - .86 * t, 36 + 50 * t, (125 - 26 * t) * k, 36, '#c4dcff')
        bn = [(base[0] + s * q[0], base[1] + q[1]) for q in bone[::12]]
        A.part(ribbon(bn, [16, 26, 24, 18, 6]), '#dbe9ff', r=11, spec=.5, line=1.4, line_col='#1c2f66', sway=.3)


def halo(A, F):
    for r, w, a in ((150, 2.5, .9), (164, 1.2, .7), (128, 1.2, .5)):
        A.flat(ellipse(556, 206, r, r), F['glow'], a=a, stroke=w, mode='glow', em=.8)
    A.flat(ellipse(556, 206, 152, 152), F['glow'], a=.35, stroke=12, blur=9, mode='glow', em=.5)
    for i in range(12):
        t = np.radians(i * 30 - 90)
        c, d = np.cos(t), np.sin(t)
        L = 40 if i % 3 == 0 else 20
        A.flat(lock([(556 + c * 164, 206 + d * 164), (556 + c * (164 + L * .5), 206 + d * (164 + L * .5)), (556 + c * (164 + L), 206 + d * (164 + L))], 9, root=1), F['glow'], a=.9, em=.8)


def hero(scale=.6, form=1, open_=1.0, layer=None):
    A = Art(W, H, scale, line=2.0)
    F = FORMS[form]
    if F['wings']:
        wings(A, F)
    if F['wings'] == 2:
        halo(A, F)
    if F['cape']:
        cape(A, F)
    hm = mat(.180, .180, 549, 216, rot=-1.5)
    A.m = hm
    HD.hair_back(A)
    A.m = mat()
    coat_back(A, F)
    legs(A, F)
    neck(A)
    torso(A, F)
    coat_front(A, F)
    arm_light(A, F)
    arm_sword(A, F)
    if F['pauldron']:
        pauldron(A, F, -1)
        pauldron(A, F, 1)
    collar(A, F)
    A.m = hm
    HD.head(A, open_, back=False)
    A.m = mat()
    A.falloff(640, 1500, .66, '#2f7dff', up=.5)
    A.rimlight(d=(3.2, -1.8), blur=.8, gain=.95, inner=7)
    A.rimlight(color='#8f7bff', d=(-2.4, 0), blur=.9, gain=.4, inner=5)
    A.grade(contrast=1.12)
    return A


if __name__ == '__main__':
    f = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    s = float(sys.argv[2]) if len(sys.argv) > 2 else .6
    preview(hero(s, f), SC + f'hero{f}.png')
