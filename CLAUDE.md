# Job Hunter

Phone-first PWA (Vite, React, TypeScript, zustand, IndexedDB; no backend, no CSS framework) for practising Korean
recruitment tests: 인적성 questions by type, the nine 역량검사 games, alphabet order, and a hamster that grows.

- `docs/SPEC.md`: product, screens, rules, who owns which files. `docs/GAMES.md`: the games. `docs/EXTRACTION.md`: from a
  scanned book to a question pack. `docs/TWINS.md`: number-changed versions of math questions, for solving them again.
- UI text is Korean (polite 해요체); code, comments and docs are English.

## This repository is public

- The question books are commercial works. Their pages, text, extracted questions and packs live only in `srcs/` and
  `pack-data/` (both ignored here). Never commit, paste or quote them in code, tests, docs, commit messages or issues.
  `npm run check:public` guards this; run it before every push on the machine that has `pack-data/` (only there it can
  compare texts). It allows known kinds of files and stops all others.
- Questions in `src/content/sample.json` and in tests are written for this app.
- No personal data, tokens or private URLs in code, commits or docs.

## Commands

- `npm run dev`, `npx tsc --noEmit`, `npx vitest run`, `npm run build` (checks, types, bundle)
- `node scripts/app.mjs --route '#/apt' --out x.png [--state s.json] [--pack f.jhpack] [--dark] [--size 360x640]`: a screen
  in a headless phone; `openApp()` from the same file drives the app from a script
- `node scripts/play.mjs <game> [--mode real] [--speed 12] [--right 0.8]`: a bot plays a whole game and prints the result
- `BASE_PATH=/job_hunter/ npm run build && node scripts/smoke.mjs`: every screen of the built app, online and offline
- `ENGINE=webkit` before any of these three scripts: the engine of the iPhone instead of Chromium (scripts/app.mjs)
- `node scripts/pack/check.mjs | preview.mjs | text.mjs | zoom.mjs | build.mjs`: question packs (docs/EXTRACTION.md)
- `python3 scripts/pack/twins/run.py check`, `node scripts/pack/twins.mjs`: number-changed questions (docs/TWINS.md)
- Push to `main` deploys to GitHub Pages (`.github/workflows/deploy.yml`)

## Rules that are easy to break

- Answers are booked once, synchronously, through `src/apt/run.ts`, `src/games/booking.ts` or `src/abc/booking.ts`, then
  `void persistNow()`.
- The study day ends at 04:00 in Seoul: use `src/lib/dates.ts`, never local dates.
- Question ids are permanent (the learner's records hang on them). Screens must tolerate ids without a pack.
- The question of a set comes from `asked(run, qid, lib)` (`src/apt/numbers.ts`), never straight from the library: it may have
  other numbers and another answer.
- Storage is shared with other apps on the same `github.io` origin: only touch keys that start with `job-hunter`.
- Modules used by the Node scripts (`src/lib/{rich,latex,chart}.ts`, `src/pack/{format,twins}.ts`, `src/types/question.ts`) keep
  explicit `.ts` import extensions and erasable TypeScript only.
- iPhone home-screen app: no `<a download>`, share and clipboard inside the tap, inputs of at least 16 px, targets of at
  least 44 px. See SPEC section 8.
- New fields in the saved state get a default in `migrate()` (`src/state/store.ts`).
