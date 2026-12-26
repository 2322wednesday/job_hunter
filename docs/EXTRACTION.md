# From a scanned book to a question pack

The books are commercial works. **Nothing taken from them may enter this repository**: page pictures,
extracted questions and packs live in `pack-data/` (git-ignored here).
Examples in this document are invented.

```
pack-data/
  taxonomy.json               exam areas and question types shared by all books
  books/<book>/book.json      title, page folder, units, answer key (section 1)
  books/<book>/raw/*.json     the extracted questions, one file per unit or part of a unit  ← what you write
  books/<book>/remarks.json   which flags were looked at, and the notes for the learner       (made by notes.py)
  pages/<folder>/pNNN.png     page pictures as stored in the PDF (cut-outs come from here)
  read/<folder>/pNNN.png      the same pages, 1560 px high, with a ruler             ← what you read
  contact/<folder>_A-B.png    18 pages per sheet
  packs/<book>.jhpack         built packs, index.json lists them                      (made by build.mjs)
  tools/                      work orders, workflows and notes (pack-data/README.md says in which order)
  batches/ work/ cache/       work orders, scratch folders, cut pictures: made again when needed
```

Needed: Node 24 and `npm install`; Python 3 with Pillow and `pdfimages`, `pdfinfo` (Debian: `poppler-utils`) for
`pages.py`; `npx playwright install chromium-headless-shell` for the previews. The scripts look for the data in
`pack-data/`, or in the folder named by `PACK_DATA`.

`p` always means the PDF page (= NNN in the file name), never the printed page number.

## 1. Adding a book

1. `python3 scripts/pack/pages.py srcs/<file>.pdf <folder>` (an ASCII folder name).
2. Go through the contact sheets, write down every unit (section) with its question numbers, question pages,
   solution pages and **answer key**, and note missing or doubled pages. The key must be read independently of
   the extraction: `check.mjs` compares the two.
3. Write `books/<book>/book.json` (below). `<book>` is a short permanent key (2–4 letters). Question ids are
   `<book>-<unit>-<no>`; the learner's records hang on them, so **unit ids and numbers never change** after
   the first release. New types go into `taxonomy.json`; reuse the existing ones whenever they fit.
   `node scripts/pack/check.mjs <book>` says what is wrong in `book.json` and which questions are still missing.
4. Extract (section 2), check, preview; have somebody else verify (section 4). `python3 -I pack-data/tools/batches.py` makes
   work orders of about 20 questions from `book.json` for this.
5. `node scripts/pack/build.mjs <book>`, commit and push `pack-data`. The app then offers the update.

### book.json

```jsonc
{
  "id": "xy",                       // = the folder name
  "title": "예시 GSAT 문제집",        // full title, on the page 문제팩
  "short": "예시 문제집",             // stands before the section of every question: "예시 문제집 · 실전모의고사 1회 수리 07번"
  "pages": "mybook",                // folder name given to pages.py
  "hint": "Solutions have two columns: left one first.",   // for the work orders; may be left out
  "units": [ {
    "id": "m1su",                   // small letters and digits
    "section": "실전모의고사 1회 수리", // as the learner reads it
    "numbers": ["01", "02", "03"],  // as printed, in printed order
    "q": "71-73", "sol": "378",     // PDF pages of the questions and of the solutions ("" = on the same pages)
    "about": "응용계산 01-02, 자료해석 03",  // types and peculiarities, for whoever extracts
    "key": "35?",                   // the answer key: one digit per question, "?" = the book prints none
    "exam": {"title": "예시 모의고사 1회 수리", "area": "gsat-su", "minutes": 30}   // printed mock tests only; area = id in taxonomy.json
  } ]
}
```

When the packs are built: math questions get versions with other numbers for solving them again (docs/TWINS.md).

## 2. Extracting

Read the pages in `read/`, write `books/<book>/raw/<unit>.json` (or `<unit>.a.json`, `<unit>.b.json` … when a
unit is split; at most about ten questions per file, and a group stays in one file with all its questions). Work
through a few questions at a time: write, check, preview, compare, go on.

| Tool | Use |
|---|---|
| `node scripts/pack/check.mjs <book> <file> …` | format, formulas, answer key, table shapes, boxes. Must end with 0 errors; look at every warning |
| `node scripts/pack/preview.mjs <book> <file> --out <dir> [--no 01,02]` | PNGs: the question and the solution as the phone shows them, beside the original cut-outs. **Look at them** |
| `node scripts/pack/text.mjs <file> [--no 01,02] [--answers]` | the questions as plain text, without or with answers and solutions, for proof-reading |
| `node scripts/pack/zoom.mjs <book> <p> x0,y0,x1,y1 <out.png>` | an enlarged part of a page, for small print, fractions, exponents and chart labels |

