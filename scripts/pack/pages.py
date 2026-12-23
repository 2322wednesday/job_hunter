#!/usr/bin/env python3
"""Page pictures of a scanned book.

    python3 scripts/pack/pages.py <book.pdf> <folder name> [--data pack-data] [--turn 519:90,…]

--turn sets pages upright that were captured sideways: page:degrees counter-clockwise.

Every page of the PDF must be one full-page picture (check with `pdfimages -list`). Writes
    <data>/pages/<folder>/pNNN.png   the picture exactly as stored in the PDF (NNN = PDF page, from 001);
                                     the pack builder cuts figures out of these
    <data>/read/<folder>/pNNN.png    1560 px high with a ruler along the edges: for reading and for
                                     giving boxes in page pixels
    <data>/contact/<folder>_A-B.png  18 pages per sheet, to find one's way around
and reports pages that are identical (captured twice) or blank.
"""
import argparse, collections, hashlib, math, os, re, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

H = 1560
WORKERS = min(16, os.cpu_count() or 4)
FONTS = ['/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf']


def font(size):
    return next((ImageFont.truetype(f, size) for f in FONTS if os.path.exists(f)), ImageFont.load_default())


def extract(job):
    pdf, a, b, out, turn = job
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        subprocess.run(['pdfimages', '-png', '-p', '-f', str(a), '-l', str(b), pdf, f'{tmp}/x'], check=True)
        got = collections.defaultdict(list)
        for f in Path(tmp).glob('x-*.png'):
            got[int(re.match(r'x-(\d+)-', f.name)[1])].append(f)
        for page, files in got.items():
            big = max(files, key=lambda f: math.prod(Image.open(f).size))  # masks and logos are smaller
            im = Image.open(big).convert('RGB')
            if page in turn:
                im = im.rotate(turn[page], expand=True)
            im.save(f'{out}/p{page:03d}.png', compress_level=6)
    return sorted(got)


def ruler(job):
    src, dst = job
    im = Image.open(src)
    digest = hashlib.md5(im.tobytes()).hexdigest()
    dark = sum(im.convert('L').histogram()[:160]) / math.prod(im.size)
    im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
    d, f, c, (w, h) = ImageDraw.Draw(im), font(15), (220, 0, 120), im.size
    for y in range(0, h, 10):
        n = 26 if y % 100 == 0 else 16 if y % 50 == 0 else 7
        d.line([(0, y), (n, y)], fill=c)
        d.line([(w - 1 - n, y), (w - 1, y)], fill=c)
        if y and y % 100 == 0:
            for x in (0, w - 39):
                d.rectangle([x, y + 2, x + 38, y + 17], fill='white')
                d.text((x + 1, y + 1), str(y), fill=c, font=f)
        elif y % 50 == 0 and y:
            d.text((18, y - 8), str(y), fill=(235, 120, 180), font=f)
    for x in range(0, w, 10):
        n = 18 if x % 100 == 0 else 11 if x % 50 == 0 else 5
        d.line([(x, 0), (x, n)], fill=c)
        d.line([(x, h - 1 - n), (x, h - 1)], fill=c)
        if x and x % 100 == 0:
            d.rectangle([x + 2, 0, x + 36, 15], fill='white')
            d.text((x + 3, 0), str(x), fill=c, font=f)
    im.save(dst, compress_level=4)
    return digest, dark


def contact(job):
    files, dst = job
    cw, ch, cols = 256, 352, 6
    sheet = Image.new('RGB', (cols * cw, 3 * ch), 'white')
    d, f = ImageDraw.Draw(sheet), font(20)
    for i, p in enumerate(files):
        im = Image.open(p)
        im.thumbnail((cw - 6, ch - 6), Image.LANCZOS)
        x, y = i % cols * cw, i // cols * ch
        sheet.paste(im, (x + 3, y + 3))
        d.rectangle([x + 3, y + 3, x + 50, y + 27], fill=(220, 0, 120))
        d.text((x + 7, y + 4), str(int(p.stem[1:])), fill='white', font=f)
    sheet.save(dst)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('pdf')
    ap.add_argument('folder', help='short ASCII name, e.g. mybook')
    ap.add_argument('--data', default='pack-data')
    ap.add_argument('--turn', default='', help='pages captured sideways, e.g. 519:90')
    a = ap.parse_args()
    data = Path(a.data)
    turn = {int(p): int(d) for p, d in (t.split(':') for t in a.turn.split(',') if t)}
    pages, read, sheets = data / 'pages' / a.folder, data / 'read' / a.folder, data / 'contact'
    for d in (pages, read, sheets):
        d.mkdir(parents=True, exist_ok=True)
    n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', a.pdf], capture_output=True, check=True).stdout.decode('utf-8', 'replace'))[1])
    step = max(1, math.ceil(n / WORKERS))
    with ProcessPoolExecutor(WORKERS) as ex:
        done = {p for part in ex.map(extract, [(a.pdf, i, min(n, i + step - 1), str(pages), turn) for i in range(1, n + 1, step)]) for p in part}
        lost = [p for p in range(1, n + 1) if p not in done]
        files = [pages / f'p{p:03d}.png' for p in sorted(done)]
        info = list(ex.map(ruler, [(f, read / f.name) for f in files], chunksize=8))
        groups = [files[i:i + 18] for i in range(0, len(files), 18)]
        list(ex.map(contact, [(g, sheets / f'{a.folder}_{g[0].stem[1:]}-{g[-1].stem[1:]}.png') for g in groups]))
    same = collections.defaultdict(list)
    for f, (digest, _) in zip(files, info):
        same[digest].append(int(f.stem[1:]))
    print(f'{len(files)} of {n} pages, {Image.open(files[0]).size} px each')
    if lost:
        print('pages without a picture:', lost)
    print('identical pages:', [v for v in same.values() if len(v) > 1])
    print('blank pages:', [int(f.stem[1:]) for f, (_, dark) in zip(files, info) if dark < 0.0005])


if __name__ == '__main__':
    sys.exit(main())
