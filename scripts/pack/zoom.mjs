#!/usr/bin/env node
// A closer look at a part of a page: node scripts/pack/zoom.mjs <book> <page> <x0,y0,x1,y1> <out.png>
// The box is in reading pixels (page height 1560, the ruler in pack-data/read). The result is 1500 px wide.
import path from 'node:path';
import sharp from 'sharp';
import { pageFile, READ_H } from './image.mjs';
import { DATA, loadBook } from './raw.mjs';

const [book, page, box, out] = process.argv.slice(2);
if (!out) {
  console.error('usage: node scripts/pack/zoom.mjs <book> <page> <x0,y0,x1,y1> <out.png>');
  process.exit(2);
}
const file = pageFile(path.join(DATA, 'pages', loadBook(book).pages), Number(page));
const { width, height } = await sharp(file).metadata();
const k = height / READ_H;
const [x0, y0, x1, y1] = box.split(',').map((v, i) => Math.round(Math.max(0, Math.min(Number(v) * k, i % 2 ? height : width))));
const w = x1 - x0;
await sharp(file).extract({ left: x0, top: y0, width: w, height: y1 - y0 }).resize({ width: 1500, height: 1500, fit: 'inside', kernel: 'lanczos3' }).png().toFile(out);
console.log(out);
