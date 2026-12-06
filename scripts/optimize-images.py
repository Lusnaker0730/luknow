#!/usr/bin/env python3
"""
luknow image optimizer — 產生 WebP 版本(原檔保留不動)

用法:
  python3 scripts/optimize-images.py --list <jobs.json>   # build.js 呼叫:只處理網頁上真的有用到的圖
  python3 scripts/optimize-images.py <img> [<img> ...]     # 手動:為指定圖檔產生同尺寸 WebP

jobs.json 格式: [{"src": "img/illo/stent.jpg", "w": 168}, {"src": "video/x.jpg", "w": null}, ...]
  w = null  → <name>.webp(原尺寸)
  w = 數字  → <name>-<w>w.webp(等比縮到該寬度;原圖比較窄就用原寬)

規則:
  - 已存在且比原檔新 → 略過(增量)
  - WebP 沒有比原檔小 → 不產生(build.js 只會換成存在的 WebP)
  - 品質:照片/縮圖 75、PNG 圖表 85(文字較清楚)
輸出(stdout):JSON {原檔路徑: [寬, 高]},給 build.js 補 <img> 的 width/height。
"""
import json
import os
import sys

try:
    from PIL import Image
except ImportError:  # 沒有 Pillow 就整段跳過,build 仍可完成(只是不換 WebP)
    print(json.dumps({"_error": "Pillow not installed"}))
    sys.exit(0)

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))


def out_path(src, w):
    base, _ = os.path.splitext(src)
    return f"{base}.webp" if not w else f"{base}-{w}w.webp"


def convert(src, w):
    abs_src = os.path.join(ROOT, src)
    dst = out_path(src, w)
    abs_dst = os.path.join(ROOT, dst)
    if os.path.exists(abs_dst) and os.path.getmtime(abs_dst) >= os.path.getmtime(abs_src):
        return 'skip'
    im = Image.open(abs_src)
    im.load()
    is_png = src.lower().endswith('.png')
    if im.mode not in ('RGB', 'RGBA'):
        im = im.convert('RGBA' if 'A' in im.getbands() or im.mode == 'P' else 'RGB')
    if w and im.width > w:
        h = round(im.height * w / im.width)
        im = im.resize((w, h), Image.LANCZOS)
    q = 85 if is_png else 75
    tmp = abs_dst + '.tmp'
    im.save(tmp, 'WEBP', quality=q, method=6)
    # 同尺寸版本沒變小就不要
    if not w and os.path.getsize(tmp) >= os.path.getsize(abs_src):
        os.remove(tmp)
        if os.path.exists(abs_dst):
            os.remove(abs_dst)
        return 'bigger'
    os.replace(tmp, abs_dst)
    return 'made'


def main():
    args = sys.argv[1:]
    if args[:1] == ['--list']:
        with open(args[1], encoding='utf8') as fh:
            jobs = json.load(fh)
    else:
        jobs = [{"src": os.path.relpath(os.path.abspath(a), ROOT), "w": None} for a in args]
    dims, stats = {}, {'made': 0, 'skip': 0, 'bigger': 0, 'missing': 0}
    seen = set()
    for j in jobs:
        src, w = j['src'].replace('\\', '/'), j.get('w')
        if (src, w) in seen:
            continue
        seen.add((src, w))
        abs_src = os.path.join(ROOT, src)
        if not os.path.isfile(abs_src) or not src.lower().endswith(('.jpg', '.jpeg', '.png')):
            stats['missing'] += 1
            continue
        try:
            stats[convert(src, w)] += 1
            if src not in dims:
                with Image.open(abs_src) as im:
                    dims[src] = list(im.size)
        except Exception as e:  # 單張壞圖不擋 build
            sys.stderr.write(f"optimize-images: {src}: {e}\n")
    sys.stderr.write(f"optimize-images: made {stats['made']}, up-to-date {stats['skip']}, "
                     f"not-smaller {stats['bigger']}, missing {stats['missing']}\n")
    print(json.dumps(dims))


if __name__ == '__main__':
    main()
