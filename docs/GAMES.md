# The nine games of the 역량검사

The real test runs on a PC only (about 80 minutes: 성향 파악, these games, 영상 면접). The app is a place to learn the rules
and get fast on the train; it says so once and never claims to be the test.

**Sources.** Names, goals and rules: the operator's public guide and videos. Numbers marked *(reported)* come from
test-takers and practice sites, not from the operator. All pictures, words, puzzles and code are our own, and so are
the item lists unless a game says otherwise below; copy nothing from other sites. Each game says in `source` which
of its numbers are published and which are reported.

## 1. Frame (`src/games/`)

| File | What |
|---|---|
| `types.ts` | `GameModule`: what a game exports; `PlayReport`: what it hands back |
| `stage.ts` | the clock and script runner. Read its comments first |
| `kit.tsx` | `Tap` (answers on touch-down), `Board`, `Pad`, `useKeys`, `median`, `percent`, `tally`, `shuffled`, `seeded` … |
| `Shell.tsx`, `ui/` | top bar, time bar, countdown, pause, leaving, booking, result page, records, chart |
| `registry.ts`, `booking.ts`, `launch.ts` | list of games, end of a game, start buttons |
| `nback/` | the reference implementation: copy its structure |

A game is a folder: `index.tsx` (the module), pure logic with tests beside it (`*.ts`, `*.test.ts`), one CSS file with the
prefix `.gm-<two letters>-`, imported by `index.tsx`.

**The script.** `useScript(t, async () => {…; return report}, onDone)`. Everything that waits is inside `t.trial()`:

- `await t.countdown('무엇을 하는지 한 줄')` before every round; `t.card('…')` between rounds.
- `t.trial(run)`: when the app was in the background, `run(true)` is called again after 계속하기. The question with its
  `t.answer()` is one trial, showing the solution a second one, and the answer goes on the list between them: a break never
  asks an answered question again. Memory games show again what the learner needs (nback). `{ hold: true }` for long
  puzzles (rotate, path): they simply go on; the pause card covers the board meanwhile.
- `await t.answer(ms)` opens the window, `t.give(value)` from the buttons answers it. The first value counts.
- `t.hud({ label, step, of, right, endsAt, total, clock, frozen })`: `right` only in 연습; `endsAt = t.now() + ms` with `total = ms`
  draws the bar; `clock: true` shows m:ss for rounds; `frozen: ms` holds both while a solution is read in a timed 연습.
- `await paint(() => setV(view))` (kit) puts a picture on the screen and resolves with its frame; then wait `ms - HALF_FRAME`.
- `t.key` / `t.wrong`: the right and a wrong value for the test bot, set right before every answer window.
- `t.partial = () => report(...)`: what to show when 연습 is left early.
- A round with a time limit: `const end = t.now() + 40_000; while (t.now() < end) await t.trial(async () => … await t.answer(end - t.now()) …)`.
  A question that is open when the time ends does not count.

**Leaving.** x, Escape, "back" and the background open the pause card; a second "back" leaves. 연습 with at least three answers
is booked under its variant + " · 중간까지", so that it is never compared with whole plays; an unfinished 실전 leaves no
result, only the XP of its full minutes. When the app is hidden, the play so far is noted in localStorage
(`job-hunter:game-open`) and booked at the next start, on the day it was played, if iOS closed the app.

**실전 and 연습.** 실전 has the length and timing of the test, ignores the options, and never shows right or wrong (only that the
answer arrived); no sound. 연습 shows the answer after each question, has at most three options, and its start values suit
somebody who has never played: slower, shorter, easier. `variant()` names what was played; only equal variants are
compared.

**Screen.** Fixed, no scrolling, nothing moves between questions: reserve the space of messages and buttons. What is
seen is in the middle (`Board`), what is tapped at the bottom (`Pad`). Same rectangle for stimulus and options when the eyes
have to stay. Buttons at least 64 px high, answers on touch-down. Sizes from the space there is (`dvh`, `vw`, container
units), so that 360 × 560 (Safari with bars) and 430 × 850 both work. Colour never alone: add shape, word or place. Both
themes. Words short; no explanations during play (the guide has them), except one status line.