### The file

```jsonc
{
  "unit": "m1su",
  "groups": {                       // only for data or a passage SHARED by several questions
    "10-11": {
      "blocks": [ {"k":"p","t":"다음은 A 도서관의 연도별 대출 권수에 대한 자료이다. 각 물음에 답하시오."}, {"k":"table", …} ],
      "scan": [ {"p":71,"box":[115,310,1024,722]} ]
    }
  },
  "questions": [ {
    "no": "10",                     // the number in book.json (as printed: "01")
    "page": 64,                     // printed page number, when there is one
    "type": "gsat-data",            // taxonomy.json
    "sub": "자료 이해",              // one of the type's "subs"; leave out when the type has none
    "level": 2,                     // only when the book prints a difficulty (★ = 1, ★★ = 2, ★★★ = 3)
    "group": "10-11",               // only when it uses a group
    "stem": "다음 중 자료에 대한 설명으로 옳지 __않은__ 것을 고르시오.",
    "body": [ … ],                  // everything between the question sentence and the choices
    "choices": [ {"t":"2024년 대출 권수는 전년 대비 10% 이상 증가하였다."}, … ],
    "answer": 3,                    // 1-based
    "sol": [ … ],                   // the book's explanation, complete
    "tip": [ … ],                   // shortcut boxes ("빠른 문제 풀이 Tip", "치트키 풀이" …)
    "scan": [ {"p":72,"box":[…]} ],     // where the question stands on the page(s), in reading order
    "solScan": [ {"p":378,"box":[…]} ], // where its solution stands
    "flag": "…",                    // only for something that looks wrong or unreadable IN THE BOOK (for us, not shown)
    "fix": "…", "note": "…"         // later, from the flags: our own words for the learner about a slip of the book, see below
  } ],
  "img": { "10-chart": {"p":71,"box":[118,300,1022,640]} }   // every picture used in this file
}
```

### Blocks

| Block | For |
|---|---|
| `{"k":"p","t":"…","a":"c"}` | a paragraph (`a`: `l` `c` `r`, left out = left) |
| `{"k":"box","title":"보기","b":[blocks]}` | anything framed: 〈보기〉, 〈조건〉, a framed passage, a chain of symbols. Title without brackets |
| `{"k":"list","items":[{"m":"ㄱ.","t":"…"}]}` | items with their printed marker (`ㄱ.` `a.` `•` `(가)`) |
| `{"k":"table","title":"[…]","unit":"(단위: 명)","head":[[…]],"rows":[[…]],"note":"※ …"}` | tables, always as text. A cell is a string or `{"t":"…","cs":2,"rs":2,"h":true,"a":"l"}` (`cs`/`rs` = column/row span, `h` = shaded header cell inside the body) |
| `{"k":"grid","rows":[["AB12","→","□","→","12AB"],["","","↓","",""]]}` | flow charts of symbols and letters (도식추리), numbers arranged in a figure: centred cells without lines, `""` for an empty place |
| `{"k":"img","id":"…","alt":"…","title":"[…]","data":{table}}` | charts, drawings, figure puzzles |

### Rules

**Text**
- Copy what is printed, word for word, including unusual wording. Do not improve, shorten or translate.
- Join lines that only broke at the page margin. Keep real paragraphs apart.
- Leave out: question numbers, circled numbers of the choices, difficulty stars, page headers and footers, time
  marks, references to other pages, publisher notes such as "2025 하반기 기출 키워드".
- Inline markup: `**bold**`, `__underlined__` (printed underlining such as __않은__), `~~struck out~~` (cases a
  solution crosses out), `$…$` formulas, a real line break `\n`. The stem is shown bold anyway: no `**` around it. `____` = a blank to fill in.
- Formulas with fractions, roots, powers, indices or Greek letters: `$\frac{3}{4}$`, `$2^{10}$`, `$\sqrt{2}$`,
  `$_{5}C_{2}$`, `$x^2+3x$`, `$\begin{cases} … \\ … \end{cases}$`. Unknowns: `$x$`. Hangul inside: `$\frac{\text{거리}}{\text{속력}}$`.
  Plain arithmetic stays plain text with spaces around the signs so that it can wrap on a phone:
  `7,300 × 0.6 = 4,380명`. Use × ÷ − ≤ ≥ ≠ → as characters. A literal dollar sign is `\\$` in JSON.
