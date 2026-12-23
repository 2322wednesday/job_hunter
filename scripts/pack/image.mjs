// Cutting pictures out of page images. Boxes are given in "reading" pixels (page height 1560) and are only
// roughly right: every edge is moved to the nearest line without ink, then the empty margin is trimmed.
import path from 'node:path';
import sharp from 'sharp';

/** height of the page images people and agents read coordinates from */
export const READ_H = 1560;

export class Page {
  static cache = new Map();
  /** `file` = the page picture exactly as it is in the PDF */
  static load(file) {
    let p = Page.cache.get(file);
    if (!p) {
      p = Page.open(file);
      Page.cache.set(file, p);
      if (Page.cache.size > 24) Page.cache.delete(Page.cache.keys().next().value);
    }
    return p;
  }
  static async open(file) {
    const { data, info } = await sharp(file).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
    return new Page(file, data, info.width, info.height);
  }
  constructor(file, data, w, h) {
    Object.assign(this, { file, data, w, h, k: h / READ_H });
  }
  /** largest colour difference to `bg`, 0-255 */
  diff(x, y, bg) {
    const i = (y * this.w + x) * 3;
    const d = this.data;
    return Math.max(Math.abs(d[i] - bg[0]), Math.abs(d[i + 1] - bg[1]), Math.abs(d[i + 2] - bg[2]));
  }
  line(axis, at, from, to) {
    const n = to - from;
    const px = [[], [], []];
    for (let j = 0; j < n; j++) {
      const i = (axis === 'y' ? at * this.w + from + j : (from + j) * this.w + at) * 3;
      px[0].push(this.data[i]);
      px[1].push(this.data[i + 1]);
      px[2].push(this.data[i + 2]);
    }
    return px;
  }
  /** a line is clean when it shows one flat colour from end to end */
  clean(axis, at, from, to) {
    if (at < 0 || at >= (axis === 'y' ? this.h : this.w)) return true;
    const px = this.line(axis, at, from, to);
    const mid = px.map((c) => c.toSorted((a, b) => a - b)[c.length >> 1]);
    let off = 0;
    for (let j = 0; j < px[0].length; j++) if (Math.max(...px.map((c, k) => Math.abs(c[j] - mid[k]))) > 26) off++;
    return off <= Math.max(0, Math.floor(px[0].length * 0.002));
  }
  /**
   * → { box: [x0,y0,x1,y1] in page pixels, warn: string[] }
   * reach: how far (reading pixels) an edge may move to find a clean line.
   */
  snap(read, { reach = 20, pad = 5, sides = 'ltrb' } = {}) {
    const warn = [];
    const R = Math.round(reach * this.k);
    const P = Math.max(2, Math.round(pad * this.k));
    let [x0, y0, x1, y1] = read.map((v) => Math.round(v * this.k));
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(this.w, x1);
    y1 = Math.min(this.h, y1);
    if (x1 - x0 < 4 || y1 - y0 < 4) return { box: [x0, y0, x1, y1], warn: ['empty box'] };
    const find = (axis, at, from, to, name) => {
      const max = (axis === 'y' ? this.h : this.w) - 1;
      for (let d = 0; d <= R; d++) for (const s of d ? [at - d, at + d] : [at]) if (s >= 0 && s <= max && this.clean(axis, s, from, to)) return s;
      // a page that was captured with its margin cut off: the text goes right to the edge
      if (at <= R) return 0;
      if (at >= max - R) return max;
      warn.push(`${name} edge at ${Math.round(at / this.k)} cuts through something (no empty line within ${reach}px)`);
      return at;
    };
    if (sides.includes('t')) y0 = find('y', y0, x0, x1, 'top');
    if (sides.includes('b')) y1 = find('y', Math.min(y1, this.h - 1), x0, x1, 'bottom');
    if (sides.includes('l')) x0 = find('x', x0, y0, y1, 'left');
    if (sides.includes('r')) x1 = find('x', Math.min(x1, this.w - 1), y0, y1, 'right');
    // trim to the ink, then give back a little margin as long as it stays empty
    const edge = [...this.line('y', y0, x0, x1)[0].keys()].map((j) => (y0 * this.w + x0 + j) * 3);
    const bg = [0, 1, 2].map((c) => edge.map((i) => this.data[i + c]).toSorted((a, b) => a - b)[edge.length >> 1]);
    const rowInk = (y) => {
      for (let x = x0; x < x1; x++) if (this.diff(x, y, bg) > 26) return true;
      return false;
    };
    const colInk = (x) => {
      for (let y = y0; y < y1; y++) if (this.diff(x, y, bg) > 26) return true;
      return false;
    };
    const [a, b, c, d] = [x0, y0, x1, y1];
    while (y0 < y1 && !rowInk(y0)) y0++;
    while (y1 > y0 && !rowInk(y1 - 1)) y1--;
    while (x0 < x1 && !colInk(x0)) x0++;
    while (x1 > x0 && !colInk(x1 - 1)) x1--;
    if (x1 - x0 < 3 || y1 - y0 < 3) return { box: [a, b, c, d], warn: [...warn, 'nothing inside the box'] };
    return { box: [Math.max(a, x0 - P), Math.max(b, y0 - P), Math.min(c, x1 + P), Math.min(d, y1 + P)], warn };
  }
}

/**
 * A page region (page pixels) as a small picture, with the size to show it at.
 *   'fig'   drawings and charts: enlarged, so that lines stay crisp on a 3x phone screen (WebP)
 *   'scan'  cut-outs of the original question and solution: page resolution, 16 colours (PNG)
 */
export async function cut(page, [x0, y0, x1, y1], kind) {
  const width = x1 - x0;
  const height = y1 - y0;
  let img = sharp(page.data, { raw: { width: page.w, height: page.h, channels: 3 } }).extract({ left: x0, top: y0, width, height });
  if (kind === 'fig') {
    const up = Math.max(1, Math.min(4, 1000 / Math.max(width, height)));
    img = img
      .resize(Math.round(width * up), Math.round(height * up), { kernel: 'lanczos3' })
      .sharpen({ sigma: 1.1, m1: 0.5, m2: 1.6 })
      .webp({ quality: 55, effort: 6, smartSubsample: true });
  } else img = img.png({ palette: true, colours: 16, dither: 0, effort: 8, compressionLevel: 9 });
  return { bytes: await img.toBuffer(), mime: kind === 'fig' ? 'image/webp' : 'image/png', w: Math.round(width / page.k), h: Math.round(height / page.k) };
}

export const pageFile = (dir, p) => path.join(dir, `p${String(p).padStart(3, '0')}.png`);
