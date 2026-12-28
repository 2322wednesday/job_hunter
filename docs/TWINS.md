# Twins: the same question with other numbers

A learner who meets a math question again often remembers its answer. A **twin** is the same question with other numbers:
new values in the text, new choices, a new answer, and a solution that fits them. The words stay those of the book.

One Python function per question works out everything that follows from its numbers. `scripts/pack/twins/kit.py` calls it
once with the numbers of the book, where it must give back the text of the book letter by letter, and then with drawn
numbers, 8 versions per question (6 of a question with statements about a table).

- The functions hold text of the books, so they live only in `pack-data/twins/<book>/<name>.py` (private), never in this
  repository. The example below was written for this page.
- `node scripts/pack/twins.mjs` checks the versions like a pack, packs them into `pack-data/packs/twins.json` and lists the
  file in `pack-data/index.json`; the app shows them when a question comes up again (SPEC, section 4).
- `scripts/pack/twins/sample.py` does the same for the questions of the app's own sample: seventeen more examples, five of them
  about tables. After a change: `node scripts/pack/twins.mjs --sample`. The kit has tests: `python3
  scripts/pack/twins/test_kit.py`, `test_tables.py` and `test_quick.py`; `npm test` runs them, too.
- The same functions hold the **quick solution** of the question, see below.
- A version is known by a number made from its words. Change a function, and its versions are new ones; an answer that was
  given to an old one stays with the old one.

```
run=scripts/pack/twins/run.py
python3 $run text  <id>…            the question of the book as Python text: copy from here
python3 $run pictures <folder> <id>…  its pictures as files, to look at them
python3 $run check <file.py>|<id>…  makes all versions, reports mistakes (✗) and hints (!); --kept lists the numbers that stay
python3 $run show  <id> 1 2         versions 1 and 2 with answer and solution (0 = the book)
python3 $run blind 3 <id>…          version 3 without answer and solution; `key 3 <id>…` prints its answers
python3 $run quick <id>… [0 3 5]    question, choices and quick solution, in all versions or in these; check --quick names those without one
```

## An example

> 어느 동아리의 작년 회원은 모두 80명이었다. 올해 남자 회원은 10% 늘고 여자 회원은 5% 줄어 전체 회원이 2명 늘었다. 올해 남자
> 회원은 몇 명인가? — ① 40명 ② 42명 ③ 44명 ④ 46명 ⑤ 48명
>
> 작년 남자 회원을 $x$명, 여자 회원을 $y$명이라고 하면 $x+y=80$, $0.1x-0.05y=2$이다. 두 식을 연립하면 $x=40$이므로 올해
> 남자 회원은 40 × 1.1 = 44명이다.

```python
from kit import *


@twin('xx-demo-01')
def _(r):
    total, up, down = r(80, 60, 400, 20), r(10, 5, 30, 5), r(5, 5, 30, 5)   # book value, from, to, step
    men = r(40, 20, 300, 20)
    women = total - men
    more = men * pct(up) - women * pct(down)
    now = men * (1 + pct(up))
    need(women >= 20, whole(more, now), more >= 1, up != down)               # numbers fit for the question
    check([m for m in range(total + 1) if m * up - (total - m) * down == 100 * more] == [men])   # another way
    return Twin(
        now,                                                                 # the right answer
        near(men, now - 2, now + 2, now + 4, women, now - 4, men + more, now + 8),               # wrong ones
        {'80': total, '10%': up, '5%': down, '<2>명': more, '0.1': pct(up), '0.05': pct(down), '=<2>$': more,
         '40': men, '1.1': 1 + pct(up), '44': now},
        let={'x': men, 'y': women},                                          # so that the equations are checked
    )
```

## Drawing numbers

- `r(book, from, to, step)` or `r(book, [list])` (numbers, decimals as text, words); `r.some(book_list, pool)` different ones
  out of a pool; `r.mixed(list)` another order. All are exact: whole numbers, `F(3, 5)`, or `'0.6'` as text, never floats: divide
  with `F(a, b)`, since `a / b` of two whole numbers is a float. `pct(20)` is 1/5, `int(round(x, -1))` rounds to tens.
- Draw what the author of the question chose, and compute the rest. It is often easier to draw the **answer** and to work
  back to the given values (above: `men` is drawn, `more` computed), because then the results are whole.