**Report.** `score` in the unit of the game, `ok`/`n`, `rt` when it means something, `parts` with fixed labels in a fixed order (`tally`) for the weakness
view, at most two `facts`, one `advice` sentence that follows from the numbers (praise when there is nothing to fix),
`review`: the trials one by one, wrong ones first or marked, with pictures small enough for a list.

**Testing.** Generators: hundreds of seeds, every stated rule. `node scripts/play.mjs <id> [--mode real] [--opts a=b] [--speed 12]
[--right 0.8] [--shots dir]` plays a whole game with a bot and prints the stored result: right answers must match, page
errors must be none. Then once by real taps on the buttons (Playwright), and look at pictures of every phase.

## 2. 기억

### nback — 도형 순서 기억하기 (done, reference)
Shapes one at a time: same as two before, same as three before (round 2 only), or different. 실전: 23 + 24 judged shapes
*(reported)*, 3 s each, 0.3 s blank; one at random of the five sets of three shapes that the operator shows in its
public video *(published)*, the outlines drawn anew.
- Answers in one row as in the test *(reported)*: 다름 · 2 · 3. Its keys lie in the same order: Space, ←, → *(published)*.
  In round 1 the 3 keeps its place, dashed and without effect, so that the 2 does not move under the thumb in round 2.

### promise — 약속 정하기 (`.gm-pr-`), unit %
Three friends show one after another what they like; then choose what all three share. Four rounds, always in this
order: 1 요일, 2 장소, 3 메뉴, 4 버스. In round 4 it is the other way round: the bus number that **nobody** showed.
- 실전: 4 rounds × 10 questions; each friend shows 3 things, from the 6th question on 4 *(3, then 4: published; the change at 6:
  reported)*. 200 ms empty, 1000 ms per friend, 450 ms gap after each, then at most 3000 ms to answer *(reported)*. After an
  answer 700 ms neutral; time over: 1300 ms "시간이 지났어요".
- 요일: options are the seven days in calendar order. Lists shuffled; exactly one common day; some days are shared by two.
- 장소: a small town map of 4 quarters × 4 buildings; each friend lights at most one building per quarter; options = all 16.
- 메뉴: round dishes seen from above; 20 dishes (25 in the harder half) in a few colour families; options are exactly the
  dishes that appeared: 6 (1 common, 1 shared by two, 4 single) or 8 (1, 2, 5). In the harder half they are four each of two
  colour families, so that no colour gives the answer away. Draw our own dishes as simple icons (no emoji), clearly different at 60 px, each with a short name under
  it in 연습 only.
- 버스: 5 numbers (2+1+2) then 6 (2+2+2): one 1-digit, three 2-digit, the rest 3-digit. Options = the shown numbers except one
  that is replaced by a fake of the same length made of digits that were seen, each used once at most: a double digit is no
  sign of the fake. The fake is the answer.
- The common thing never stands at the same position in two consecutive lists; day and place never have the same answer
  twice in a row.
- 연습 options: 라운드 (전체 / 요일 / 장소 / 메뉴 / 버스), 보여 주는 시간 (2초 / 1.5초 / 1초), 문제 수 (5 / 10 per round). Start: 요일, 2초, 5.
- Phone: list and options use the **same rectangle** (358 px wide), so the eyes stay. Friend's face and name above it, always at
  the same place, with three dots for who is on. Days 4 + 3 tiles of 80 px; map with buildings of at least 78 px; 6 dishes in 3
  columns, 8 in 4; buses in 3 columns.
- parts: 요일, 장소, 메뉴, 버스. review: wrong questions with the three lists, the right answer and mine.
- tips: from the second friend on keep only what overlaps; days in calendar order; places as "왼쪽 위의 오른쪽 아래"; in
  round 4 chain the numbers and look for the stranger, compare whole numbers.

