#!/usr/bin/env node
// A bot that plays a game of the 역량검사 from start to result in a headless phone, many times faster than real.
//   node scripts/play.mjs nback [--mode real] [--opts back=3,n=20] [--speed 8] [--right 0.8] [--rt 700]
//        [--shots dir --every 400] [--dark] [--size 360x640] [--late 0.1]
// It answers with Stage.key: a single value for the open answer window, or an array of values given one after another.
// `--right` = share of right answers (a wrong one is another value of Stage.wrong, or any value the game rejects),
// `--late` = share of questions left unanswered. Prints the stored result, the result page as text and page errors.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { openApp } from './app.mjs';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    mode: { type: 'string', default: 'practice' },
    opts: { type: 'string', default: '' },
    speed: { type: 'string', default: '8' },
    right: { type: 'string', default: '0.8' },
    late: { type: 'string', default: '0' },
    rt: { type: 'string', default: '700' },
    shots: { type: 'string' },
    every: { type: 'string', default: '400' },
    dark: { type: 'boolean' },
    size: { type: 'string', default: '393x760' },
    limit: { type: 'string', default: '100' },
  },
});
const id = positionals[0];
const [width, height] = o.size.split('x').map(Number);
const query = new URLSearchParams({ mode: o.mode, speed: o.speed, ...Object.fromEntries(o.opts.split(',').filter(Boolean).map((x) => x.split('='))) });
const app = await openApp({ route: `#/games/${id}/play?${query}`, dark: o.dark, width, height });
try {
  await app.page.evaluate(
    ({ right, late, rt, speed }) => {
      let busy = false;
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const seen = (window.__bot = { asked: 0, right: 0, late: 0 });
      setInterval(async () => {
        const t = window.__stage;
        if (busy || !t?.open || t.key === undefined) return;
        busy = true;
        const { key, wrong } = t;
        if (key === 'next') {
          await sleep(rt / speed); // the 다음 button after a solution is not a question
          t.give(key);
          await sleep(2);
          busy = false;
          return;
        }
        seen.asked++;
        const dice = Math.random();
        if (dice < late) {
          seen.late++;
          while (t.open && t.key === key) await sleep(5);
        } else {
          const ok = dice < late + right * (1 - late) || wrong === undefined;
          if (ok) seen.right++;
          const all = [ok ? key : typeof wrong === 'function' ? wrong() : wrong].flat();
          for (const v of all) {
            await sleep((rt * (0.7 + Math.random() * 0.6)) / speed / (all.length > 1 ? 3 : 1));
            t.give(v);
            await sleep(2);
          }
        }
        busy = false;
      }, 4);
    },
    { right: Number(o.right), late: Number(o.late), rt: Number(o.rt), speed: Number(o.speed) },
  );
  await app.page.locator('.gm-ready .btn.block').click();
  if (o.shots) mkdirSync(o.shots, { recursive: true });
  const end = Date.now() + Number(o.limit) * 1000;
  for (let i = 0; Date.now() < end; i++) {
    if (await app.page.locator('.gm-result').count()) break;
    if (o.shots) await app.page.screenshot({ path: path.join(o.shots, `${id}_${String(i).padStart(3, '0')}.png`) });
    await app.page.waitForTimeout(Number(o.every));
  }
  const over = await app.page.locator('.gm-result').count();
  const state = await app.state();
  console.log(over ? 'finished' : 'NOT FINISHED', JSON.stringify(await app.page.evaluate(() => window.__bot)));
  console.log(JSON.stringify(state.games[id]?.at(-1)));
  if (over) {
    console.log((await app.page.locator('.gm-result').innerText()).replace(/\n+/g, ' | ').slice(0, 600));
    if (o.shots) await app.page.screenshot({ path: path.join(o.shots, `${id}_result.png`), fullPage: true });
  }
  console.log('page errors:', app.errors.length ? app.errors : 'none');
} finally {
  await app.close();
}