- `need(…)` throws unfit numbers away. Everything the text or the solution **claims** has to be in it: whole results where
  the book has whole ones, "A is faster than B", the case that applies, which one is larger, what is rounded up, that a
  person is counted once. Ask of every sentence: is it still true? (All conditions of one `need` are worked out before the first
  is looked at; one that fails without another belongs into a second `need`.)
- Sizes stay like in the book and in life (no 3,000-person team, no 400 km/h bicycle, no salt water of 70%). It must not
  become harder: the same number of digits, the same kind of fraction, results as round as those of the book.
- Two different quantities must not get the same value when the reader could mix them up.
- A wrong way must not lead to the right choice: half of the calculation, the row above or below, the month before, the second
  largest instead of the third, a number that is printed beside the blank. In the book they do not, so test it:
  `need(ans not in (half, first))`, `need(all(rounded(rate(i), 1) != ans for i in others))`.
- At least 6 different answers in 8 versions; `few='…'` in `@twin` when that is impossible (days of the week).

## Putting them into the text

The names `right`, `at`, `places`, `mark` and `marks` belong to the kit in templates: do not use them for other things.

`nums` maps a number **of the book** to its new value, in all parts (question, table, solution, tip):

| key | stands for |
| --- | --- |
| `'500'` | every 500 |
| `'20%'`, `'총 20'` | 20 with exactly this after or before it; the longer key wins |
| `'_{<6>}'`, `'× <5>}'` | the number in `<…>`, when the key shows several numbers or marks |
| `'2/5'` | a whole `\frac{2}{5}`: a value `F(…)` is reduced, a pair `(a, b)` is written as it stands |

- Values take the look of the number they replace (thousands separator, decimals). `approx(x)` rounds to the decimals of the
  book, `approx(x, 1)` to one. Particles after a number, a mark (②가, ③이) or a `[[name]]` (은/는, 이/가, 을/를, 과/와, 으로/로,
  이라고/라고, 이라는/라는, 이었/였) follow what is written there now; behind a bracket or in a text that Python builds,
  `josa(value, '은')`, also `josa(n, '이에요')`.
- One number, two meanings: 20% and 20분 need two keys. If both really are the same quantity, say `same='20'`. Equal numbers
  without a unit (`= 6` twice, for two things) are the most frequent mistake: give them longer keys or write the sentence as
  a template.
- `keep='2024년 100 1개씩'` in `@twin`, or a list when a key holds spaces: numbers that stay. Every number of the text must be
  in `nums` or `keep`; "× 100" and "100%" stay by themselves. Do not keep a number because it is hard to compute.
- Numbers in words (두 배, 절반, 세 명, 첫째) are not found by the kit: keep the quantity, or change the words.

A **template** replaces a part where mapping is unclear, or where the sentence itself depends on the numbers:

- `sol=['… [[a + b]]명 …', …]` the whole solution; `sol={2: '…'}` only block 2 (0 is the first); also `stem=`, `body=`,
  `tip=`. `edit={'words of the book': 'other words [[x]]'}` replaces a phrase everywhere, also in the labels of a table.
- `[[expression]]` is worked out in the function: numbers get separators, `F` becomes a fraction (`[[dec(x)]]` a decimal,
  `[[frac(a, b)]]` an unreduced fraction, `[[signed(x)]]` +3 or −2, `[[plain(x)]]` no separator, `[[approx(x, 1)]]`).
  Numbers outside `[[…]]` follow `nums` and `keep`.
- Blocks: `ul('…', ('①', '…'))`, `box('title', '…')`, `tab(rows, head)`, `grid(row, row)`. Two spaces = the wide gap between
  numbers in a row.
- The number of terms may depend on the values: build lists with Python, e.g. `'  '.join(f'[[s[{i}]]]' for i in range(7))`.

With the numbers of the book the result must equal the book. Only when the book has a misprint or a picture that shows its
numbers, give another text and say so: `new='misprint in the 5th fraction'`. A question with a `note` or `fix` (our remark
on a slip of the book) needs `note=''`/`fix=''` when the twin no longer has the slip, or a text that fits. Tidy wording is
no reason for `new`.

Pictures cannot be redrawn. One in the solution that shows numbers of the book is left out and said in words, as a list or
as a table (`new='tree diagram with the old numbers → list'`); one that still fits stays (`pictures='shows no numbers'`). A
question whose own picture holds numbers that would have to change: write the picture as text or a table if that is just as
clear, otherwise `skip`.

## Series questions

