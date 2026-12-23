#!/usr/bin/env node
// The app in a headless phone, for looking at screens and for driving them from a script. Development only.
//
// One picture:
//   node scripts/app.mjs --route '#/apt' --out /tmp/apt.png [--state state.json] [--pack file.jhpack …]
//                        [--dark] [--size 393x760] [--full]
//   state.json = a part of PersistedState (src/types/state.ts); settings.onboarded is true unless given.
//
// From a script:
//   import { openApp } from '<repo>/scripts/app.mjs';
//   const app = await openApp({ route: '#/apt', state: {…}, packs: ['…'], dark: false, width: 393, height: 760 });
//   await app.page.getByRole('button', { name: '10문제 풀기' }).tap();   // a Playwright page
//   await app.shot('/tmp/x.png'); await app.state(); await app.go('#/me'); await app.close();
// app.errors collects page errors and console errors.
//
// It serves the source files itself on a free port (no hot reload). Set APP_SLOT to a name of your own when several
// people use it at the same time, CHROME to use another Chromium, and ENGINE=webkit for the engine of the iPhone
// (once: npx playwright-core install --with-deps webkit). play.mjs and smoke.mjs follow the same variables.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

export const ROOT = path.resolve(import.meta.dirname, '..');

/** any Chromium that Playwright downloaded for this user, or CHROME */
export function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const dir = path.join(homedir(), '.cache/ms-playwright');
  for (const d of existsSync(dir) ? readdirSync(dir).filter((x) => x.startsWith('chromium_headless_shell')).sort().reverse() : []) {
    const f = path.join(dir, d, 'chrome-headless-shell-linux64/chrome-headless-shell');
    if (existsSync(f)) return f;
  }
  throw new Error('no Chromium found: npx playwright install chromium-headless-shell, or set CHROME');
}

export async function launch() {
  const { chromium, webkit } = await import('playwright-core');
  return process.env.ENGINE === 'webkit' ? webkit.launch() : chromium.launch({ executablePath: chrome() });
}

export async function openApp({ route = '#/', state = {}, packs = [], dark = false, width = 393, height = 760, scale = 2, reducedMotion = false, onboarded = true, url } = {}) {
  let server;
  let base = url;
  if (!base) {
    const { createServer } = await import('vite');
    server = await createServer({
      root: ROOT,
      logLevel: 'error',
      cacheDir: path.join(ROOT, 'node_modules/.cache/app', process.env.APP_SLOT ?? 'default'),
      server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    });
    await server.listen();
    base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  }
  const browser = await launch();
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    colorScheme: dark ? 'dark' : 'light',
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/__pack/*', (r) => r.fulfill({ body: readFileSync(packs[Number(r.request().url().split('/').pop())]), contentType: 'application/octet-stream' }));
  await page.goto(base);
  if (!url) {
    await page.waitForFunction(() => window.__jh?.ready(), undefined, { timeout: 60_000 });
    for (let i = 0; i < packs.length; i++) await page.evaluate((u) => window.__jh.install(u), `/__pack/${i}`);
    if (onboarded) await page.evaluate((s) => window.__jh.seed(s), state);
  }
  const settle = async () => {
    await page.waitForTimeout(150);
    await page.waitForFunction(() => !document.querySelector('.empty')?.textContent?.startsWith('불러오는 중'), undefined, { timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
  };
  const go = async (hash) => {
    await page.evaluate((h) => void (location.hash = h), hash);
    await settle();
  };
  await go(route);
  return {
    page,
    errors,
    go,
    settle,
    state: () => page.evaluate(() => window.__jh.state()),
    shot: (file, opts = {}) => page.screenshot({ path: file, ...opts }),
    async close() {
      await browser.close();
      await server?.close();
    },
  };
}

if (process.argv[1] === import.meta.filename) {
  const { values: o } = parseArgs({
    options: {
      route: { type: 'string', default: '#/' },
      out: { type: 'string', default: 'app.png' },
      state: { type: 'string' },
      pack: { type: 'string', multiple: true, default: [] },
      dark: { type: 'boolean' },
      size: { type: 'string', default: '393x760' },
      full: { type: 'boolean' },
    },
  });
  const [width, height] = o.size.split('x').map(Number);
  const app = await openApp({ route: o.route, dark: o.dark, width, height, packs: o.pack, state: o.state ? JSON.parse(readFileSync(o.state, 'utf8')) : {} });
  await app.shot(o.out, { fullPage: !!o.full });
  console.log(o.out);
  for (const e of app.errors) console.log('page error:', e);
  await app.close();
  process.exit(app.errors.length ? 1 : 0);
}