- A number series (수열) is one centred paragraph in a box, with wide spaces (space + U+2003) between the terms and
  no-break spaces inside `( )`.
- Write symbols as Unicode: □ ■ △ ▲ ○ ● ☆ ★ ◇ ◆ ♤ ♡ ♧ ◎ ▽ ⇒ ∧ ∨ ~. Something without a character becomes a picture.

**Questions**
- An instruction for several independent questions ("[01–03] 다음 도형에 적용된 규칙을 찾아 …") is the stem of each.
  Only shared data or a shared passage makes a group; the introduction of the shared data is the group's first
  paragraph, and each question keeps its own stem.
- Every question must be solvable from stem + group + body + choices alone.
- Choices in two printed columns with headings: repeat the headings in each choice, `"㉠ 12 · ㉡ 30"`.
- Choices that are small tables: write them as text in the same way (`"전제1: … \n결론: …"`), or as pictures.
- 전제/결론 tables: a table without head, first cell `{"t":"전제1","h":true}`; the blank is `____`.

**Solutions**
- Complete, with calculations, tables and "오답 체크" parts. Headings inside: a paragraph `"**오답 체크**"`.
  Leave out the header line (number, type, "정답 ③").
- When the book has no solution for a question, solve it, check the result in a second way, start the text with
  `(책에 해설이 없어 새로 풀었습니다.)` and say so in `flag`.
- A rule box printed once for a set (도식추리) is repeated in the solution of every question of the set.
- A framed result (□ around the answer) becomes bold.

**Pictures**
- Boxes are `[left, top, right, bottom]` in the pixels of the `read/` page; read them off the ruler. Go around
  the picture with a few pixels of air and nothing else: no caption, unit line, question number, circled number or
  neighbouring text. The builder moves each edge to the nearest empty line (up to 20 px) and trims.
- Captions, units and notes of a chart go into `title` / `unit` / text, not into the picture, when they stand
  outside it. Legends and axis labels belong to the picture.
- Charts side by side: one picture each (a phone is narrow).
- A chart with printed values also gets `data`: the same values as a table, so that nobody has to read tiny labels.
- Figure puzzles: the whole 3×3 box is one picture; every choice is its own picture without its number.
- `alt` says what is shown ("2019~2023년 매출액 막대그래프"), without giving the answer away.
- Never draw or repair pictures; if one is damaged, `flag` it.

**scan / solScan**
- From just above the question number to just below the last choice (or the end of the solution), the full width of
  the text column. A question that goes on in the next column or page has several boxes. With a group, `scan` of the
  question holds only its own part.
- One or two empty lines more or less do not matter, but the first and last line must not be cut.

**Mistakes in the book**
- Copy them, and say so in `flag`. Correct one only when the question cannot be solved otherwise; then `flag` what
  you changed and why.

**Notes for the learner** come last, when a book is finished: go through all flags (`pack-data/tools/notes.py` and
`notes-workflow.js`) and write one or two short 해요체 sentences where a slip can mislead:
- `fix` stands under the question sentence, before the answer: the slip is in the question, and without the remark a careful
  learner misreads it or finds no answer (a missing condition, the wrong blank named). It must not give the answer away.
- `note` stands under the solution: somebody who compares the solution with the question would stumble (a wrong number, the
  wrong name, a claim that is false), or the text of the question had to be changed.
- A mere typing error gets neither.

## 3. Typical slips

- 3/8, 5/6, 1/7 and commas in small tables: compare with the solution, which often repeats the numbers, and use zoom.
- A row or column missing in a wide table; units printed in the head; a second table under the first.
- Text of a neighbouring question in a picture; the last line cut off.
- 〈보기〉 on the next page forgotten; the second half of a solution in the next column forgotten.
- `않은` / `않는` and `모두` lost in the stem.
- Answer copied from the row above in the key table.

## 4. Verifying

Somebody who did not extract the questions takes the rendered text and:
1. solves each question from the text alone, before looking at the answer, and compares with the key;
2. compares every number, name and choice with the page picture;
3. looks at every picture and cut-out in the preview;
4. corrects the raw file, and notes what was wrong.

A different answer in step 1 is nearly always a slip in the text, not in the book.