`terms=[17, 25, …, None]` are the numbers of the framed row in order, `None` for a blank; fractions as `F(16, 3)`, unreduced
ones as `(2, 4)`. Compute them from the first terms and the rule, so that the book's row proves the rule. The rule stays, its
starting values and steps change. `check()` is not needed then. Make sure that the new row does not follow a second, simpler
rule with another answer, and that it does not become flat or negative where the book's is not.

## Choices

- `near(…)`: six to ten wrong values, typical mistakes first (forgot a step, the other person, the percentage of the wrong
  base), then neighbours; some below and some above the answer. `around(5)`: equal steps. `fracs(traps…)`: fractions.
  `texts(…)`: words. `listed(…)`: words with an order (years, months, the names of a table), five of them in this order;
  with exactly five they are always the choices, as in the book. Several numbers in one choice: `ans` and the wrong values are
  tuples in reading order.
- `near(…, lo=0, hi=100)`: limits, for a share.
- `near(a, b, …, must=2)`: the first two are always among the choices, because the solution speaks of them.
- Look at the choices of the book and make the same kind: a wrong value must be possible (no half persons, nothing below 0).
- Order and the place of the right answer are handled by the kit, and their number: as many as in the book.
- The places of the choices change. Where the solution names one ("정답은 ③번", "④를 고르기 쉽다"), write a template with
  `[[right]]`, `[[at(value)]]` or `[[places(lambda v: v > 10)]]`. When it picks the answer because it is the only multiple of 7
  among the choices, give `only=lambda v: v % 7 == 0`, so that this stays true.
- A list of remarks on wrong choices (`① 40명은 …`): `traps((men, '[[men]]명은 작년의 수이다.'), …)` as a block of the solution puts
  each remark under the mark that its value has now, and leaves out those whose value is not among the choices.

## Questions about tables and charts

The numbers of the table change, and with them everything that is said about it. Three things are new: `tables=`, `says=`
(instead of the answer and the choices) and the comparing functions.

> | 센터 | 2023년 | 2024년 |
> | --- | --- | --- |
> | 가 | 1,200 | 1,380 |
> | 나 | 800 | 1,000 |
> | 다 | 1,500 | 1,440 |
>
> 센터별 출고량(상자)에 대한 설명으로 옳지 않은 것은? — ① 2024년 출고량이 전년보다 줄어든 센터는 한 곳이다. ② 나 센터의 출고량
> 증가율은 20% 이상이다. ③ 2024년 출고량은 가 센터가 가장 많다. …
>
> 2024년에는 다 센터가 1,440상자로 가장 많으므로 옳지 않은 설명이다. **오답 체크** ① 1,500상자에서 1,440상자로 줄어든 다 센터뿐이므로
> 옳은 설명이다. ② (1,000 − 800) ÷ 800 × 100 = 25%로 20% 이상이므로 옳은 설명이다. …

```python
@twin('xx-demo-02', keep='years')
def _(r):
    odd = r.odd(3, 1, 2)                                           # which statement is to be the wrong one this time
    old = r.like([1200, 800, 1500], 15)                            # up to 15 % more or less, as round as in the book
    first = r(1380, 1050, 1700, 10)                                # 가 센터 in 2024
    last = first + r(60, 30, 200, 10) * (1 if odd == 3 else -1)    # 다 센터: ahead of 가 only when 3 is to be wrong
    limit = r(20, [15, 20, 25, 30])
    rate = limit + r(5, [3, 5, 8, 10]) * (-1 if odd == 2 else 1)   # 나 센터: below the limit only when 2 is to be wrong
    new = [first, old[1] * (1 + pct(rate)), last]
    need(whole(new[1]), rate > 0)
    names, less = ['가', '나', '다'], [i for i in range(3) if not larger(new[i], old[i], 2)]   # too close to see: drawn again
    most = top(new, 2)
    need(less, most == (2 if odd == 3 else 0))
    n = r.claim(len(less), 1, 2, 3, true=odd != 1)                 # what statement 1 says: right, or on purpose wrong
    return Twin(
        tables=[list(zip(old, new))],                              # rows of the first table, labels left out
        says=[
            say('2024년 출고량이 전년보다 줄어든 센터는 [["한 두 세".split()[n - 1]]] 곳이다.', n == len(less),
                '[[", ".join(f"{old[i]:,}상자에서 {new[i]:,}상자로 줄어든 {names[i]} 센터" for i in less)]][["뿐" if len(less) == 1 else ""]]이므로 {옳은|옳지 않은} 설명이다.'),
            say('나 센터의 출고량 증가율은 [[limit]]% 이상이다.', above(rate, limit, 4),
                '([[new[1]]] − [[old[1]]]) ÷ [[old[1]]] × 100 [[about(rate, 1)]]%로 [[limit]]% {이상|미만}이므로 {옳은|옳지 않은} 설명이다.'),
            say('2024년 출고량은 가 센터가 가장 많다.', most == 0,
                '2024년에는 [[names[most]]] 센터가 [[new[most]]]상자로 가장 많으므로 {옳은|옳지 않은} 설명이다.'),
            …
        ],
    )
```

