# Job Hunter: what we build and how it fits together

A phone web app for one learner on the train: Korean recruitment aptitude questions (인적성: GSAT, SKCT) by
question type, the nine games of the 역량검사, and a trainer for the order of the alphabet. Hamchiz, a pixel
hamster, grows with the practice. Sister app and model for many solutions: lang_master (same author, public).

UI language: Korean, polite 해요체. Code, comments, docs: English.

## 1. Principles

1. **One thumb, standing, 5–10 minutes.** Everything that matters is in the lower half of the screen or big enough
   to hit on a moving train. Nothing scrolls sideways. A tap that only brushes the screen is not an answer: pick
   first, then 확인.
2. **By type.** Sets are drawn from question types. Printed mock tests are a side door on the area page.
3. **Nothing is ever lost.** iOS closes apps without asking. Every answer is on disk before the next question
   appears; a set, a wrong answer, a setting survive a kill at any moment.
4. **Mistakes are the material.** The solution comes straight after the answer; wrong questions return after 1, 3, 7
   and 14 study days until they are right four times in a row.
5. **Never punish.** No hearts, no XP taken away, no guilt, no threats about streaks. Hamchiz is never sick or sad
   about the learner.
6. **Honest.** The real tests run on a PC and are made by others. The app says so once, plainly, and never presents
   guesses about the test as facts.

## 2. Code map and owners

| Path | What | Rule |
|---|---|---|
| `src/types`, `src/lib`, `src/state`, `src/pack`, `src/apt/{select,run,numbers,start,stats}.ts`, `src/pet/{pet,foods}.ts`, `src/components`, `src/styles/{global,question}.css`, `src/App.tsx`, `src/screens/registry.tsx` | foundation | change only with a reason, keep the tests green, and tell the lead |
| `src/apt/player/*`, `screens/Run.tsx`, `screens/QuestionScreen.tsx`, `styles/player.css` (`.pl-`) | question player | A |
| `src/apt/hub/*`, `screens/{Apt,AptArea,AptType,Notes}.tsx`, `styles/apt.css` (`.ap-`) | choosing what to solve | B |
| `src/packui/*`, `screens/Packs.tsx`, `styles/packs.css` (`.pk-`) | getting question packs | C |
| `src/games/*`, `screens/{Games,Game,GamePlay}.tsx`, `styles/games.css` (`.gm-`) | 역량검사 games | D, E, F |
| `src/abc/*`, `screens/{Abc,AbcPlay}.tsx`, `styles/abc.css` (`.ab-`) | alphabet trainer | G |
| `src/petui/*`, `src/pet/{sprites.ts,sprites.json,PixelPet.tsx,STYLE.md}`, `public/icons`, `scripts/{gen-icons.mjs,render-pet.py}`, `styles/pet.css` (`.pet-`) | Hamchiz | H |
| `src/home/*`, `src/me/*`, `screens/{Today,Me,Settings,Onboarding,Diagnostics}.tsx`, `styles/{home,me}.css` (`.hm-`, `.me-`) | everything around it | I |

CSS classes carry the prefix of their file, so nobody restyles somebody else's screen by accident.

Shared pieces that one owner makes and others use (their props are fixed):

| Import | Owner | Props |
|---|---|---|
| `petui/ResultPet` | H | `{ xp, events, food?, good? }`: end of every session: Hamchiz eats the snack, XP and today's goal, streak events, growing up. Used by A, D, G |
| `petui/TodayPet` | H | none: the card on 오늘 |
| `petui/MePetCard` | H | none: the card on 나 |
| `petui/NameSheet` | H | `{ open, onClose }`: rename |
| `petui/PetFigure` | H | `{ size?, mood?, stage? }`: Hamchiz alone, `size` = CSS px of the square |
| `packui/PackNotice` | C | none: one line on 오늘 and 인적성 when only the sample is there or a pack update waits; otherwise nothing |
| `apt/hub/ResumeCard` | B | none: the unfinished set; otherwise nothing |
| `home/InstallHint` | I | `{ why? }`: how to put the app on the home screen; nothing when it already is, or not on iOS |
| `components/ActionBar` | foundation | `{ children }`: sticky bar at the bottom of fullscreen flows |

## 3. State and booking

- One zustand store, one IndexedDB record (`src/state/store.ts`, `src/types/state.ts`). Only this phone; no server.
- `*.github.io` storage is shared with lang_master. Keys start with `job-hunter`. Never `localStorage.clear()`,
  idb-keyval `clear()`, or deleting caches by anything but our own prefix.
