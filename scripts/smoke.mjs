#!/usr/bin/env node
// The built app as the phone gets it: from the address of GitHub Pages, installed, then without a network.
//   BASE_PATH=/job_hunter/ npm run build, then
//   node scripts/smoke.mjs [dist folder] [--base /job_hunter/] [--url https://…/job_hunter/]
// Visits every kind of screen online and offline, solves a question of the built-in sample and checks that it is
// still there after a restart. Ends with an error when a screen fails, logs an error or asks for a file that is not there.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { launch, ROOT } from './app.mjs';

const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { base: { type: 'string', default: '/job_hunter/' }, url: { type: 'string' } } });
const dist = path.resolve(positionals[0] ?? path.join(ROOT, 'dist'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' };
const problems = [];

let base = o.url;
let server;
if (!base) {
  server = createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let f = p.startsWith(o.base) ? path.join(dist, p.slice(o.base.length) || 'index.html') : '';
    if (!f.startsWith(dist) || !existsSync(f) || statSync(f).isDirectory()) f = '';
    if (!f) {
      problems.push(`not found: ${p}`);
      res.writeHead(404).end();
      return;
    }
    // no-store: what works offline comes from the service worker, not from the browser's own cache
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(f).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}${o.base}`;
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 393, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
context.setDefaultTimeout(6000);
const watch = (page) => {
  page.on('pageerror', (e) => problems.push(`page error at ${page.url()}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console at ${page.url()}: ${m.text()}`));
};
const sample = JSON.parse(readFileSync(path.join(ROOT, 'src/content/sample.json'), 'utf8'));
const games = [...readFileSync(path.join(ROOT, 'src/games/registry.ts'), 'utf8').matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
const ROUTES = ['/', '/apt', `/apt/${sample.questions[0].type}`, `/apt/area/${sample.areas[0].id}`, '/notes', `/q/${sample.questions[0].id}?show=1`, '/run', '/games', ...games.flatMap((g) => [`/games/${g}`, `/games/${g}/play`]), '/abc', '/abc/play', '/me', '/settings', '/packs', '/diagnostics', '/nowhere'];

async function visitAll(page, how, routes = ROUTES) {
  for (const r of routes) {
    await page.evaluate((h) => void (location.hash = h), r);
    await page.waitForTimeout(120);
    await page.waitForFunction(() => !document.querySelector('.empty')?.textContent?.startsWith('불러오는 중'), undefined, { timeout: 10_000 }).catch(() => problems.push(`${how}: ${r} never finished loading`));
    const text = await page.evaluate(() => document.querySelector('#root')?.textContent ?? '');
    if (text.length < 8) problems.push(`${how}: ${r} is empty`);
    if (/문제가 생겼어요/.test(text)) problems.push(`${how}: ${r} crashed`);
    if ((r === '/nowhere') !== /없는 화면이에요/.test(text)) problems.push(`${how}: ${r} ${r === '/nowhere' ? 'should not exist' : 'does not exist'}`);
  }
}

try {
  let page = await context.newPage();
  watch(page);
  await page.goto(base);
  await page.waitForTimeout(600);
  // first start: through the welcome pages with their main buttons
  for (let i = 0; i < 8 && /onboarding|welcome/.test(page.url()); i++) {
    await page.locator('.btn:not(.text):not(:disabled)').last().click();
    await page.waitForTimeout(350);
  }
  if (/onboarding|welcome/.test(page.url())) problems.push(`the welcome pages do not end: ${page.url()}`);
  if (await page.evaluate(() => '__jh' in window || '__stage' in window)) problems.push('development hooks are in the bundle');
  const ready = await page.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 15_000))]));
  if (!ready) problems.push('the service worker does not become active');
  // iOS keeps this page open for days: screens it has not shown yet must come up in a tunnel, too
  await page.waitForFunction(() => navigator.serviceWorker.controller, undefined, { timeout: 5000 }).catch(() => problems.push('the page of the first visit has no service worker'));
  await context.setOffline(true);
  await visitAll(page, 'offline on the first page', ['/games', '/settings']);
  await context.setOffline(false);
  await visitAll(page, 'online');

  await page.evaluate((id) => void (location.hash = `/q/${id}`), sample.questions[0].id);
  await page.close();
  await context.setOffline(true);
  page = await context.newPage();
  watch(page);
  await page.goto(base);
  await page.waitForTimeout(800);
  await visitAll(page, 'offline');

  // one real answer without a network, then a restart
  await page.evaluate((t) => void (location.hash = `/apt/${t}`), sample.questions[0].type);
  await page.getByRole('button', { name: /문제 풀기/ }).first().click();
  await page.locator('.choice').first().click();
  await page.waitForTimeout(500); // the player ignores a tap that comes too soon after the question appears
  await page.getByRole('button', { name: /^확인/ }).click();
  await page.locator('.sol').first().waitFor({ timeout: 5000 });
  await page.close();
  page = await context.newPage();
  watch(page);
  await page.goto(`${base}#/apt`);
  await page.waitForTimeout(800);
  if (!/이어서 풀기/.test(await page.evaluate(() => document.body.textContent ?? ''))) problems.push('the unfinished set is gone after a restart');
} catch (e) {
  problems.push(String(e.message).split('\n')[0]);
}
await browser.close();
server?.close();
if (problems.length) {
  console.error(`smoke: ${problems.length} problems\n  ${[...new Set(problems)].slice(0, 30).join('\n  ')}`);
  process.exit(1);
}
console.log(`smoke: ${ROUTES.length} screens online and offline, an answer survives a restart.`);
