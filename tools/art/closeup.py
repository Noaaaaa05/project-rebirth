"""タイトルとカットイン用の顔アップ。目の開き具合を変えて描き出す。"""
import sys
from lib import *
import head as HD
from head import ribbon
import hero as HR
import os, tempfile
SC = os.environ.get('ART_PREVIEW', tempfile.gettempdir() + '/')

W, H = 1000, 1420


def big_collar(A):
    T = '#aab6d4'
    # 肩とコート
    A.part(smooth([(-80, 1460), (-60, 1220), (120, 1110), (330, 1070), (520, 1180, 'c'), (700, 1070), (900, 1110), (1080, 1230), (1080, 1460)]), HR.COAT, r=120, k=.8, spec=.12, gloss=8,
           folds=[HR.fold([(120, 1140), (260, 1260), (400, 1400)], 40, -40, 12), HR.fold([(900, 1140), (780, 1260), (660, 1400)], 40, -40, 12), HR.fold([(20, 1200), (80, 1300), (90, 1440)], 40, -34, 12)])
    A.part(smooth([(400, 1000), (520, 1090, 'c'), (640, 1000), (660, 1240), (520, 1330, 'c'), (380, 1240)]), '#c9cfe4', r=50, rim=.2)
    A.part(smooth([(452, 1140), (518, 1160), (590, 1140), (560, 1230), (600, 1430), (440, 1430), (480, 1230)]), '#26357a', r=40, spec=.3)
    A.part(smooth([(519, 1130, 'c'), (566, 1184, 'c'), (519, 1250, 'c'), (472, 1184, 'c')]), '#59b4ff', r=26, spec=1.2, metal=True, line=3)
    A.flat(ellipse(519, 1190, 26, 34), '#9fe0ff', a=.8, blur=16, em=.9)
    for P, pts in ((smooth([(500, 1330, 'c'), (300, 1260), (170, 1040), (190, 770, 'c'), (300, 860), (380, 1060)]), [(503, 1322), (378, 1062), (297, 862), (196, 776)]),
                   (smooth([(540, 1330, 'c'), (770, 1260), (890, 1040), (862, 770, 'c'), (744, 860), (668, 1060)]), [(541, 1322), (671, 1062), (747, 862), (857, 776)])):
        A.part(P, '#1c1e2e', r=70, k=.8, rim=.8, spec=.1, sh_blur=22, sh_off=(10, 20))
        c = bez(pts, 10)
        HR.trim(A, pts, 14, T)


def closeup(scale=.6, open_=1.0):
    A = Art(W, H, scale, line=3.0)
    hm = mat(.92, .92, 520, 640, rot=-2.0)
    A.m = hm
    HD.hair_back(A)
    A.m = mat()
    A.part(smooth([(360, 860), (366, 1040), (300, 1150), (520, 1290), (740, 1150), (690, 1040), (690, 860)]), HD.SKIN, r=90, k=.5, rim=.4)
    A.flat(smooth([(330, 830), (720, 830), (712, 1010), (540, 1130), (360, 990)]), HD.SKIN_DEEP, a=.85, blur=16, mode='mul')
    A.m = hm
    HD.head(A, open_, back=False)
    A.m = mat()
    big_collar(A)
    A.rimlight(d=(7, -4), blur=1.6, gain=.95, inner=18)
    A.rimlight(color='#8f7bff', d=(-5, 0), blur=1.6, gain=.5, inner=12)
    # 目元に視線を集める陰影
    yy, xx = np.mgrid[0:A.H, 0:A.W] / scale
    v = np.exp(-(((xx - 500) / 520) ** 2 + ((yy - 690) / 560) ** 2) ** 1.3)
    A.rgb *= (.30 + .78 * v)[..., None]
    A.grade(contrast=1.12)
    return A


if __name__ == '__main__':
    o = float(sys.argv[1]) if len(sys.argv) > 1 else 1
    preview(closeup(.6, o), SC + f'close{int(o*100)}.png', bg='#05060f')
