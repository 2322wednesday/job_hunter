#!/usr/bin/env python3
"""Hamchiz's sprites (src/pet/sprites.json) as PNG sheets, for drawing and reviewing.

The app draws the same data as SVG (src/pet/PixelPet.tsx); putting the picture together here mirrors
composeKeys() and heldKeys() in src/pet/sprites.ts. Drawing rules: src/pet/STYLE.md.

  python3 scripts/render-pet.py out.png                 everything: cheese, stages x cheeks, faces, eating
  python3 scripts/render-pet.py out.png --real          48, 64, 96 and 128 CSS px as a phone shows them (3x), light and dark
  python3 scripts/render-pet.py out.png --stage 2       one stage, large, with a pixel grid
  python3 scripts/render-pet.py out.png --food          the snacks: tray size and paw size
  options: --scale 8   --bg light|dark   --json other.json

Needs Pillow; labels use Noto Sans CJK when it is there.
"""
from __future__ import annotations

import argparse
import json
import os

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
SIZE = 32
STAGE_KO = {0: '치즈 속', 1: '아기', 2: '어린이', 3: '청소년'}
FACE_KO = {'normal': '기본', 'blink': '깜빡', 'happy': '기쁨', 'oh': '앗', 'sleepy': '졸림', 'chew': '냠냠'}
BG = {'light': ('#fffbf3', '#ffffff', '#2a211a', '#ebe1cf'), 'dark': ('#17120d', '#282019', '#f7efe4', '#3a3027')}
BITES = ['112222211', '444444444']


def rgba(value: str, alpha: float = 1.0) -> tuple[int, int, int, int]:
    v = value.lstrip('#')
    return int(v[0:2], 16), int(v[2:4], 16), int(v[4:6], 16), round(255 * alpha)


# ---------------------------------------------------------------- putting it together (= sprites.ts)
def compose(d: dict, stage: int, face: str = 'normal', cheeks: int = 0, bites: int = 0, holding: bool = False) -> list[list[str]]:
    if stage == 0:
        return [list(r) for r in d['cheese']['frames'][bites]]
    s = d['stages'][str(stage)]
    grid = [list(r) for r in s['body']]
    if cheeks:
        c = s['cheeks'][cheeks - 1]
        for i, r in enumerate(c['rows']):
            grid[c['y'] + i] = list(r)
    patches = (s['faces'][face] if face != 'normal' else []) + (s['letGo'] if holding else [])
    for x, y, k in patches:
        grid[y][x] = k
    return grid


def bitten(rows: list[str], eaten: int) -> list[str]:
    if eaten <= 0:
        return rows
    if eaten >= 3:
        return ['.' * len(r) for r in rows]
    cut = [int(c) for c in BITES[eaten - 1]]
    return [''.join('.' if y < cut[x] else 'K' if y == cut[x] and k != '.' else k for x, k in enumerate(r)) for y, r in enumerate(rows)]


def held(d: dict, stage: int, food: str, eaten: int) -> list[list[str]]:
    grid = [['.'] * SIZE for _ in range(SIZE)]
    hx, hy = d['stages'][str(stage)]['hold']
    for y, r in enumerate(bitten(d['food'][food]['mini'], eaten)):
        for x, k in enumerate(r):
            if k != '.':
                grid[hy + y][hx + x] = k
    for x, y, k in d['grip']:
        grid[hy + y][hx + x] = k
    return grid


def picture(d: dict, *layers, shadow=None) -> Image.Image:
    h, w = len(layers[0]), len(layers[0][0])
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    px = img.load()
    for x0, x1, y in shadow or []:
        for x in range(x0, x1 + 1):
            px[x, y] = rgba(d['shadow']['color'], d['shadow']['opacity'])
    for keys in layers:
        for y, row in enumerate(keys):
            for x, k in enumerate(row):
                if k != '.':
                    px[x, y] = rgba(d['palette'][k])
    return img


def pet(d: dict, stage: int, food: str | None = None, eaten: int = 0, **look) -> Image.Image:
    shadow = d['cheese']['shadow'] if stage == 0 else d['stages'][str(stage)]['shadow']
    layers = [compose(d, stage, holding=bool(food), **look)]
    if food:
        layers.append(held(d, stage, food, eaten))
    return picture(d, *layers, shadow=shadow)