**Tables.** `tables=[…]` holds the numbers of all tables and charts of the question in order (`shared`, then `body`): a list of
rows for each, without the labels; `None` for a table, a row or a number that stays. Labels, years and notes stay. A total is
computed (`sum`), never drawn; the kit reports a row or column that adds up in the book (also a subtotal, or shares that make
100) and no longer does. Work with the values as they are printed: a value that the reader sees as 23.7 is `F('23.7')` in every
formula. A dash and a 0 stay what they are (`r.like(0)` is 0): the reader takes them for "nothing", and so do the statements.
A cell that the question leaves blank (`(   )`, A, B) stays blank; its value appears in the solution only.

**Charts** are pictures in the book. When their numbers change, the app draws them (docs in `src/lib/chart.ts`): nothing to
do but to give the numbers. Look at the pictures (`run.py pictures`) all the same. What only the picture says goes into
`charts={'f3m': {'title': '2015년'}}`. A picture without known numbers cannot change; when the question needs its numbers, `skip`.

**Charts as choices** ("바르게 나타낸 그래프는?"). The choices of the book are five pictures; the app draws those of a version:

```python
    ups = [rounded(F(b - a, a) * 100, 1) for a, b in zip(v, v[1:])]     # as they stand in the right chart
    …
    return Twin(ups, graphs(turned, swapped, other_base, one_off, …, kind='bar', x=['2월', '3월', '4월'], unit='(단위: %)', digits=1), tables=[[v]], …)
```

- `ans` and each wrong chart are the values from left to right; of several series (`names=['남성', '여성']`) a list for each.
  Round them first. `kind`: bar, line, pie, stack; `flat=True`: the bars lie; `mark='%'` behind every value; `title=` when the
  pictures have one. Every value is printed in the chart, also when the book only draws a scale; bars stand on zero, and a line
  that crosses zero gets a thin line there with a 0.
- Take kind, names and unit from the pictures (`run.py pictures`). Their words (`alt`, in `run.py show`) hold the values; the kit
  compares `ans` with those of the right one, and more generously where they were only read off the scale.
- The wrong ones make the question. See what is wrong in those of the book: usually one or two values, and never one that a
  glance at the table excludes. Give six to eight of that kind, each with one or two wrong values, in different places: the
  share of another total, the rate on the wrong base, a sign turned round, two years exchanged, a slip in one calculation. The
  kit chooses four of them, also puts two mistakes into one chart, and sees to it that comparing the five does not give the
  right one away. No wrong value may be right by rounding (nor so near that the eye takes it for a rounding). Shares that make
  100 in the right chart make 100 in the wrong ones.
- The learner calculates only where the charts differ, and the solution shows it. `[[steps(hows)]]` writes "2022년은 600 × 0.35 =
  210명이므로 ②, ⑤를 소거한다. 2023년은 …" for the charts of the version, with as few calculations as can be: `hows` has the way
  to each value, `'2022년은 600 × 0.35 = 210명'`, in the order of `x` (`None`: not to be calculated). After it: "따라서 정답은
  [[right]]임을 알 수 있다". A test gets the values of a chart: `[[places(lambda v: moves(v) == way)]]` are the charts that go up and
  down like this, `steps(hows, lambda v: moves(v) == way)` goes on with those only, and `only=lambda v: moves(v) == way` makes
  sure that there is only one.

**Statements.** One `say(text, truth, why)` for each, in the order of the book; the kit places the choices, finds the answer and
puts the solution together in the way of the book (the answer first and the others under **오답 체크**, or all in order).

- `truth` is worked out from the numbers, never written down. Exactly one statement must fit the question ("옳지 않은 것"), and
  not the same one in every version: at least three different ones in six versions, better four or five. `r.like` alone rarely
  does that. Steer: `odd = r.odd(book, …)` draws which one it is to be (first the one of the book, then those that can be it),
  and the numbers, limits and claims are drawn so that this one tips over **and the others do not**, as in the example. A
  function that only draws and hopes takes seconds instead of milliseconds and always finds the same easy statement.