### cats — 고양이 술래잡기 (`.gm-ca-`), unit %
A 6 × 6 board. Little hamsters (the test: mice) show for a moment; then cats appear, one cell turns red and one blue: was a
hamster hiding exactly there? 찾았다 / 놓쳤다, each with four degrees of certainty. Red first, then blue.
- 실전: 20 questions = 40 judgements *(published: 36 cells, 20 questions)*. Empty board 1000 ms, hamsters 550 ms, empty 700 ms, cats
  330 ms, red and blue marked 1670 ms, board away; red judgement ≤ 3000 ms, 1000 ms "답했어요", blue judgement ≤ 3000 ms,
  1000 ms *(reported; other reports say 1 s for the hamsters)*.
- Hamsters per question alternate between few and many and grow: few 4 → 6 → 8 → 10, many 12 → 14 → 16 → 18, in blocks of
  two or three *(reported)*. As many cats as hamsters, on cells of their own drawing. For red and blue separately a chance of one
  half that a hamster was there. Never red = blue.
- Score = share of right directions; certainty does not count. **확신 점검** (a fact): accuracy of 확실 answers (upper two degrees)
  minus accuracy of unsure ones, in points; if all answers had the same certainty, right / all of that group. Advice, the
  first that fits: time-outs; "확신이 앞섰어요" (at least 5 sure answers, under 70 % right); a weak part (20 points and two
  mistakes more than its counterpart); praise (at least 5 sure answers, 80 % right and 15 points better than the unsure ones).
- 연습 options: 보여 주는 시간 (1.5초 / 1초 / 0.55초), 햄스터 수 (적게 / 많이 / 실전처럼), 문제 수 (5 / 10 / 20). After each question the board comes back:
  hamster cells and the two marked cells. Start: 1.5초, 적게, 5.
- Phone: board as wide as fits (≈ 350 px). While judging, in the board's place one big tile in red or blue with a cat, also
  marked by a letter or shape for colour-blind eyes. Answer pad: **all eight in one row, as in the test** *(reported)*: left half
  놓쳤다, right half 찾았다, from 아주 확실 at both ends to 잘 모름 in the middle. Circles that grow and get stronger towards the
  ends, the words below. The whole column is the key, without gaps between: 104 px high and 44 px wide from 360 px of screen on
  (39 px at 320). The panel that replaces the pad after a question is as high, so that the board stays where it is.
- parts: 적을 때(8마리까지), 많을 때, 빨강, 파랑. review: small boards of wrong questions with hamsters, red and blue cell.
- tips: few → one figure or groups; many → remember the empty areas; ignore the cats until the colours come; say "빨강
  있음, 파랑 없음"; use the pale answers honestly when it is only a feeling.
- Owner of `src/games/art.tsx`: small pixel faces `HamFace`, `CatFace` (16 × 16 grid, crisp edges, readable at 40 px, in the
  colours of Hamchiz), used by rps too.

## 3. 인지

### rps — 가위바위보 (`.gm-rp-`), unit 점
I stand on the left, the other on the right. One hand is shown, the other is a question mark. **I must always win**: choose
the missing hand.
- Round 1: my hand is missing (choose the winner). Round 2: the other's hand is missing (choose the loser). Round 3: mixed.
  Which hand is missing is shown only by the question mark and a ring, together with the hand, never before.
- 실전: 40 s, 40 s, 100 s *(reported; the published picture fits)*. Question: 640 ms lead-in (both cards closed), then hand and
  question mark appear and the buttons open; after the answer 1000 ms, neutral. As many as possible.
- Rounds 1 and 2: the shown hand comes in runs of 1-3 equal hands, mostly 2, changing between runs. Round 3: the missing side
  changes in runs of 1, 2, 3, 2, … *(reported)*; the hand differs from the one before.
- Score = right minus wrong, not below 0. A draw is wrong.
- 연습: after a right answer 500 ms, after a wrong one 1100 ms with the right hand shown. Options: 라운드 (내 손 / 상대 손 / 섞기 / 전체),
  시간 (30초 / 60초; 전체 = 실전 lengths). Start: 내 손, 30초.
