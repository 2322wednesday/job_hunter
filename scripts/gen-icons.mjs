#!/usr/bin/env node
// The app icon: Hamchiz's face with the piece of cheese on its head, on plain ham pink.
//   node scripts/gen-icons.mjs   → public/icons/*.png
// One drawing of 24 × 24 pixels in the colours of src/pet/sprites.json; every size uses whole pixels, so it stays sharp.
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(import.meta.dirname, '..');
const { palette } = JSON.parse(readFileSync(path.join(root, 'src/pet/sprites.json'), 'utf8'));
const GROUND = '#f5a695';

const HEAD = `
............KKKK........
..........KKLLLYK.......
.........KLLLLLYK.......
........KLLyyLYYYK......
..KKK..KLLLyyYYYyK.KKK..
.KooOK.KYYYYYYyYYKKOOOK.
.KoPPKKKYyYYYYYYyKKPPOK.
.KOPPOOKyyKyyyKyyKOPPOK.
.KOOOOODDKDDDDKDOOOOOSK.
..KoOOODDDDDDDDDOOOOSK..
..KooOOODDDDDDDOOOOOSK..
..KoOOOOODDDDDOOOOOOSK..
..KOOHEEOOOOOOOHEEOOSK..
..KOOEEEOOOOOOOEEEOOSK..
..KOOEEEOOCCCOOEEEOOSK..
.KOBBEEEOCCPCCOEEEBBOSK.
.KOBBOOCCKKWKKCCOOBBOSK.
KOOCCCCCCKMWMKCCCCCCOOSK
KOCCCCCCCCKKKCCCCCCCCOSK
KOCCCCCCCCCCCCCCCCCCCOSK
KOOCCCCCCCCCCCCCCCCCOOSK
.KOOCCCCCCCCCCCCCCCOOSK.
..KKOOccccCCCccccOOOKK..
....KKKKKKKKKKKKKKKK....`
  .trim()
  .split('\n');

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `px` = device pixels per drawn pixel; the drawing sits in the middle. */
async function write(name, size, px) {
  const buf = Buffer.alloc(size * size * 3);
  const at = Math.round((size - HEAD.length * px) / 2);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = HEAD[Math.floor((y - at) / px)]?.[Math.floor((x - at) / px)] ?? '.';
      buf.set(rgb(k === '.' ? GROUND : palette[k]), (y * size + x) * 3);
    }
  // three channels: no transparency, which iOS would fill with black
  await sharp(buf, { raw: { width: size, height: size, channels: 3 } }).png({ compressionLevel: 9 }).toFile(path.join(root, 'public/icons', name));
  console.log(`public/icons/${name}`);
}

mkdirSync(path.join(root, 'public/icons'), { recursive: true });
await write('icon-192.png', 192, 7);
await write('icon-512.png', 512, 18);
await write('maskable-512.png', 512, 14); // inside the circle that Android may cut out
await write('apple-touch-icon.png', 180, 6);
await write('favicon-32.png', 32, 1);