- **Booking is one synchronous step** (records + XP + run) followed by `void persistNow()`. The screen shows the
  numbers the booking function returned or stored; no second calculation of XP in the UI.
- 인적성: only `src/apt/run.ts` touches `state.run`. `answerNow` / `finishRun` ignore a second call.
- Games: `bookGame()` (`src/games/booking.ts`). Alphabet: `bookAbc()` (`src/abc/booking.ts`). Same pattern:
  records + `recordActivity({ module, xp, seconds, n, ok, food })`, returns `{ xp, events, food }`.
- XP: right 4, tried 1, a wrong one answered right later +2, set of 5 or more +5, games 4 per started minute,
  alphabet 1 per 4 right answers (`src/lib/gamify.ts`). A finished session puts one snack on the tray
  (`nextFood`). A day counts for the streak after 3 questions, 1 game or 20 letters.
  Every 5 days of a streak earn one protection on the day itself, up to 2.
- The study day ends at 04:00 in Seoul (`src/lib/dates.ts`). Never use local dates.
- Question ids are for ever. Every screen must cope with an id whose pack is not installed.

## 4. Question packs

`.jhpack` files (`src/pack/format.ts`) come from a private GitHub repository or from a file, and live in
IndexedDB. The app itself carries `src/content/sample.json`, a few questions written for it. Book content must
never enter this repository: `scripts/check-public.mjs` runs before every build and in CI.

`fix` and `note` of a question are our own remarks about slips of the book: `fix` ("바로잡기") stands under the question
sentence before the answer, `note` ("참고") under the solution.

The GitHub token lies in IndexedDB (`job-hunter:source:v1`), outside the app state: it must never reach a backup, 진단, an
error text or an address. Every app under the same `github.io` address could read it, so the app only asks for a
fine-grained token that may read this one repository.

Sample questions the learner has answered, marked or noted, or that are in the open set, stay when the first pack arrives.

`useLibrary` merges all installed packs: `areas` (with `types`), `questions` (id → `LibQuestion`), `byType`.
Exams are shown separately (GSAT and SKCT); an area belongs to one exam and has a target time per question.

### Other numbers for a question that comes again

Whoever solves a math question again often remembers its answer. The file of **twins** holds versions with other numbers,
another answer and a solution that fits (how they are made: docs/TWINS.md). One file for all books, `packs/twins.json`, with
a key of its own in `index.json`: apps up to 1.0.3 would take it for a broken pack. The sample has its own small one.

- `src/pack/twins.ts`: a version is known by a number made from its words (`keyOf`), 0 = as printed. A version that was
  corrected is another version. Questions on the same table share the key of a version, so that both show the same table.