- Phone: cards and faces in the upper half (me = hamster, other = cat, labels 나 / 상대), three big buttons at the bottom, order
  가위 바위 보 as in the test, drawn hands plus words. Keys ← ↓ →. Hands clearly different in outline; own drawings.
- parts: 내 손, 상대 손, 바뀐 직후 (first question after the side changed). facts: 틀림 count, median time. review: table of the six
  cases (hand × side) with right/asked and time.
- tips: first who, then what; learn round 2 as its own reflex (주먹을 보면 가위); the first question after a change is the
  dangerous one; a wrong answer costs as much as a right one brings.

### numbers — 숫자 누르기 (`.gm-nu-`), unit 개
Round 1: wait, then tap the one number that lights up. Round 2: at the signal the pad is shuffled and a rule appears ("두 번:
3, 7 · 건너뛰기: 5"); tap 1 to 9 in order, some twice, some not at all.
- 실전: 60 s and 120 s *(reported; fits the published pictures)*. Ready phase 2000-2900 ms at random, a tap in it fails the trial
  ("너무 빨랐어요"). After a trial 1000 ms with 성공 or 실패 and why (the test shows this too), then 300 ms, next. A trial that is
  open when the round ends does not count.
- Round 1: fixed order 1-9. Round 2: new order each time; exactly three special numbers from 2-8, never two neighbours; half of the
  trials 2 × twice + 1 × skip, half 1 × twice + 2 × skip. The first wrong tap ends the trial. A row of dots shows how many taps are done.
- A tap in the first 100 ms after the signal is a guess and counts as "너무 빨랐어요": nobody reacts that fast.
- Score = successful trials of both rounds.
- 연습 options: 라운드 (불 켜진 숫자 / 순서대로 / 둘 다), 규칙 (두 번만 / 두 번 하나·건너뛰기 하나 / 실전), 시간 (30초 / 60초 / 실전). Start: 순서대로, 두 번만, 60초.
- Phone: pad at the bottom, 3 × 3 keys as large as fits (≈ 112 × 96 px), rule line of two pills directly above it (icon, word, big
  digits). Lit key: filled with the accent colour. Two thumbs must work: accept every pointer. Every accepted tap gives a short
  visible press.
- parts: 불 켜진 숫자, 두 번 누르기, 건너뛰기, 순서 (by the kind of failure: count trials that came far enough to contain it). facts: 너무 빨리 누름, median reaction in
  round 1. review: failed trials: pad order, rule, where it went wrong.
- tips: nothing is won by guessing the signal; read the rule for a second before the first tap and say it once ("둘 두 번, 다섯 빼고");
  look for the next number while tapping.
- `t.key` = array of taps; the bot gives them one after another.

### count — 개수 비교하기 (`.gm-co-`), unit %
Two clouds of words for one second, left one word many times, right its opposite many times. Which word appeared more
often? Letter size, density and meaning do not matter.
- 실전: 46 questions *(published)*, shown 1000 ms, 3000 ms to answer *(published)*, after an answer 350 ms, after time over 1000 ms. The first
  two are obvious, then counts of 15-45 a side with a ratio falling from about 1 : 1.2 to 1 : 1.1; four ties are mixed in, look
  like the rest and are not scored *(reported)*. Generate the counts freely inside this curve; do not use a fixed list.
- Words: at least 14 of our own pairs of opposites with the same number of letters (2), e.g. 낮과 밤 style pairs; positive and negative sides
  mixed left and right.
- Drawing: portrait. The picture uses the whole width (two halves of ≈ 180 × 400 px, a line between), three letter sizes 11 / 14 / 19 px,
  random places without overlap (gap 3 px), big ones first. Every word gets its size by chance *(reported)*: in about one
  question in ten the side with fewer words is the darker one, and 연습 says so after a mistake. 쉽게: equal shares. Draw on a canvas at device resolution **before** the
  second starts; the clock starts with the first painted frame. On small screens scale area and letters together, not below 10 px.
- Answer: two buttons with the two words, left and right as in the picture, visible but closed while the picture is shown.
- 연습 options: 보여 주는 시간 (1.5초 / 1초 / 0.7초), 난이도 (쉽게 / 실전 / 맞춤), 문제 수 (10 / 20 / 46). 맞춤 = staircase on the ratio: two right → closer, one
  wrong → wider. After a wrong answer the picture comes back with both counts until 다음; after a right one the counts for 900 ms.
  Start: 1.5초, 쉽게, 10.
- parts: 차이가 클 때 (ratio ≥ 1.15), 비슷할 때, 왼쪽이 많을 때, 오른쪽이 많을 때. facts: median time; a side that is preferred when wrong
  (from 8 such answers with 70 %) goes into advice. review: wrong ones with counts, drawn again on tap.
- tips: do not count; look at the middle line and take both halves in at once; forget the size of the letters, judge how close
  together the words are; decide at the first impression.

## 4. 분석

### rotate — 도형 회전하기 (`.gm-ro-`), unit 개
Turn the left figure into the right one with 왼쪽 45°, 오른쪽 45°, 좌우 뒤집기, 위아래 뒤집기. The figure does not move while you enter
steps; fewer steps are better.
- 실전: 2 rounds of 3 min *(published)*: letters (F G J L P R Q *(reported)*), then block figures. At most 20 clicks and 8 steps per question
  *(published)*: every operation, 하나 지움 and 전체 지움 costs a click; a 9th step costs nothing and says so. At 0 clicks only 제출
  works. After 제출 450 ms neutral, next. Right when the final look equals the target. 제출 stays closed while nothing was entered.
- Model: orientation (m, k), m = mirrored, k = angle in 45° steps clockwise; right k+1, left k−1, 좌우 m→1−m, k→−k, 위아래 m→1−m, k→4−k
  (mod 8). Breadth-first search over the 16 states gives all shortest answers (never more than 3). Questions need 2 or 3
  steps, about 55 % need 3, about 60 % a mirror; random start orientation; no question twice in a play.
- Block figures: our own patterns of 6-8 cells on a 4 × 4 grid, connected, without any rotation or mirror symmetry (test this).
- 연습 options: 도형 (글자 / 블록), 미리 보기 (켜기 / 끄기: a small live picture of the steps so far), 문제 수 (5 / 10 / 3분). Right with the shortest way: "3번, 가장 짧은
  길이에요", next after 1300 ms. Longer or wrong: what my steps really give, the target, one shortest way, until 다음. Start: 글자,
  켜기, 5.
- Phone: two pictures side by side (≈ 170 px), arrow between; one row of eight slots; bottom pad: four operation keys (icon + word), then
  하나 지움, 전체 지움 (asks for a second tap), 제출 (widest). Clicks left as a number that turns red at 5; nothing moves.
- parts: 글자, 블록, 뒤집기 있음, 돌리기만. facts: 평균 추가 단계. review: wrong and longer ones with both pictures and a shortest way.
- tips: never more than three steps; first question: mirrored or not (look where the tail of Q or the leg of R is); 180° = both flips;
  plan in the head first, corrections cost clicks.

### path — 길 만들기 (`.gm-pa-`), unit 점
A 5 × 5 field. Two or three travellers drive straight in from the edge; put diagonal fences into cells so that each leaves
exactly at its own goal. The smallest possible number of fences is shown.
- `/`: right→up, left→down, up→right, down→left. `\`: right→down, left→up, up→left, down→right. Both sides reflect; one fence may serve
  several travellers; they never collide. 20 ports around the field, none used twice.
- 실전: 5 min *(published)*, at most 48 puzzles *(reported)*; 20 clicks per puzzle, placing and removing cost one each *(published)*; after 제출 500 ms
  neutral. Solved with the minimum = 1 point, with more fences = 0.5, otherwise 0 *(own rule; the test says only that more costs points)*.
- Difficulty rises with the puzzle number: first 2-3 travellers with 2-4 fences, from 13 on mostly 3 travellers with 4-6.
- Puzzles: our own bank, made once by `scripts/gen-paths.mjs` (random ports, no traveller arrives by itself, solver finds minimum and
  number of minimal solutions) → `src/games/path/bank.json`, at least 600 puzzles by (travellers, minimum), small file. In play
  turned and mirrored at random (8 ways), colours and directions swapped. The solver is shared code with tests;
  `node scripts/gen-paths.mjs --check` tries every placement for the whole bank with separate code.
- 연습 options: 난이도 (쉽게: 2명 / 보통 / 어렵게), 시간 (제한 없음 = 10 puzzles / 3분 / 5분). After 제출 the routes are drawn: right → next after 900 ms; more than
  needed or wrong → my fences / a minimal answer (the one closest to mine), 다시 해 보기 (not scored), 다음. Start: 쉽게, 제한 없음.
- Phone: field as large as fits (cells ≈ 62 px), ports in a ring around it with traveller and goal pictures, matched by colour **and**
  shape (three little hamsters with vehicles and their burrows, or similar; own drawings). Input: two big keys choose the fence `/` or
  `\`, a tap on an empty cell puts it, a tap on a fence removes it; a short diagonal stroke inside a cell puts the drawn
  direction (across a placed fence it turns it, for two clicks). 제출 in the same row. Info line: 최소 n · 놓은 n · 남은 클릭 n.
- parts: 2명, 3명, 울타리 4개까지, 5개 이상. facts: 최소로 푼 수. review: missed puzzles with a minimal answer.
- tips: trace with the finger first; neighbours sides need one turn, opposite sides two; fewer fences than turns means one is shared; do not
  stay at one puzzle for a minute.

### potion — 마법약 만들기 (`.gm-po-`), unit %
Four ingredient cards, one to three of them lit. Will this mix give a blue or a red potion? The result is shown every time; over the
play one learns what each mix usually gives.
- 14 mixes (4 single, 6 pairs, 4 triples) *(published)*. In every play each mix gets a hidden usual colour at random. 실전: 100 questions
  *(published)*, 3000 ms each, result 1100 ms, time over 1000 ms without a result *(reported)*.
- Results (after what practice sites do; the real probabilities are not published): triples always the usual colour; singles and pairs give the other colour
  now and then: with a chance of 22 % their very first result is an exception, and after at least two usual results a short run (1-3) of
  the other colour begins with the same chance; at most two exceptions of either kind per mix. A run can draw level with the usual
  colour but never overtake it. So neither the first nor the last result alone is a good guide (≈ 86 points each, see the
  test). One or two mixes have no usual colour (blocks of 2-3 that change): they cannot be learned and are left out of the score.
- Order: each card lit with chance 0.3; never none, never all, never a mix of the last five questions (with
  6가지: of the last two).
- Score = 잘 고른 비율: of the answered questions in which one colour had come more often **so far** for this mix, the share in which that colour
  was chosen. facts: 실제로 맞은 비율. A miss by chance never costs anything. A play that was left before anything could be judged counts
  as practice (`answered`) but leaves no result.
- 연습 options: 섞는 가짓수 (6가지 / 14가지), 예외 (없음 / 가끔), 문제 수 (30 / 60 / 100). Start: 6가지, 없음, 30. A small line tells "처음 나온 조합이에요" and
  "드문 결과예요".
- Phone: the four cards 2 × 2 (≈ 140 px, own pictures: four ingredients of different shape, dark when not lit), the result appears **between**
  cards and buttons while the lit cards stay visible. Two buttons: 파란약 left, 빨간약 right, with different bottle shapes. Keys ← →.
- parts: 하나, 둘, 셋 켜짐, 앞 절반, 뒤 절반. review: sheet of all mixes: mini cards, results in order, usual colour, how often I chose it once it
  could be known; missed ones first.
- tips: a mix is one picture, not a sum of cards; stay with the colour that came more often, one odd result changes nothing; three cards
  never surprise; always answer, a time-out hides the result.
