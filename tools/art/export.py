"""全素材を assets/ へ書き出す。 使い方: python3 export.py [名前...] (省略時は全部を並列実行)"""
import os
import sys
import subprocess
from concurrent.futures import ThreadPoolExecutor
from lib import export
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets')


def front(form):
    import hero
    print('hero', form, export(hero.hero(.8, form), f'{OUT}/hero/front{form}', q=86))
    # まばたき用: 目を閉じた顔だけを切り抜く
    A = hero.hero(.8, form, open_=0.0)
    export(A, f'{OUT}/hero/front{form}_blink', q=86, box=(480, 190, 620, 270), maps=False)


def back(form):
    import back as b
    print('back', form, export(b.back(.76, form), f'{OUT}/hero/back{form}', q=84))


EYE = (170, 560, 830, 860)


def face():
    import closeup as c
    A = c.closeup(.9, 0.0)
    print('face', export(A, f'{OUT}/hero/face', q=86))
    for i, o in enumerate((.3, .62, 1.0)):
        export(c.closeup(.9, o), f'{OUT}/hero/eyes{i + 1}', q=88, box=EYE, maps=False)
    # 必殺技カットイン(帯)
    export(c.closeup(.9, 1.12), f'{OUT}/hero/cutin', q=86, box=(0, 470, 1000, 900), maps=False)


def enemy(n):
    import bestiary as b
    s = dict(boss=.68, priest=.66, armor=.66).get(n, .68)
    print(n, export(b.ALL[n](s), f'{OUT}/enemy/{n}', q=84))


def run(name):
    k, _, a = name.partition(':')
    if k == 'bg':
        subprocess.check_call([sys.executable, 'places.py', a, '--final'])
    elif k == 'misc':
        subprocess.check_call([sys.executable, 'misc.py', a])
    else:
        dict(front=lambda: front(int(a)), back=lambda: back(int(a)), face=face, enemy=lambda: enemy(a))[k]()


JOBS = ['front:1', 'front:2', 'front:3', 'front:4', 'back:1', 'back:2', 'back:3', 'back:4', 'face',
        'enemy:wolf', 'enemy:moth', 'enemy:armor', 'enemy:crystal', 'enemy:priest', 'enemy:boss',
        'bg:home', 'bg:forest', 'bg:throne', 'bg:camp', 'misc:logo', 'misc:items', 'misc:fx', 'misc:icon', 'misc:chest']

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    if len(sys.argv) == 2:
        run(sys.argv[1])
    else:
        with ThreadPoolExecutor(4) as ex:
            list(ex.map(lambda n: subprocess.check_call([sys.executable, 'export.py', n]), sys.argv[1:] or JOBS))