- `beginRun` fixes the versions of a set (`run.twins`): a question with a record gets the version whose turn it is after its
  last one (`QState.twin`, or `past` when the book's numbers came in between). The file says whose turn it is; the builder
  orders the versions so that two in a row have different answers. As printed are: the first time, printed mock tests,
  everything with `settings.apt.numbers === 'book'`.
- A set shows one table: questions on the same table get one version, the one that none of them has had for the longest time
  (`newNumbers`), also a question that was not met before; and they change together (`swapNumbers`) while they have no answer.
- A newer file replaces the old one, except for the versions that an answer or a report still speaks of (`numbersInUse`,
  `InstalledTwins.kept`): they are shown (`gone`) and marked, but never asked again.
- `asked(run, qid, lib)` (`src/apt/numbers.ts`) gives the question as the set asks it. Showing, marking and counting go
  through it. A version that is not on the phone (the learner deleted the file) is treated like a missing pack: an answer is
  never held against other numbers than those the learner saw.
- `SCHEMA_VERSION` 2 stands for these fields: an app that does not know them would hold such an answer against the book's
  numbers, so it has to refuse the backup.
- A chart is a picture in the book. With other numbers the app draws it: block `chart` (`src/types/question.ts`),
  `src/components/Chart.tsx`, geometry in `src/lib/chart.ts`. Pictures of charts that are choices are drawn, too
  (`TwinText.graphs`, `Choice.chart`), lower and without anything to tap; the same choices in words stay beside them, for
  screen readers and for apps up to 1.0.4.
- Player: 숫자 바꿈 beside the source opens a sheet that says why; there and in 더 보기 the learner changes between the numbers
  of the book and others, as long as the question is not marked (which takes the choice back). Question view, 오답 노트
  and reports show the version of the last answer.

### Quick solutions (속산 풀이)

The books solve most math questions with equations. In the test there are 45 to 90 seconds, so the learner wants to see the way
a fast candidate takes: inverse ratios, distances to the mean, multiples, the least common multiple as the whole. `Quick`
(`src/types/question.ts`) holds it: the methods, what the choices alone give away (`sift`), two to four steps, for statements
one line each with ○/× and the place where the answer is known (`tests`), and a tip. How they are written: docs/TWINS.md.

- They come in `packs/twins.json`: those of the printed numbers under `quick`, those of a version in the version itself. They are
  no part of what a version is known by: when one is corrected, the learner's answers stay where they are.
- `src/components/QuickWay.tsx` shows it on top of the solution; that of the book is folded below. Whoever opens it finds it open
  with the next question, too, until the app is closed. A question without a quick solution looks as before.
- A tap on the name of a method opens what it is, when it fits, and an example: `src/content/methods.json`, written for this
  app. A name that this app does not know yet is shown without an explanation, so new names need no new app.
- 가중평균법 has a picture (`Lever`): two values and their mean on a line; the distances turned round are the parts.

## 5. Screens

### 오늘 `#/`
Header (date, greeting, streak) · Hamchiz (`TodayPet`) · today's goal · `ResumeCard` · **오늘 할 것**: up to four
rows, each starts with one tap (a game never played opens its page, with the rules): due 오답 복습, one suggested type (5 questions, with the reason: 요즘 자주 틀려요 /
아직 안 풀어 본 유형 / 오랜만이에요, after a week / 아직 풀 문제가 남아 있어요 / 다 풀었어요. 한 번 더 풀어 봐요), one game not played for the longest time, the
alphabet for a minute (the other direction once 20 letters come at once or 200 were asked, then both mixed). Done rows
get a tick and move down. Below: `PackNotice`, `InstallHint`, backup reminder. The update banner appears only here.

### 인적성 `#/apt`
`ResumeCard`, due reviews, then GSAT | SKCT (remembered). Per area: its types as rows (name, one line, progress,
accuracy) and 섞어 풀기. Row → type page. 오답 노트 and 북마크 in one row.

**Accuracy** (정답률) is the share of questions that went right at first sight (`QState.first`): the reviews turn every
mistake into a right answer, so the last answers would drift towards 100 % and hide the weak types. The average time
counts the first answers, too (`firstSec`): with the solution known, an answer takes seconds.

**Type page `#/apt/:typeId`**: what is asked, real time per question, own accuracy and average time. Sub-type chips
(several can be on). One big button "10문제 풀기", beside it the options in words ("추천 순서 · 바로 해설 · 목표 시간")
that open a sheet: number 5/10/20, order, solutions now / at the end, timer, other numbers for math questions that come
again (숫자 바꿔서 / 책 그대로), which books, all / not yet seen / wrong ones. Options are kept in `settings.apt`; books and status only for this visit. Below: all questions as a list
(book, section, number, state), 30 at a time → question view.

**Area page `#/apt/area/:areaId`**: format of the real test, statistics per type, mixed sets, and the printed mock
tests with time, last result and 실전처럼 풀기 (`startExam`).

**오답 노트 `#/notes`**: 오답 · 북마크 · 메모; filter by exam and area; rows with type, first line of the question, my
answer → right answer, when it comes back. "오늘 복습 8문제 풀기".

**Player `#/run`** (fullscreen): top bar with close, progress, time, 연습장, more. The question scrolls with the page
(never a scroll box inside); the action bar stays at the bottom.
- *Solutions now:* pick → 확인 → the choices show right and wrong, below them the verdict with time against target, the
  quick solution (that of the book folded below it), tips, 원본 보기, 메모, bookmark, report → 다음. 모르겠어요 is a normal answer.
- *At the end:* free movement, a grid of all questions, answers can change; 제출 says how many are open. Then the
  result and the solutions.
- *Timer:* `pace` counts up and turns colour past the target; `exam` counts the whole set down and hands it in at zero;
  `off` hides it (time is still measured). In the background the clock stands still; an exam that was interrupted says so
  in its result.
- *Tools:* cross out choices; 연습장 (finger drawing, one sheet per question, covers the lower part so that the question
  stays readable); calculator only for SKCT (the real SKCT has one on screen, GSAT has none); text size.
- *Result:* score, time per question against the target, `ResultPet`, all questions with ✓/✗ → question view, 틀린 문제
  다시, 한 세트 더.
- Closing keeps the set for later; "여기까지 채점" hands it in.

**Question view `#/q/:qid`**: one question outside a set: answer hidden until asked for (`?show=1` shows it), own record,
메모, bookmark, report, 다시 풀기. With the numbers it was last solved with, or those of `?n=`; a switch leads to the printed one.

### 역검 `#/games` — see section 6

### 알파벳 `#/abc`
E = 5, 5 = E. **외우기**: grid A–Z with numbers, the anchors E 5, J 10, O 15, T 20, Y 25 marked, cover letters or numbers and
tap to check. **연습**: direction 글자 → 숫자 / 숫자 → 글자 / 섞기; answer by 객관식 or 직접 입력; range 전체 / A–M / N–Z / 약한 글자;
20 questions or 60 seconds. Choices are near neighbours. Typing uses the app's own keys (number pad, QWERTY) so that
no keyboard covers the page and no Hangul arrives; a real keyboard works too. Wrong → the right answer with its nearest
anchor, asked again a few questions later. Statistics: slow and wrong letters per direction.

### 나 `#/me`, 설정, 문제팩, 온보딩, 진단
나: `MePetCard`, level, streak, 12-week heat map (each day against the goal it had), accuracy and time per area with the weakest types, games and alphabet in
short. 설정: goal, screen, text size, sound, defaults for sets, rename, packs, backup, reported questions (copy as text),
version, diagnostics, reset. 온보딩: hello → home screen (iOS, not installed) → goal → name → question packs (now or
later). 진단: device, storage, packs, one test picture, copy as text.

## 6. 역량검사 games

`#/games`: the nine games in their three groups (기억, 인지, 분석) with last result, one suggestion (the game that rested
longest), and one line about the real test. `#/games/:id`: what it is, 하는 방법 (guide), 연습 with its options, 실전, own
results over time and by part, 요령. `#/games/:id/play?mode=…`: the play. Rules, timing, frame and design of every game:
`docs/GAMES.md`.

## 7. Look and words

Hamchiz's snack counter: warm paper, cheese yellow for 인적성 and the brand, blueberry for 역검, mint for 알파벳
(`[data-m]` switches `--m*`; tokens in `global.css`). Galmuri11 (`--font-pixel`, `.pixel`) only for titles, scores and
what Hamchiz says; never for questions, numbers in tables or long text. Buttons have a darker bottom edge and sink
when pressed. Cards are flat with one soft shadow. No gradients, no emoji in the UI (icons from `Icon`), no confetti
beyond Hamchiz's own reactions. Motion under 250 ms, none with reduced motion.

Everything works at 360 px width and at 200 % text, in light and dark, with contrast of at least 4.5:1 for text. Colour never
carries meaning alone.

Words: short, concrete, what happens next. Buttons say what they do ("10문제 풀기", not "시작"). Errors say what to do.
No exclamation marks in a row, no "화이팅" on every screen, no English where Korean is normal. Numbers with units.

## 8. iPhone rules (learned in lang_master)

- Home-screen apps have no back button: `TopBar back`, `goBack()`.
- `<a download>` does not work there: files leave through the Web Share API, called directly in the tap with a file that
  was built before. Clipboard likewise inside the tap.
- Inputs at least 16 px, targets at least 44 px, `100dvh`, safe areas (`--safe-top`, `--safe-bottom`).
- `<input type="file">` without `accept` for packs and backups (iOS greys out unknown types).
- Sound starts only after `unlockAudio()` in a tap. The app is complete without sound.
- Safari and the home-screen app have separate storage: packs and records belong into the installed app.
- `visibilitychange` → hidden is the last chance to save; timers stop there.
- A page stays open for days without being loaded again, also the one of the first visit. The service worker takes it over
  at once (`clientsClaim`); otherwise screens not opened yet are missing in a tunnel and after a deployment.
- Double-tap zoom is off (`touch-action: manipulation`); games use `touch-action: none` on their board and answer on
  `pointerdown`.

## 9. Checking

- `npx tsc --noEmit`, `npx vitest run`, `npm run build`. Logic is tested without the DOM; keep it in pure functions.
- `scripts/app.mjs` opens the app in a headless phone with any state and packs, for pictures and for driving it.
- `node scripts/smoke.mjs`: the built app under its real path, with service worker, without a network, after a restart.
- `node scripts/check-public.mjs`: nothing private in the repository. Before every push.
- Look at every screen at 393 × 760 and 360 × 640, light and dark, with much and with no data.