- Three ways to tip a statement: another limit (`20% 이상` → `25% 이상`), another claim (`r.claim(d, d + 60, true=odd != 2)`:
  what the text says about a value, true or not), other numbers in the table (the rank changes). Keep the wrong claims near the
  truth and typical: the wrong base, the other year, 감소 instead of 증가.
- `why` is one text for both cases: `{이상|미만}이므로 {옳은|옳지 않은} 설명이다` shows the first word when the statement is true. Where
  the way of explaining differs, build the text with Python. It has to prove the point with the numbers of this version, also
  when the book proves it with a trick that no longer works. Names, years and words like 가장 or 유일 in it depend on the numbers,
  too: `[[names[most]]]`, not 다 센터. (The kit knows only that 옳은/옳지 않은, O/X and Y/N have to fit.)
- The kit adds "(정답)" to the right one where the book does; leave it out.
- When the solution of the book says nothing about a statement, write the short sentence that is missing and add `silent=True`.
- When the solution holds more than these explanations, give all of it: `sol=['…', ODD, '**오답 체크**', REST]`.
- The learner meets the statements again and again, so their words alone must not tell whether they are true. When "2분기" is right
  in every version and "3분기" always wrong, the table is not needed any more: let the right quarter change, too, and let the
  same limit or claim be right in one version and wrong in another.
- No statement may hang on rounding: a share that is printed as 10 → 10 has neither risen nor fallen.
- Statements with letters (ㄱ, ㄴ, ㄷ or a, b, c in a box, choices like "ㄱ, ㄷ") work in the same way; there any number of them may
  fit, and the kit makes the five sets. "따라서 옳은 것은 ㄱ, ㄷ이다" in the solution of the book gets the letters of the version by
  itself; in a text of your own they are `[[those]]`.
- `[[mark(3)]]` is the mark of the third statement of the book, for a tip that speaks of it, `[[marks(2, 4)]]` those of two, in the
  order in which they stand now.

**Comparing** throws numbers away that are too close, so that rounding in the head leads to the right answer:
`above(x, 20, gap)` 이상, `not above(…)` 미만, `larger(a, b)`, `top(row)`, `bottom(row)`, `ranks(row)` (places, largest first),
`moves(row)` → `'+−+'`, `rising`, `falling`, `way(old, new)` → 증가/감소. `gap` is in percent; for a rate that must be
calculated take 2 to 5. `about(x, 1)` writes `= 25` or `≒ 22.6`, `about(x, 1, True)` `= 25.0`. A statement that is true with exactly equal values ("20% 이상",
the rate is 20%) is only right when the book does the same. Compare with the limit that the text shows: for "TV의 3배 이상"
`above(F(ac) / tv, 3)`, not `above(ac, 3 * tv)`; the kit looks for the 3.

**Values that are read or calculated** ("몇 %인가?") are ordinary questions with `ans`, `near(…)` and `check(…)`, plus `tables=`.
Build the table from the answer, so that the result is as round as in the book. For the first year in which something happens,
`check` by going on year by year. An answer below zero ("−4%") is given as it is, −4; when every choice of the book stands behind
a minus sign, the number behind it will do, too.

**Two questions on one table** are written together, and get the same table in every version:

```python
@twin('xx-m1-14', 'xx-m1-15', keep='years')
def _(r):
    …                                   # draw once; need(…) for both
    return Twin(…), Twin(…)             # each with the same tables=
```

**Realistic.** Shares add up to 100 (`r.parts`), a part is smaller than the whole, men and women make the total, a rate that the
table prints belongs to the values beside it. A series that grows steadily in the book still looks like one. The words keep
their sense: "큰 폭으로 증가", "꾸준히", "가장". `keep='years'` keeps years, quarters and months; but a year that is the *result*
of a comparison ("가장 많은 해는 2021년") is computed: `[[plain(2019 + top(row))]]`, or `[[names[i]]]` for a name. A line that names
the source of real statistics is replaced by the kit; if the text itself says "통계청에서 조사한", take that out with `edit`.

## Quick solutions

Above the solution of the book the app shows the way of a fast candidate, with the numbers that the question has at that moment
(SPEC, section 4). It is one more argument; the example from the top of this page:

```python
    all_ = total * pct(down)
    return Twin(
        now, near(…), {…}, let={…},
        quick=quick(
            ['변화량법', '증감률 환산법'],                       # names of src/content/methods.json, the main one first
            '모두 [[down]]% 줄었다면 [[all_]]명이 줄어요. 실제로는 [[more]]명이 늘었으니 차이는 [[all_ + more]]명이에요.',
            '남자는 [[up]] + [[down]] = [[up + down]]%p만큼 달라요 → 작년 남자는 [[all_ + more]] ÷ [[dec(pct(up + down))]] = [[men]]명',
            '[[up]]% 늘면 [[1 + pct(up)]]배 → [[men]] × [[1 + pct(up)]] = **[[now]]명**',
            sift=(lambda v: v % (1 + pct(up)).numerator == 0, '올해 남자는 작년의 [[1 + pct(up)]]배이니 [[(1 + pct(up)).numerator]]의 배수예요.'),
            tip='보기에는 작년 남자 수도 있어요. 묻는 것이 작년인지 올해인지 끝에서 한 번 더 봐요.',
        ),
    )
```

- Steps are texts, one thought each, two to four of them, the last one with the answer in bold. 해요체, no unknowns, arithmetic for the
  head. A step that is `None` is left out. Between them may stand `tab(…)`, `cuts(hows, among)` for charts as choices, and
  `lever(('여자', -5), ('남자', 10), ('전체', 4), mark='%', signed=True)`, the picture of 가중평균법: the kit works out distances and parts.
- These words are ours, so nothing is mapped: every number that hangs on the question is `[[…]]`, also when it is the one of the book.
  The kit reports a number of the book that stands there as it is (`keep='2배'` when it means something else), sums and ratios that do
  not hold, a last step without the answer, the place of a choice in figures (`[[right]]`, `[[at(v)]]`, `[[places(test)]]`), and texts that are
  too long. It cannot see whether a sentence is true: read `run.py quick <id>` in all versions.
- `sift=(test, reason)`: which choices are possible at all, seen before anything is calculated. The kit adds what is left ("보기에서 ③뿐이에요.")
  and leaves the line out in a version where nothing is excluded. Later, inside a step: `[[sifted(test)]]`.
- `[[ratio_of(20, 12)]]` 5 : 3; `[[cancel(2, 8)]]**[[x]]**` "2/8 = **1/4**", and only **3/8** where there is nothing to cancel.
- Statements: `say(…, quick='how to test it fast', cost=1)`, one line for both cases (`{true|false}`). cost: 1 at a glance, 2 a short sum, 3 much
  work. The kit puts the cheap ones first, says which choices they exclude, and marks where the answer is known.
- A question that keeps its numbers: `skip('id', 'reason', quick(…))`.
- A quick solution is no part of the version: correct it at any time, the learner's answers stay with their numbers. A new method needs
  its explanation in `src/content/methods.json`, with an example of our own.

## check(): the answer in another way

Not the same formula again. Put the answer back into the story, or try all possibilities (`range`, `itertools`) as above.
For probabilities count the cases. `check` stops the kit with an error, `need` only draws again. A long search comes after
the `need` lines.

## Hints

A line with `!` is no mistake, but each one wants an answer: change the function, or know why it is right.

- `keep 1,204: the table shows this number in the book …`: a number that stays, although its cell changes. Nearly always a mistake.
- `keep 3: it stands only in the solution …`: what the question does not say is a result ("3개", "2년 연속"), and results change.
- `does this year depend on the numbers?`: the year of a comparison ("가장 많은 해는 2021년") has to be computed.
- `table 1: row 2 keeps the numbers of the book`: fine for a price list, not for a series that everything else is about.
- `statement 2 says '20% 이상', and nothing is compared with 20`: the text and the test have different limits, or the test does
  without `above`, which keeps values away from the limit.
- `statement 4 never changes`: fine for one or two of five.
- `statement 1 is true whenever '2분기' stands in it`: see above; draw the other numbers so that both happen with the same words.
- `~ differs from the book: …` lists every word that `new='…'` lets pass. Nothing else than the misprint may stand there.

## What the kit cannot see

Read `show <id> 1 2` of every question as a learner would (three versions of a question with statements: each statement once
true and once not): Is each sentence true with these numbers? Does each step lead to
the next? Are there odd values (1.0배, 0명, "5명 중 5명")? Is exactly one choice right, also when a choice is read literally?

A question whose numbers cannot change in a sensible way gets `skip('id', 'reason')`, in the same file.
