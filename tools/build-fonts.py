#!/usr/bin/env python3
"""画面で使う文字だけを抜き出した軽い見出しフォントを assets/fonts/ に作る。

準備: pip install fonttools brotli
      npm pack @fontsource/kaisei-decol @fontsource/grenze-gotisch  (それぞれ展開しておく)
実行: python3 tools/build-fonts.py <kaisei-decolのfiles> <grenze-gotischのfiles>
文言を増やしたときに再実行する(足りない文字は端末の明朝体で表示されるため、忘れても文字化けはしない)。
"""
import glob, os, re, subprocess, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
kd, gg = sys.argv[1:3]
text = open(f'{root}/index.html', encoding='utf8').read()
for f in glob.glob(f'{root}/js/**/*.js', recursive=True): text += open(f, encoding='utf8').read()
chars = {c for c in text if ord(c) > 0x2000} | {chr(c) for c in range(0x20, 0x7f)} | {chr(c) for c in range(0x3041, 0x30ff)} | set('、。・ー「」『』（）％＋−×／：〜！？…―０１２３４５６７８９一二三四五六七八九十百千万')
os.makedirs(f'{root}/assets/fonts', exist_ok=True)
def sub(src, out, cs, feat='*'):
    dst = f'{root}/assets/fonts/{out}'
    subprocess.run(['pyftsubset', src, '--unicodes=' + ','.join(f'{ord(c):x}' for c in sorted(cs)), '--flavor=woff2', f'--layout-features={feat}', f'--output-file={dst}'], check=True)
    print(out, len(cs), '字', os.path.getsize(dst) // 1024, 'KB')
sub(f'{kd}/kaisei-decol-japanese-700-normal.woff2', 'decol.woff2', chars, 'kern,palt,vert')
sub(f'{gg}/grenze-gotisch-latin-600-normal.woff2', 'gotisch.woff2', {chr(c) for c in range(0x20, 0x7f)} | set('×−'))