# ---------------------------------------------------------------- sheets
def font(size: int):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def cell(img: Image.Image, scale: int, label: str, theme, grid: bool = False) -> Image.Image:
    _, card, ink, line = theme
    w, h = img.width * scale, img.height * scale
    out = Image.new('RGBA', (w + 8, h + 30), card)
    if grid:
        dr = ImageDraw.Draw(out)
        for i in range(img.width + 1):
            dr.line([(4 + i * scale, 4), (4 + i * scale, 4 + h)], fill=ink if i in (15, 16) else line)
        for i in range(img.height + 1):
            dr.line([(4, 4 + i * scale), (4 + w, 4 + i * scale)], fill=line)
    out.alpha_composite(img.resize((w, h), Image.NEAREST), (4, 4))
    ImageDraw.Draw(out).text((6, h + 6), label, font=font(15), fill=ink)
    return out


def sheet(rows: list[list[Image.Image]], page: str) -> Image.Image:
    gap = 8
    width = max(sum(c.width + gap for c in r) for r in rows) + gap
    height = sum(max(c.height for c in r) + gap for r in rows) + gap
    out = Image.new('RGBA', (width, height), page)
    y = gap
    for r in rows:
        x = gap
        for c in r:
            out.alpha_composite(c, (x, y))
            x += c.width + gap
        y += max(c.height for c in r) + gap
    return out


def everything(d: dict, scale: int, theme) -> Image.Image:
    rows = [[cell(pet(d, 0, bites=b), scale, f'{STAGE_KO[0]} {b}', theme) for b in range(4)]]
    for s in (1, 2, 3):
        rows.append([cell(pet(d, s, cheeks=c), scale, f'{STAGE_KO[s]} 볼 {c}', theme) for c in range(4)]
                    + [cell(pet(d, s, face=f, cheeks={'happy': 3, 'sleepy': 0}.get(f, 1)), scale, FACE_KO[f], theme) for f in list(FACE_KO)[1:]])
    foods = list(d['food'])
    rows.append([cell(pet(d, 1 + i % 3, food=f, eaten=i % 3, face='chew' if i % 3 else 'happy', cheeks=i % 4), scale, f, theme) for i, f in enumerate(foods)])
    return sheet(rows, theme[0])


def one(d: dict, stage: int, scale: int, theme) -> Image.Image:
    if stage == 0:
        return sheet([[cell(pet(d, 0, bites=b), scale, str(b), theme, True) for b in range(4)]], theme[0])
    return sheet([[cell(pet(d, stage, cheeks=c), scale, f'볼 {c}', theme, True) for c in range(4)],
                  [cell(pet(d, stage, face=f), scale, FACE_KO[f], theme, True) for f in ('happy', 'oh', 'sleepy', 'chew')],
                  [cell(pet(d, stage, food='berry', eaten=e, face='chew'), scale, f'냠 {e}', theme, True) for e in range(4)]], theme[0])


def real(d: dict) -> Image.Image:
    looks = [dict(stage=0), dict(stage=0, bites=3), dict(stage=1), dict(stage=1, face='happy', cheeks=3), dict(stage=2, cheeks=1),
             dict(stage=2, face='sleepy'), dict(stage=3, cheeks=2), dict(stage=3, food='cheese', face='chew', cheeks=1)]
    out = []
    for name in ('light', 'dark'):
        for css in (48, 64, 96, 128):
            px = css * 3
            row = Image.new('RGBA', (len(looks) * (px + 12), px + 12), BG[name][1])
            for i, look in enumerate(looks):
                row.alpha_composite(pet(d, **look).resize((px, px), Image.NEAREST), (i * (px + 12) + 6, 6))
            out.append([row])
    return sheet(out, BG['light'][0])


def snacks(d: dict, scale: int, theme) -> Image.Image:
    return sheet([[cell(picture(d, f['icon']), scale, k, theme) for k, f in d['food'].items()]]
                 + [[cell(picture(d, bitten(f['mini'], e)), scale, f'{e}', theme) for f in d['food'].values()] for e in range(3)]
                 + [[cell(picture(d, f['icon']), 2, '', theme) for f in d['food'].values()]], theme[0])


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out')
    ap.add_argument('--scale', type=int)
    ap.add_argument('--bg', choices=['light', 'dark'], default='light')
    ap.add_argument('--stage', type=int, choices=range(4))
    ap.add_argument('--real', action='store_true')
    ap.add_argument('--food', action='store_true')
    ap.add_argument('--json', default=os.path.join(ROOT, 'src', 'pet', 'sprites.json'))
    a = ap.parse_args()
    with open(a.json, encoding='utf-8') as f:
        d = json.load(f)
    theme = BG[a.bg]
    if a.real:
        img = real(d)
    elif a.food:
        img = snacks(d, a.scale or 8, theme)
    elif a.stage is not None:
        img = one(d, a.stage, a.scale or 12, theme)
    else:
        img = everything(d, a.scale or 6, theme)
    img.convert('RGB').save(a.out)
    print(f'{a.out} ({img.width} x {img.height})')


if __name__ == '__main__':
    main()
