"""Twins: a question of a book with other numbers, for solving it again when its answer is still in the memory.

One function per question works out everything that follows from its numbers. The words stay those of the book: every
number in them is either computed (`nums`, `[[…]]`) or declared to stay (`keep`). With the numbers of the book the
function must give back the text of the book, so a wrong formula or a forgotten number shows at once.
How to write one: docs/TWINS.md. Run: scripts/pack/twins/run.py. No question of a book may be quoted here.
"""
import ast
import copy
import difflib
import inspect
import itertools
import json
import math
import pathlib
import random
import re
import sys
import textwrap
from fractions import Fraction as F
from math import comb, factorial, gcd, lcm, perm

from sums import claims, equations, ratios

__all__ = [
    'F', 'ODD', 'REST', 'Twin', 'about', 'above', 'approx', 'around', 'bottom', 'box', 'cancel', 'check', 'comb', 'cuts', 'dec', 'decimals', 'factorial', 'falling', 'frac', 'fracs', 'gcd', 'graphs', 'grid',
    'itertools', 'josa', 'larger', 'lcm', 'lever', 'listed', 'math', 'moves', 'near', 'need', 'perm', 'plain', 'pct', 'quick', 'ranks', 'ratio_of', 'rising', 'say', 'signed', 'skip', 'tab', 'texts', 'top',
    'rounded', 'traps', 'twin', 'ul', 'way', 'whole',
]


def ul_(items):
    return {'k': 'list', 'items': list(items)}


class Skip(Exception):
    """These numbers do not make a good question: draw again."""


class Wrong(Exception):
    """A mistake in the twin."""


REGISTRY = {}


def twin(*qids, keep='', n=0, few=''):
    """@twin('book-unit-no', keep='2024년 5'): `keep` = numbers of the text that stay as they are (see Key).
    `few`: why there cannot be many different answers (days of the week, …)
    `n`: how many versions; 8, or 6 of a question with statements
    Questions on the same table are written together, @twin('book-unit-14', 'book-unit-15'): one function draws the numbers
    of the table for both and returns a Twin for each: return Twin(…), Twin(…)"""

    def add(fn):
        for qid in qids:
            if qid in REGISTRY:
                raise Wrong(f'{qid} is written twice')
            REGISTRY[qid] = {'fn': fn, 'keep': keep, 'n': n, 'few': few, 'ids': qids}
        return fn

    return add


def skip(qid, why, quick=None):
    """No twin for this question, and why: skip('book-unit-no', 'the numbers are fixed by the calendar'). It can have a quick
    solution all the same: skip('book-unit-no', '…', quick('…', …)), then with the numbers written out"""
    if qid in REGISTRY or not why:
        raise Wrong(f'{qid}: written already, or no reason given')
    REGISTRY[qid] = {'fn': None, 'why': why, 'quick': quick}


# ---------------------------------------------------------------- drawing numbers
def exact(x):
    """int, Fraction or a decimal as text ('0.6'); a float is never exact"""
    if isinstance(x, (bool, float)) or not isinstance(x, (int, F, str)):
        raise Wrong(f"{x!r}: use whole numbers, F(3, 5) or '0.6', never floats")
    x = F(x)
    return int(x) if x.denominator == 1 else x


class Draw:
    """r(500, 300, 900, 50): 500 in the book, otherwise one of 300, 350 … 900. r(12, [6, 12, 18]): one of a list, also of
    decimals as text (r('0.6', ['0.6', '0.75']) is a number) or of words."""

    def __init__(self, rng=None):
        self.rng = rng
        self.values = []
        self.checks = 0
        self.limits = set()  # what above() compares with
        self.odds = 5  # how many statements can be the answer

    @property
    def base(self):
        return self.rng is None

    def __call__(self, book, *domain):
        if len(domain) == 1:
            pool = list(domain[0])
            v = book if self.base else self.rng.choice(pool)
            decimals_ = all(isinstance(x, (int, F)) or isinstance(x, str) and re.fullmatch(r'-?\d+(?:\.\d+)?', x) for x in [book, *pool]) and any('.' in x for x in [book, *pool] if isinstance(x, str))
            if isinstance(v, (int, float, F)) and not isinstance(v, bool) or decimals_:
                v = exact(v)
        else:
            lo, hi, *more = (exact(x) for x in domain)
            step = more[0] if more else 1
            v = exact(book) if self.base else exact(lo + step * self.rng.randint(0, math.floor(F(hi - lo) / step)))
        self.values.append(v)
        return v

    def some(self, book, pool):
        """as many different ones out of `pool` as the book has, in any order"""
        v = list(book) if self.base else self.rng.sample(list(pool), len(book))
        self.values.append(tuple(v))
        return v

    def mixed(self, book):
        """the same things in another order"""
        return self.some(book, list(book))

    def like(self, x, by=15):
        """r.like(8200): up to 15 % more or less, as round as in the book (8,200 → 7,900); r.like('20.0'): one decimal.
        Also lists of such numbers, and lists of lists (a table); None stays None, and 0 stays 0"""
        if isinstance(x, (list, tuple)):
            return [self.like(y, by) for y in x]
        if x is None:
            return None
        v = self.other(x, by)
        self.values.append(v)
        return v

    def other(self, x, by):
        v = exact(x)
        if self.base or not v:
            return v
        step = grain(x, by)
        n = max(1, math.floor(abs(v) * by / 100 / step))
        w = exact(v + step * self.rng.randint(-n, n))
        if w * v < 0 or w == 0:
            raise Skip('like(): a value has changed its sign')
        return w

    def parts(self, xs, by=15):
        """the same for parts of a whole (shares that make 100 %): their sum stays that of the book"""
        new = [self.other(x, by) for x in xs]
        most = max(range(len(xs)), key=lambda i: exact(xs[i]))
        new[most] = exact(sum(exact(x) for x in xs) - sum(v for i, v in enumerate(new) if i != most))
        if abs(new[most] - exact(xs[most])) * 100 > 2 * by * exact(xs[most]):
            raise Skip('parts(): the largest part would change too much')
        self.values.append(tuple(new))
        return new

    def odd(self, book, *others):
        """which statement (1, 2, …) is to be the answer of this version. Steer the numbers by it, since with `like` alone most
        statements stay true or false: odd = r.odd(3, 1, 5); limit = r(20, [15, 20]) if odd != 1 else …"""
        v = book if self.base else self.rng.choice([book, *others])
        self.odds = len({book, *others})
        self.values.append(('odd', v))
        return v

    def claim(self, right, *wrong, book=0, true=None):
        """what a statement says about a value: the right one, or one of the wrong ones. book=1: the first wrong one stands
        in the book. say('… 차이는 [[c]]명이다.', c == d, …) with c = r.claim(d, d + 60, d - 60, true=odd != 2)"""
        if self.base:
            return (right, *wrong)[book]
        pool = [w for w in wrong if w != right]
        if true is None:
            true = self.rng.random() < 0.6
        v = right if true or not pool else self.rng.choice(pool)
        self.values.append(v if isinstance(v, str) else repr(v))
        return v


def grain(x, by):
    """the smallest step for a number of the book: 8200 → 100, '20.0' → 0.1, 100 → 5"""
    v, t = exact(x), str(x)
    if '.' in t or isinstance(v, F):
        return F(1, 10 ** max(len(t.partition('.')[2]) if '.' in t else 0, decimals(v) or 0))
    step = 1
    while v and v % (step * 10) == 0 and abs(v) * by >= step * 10 * 100 * 2:
        step *= 10
    return step * 5 if v and v % (step * 10) == 0 and abs(v) * by >= step * 5 * 100 * 2 else step


NOW = [None]  # the Draw in use, for check()


def need(*conditions):
    """The numbers are fit for the question only if all of these hold; otherwise new ones are drawn. Python works out all of
    them before the first is looked at: what would fail without an earlier one belongs into a second need()."""
    for i, c in enumerate(conditions, 1):
        if not c:
            raise Skip(f'line {sys._getframe(1).f_lineno}: need() no. {i}')


def check(*conditions):
    """The answer, found in ANOTHER way (put back into the text, or by trying everything out), must fit."""
    NOW[0].checks += 1
    for i, c in enumerate(conditions, 1):
        if not c:
            raise Wrong(f'check() no. {i} fails')


def whole(*xs):
    return all(F(x).denominator == 1 for x in xs)


# ---------------------------------------------------------------- comparing values of a table: clear for the reader, too
def _clear(x, y, gap):
    a, b = F(x), F(y)
    if not NOW[0].base and abs(a - b) * 100 < gap * max(abs(a), abs(b)):
        raise Skip('two values are too close to each other')


def above(x, limit, gap=1):
    """x is `limit` or more (이상); `not above(…)` is 미만. New numbers when they are less than `gap` % apart: the learner has
    to see it with rounded numbers, too"""
    NOW[0].limits.add(F(limit))
    if x != limit:
        _clear(x, limit, gap)
    return F(x) >= F(limit)


def larger(x, y, gap=0.5):
    """x is larger than y; new numbers when they are equal or less than `gap` % apart"""
    if not NOW[0].base and x == y:
        raise Skip('two values are equal')
    _clear(x, y, gap)
    return F(x) > F(y)


def ranks(values, gap=0.5):
    """the places from the largest value to the smallest: ranks([5, 9, 7]) → [1, 2, 0]"""
    order = sorted(range(len(values)), key=lambda i: -F(values[i]))
    for i, j in zip(order, order[1:]):
        larger(values[i], values[j], gap)
    return order


def top(values, gap=0.5):
    """the place of the largest value: top([5, 9, 7]) → 1"""
    i = max(range(len(values)), key=lambda i: F(values[i]))
    for j, v in enumerate(values):
        if j != i:
            larger(values[i], v, gap)
    return i


def bottom(values, gap=0.5):
    return top([-F(v) for v in values], gap)


def moves(values):
    """how a series goes: moves([5, 9, 7]) → '+−'; new numbers when two neighbours are equal"""
    if not NOW[0].base and any(a == b for a, b in zip(values, values[1:])):
        raise Skip('two neighbours are equal')
    return ''.join('+' if b > a else '−' if b < a else '=' for a, b in zip(values, values[1:]))


def rising(values):
    return set(moves(values)) == {'+'}


def falling(values):
    return set(moves(values)) == {'−'}


def way(old, new, more='증가', less='감소'):
    """the word for a change: way(120, 90) → '감소'"""
    return more if moves([old, new]) == '+' else less


def pct(p):
    """pct(20) = 1/5"""
    return F(p) / 100


# ---------------------------------------------------------------- numbers as text
class Tex(str):
    """LaTeX that needs $…$ around it"""


class Rounded:
    def __init__(self, x, digits=None):
        self.x, self.digits = F(x), digits


def approx(x, digits=None):
    """A rounded value ("≒ 11.7"). Without `digits`: as many decimals as the number of the book has."""
    return Rounded(x, digits)


def about(x, digits, full=False):
    """with the right sign in front: '= 28' when that is exact, '≒ 22.6' when it is rounded; `full`: '= 28.0', as some books do"""
    return f"{'=' if rounded(x, digits) == F(x) else '≒'} {fixed(x, digits) if full or rounded(x, digits) != F(x) else dec(x)}"


def decimals(x, most=8):
    """how many decimals the exact value needs; None = it never ends"""
    x = F(x)
    return next((d for d in range(most + 1) if (x * 10**d).denominator == 1), None)


def rounded(x, d):
    x = F(x)
    return F(math.floor(abs(x) * 10**d + F(1, 2)), 10**d) * (-1 if x < 0 else 1)


def fixed(x, d, comma=True):
    """x rounded half up to d decimals"""
    x = rounded(x, d)
    i, rest = divmod(int(abs(x) * 10**d), 10**d)
    return ('−' if x < 0 else '') + (f'{i:,}' if comma else str(i)) + (f'.{rest:0{d}d}' if d else '')


def dec(x, digits=None, comma=True):
    """as a decimal: dec(F(9, 2)) → 4.5; dec(3, 1) → 3.0"""
    d = decimals(x)
    if d is None:
        raise Wrong(f'{x} has no short decimal: approx(x, digits) rounds it, frac(x) writes a fraction')
    return fixed(x, max(d, digits or 0), comma)


def plain(x):
    """without the comma: 1200"""
    return dec(x, comma=False)


def signed(x):
    """+3, −2"""
    return ('+' if F(x) >= 0 else '') + dec(x)


def frac(a, b=None):
    r"""frac(6, 8): \frac{6}{8} as it stands; frac(x) with one value: the reduced fraction, or a whole number"""
    if b is None:
        a, b = F(a).numerator, F(a).denominator
        if b == 1:
            return Tex(dec(a).replace(',', '{,}').replace('−', '-'))
    a, b = exact(a), exact(b)
    texts_ = [dec(abs(x)).replace(',', '{,}') for x in (a, b)]
    return Tex(f'{"-" if (a < 0) != (b < 0) else ""}\\frac{{{texts_[0]}}}{{{texts_[1]}}}')


NUM = r'\d{1,3}(?:(?:,|\{,\})\d{3})+(?!\d)(?:\.\d+)?|\d+(?:\.\d+)?'
NUMBER = re.compile(rf'(?<![\d.])(?:{NUM})')
FRACTION = re.compile(rf'\\[dt]?frac\{{({NUM})\}}\{{({NUM})\}}')
SCAN = re.compile(rf'\$|{FRACTION.pattern}|(?<![\d.])(?:{NUM})')
TERM = re.compile(rf'\$|(?<![\w.{{}}^])([−-]?)(\\[dt]?frac\{{(?:{NUM})\}}\{{(?:{NUM})\}}|(?:{NUM}))')
GAP = ' \u2003'  # what stands between the numbers of a row; two spaces in a template


def tidy(s):
    return s.replace('{,}', ',')


def value_of(literal):
    return F(tidy(literal).replace(',', ''))


def in_maths(t, literal=None):
    """thousands as the book sets them inside $…$: 5{,}600"""
    keep_comma = literal is not None and ',' in literal and '{,}' not in literal
    return t.replace('−', '-') if keep_comma else t.replace(',', '{,}').replace('−', '-')


def like(literal, v, maths=False):
    """the value v written the way the book writes the number it replaces"""
    lit = tidy(literal)
    if isinstance(v, str):
        return v
    comma = ',' in lit or value_of(lit) < 1000
    digits = len(lit.partition('.')[2])
    if isinstance(v, Rounded):
        t = fixed(v.x, digits if v.digits is None else v.digits, comma)
    else:
        v = exact(v)
        d = decimals(v)
        if d is None:
            raise Wrong(f"{v} in place of {lit} has no short decimal: approx(…) rounds it; a key 'a/b' stands for a whole \\frac{{a}}{{b}}")
        t = fixed(v, max(d, digits) if digits and lit.endswith('0') else d, comma)  # 12.0: decimals are always written
    return in_maths(t, literal) if maths else t


DATA = [False]  # a question about tables: values are decimals, not fractions


def shown(v, maths):
    """a value of a template [[…]]"""
    if isinstance(v, tuple) and len(v) == 2:
        v = frac(*v)
    if isinstance(v, F) and v.denominator > 1:
        if DATA[0] and decimals(v, 5) is None:
            raise Wrong(f'{v} is no short decimal: approx(x, digits), about(x, digits) or frac(x)')
        v = dec(v) if DATA[0] else frac(v)
    if isinstance(v, Tex):
        return str(v) if maths else f'${v}$'
    if isinstance(v, str):
        return in_maths(v) if maths else v
    if isinstance(v, Rounded):
        if v.digits is None:
            raise Wrong('approx(x, digits) needs the digits inside [[…]]')
        t = fixed(v.x, v.digits)
    elif isinstance(v, (int, F)) and not isinstance(v, bool):
        t = dec(v)
    else:
        raise Wrong(f'[[…]] gives {v!r}, which is no number')
    return in_maths(t) if maths else t


# ---------------------------------------------------------------- particles after a number (20은, 24는)
_SOUND = dict(zip('0123456789①②③④⑤ㄱㄴㄷㄹㅁㅂㅅㅇ', ('c', 'l', '', 'c', '', '', 'c', 'l', 'l', '', 'l', '', 'c', '', '', *'ccclcccc')))  # '' vowel, 'l' ㄹ, 'c' other consonants
_PAIRS = [('은', '는'), ('이', '가'), ('을', '를'), ('과', '와'), ('으로', '로'), ('이라고', '라고'), ('이라는', '라는'), ('이라면', '라면'), ('이라', '라'), ('이나', '나'), ('이었', '였')]
_OURS = [*_PAIRS, ('이에요', '예요'), ('이라서', '라서')]
_FORMS = '은|는|이|가|을|를|과|와|으로|로|이라고|라고|이라는|라는|이라면|라면|이라|라|이나|나'


def _behind(marks, forms):
    return re.compile(rf"^(\$?{marks})((?:{forms})(?=[\s,.)\]…?!:·]|$)|(?:과|와)(?=(?:의|는|도)[\s,.])|(?:으로|로)(?=(?:는|도|만|부터)[\s,.])|(?:이었|였)(?=[가-힣]))")


PARTICLE = _behind(r"[’”'\]]?", _FORMS)
OURS = _behind(r"""(?:\*\*)?[’”"'\]]?""", _FORMS + '|이에요|예요|이라서|라서')  # in texts that are not the book's


def sound(text):
    t = tidy(text).replace(',', '')
    if m := re.search(r'\\frac\{([^{}]*)\}', t):
        t = m[1]  # 3분의 2: the upper number is read last
    t = t.strip('$ ')
    if '.' not in t and re.search(r'[1-9]0+$', t):
        return 'c'  # 십 백 천 만 억
    last = t[-1:]
    if '가' <= last <= '힣':
        return {0: '', 8: 'l'}.get((ord(last) - 0xAC00) % 28, 'c')
    if re.search(r'(?:^|[\d ])[km]?g$', t):
        return 'c'  # 그램
    if last.isascii() and last.isalpha():
        return {'L': 'l', 'R': 'l', 'M': 'c', 'N': 'c'}.get(last.upper(), '')
    return _SOUND.get(last)


def particle(after, text, ours=False):
    """the rest of a string after a number, with the particle that fits the number"""
    m = (OURS if ours else PARTICLE).match(after)
    s = sound(text)
    if not m or s is None:
        return after
    for closed, opened in _OURS if ours else _PAIRS:
        if m[2] in (closed, opened):
            right = (closed if s == 'c' else opened) if closed == '으로' else (closed if s else opened)
            return m[1] + right + after[m.end() :]
    return after


def josa(value, one):
    """josa(28.7 as Fraction or text, '로') → the particle or ending (이에요, 이라서) that fits, where the kit cannot see it: behind a bracket, in a text
    that Python puts together"""
    t = value if isinstance(value, str) else shown(value, False)
    return particle(one, t, ours=True)


# ---------------------------------------------------------------- blocks of a template
def _blocks(list_):
    return [{'k': 'p', 't': b} if isinstance(b, str) else b for b in list_]


def box(title, *b):
    return {'k': 'box', **({'title': title} if title else {}), 'b': _blocks(b)}


def ul(*items):
    """ul('…', ('①', '…'))"""
    return {'k': 'list', 'items': [{'t': i} if isinstance(i, str) else {'m': i[0], 't': i[1]} for i in items]}


class Place:
    """stands for the mark (①…⑤) of the choice with this value"""

    def __init__(self, value):
        self.value = value


def traps(*items):
    """a list of remarks on wrong choices, each under the mark of its choice: traps((men, '[[men]]명은 작년의 수이다.'), …).
    A remark on a value that is not among the choices is left out (near(…, must=…) keeps it there)"""
    return {'k': 'list', 'items': [{'m': Place(v), 't': t} for v, t in items]}


def tab(rows, head=None, **more):
    """a table; more: title, unit, note"""
    t = {'k': 'table', **more, 'rows': rows}
    if head:
        t['head'] = head if isinstance(head[0], list) else [head]
    return t


def grid(*rows):
    return {'k': 'grid', 'rows': [list(r) for r in rows]}


def walk(v, f, path=''):
    """a copy of blocks (or a string) with f(string, path) for every text the learner reads"""
    if isinstance(v, str):
        return f(v, path)
    if isinstance(v, list):
        return [walk(x, f, f'{path}[{i}]') for i, x in enumerate(v)]
    if isinstance(v, dict):
        return {k: (walk(x, f, f'{path}.{k}') if k not in ('k', 'a', 'id', 'm') and isinstance(x, (str, list, dict)) else x) for k, x in v.items()}
    return v


# ---------------------------------------------------------------- choices
class Choices:
    """makes the values of the five choices; the right one stands as near to `place` (0–4) as it can"""

    n = 5  # four, when the question of the book has only four

    def make(self, ans, place, rng):
        raise NotImplementedError


def _pick(low, high, ans, place, rng, must=(), n=5):
    """`low` and `high`: wrong values below and above, the best ones first; `must`: those that have to be there"""
    fits = [p for p in range(n) if sum(x < ans for x in must) <= p <= len(low) and sum(x > ans for x in must) <= n - 1 - p <= len(high)]
    if not fits:
        raise Skip('too few wrong choices')
    p = min(fits, key=lambda p: (abs(p - place), rng.random()))
    return sorted(low[:p] + [ans] + high[: n - 1 - p])


class around(Choices):
    """five values with equal steps: around(30). None below `lo` or above `hi`"""

    def __init__(self, step, lo=None, hi=None):
        self.step, self.lo, self.hi = exact(step), lo, hi

    def make(self, ans, place, rng):
        lo = 0 if self.lo is None and ans > 0 else -(10**12) if self.lo is None else exact(self.lo)
        for p in sorted(range(self.n), key=lambda p: (abs(p - place), rng.random())):
            got = [ans + (i - p) * self.step for i in range(self.n)]
            if (got[0] > lo or self.lo is not None and got[0] == lo) and (self.hi is None or got[-1] <= exact(self.hi)):
                return got
        raise Skip('around(): no room for five values')


class near(Choices):
    """four of these wrong values: near(ans + 10, 2 * ans, …). Give six or more, below and above, so that the right
    answer can stand at different places; typical mistakes first. must=2: the first two are always there, because the
    solution speaks of them. lo, hi: smallest and largest possible value (hi=100 for a share). Values of several numbers: tuples"""

    def __init__(self, *wrong, must=0, lo=None, hi=None):
        self.wrong, self.must, self.lo, self.hi = list(wrong), must, lo, hi

    def make(self, ans, place, rng):
        plain_ = lambda x: tuple(map(exact, x)) if isinstance(x, tuple) else exact(x)
        inside = lambda y: (self.lo is None or y >= exact(self.lo)) and (self.hi is None or y <= exact(self.hi))
        good = lambda x: all(y > 0 and inside(y) for y in x) if isinstance(x, tuple) else (x > 0 or ans <= 0 or self.lo is not None) and inside(x)
        ans = plain_(ans)
        wrong = [w for w in dict.fromkeys(map(plain_, self.wrong)) if w != ans and good(w)]
        must = [plain_(w) for w in self.wrong[: self.must]]
        if any(w not in wrong for w in must):
            raise Skip('a wrong choice that must be there is not possible')
        return _pick([w for w in wrong if w < ans], [w for w in wrong if w > ans], ans, place, rng, must, self.n)


class fracs(Choices):
    """wrong fractions that look like the right one. `traps`: typical wrong results; dens: denominators to use"""

    def __init__(self, *traps, lo=0, hi=1, dens=None):
        self.traps, self.lo, self.hi, self.dens = [F(t) for t in traps], F(lo), F(hi), dens

    def make(self, ans, place, rng):
        ans = F(ans)
        d = ans.denominator
        dens = self.dens or {x for x in {d, *(d * k for k in (2, 3) if d * k <= 60), *(d // k for k in (2, 3) if d % k == 0)} if x > 1}
        pool = sorted({F(k, x) for x in dens for k in range(1, x * math.ceil(self.hi) + 1)})
        reach = max(F(1, 4), F(3, d))
        while True:
            fit = [x for x in pool if self.lo < x < self.hi and x != ans and abs(x - ans) <= reach]
            if len(fit) >= 8 or reach > self.hi:
                break
            reach *= 2
        rng.shuffle(fit)
        traps = [t for t in dict.fromkeys(self.traps) if self.lo < t < self.hi and t != ans]
        fit = traps + [x for x in fit if x not in traps]
        return _pick([x for x in fit if x < ans], [x for x in fit if x > ans], ans, place, rng, n=self.n)


class texts(Choices):
    """wrong answers in words, four or more: texts('화요일', '목요일', …)"""

    def __init__(self, *wrong):
        self.wrong = list(wrong)

    def make(self, ans, place, rng):
        wrong = [w for w in dict.fromkeys(self.wrong) if w != ans]
        if len(wrong) < self.n - 1:
            raise Skip('too few wrong choices')
        got = rng.sample(wrong, self.n - 1)
        got.insert(place, ans)
        return got


class listed(Choices):
    """answers in words that have an order, like years, months or the names of the table: five of them in this order,
    the right one among them. With exactly five the choices are always those, as in the book"""

    def __init__(self, *all_):
        self.all = [str(a) for a in all_]

    def make(self, ans, place, rng):
        n = self.n
        if ans not in self.all or len(set(self.all)) != len(self.all) or len(self.all) < n:
            raise Wrong(f'listed(…) needs {n} or more different answers, and {ans!r} among them')
        i = self.all.index(ans)
        below, above_ = range(i), range(i + 1, len(self.all))
        p = min((p for p in range(n) if p <= len(below) and n - 1 - p <= len(above_)), key=lambda p: (abs(p - place), rng.random()))
        return [self.all[j] for j in sorted([*rng.sample(below, p), i, *rng.sample(above_, n - 1 - p)])]


class graphs(Choices):
    """charts as choices, where those of the book are pictures of charts; the app draws them:
        Twin([20, 35, 15], graphs([20, 30, 15], [15, 35, 20], …, kind='bar', x=['1월', '2월', '3월'], unit='(단위: %)'))
    `ans` and the wrong ones: the values from left to right; of several series (names=['남성', '여성']) a list for each.
    Four wrong ones or more, better six to eight, each with one or two wrong values: the wrong base, two months exchanged,
    a sign turned round. The kit chooses four and also puts two mistakes into one chart.
    kind    bar, line, pie, stack (parts of a bar, one series for each part); flat=True: the bars lie
    digits  decimals of the values as they are printed; the values must have no more: rounded(x, 1)
    mark    stands behind every value, '%'"""

    KINDS = {'bar': '막대그래프', 'line': '꺾은선그래프', 'pie': '원그래프', 'stack': '누적 막대그래프'}

    def __init__(self, *wrong, kind='bar', x=(), unit='', names=None, digits=0, mark='', title='', flat=False):
        self.wrong, self.kind, self.x, self.unit, self.names, self.digits, self.mark, self.title, self.flat = list(wrong), kind, [str(t) for t in x], unit, names, digits, mark, title, flat
        if kind not in self.KINDS or len(self.x) < 2:
            raise Wrong(f'graphs(…): kind is one of {[*self.KINDS]}, and x=[…] has the names of the columns')

    def rows(self, values):
        """[series][column], exact"""
        rows = [[exact(v) for v in row] for row in (values if self.names else [values])]
        if len(rows) != len(self.names or [0]) or any(len(r) != len(self.x) for r in rows):
            raise Wrong(f'graphs(…): {values} does not fit x={self.x}, names={self.names}')
        if any(rounded(v, self.digits) != v for r in rows for v in r):
            raise Wrong(f'graphs(…): {values} has more than {self.digits} decimals: round the values first')
        return rows

    def shown(self, v):
        return fixed(v, self.digits, True) + self.mark

    def block(self, values):
        out = {'k': 'chart', 'kind': self.kind, 'flat': self.flat, 'title': self.title, 'unit': self.unit, 'x': self.x, 'series': [{'name': n, 'v': [self.shown(v) for v in r]} for n, r in zip(self.names or [''], self.rows(values))]}
        return {k: v for k, v in out.items() if v}

    def text(self, values):
        """the same in words: for a screen reader, and for apps that do not know charts as choices"""
        rows = [', '.join(f'{x} {self.shown(v)}' for x, v in zip(self.x, r)) for r in self.rows(values)]
        return f"{' '.join(t for t in (self.title, self.KINDS[self.kind], self.unit) if t)}. " + ' / '.join(f'{n}: {r}' if n else r for n, r in zip(self.names or [''], rows))

    def make(self, ans, place, rng):
        """Four of the wrong ones, some with two mistakes at once. Of many draws the one in which no single value finds the
        right chart, and the right one is not simply the chart that has most in common with the others."""
        cells = lambda v: [x for r in self.rows(v) for x in r]
        n, right, wrong = len(self.x), cells(ans), []
        for w in map(cells, self.wrong):
            if w != right and w not in wrong:
                wrong.append(w)
        if self.kind == 'pie' and sum(right) == 100 and (off_ := [w for w in wrong if sum(w) != 100]):
            raise Wrong(f"graphs(…): the shares of a wrong chart make {float(sum(off_[0]))}, those of the right one 100")
        wrong = [w for w in wrong if all(a == b or abs(a - b) * 100 >= max(map(abs, right)) for a, b in zip(w, right))]
        if len(wrong) < self.n - 1:
            raise Skip('too few wrong graphs')
        off = [{i % n for i, x in enumerate(w) if x != right[i]} for w in wrong]
        both = [[a if a != x else b for a, b, x in zip(v, w, right)] for i, v in enumerate(wrong) for j, w in enumerate(wrong[:i]) if not off[i] & off[j] and len(off[i] | off[j]) <= max(2, n // 2)]
        both = [w for i, w in enumerate(both) if w not in wrong and w not in both[:i]]

        def easy(got):
            like = [sum(x == y for other in (right, *got) for x, y in zip(v, other)) for v in (right, *got)]
            return 2 * (like[0] > max(like[1:])) + sum(all(w[i] != x for w in got) for i, x in enumerate(right))

        def draw():
            two = rng.randrange(min(2, len(both)) + 1)
            return [*rng.sample(wrong, self.n - 1 - two), *rng.sample(both, two)]

        got = min((draw() for _ in range(60)), key=easy)
        rng.shuffle(got)
        got = [[w[i : i + n] for i in range(0, len(w), n)] if self.names else w for w in got]
        got.insert(place, ans)
        return got


# ---------------------------------------------------------------- a twin
#   units, to notice that "20%" and "20분" are not the same 20
_UNITS = '개월 시간 가지 자루 박스 켤레 마리 그루 송이 리터 만 억 천 명 개 원 분 초 일 년 주 번 회 권 장 배 대 살 세 점 팀 층 칸 쪽 박 병 잔 조 인 건 등 위 차 호 곳 종 줄 열 행 쌍 단 톤 평 월 시 항'.split()


def unit(after, maths=False):
    s = after.lstrip('}$ ()')
    if m := re.match(r'%p?|℃|[A-Za-z]+(?:/[A-Za-z]+)?', s):
        return '' if maths and m[0] != '%' or m[0] in tuple('ABCDXYabxyn') else m[0]
    return next((u for u in _UNITS if s.startswith(u)), '')


class Key:
    """'500'       every 500 of the text
    '20%'          only with this right after it
    '총 20'        only with this before it
    'C_{<3>}'      the number in <…> when the key shows several, or to mark it
    '2/5'          a whole fraction \\frac{2}{5}"""

    def __init__(self, text):
        self.text, self.used, self.units = text, 0, set()
        self.fraction = bool(re.fullmatch(r'-?[\d,.]+/[\d,.]+', text))
        self.before = self.after = ''
        if self.fraction:
            self.number = tuple(text.split('/'))
            return
        m = re.search(rf'<({NUM})>', text)
        found = [m] if m else list(NUMBER.finditer(text))
        if len(found) != 1:
            raise Wrong(f'key {text!r}: exactly one number, or <…> around the one that is meant')
        self.number = tidy(m[1] if m else found[0][0])
        self.before, self.after = text[: found[0].start()], text[found[0].end() :]

    def fits(self, s, start, end):
        return tidy(s[start:end]) == self.number and s[:start].endswith(self.before) and s.startswith(self.after, end)

    @property
    def weight(self):
        return len(self.before) + len(self.after)


# ---------------------------------------------------------------- the quick way to the answer, in our own words
METHODS = [m['name'] for m in json.loads((pathlib.Path(__file__).resolve().parents[3] / 'src/content/methods.json').read_text())]


class Quick:
    def __init__(self, ways, steps, tip, sift, keep):
        self.ways, self.steps, self.tip, self.sift, self.keep = ways, steps, tip, sift, keep


def quick(way, *steps, tip='', sift=None, keep=''):
    """The quick solution that the app shows before that of the book (docs/TWINS.md):
        quick('비율·반비례법', '시간 [[b]] : [[a]] = [[ratio_of(b, a)]] → …', '… [[x]]분이에요.', tip='…')

    way    the method, a list when there are several, the main one first: names of src/content/methods.json
    steps  one thought each, the last one with the answer. Every number that depends on the numbers of the question in
           [[…]], also when it is one of the book. Between them lever(…) or tab(…). A step may be None: '…' if j > 1 else None.
           Of a question with statements only what comes before them (or nothing), since these have their own:
           say(…, quick='…'). Of charts as choices: cuts(…)
    tip    how to see that this method fits, or what is easily done wrong
    sift   (test, reason): when few choices are possible at all, and that is seen before anything else is done:
           (lambda v: v % 21 == 0, '올해 남자는 작년의 21/20이라 21의 배수예요.'). The kit adds what is left; in a version where
           nothing is excluded it leaves the line out. Later than that, in a step: '끝자리는 6 × 7 = 42의 2예요.[[sifted(test)]]'
    keep   numbers of the book that change but stand here for something else: keep='2배 10개씩'"""
    ways = [way] if isinstance(way, str) else list(way)
    if not 1 <= len(ways) <= 3 or len(set(ways)) < len(ways) or (no := [w for w in ways if w not in METHODS]):
        raise Wrong(f"quick(…): one to three methods out of {', '.join(METHODS)}, not {ways}")
    return Quick(ways, [s for s in steps if s], tip, sift, _words(keep))


class Cuts:
    def __init__(self, hows, among):
        self.hows, self.among = hows, among


def cuts(hows, among=None):
    """In quick(…), where the choices are charts: a step for every column that has to be worked out, always the one that excludes
    most of the charts that are left, '2월은 250 − 200 = 50명 → ②, ③을 지워요.', down to the right one. hows and among as in
    [[steps(hows, among)]] of the solution (Maker.steps): how the value of each column is found, None where nobody would"""
    return Cuts(hows, among)


def ratio_of(*xs):
    """20, 12 → '5 : 3'; also fractions and decimals as text"""
    xs = [F(exact(x)) for x in xs]
    if min(xs) <= 0:
        raise Wrong(f'ratio_of({xs}): only values above 0')
    k = F(lcm(*(x.denominator for x in xs)), 1)
    k /= gcd(*(int(x * k) for x in xs))
    return ' : '.join(f'{int(x * k):,}' for x in xs)


def cancel(a, b):
    """'[[cancel(j, n)]]**[[x]]**' in a quick solution: the fraction before it is cancelled, '2/8 = **1/4**', and only **3/8** when
    there is nothing to cancel"""
    return '' if F(a, b).denominator == b else f'${frac(a, b)}$ = '


def lever(one, other, mean, mark='', signed=False):
    """The picture of 가중평균법: lever(('남', 5), ('여', -2), ('전체', 2), mark='%', signed=True). Two values with their mean on a line,
    the distances to it, and the parts, which are the distances turned round; the kit works out all of it"""
    (a, x), (b, y), (m, z) = sorted([(n, exact(v)) for n, v in (one, other)], key=lambda t: t[1]) + [(mean[0], exact(mean[1]))]
    if not x < z < y:
        raise Wrong(f'lever(…): the mean {z} is not between {x} and {y}')
    text = lambda v: (('+' if signed and v > 0 else '') + dec(v) + mark).translate(HIDE)
    parts = ratio_of(y - z, z - x).translate(HIDE).split(' : ')
    gaps = [dec(z - x).translate(HIDE), dec(y - z).translate(HIDE)]
    return {'k': 'lever', 'ends': [{'n': a, 'v': text(x)}, {'n': b, 'v': text(y)}], 'mid': {'n': m, 'v': text(z)}, 'gaps': gaps, 'parts': parts, 'at': int(round(F(z - x, y - x) * 100))}


class Say:
    def __init__(self, text, truth, why, silent, quick='', cost=2):
        self.text, self.truth, self.why, self.silent, self.quick, self.cost = text, bool(truth), why, silent, quick, cost


def say(text, truth, why, silent=False, quick='', cost=2):
    """One statement about a table, true or false with the numbers drawn.

    text    as in the book, computed numbers in [[…]]
    truth   is it true? A comparison of exact values: above(rate, 20), larger(a, b), top(row) == 2, said == value …
    why     the explanation, with {what is written when it is true|when it is false}:
            '… [[approx(rate, 1)]]%로 20% {이상|미만}이므로 {옳은|옳지 않은} 설명이다.'; a list = several paragraphs
    silent  the solution of the book says nothing about this statement (the twin does)
    quick   how to test it fast, for the quick solution, one short line; also with {true|false}. The kit adds ○ or ×
    cost    1 = seen at a glance, 2 = a short sum, 3 = much to calculate: the quick solution begins with the cheap ones"""
    return Say(text, truth, why, silent, quick, cost)


class Slot:
    def __init__(self, name):
        self.name = name


ODD, REST = Slot('ODD'), Slot('REST')  # in sol=[…]: the explanation of the answer(s), the list of the others


class Twin:
    """What a function returns.

    ans      the right answer: a number, a tuple when the choice shows several numbers, or a text
    choices  around(…), near(…), fracs(…), texts(…), listed(…), graphs(…)
    nums     {'number of the book': its new value} for every text, see Key
    let      {'x': value} of the unknowns in the solution, so that its equations can be checked
    terms    the numbers of the framed series in order, None for a blank
    edit     {'words of the book': 'other words, with [[expression]]'}
    stem, body, shared, sol, tip   other text for a whole part: a string, a list of strings and blocks, or
             {2: '…'} for the block no. 2 only (0 = the first). [[expression]] inside is worked out
    same     numbers like '20' that stand for 20% and 20분 on purpose
    note, fix  text or '' (required when the question of the book has a note or fix)
    new      why this is not the text of the book even with its numbers (a misprint put right, a picture left out)
    only     a test that the right choice alone passes ("the only multiple of 7"): only=lambda v: v % 7 == 0
    tables   the numbers of the tables and charts in `shared` and `body`, in order: a list of rows for each, without the
             labels; None for a table, a row or a number that stays. Charts are drawn again by the app
    says     [say(…), …] the statements ①–⑤, or a., b., c. of a box; then ans and choices stay away, and the solution is put
             together from their explanations. sol=[…, ODD, '**오답 체크**', REST] only when that of the book is built in another way
    drop     'tip': the part is left out when the numbers are not those of the book; also ids of pictures
    charts   {'id of the picture': {'title': '2015년'}}: what a chart that is drawn again should say, when it is printed
             inside the picture only. Fields: title, unit, note, kind (line, bar, pie, points, stack), flat
    quick    quick(…): the quick solution, in our own words

    Places of the choices change. In templates: [[right]] is the mark (①…⑤) of the right one, [[at(value)]] that of the
    choice with this value ('' when it is not there), [[places(lambda v: v > 10)]] those of all that pass a test,
    [[mark(3)]] that of the third statement of the book, [[marks(2, 4)]] those of two of them in their order. These five names
    must not be used for other things in the function. When the statements have letters, [[those]] are the right ones ("ㄱ, ㄷ").
    """

    def __init__(self, ans=None, choices=None, nums=None, *, let=None, terms=None, edit=None, stem=None, body=None, shared=None, sol=None, tip=None, same='', note=None, fix=None, new='', keep='', pictures='', only=None, tables=None, says=None, drop='', charts=None, quick=None):
        frame = sys._getframe(1)
        self.env = {**frame.f_globals, **frame.f_locals}
        if taken := {'right', 'at', 'places', *(('sifted',) if quick else ()), *(('mark', 'marks') if says else ()), *(('steps',) if isinstance(choices, graphs) else ())} & {*frame.f_locals}:
            raise Wrong(f'{sorted(taken)}: these names belong to the kit in templates, take others')
        self.ans, self.choices, self.let, self.terms, self.new, self.keep, self.same = ans, choices, let or {}, terms, new, keep, same
        self.note, self.fix, self.pictures, self.only = note, fix, pictures, only
        self.nums, self.edit = dict(nums or {}), dict(edit or {})
        self.tables, self.says, self.drop, self.charts = tables, says, _words(drop), dict(charts or {})
        if (says is None) == (ans is None) or says is None and choices is None:
            raise Wrong('give the answer and choices, or says=[say(…), …]')
        if says is not None and isinstance(sol, dict):
            raise Wrong('sol={n: …} does nothing together with says=[…]: give sol=[…, ODD, …, REST], or edit={…} for the other sentences')
        self.parts = {'stem': stem, 'body': body, 'shared': shared, 'sol': sol, 'tip': tip}
        self.quick = quick


# ---------------------------------------------------------------- from a twin to a question
MARKS = '①②③④⑤'
_PLAIN = '0123456789' + MARKS + 'ㄱㄴㄷㄹㅁㅂㅅㅇ'
_HIDDEN = ''.join(chr(0xE000 + i) for i in range(len(_PLAIN)))
DONE = '\ue0ff'  # in front of a cell of a table that has its text already
HIDE, BACK = str.maketrans(_PLAIN, _HIDDEN), str.maketrans(_HIDDEN, _PLAIN, DONE)
SOURCE = re.compile(r'\s*※?\s*\(?(?:자료 ?)?출처')
#   words around a mark that mean a choice, not a label of an equation
CHOICE = re.compile(rf'[{MARKS}]\s*번|(?:정답|보기|선택지|오답)[^.]{{0,14}}[{MARKS}]')


def is_maths(s, at):
    return s.count('$', 0, at) % 2 == 1


def _end(s, j):
    """where the ]] of a template is; None: its brackets do not close"""
    depth = 0
    while j < len(s):
        if depth == 0 and s.startswith(']]', j):
            return j
        depth += (s[j] in '([{') - (s[j] in ')]}')
        if depth < 0:
            return None
        j += 1
    return None


def fill(s, env, base, ours=False):
    """works out the [[…]] of a template; the numbers it writes are hidden from what follows"""
    out = ''
    i = 0
    while (a := s.find('[[', i)) >= 0:
        j = _end(s, a + 2)
        if j is None and s.startswith('[[[', a):  # a bracket of the text in front: [ [[a]] × [[b]] ]
            a += 1
            j = _end(s, a + 2)
        if j is None:
            raise Wrong(f'[[ without ]]: …{s[a : a + 40]}')
        out += s[i:a]
        try:
            v = eval(s[a + 2 : j], env)
        except Wrong:
            raise
        except Exception as e:
            raise Wrong(f'[[{s[a + 2 : j]}]]: {type(e).__name__}: {e}')
        t = shown(v, is_maths(out, len(out)))
        out += t.translate(HIDE)
        s = s if base else s[: j + 2] + particle(s[j + 2 :], t, ours)
        i = j + 2
    return out + s[i:]


def passes(test, v):
    """of a wrong choice: when its values cannot be compared (two neighbours are equal), it does not pass"""
    try:
        return bool(test(v))
    except Skip:
        return False


class Problems(list):
    def add(self, text):
        if text not in self:
            self.append(text)


TIME = re.compile(r'\s?(?:(?:[∼~～-]\s?\d+)?\s?(?:년|월|분기|학기|반기|주차|차 연도))')
CHOSEN = re.compile(r'(?:해|연도|시기|분기|달|월)(?:는|은|가|이|도)|가장|번째|최대|최소|처음')
RESULT = re.compile(r'\s?(?:년|월|분기|개월|개년)\s?(?:연속|동안|간|뿐|만(?=\s|이)|이다|이므로|이고|으로|에만|과 \d|, \d)')
COUNTED = re.compile(r'\s?(?:개|명|번(?!째)|곳|가지|년|월|분기|위|종|회|배)')


def spread(key):
    """'2015~2023년' = both numbers of it"""
    if '<' in key or re.fullmatch(r'-?[\d,.]+/[\d,.]+', key):
        return [key]
    found = list(NUMBER.finditer(key))
    return [key] if len(found) < 2 else [f'{key[: m.start()]}<{m[0]}>{key[m.end() :]}' for m in found]


def _words(keep):
    return keep.split() if isinstance(keep, str) else list(keep)


# ---------------------------------------------------------------- tables and charts
SUPER = re.compile(r'[⁰-₟¹²³]+\)?')
_CELL = re.compile(rf'[\s(（]*[−\-+△▲▼]?\s*(?:{NUM})\s*(?:%p|%|[가-힣a-zA-Z]{{1,3}})?[\s)）]*(?:\([−\-+△▲▼]?\s*(?:{NUM})\s*(?:%p|%|[가-힣]{{1,2}})?\))?\s*')


def _text(c):
    return c if isinstance(c, str) else c.get('t', '')


def tables_of(blocks):
    """the tables and the pictures of charts whose values are known, in order"""
    for b in blocks or []:
        if b['k'] == 'table':
            yield b
        elif b['k'] == 'img' and b.get('data'):
            yield b['data']
        elif b['k'] == 'box':
            yield from tables_of(b['b'])


def cells_of(row, wanted):
    """the cells of a row that show numbers, without the labels in front; `wanted`: how many numbers the function gives"""
    fit = [i for i, c in enumerate(row) if _CELL.fullmatch(SUPER.sub('', _text(c)))]
    while fit and len(fit) > 1 and sum(len(NUMBER.findall(_text(row[i]))) for i in fit) > wanted:
        fit.pop(0)  # 2023 | 12 | 15: the first is a label
    return fit


def total_like(label):
    return bool(re.fullmatch(r'(?:합계|전체|총계|총합|합|계|소계|총.{0,8}|전체.{0,6})', re.sub(r'\(.*?\)|\s', '', SUPER.sub('', label))))


def spread_cells(rows, once=False):
    """a table without merged cells: their text stands in every place they cover; `once`: numbers only in the first of them"""
    out = [[] for _ in rows]
    for i, r in enumerate(rows):
        j = 0
        for c in r:
            while j < len(out[i]) and out[i][j] is not None:
                j += 1
            wide, high = (c.get('cs') or 1, c.get('rs') or 1) if isinstance(c, dict) else (1, 1)
            for k, row in enumerate(out[i : i + high]):
                row += [None] * (j + wide - len(row))
                row[j : j + wide] = [_text(c)] * wide if not once or value_in(_text(c)) is None else [_text(c) if not k else ''] + [''] * (wide - 1)
    return [[c or '' for c in r] for r in out]


def value_in(cell):
    """the value of a cell with one number, with its sign; a dash is 0; None: words or nothing"""
    t = SUPER.sub('', cell.translate(BACK)).strip()
    if t in ('-', '−', '–', '―'):
        return F(0)
    m = NUMBER.search(t)
    return value_of(m[0]) * (-1 if re.search(r'[−\-△▼]\s*$', t[: m.start()]) else 1) if m and _CELL.fullmatch(t) else None


SHARES = re.compile(r'%|비중|비율|구성비|점유율')


def _sheet(table):
    """(rows of text, rows of values, first column with values, decimals of the values), or None"""
    rows = spread_cells(table['rows'], once=True)
    wide = max((len(r) for r in rows), default=0)
    if not wide or any(len(r) != wide for r in rows):
        return None
    values = [[value_in(c) for c in r] for r in rows]
    label = next((j for j in range(wide) if any(v[j] is not None and rows[i][j].strip(' -−–―') for i, v in enumerate(values)) and j), 1)
    digits = max((len(m[0].partition('.')[2]) for r in rows for c in r[label:] for m in NUMBER.finditer(c.translate(BACK))), default=0)
    return rows, values, label, digits


def _slack(parts, digits):
    """how far a sum of rounded values may be off"""
    return F(len(parts), 2 * 10**digits)


_SEEN = {}


def adds_up(table):
    """what adds up in a table and has to go on doing so: {('row', 3, (0, 1, 2), 4): (sure, off)}: in column 4, row 3 is the
    sum of the rows 0–2; `sure` when it is called a total; `off`: by how much, where the book has rounded values. Rows or
    columns ('shares of row' …) that make 100 %"""
    key = dumps([table.get(f) for f in ('title', 'unit', 'head', 'rows')])
    if key not in _SEEN:
        _SEEN[key] = _adds_up(table)
    return _SEEN[key]


def _adds_up(table):
    if not (sheet := _sheet(table)):
        return {}
    rows, values, label, digits = sheet
    wide = len(rows[0])
    head = [r for r in spread_cells(table.get('head') or []) if len(r) == wide]
    shares = SHARES.search(' '.join([table.get('title') or '', table.get('unit') or '', *(c for r in head for c in r), *(c for r in rows for c in r)]))
    slack = lambda parts: _slack(parts, digits)
    off = lambda total, parts: abs(total - sum(parts))
    out = {}
    lines = [
        ('row', [v[label:] for v in values], [r[:label] for r in rows]),
        ('column', [[v[j] for v in values] for j in range(label, wide)], [[r[j] for r in head] for j in range(label, wide)]),
    ]
    for kind, vectors, names in lines:
        shift = 0 if kind == 'row' else label
        total = [any(map(total_like, n)) for n in names]
        for i, v in enumerate(vectors):
            rest = [k for k in range(len(vectors)) if k != i]
            blocks = {tuple(rest), tuple(k for k in rest if not total[k]), tuple(k for k in rest if total[k])}
            blocks |= {tuple(range(k, i)) for k in range(i - 1)} | {tuple(range(i + 1, k)) for k in range(i + 3, len(vectors) + 1)}
            best = []
            for b in sorted((b for b in blocks if len(b) > 1), key=lambda b: (-len(b), b)):
                at = [p for p, x in enumerate(v) if x is not None and all(vectors[k][p] is not None for k in b) and sum(vectors[k][p] != 0 for k in b) > 1]
                holds = {p: d for p in at if (d := off(v[p], [vectors[k][p] for k in b])) <= (slack(b) if total[i] else 0)}
                sure = total[i] and 3 * len(holds) >= len(at)
                if len(holds) > len(best) and (sure or not shares and len(holds) == len(at) and sum(abs(v[p]) >= 10 for p in holds) > 1):
                    best = {(kind, i + shift, tuple(k + shift for k in b), p + (label if kind == 'row' else 0)): (sure, d) for p, d in holds.items()}
            out.update(best)
        if shares:
            found = {}
            for i, v in enumerate(vectors):
                parts = [p for p, x in enumerate(v) if x is not None and not any(map(total_like, lines[kind == 'row'][2][p]))]
                if len(parts) > 2 and all(v[p] >= 0 for p in parts) and (d := off(100, [v[p] for p in parts])) <= slack(parts):
                    found[f'shares of {kind}', i + shift, tuple(p + (label if kind == 'row' else 0) for p in parts), None] = d
            out |= {k: (len(found) > 1 or len(vectors) == 1, d) for k, d in found.items()}  # one of many: may be by chance
    return out


def lost(before, table):
    """[(what no longer adds up in this table, is it sure)]"""
    span = lambda b: f'{b[0] + 1}–{b[-1] + 1}' if len(b) > 1 and b[-1] - b[0] == len(b) - 1 else ', '.join(str(k + 1) for k in b)
    gone = {}
    if not before or not (sheet := _sheet(table)):
        return
    _, values, _, digits = sheet
    for (kind, i, b, p), (sure, off) in before.items():
        cell = (lambda x, y: values[x][y]) if kind.endswith('row') else (lambda x, y: values[y][x])
        parts, total = ([cell(i, k) for k in b], 100) if p is None else ([cell(k, p) for k in b], cell(i, p))
        exact_ = not off and p is not None  # shares, and sums of rounded values, may be off by as much as rounding does
        if None in parts or total is None or abs(total - sum(parts)) > (0 if exact_ else _slack(b, digits)):
            gone.setdefault((kind, i, b, sure), []).append(p)
    for (kind, i, b, sure), at in gone.items():
        if kind.startswith('shares'):
            yield f'the {kind} {i + 1} make 100 in the book, but not here', sure
        else:
            yield f"{kind} {i + 1} is the sum of the {kind}s {span(b)} in the book, but not here (in {'column' if kind == 'row' else 'row'} {span(at)})", sure


def chart(img, own=None):
    """a picture of a chart as a block that the app draws; `own`: fields that the picture shows and its data do not say"""
    d, alt = img['data'], img.get('alt', '')
    heads, rows = spread_cells(d.get('head') or [[]]), spread_cells(d['rows'])
    first = next(iter((d.get('head') or [[]])[0]), '')
    n = first.get('cs') or 1 if isinstance(first, dict) else 1  # 구분 over two columns: both of them are labels
    once = lambda parts: ' '.join(dict.fromkeys(p for p in parts if p))
    head = [once(c) for c in zip(*heads)]
    if n > 1:  # 2025년 | 해외 여행
        head, rows = [once(head[:n]), *head[n:]], [[once(r[:n]), *r[n:]] for r in rows]
    if len({len(r) for r in rows} | {len(head)}) > 1:
        return {**d, **({'title': img['title']} if img.get('title') else {})}  # stays a table
    when = lambda t: bool(re.search(r'\d\s*(?:년|월|분기|주|일|회)|상반기|하반기|학기|^(?:’\d\d|(?:19|20)\d\d)$', t))
    if all(_CELL.fullmatch(r[0]) and not when(r[0]) for r in rows) and not re.fullmatch(r'구분|연도|년도|월|분기|시기', head[0] if head else ''):
        x, series = head, [{'name': '', 'v': r} for r in rows]
    else:
        x, series = head[1:], [{'name': r[0], 'v': r[1:]} for r in rows]
        whole_ = lambda v: all(NUMBER.search(t) for t in v) and abs(sum(value_of(NUMBER.search(t)[0]) for t in v) - 100) < 1
        parts = '누적' in alt and all(whole_(r[1:]) for r in rows) and not all(whole_(c) for c in list(zip(*rows))[1:])  # each row is a bar
        if all(when(r[0]) for r in rows) and not any(map(when, x)) or parts or '산점' in alt or '점그래프' in alt or '분산형' in alt:
            x, series = [r[0] for r in rows], [{'name': n, 'v': [r[i + 1] for r in rows]} for i, n in enumerate(x)]
    if len(x) == 1 and len(series) > 1:  # one bar for each name
        x, series = [s_['name'] for s_ in series], [{'name': x[0], 'v': [s_['v'][0] for s_ in series]}]
    line, bar = '꺾은선' in alt, '막대' in alt
    if re.search('원그래프|도넛', alt) and len(series) > 1:  # one pie for each column, not a pie for each row
        x, series = [s_['name'] for s_ in series], [{'name': n, 'v': [s_['v'][i] for s_ in series]} for i, n in enumerate(x)]
    kind = 'pie' if '원그래프' in alt or '도넛' in alt else 'points' if re.search('산점|점그래프|분산형', alt) else 'stack' if '누적' in alt or '띠' in alt else 'bar' if bar else 'line'
    if line and bar:
        second = re.split('막대그래프와|막대와', alt)[-1]
        for s_ in series:
            if re.sub(r'\(.*?\)|\s', '', SUPER.sub('', s_['name'])) in second.replace(' ', ''):
                s_['line'] = True
        if len({bool(s_.get('line')) for s_ in series}) < 2:
            raise Wrong(f"picture {img['id']}: cannot tell which values are bars and which a line")
    title, unit = img.get('title') or '', d.get('unit')
    if not unit and '단위' not in title and '%' not in dumps(series) and '(' not in ''.join(s_['name'] for s_ in series) and (m := re.search(r'\((%|[^()\d]{1,5})\)|단위 (%)', alt)):
        unit = f'(단위: {m[1] or m[2]})'  # printed beside the axis
    out = {'k': 'chart', 'kind': kind, 'flat': '가로' in alt and '가로축' not in alt and kind in ('bar', 'stack'), 'title': title, 'unit': unit, 'note': d.get('note'), 'x': x, 'series': series, **(own or {})}
    return {k: v for k, v in out.items() if v}


def walk_charts(blocks):
    for b in blocks or []:
        if b['k'] == 'box':
            yield from walk_charts(b['b'])
        else:
            yield b


# ---------------------------------------------------------------- statements
LETTERS = re.compile(r'[a-zㄱ-ㅎA-Z㉠-㉭](?:, ?[a-zㄱ-ㅎA-Z㉠-㉭])*')


def by_truth(s, truth):
    """{when true|when false}"""
    return re.sub(r'\{([^{}|]*)\|([^{}|]*)\}', lambda m: m[1] if truth else m[2], s)


WRONG = re.compile(r'옳지 (?:않|못)|틀린|틀렸|틀리다|맞지 않|적절하지 않|올바르지 않|거짓|\((?:×|X|x)\)|(?<![A-Za-z])N$')
RIGHT = re.compile(r'(?:옳은|맞는|올바른|적절한)(?! 것)|옳다|맞다|적절하다|올바르다|\((?:○|O|o)\)|(?<![A-Za-z])Y$')
LIMIT = re.compile(rf'({NUM})\s*(?:%p|%|(?!세|범|학년|인\s)[가-힣]{{0,4}})\s*(?:이상|이하|미만|초과|[을를] 넘)')  # 15세 이상: the name of a group


def written_down(fn):
    """statements whose truth is True or False in the program: then nothing tests it"""
    try:
        tree = ast.parse(textwrap.dedent(inspect.getsource(fn)))
    except (OSError, TypeError, SyntaxError):
        return []
    said = [n for n in ast.walk(tree) if isinstance(n, ast.Call) and getattr(n.func, 'id', '') == 'say' and len(n.args) > 1]
    plan = {t.id for n in ast.walk(tree) if isinstance(n, ast.Assign) and isinstance(n.value, ast.Call) and getattr(n.value.func, 'attr', '') == 'odd' for t in n.targets if isinstance(t, ast.Name)}
    return [f'{ast.unparse(n.args[0])[:40]}…' for n in said if isinstance(n.args[1], ast.Constant) or plan & {x.id for x in ast.walk(n.args[1]) if isinstance(x, ast.Name)}]


def sets_of(right, letters, sizes, place, rng):
    """five sets of letters with `right` among them, about as large as those of the book; no letter in all or none of them"""
    every = [c for k in range(1, letters + 1) for c in itertools.combinations(range(letters), k)]
    low, high = min(*sizes, len(right)), max(*sizes, len(right))
    pool = [c for c in every if low <= len(c) <= high and c != right]
    best = None
    for _ in range(400 if len(pool) >= 4 else 0):
        five = sorted([right, *rng.sample(pool, 4)], key=lambda c: (len(c), c))
        often = [sum(i in c for c in five) for i in range(letters)]
        if min(often) < 1 or max(often) > 4:
            continue
        unlike = sum(abs(a - b) for a, b in zip(sorted(map(len, five)), sorted(sizes)))
        far = sum(len({*c} ^ {*right}) > 2 for c in five)
        alone = sum(sum((i in c) == (i in right) for c in five) < 2 for i in range(letters))  # one statement would tell it all
        score = (2 * abs(five.index(right) - place) + 2 * unlike + far + 9 * alone, rng.random())
        if best is None or score < best[0]:
            best = (score, five)
    if not best:
        raise Skip('no five sets of statements')
    return best[1]


class Maker:
    """puts the values of one twin into the texts of its question"""

    def __init__(self, q, shared, spec, tw, base, problems, hints=None):
        self.q, self.tw, self.base, self.problems, self.hints = q, tw, base, problems, Problems() if hints is None else hints
        self.rows, self.moved, self.gone = {}, set(), set()  # rows with numbers, those that change, numbers that are no longer there
        self.graphs = self.plotted = None  # charts as choices, and their values
        self.letters = None  # the marks of the statements when the choices are sets of them: ㄱ, ㄷ
        self.book = {'stem': q['stem'], 'body': q.get('body'), 'shared': shared, 'sol': q['sol'], 'tip': q.get('tip')}
        self.nums = [(Key(k), v) for k, v in tw.nums.items()]
        words = _words(spec['keep']) + _words(tw.keep)
        # numbers that stay in one of several questions on a table need not be in the others
        self.unused = None if len(spec.get('ids', ())) < 2 else {x for k in _words(spec['keep']) if k != 'years' for x in spread(k)} - {x for k in _words(tw.keep) for x in spread(k)}
        self.years = 'years' in words
        self.keep = [(Key(x), None) for k in words if k != 'years' for x in spread(k)]
        self.edits = {k: 0 for k in tw.edit}
        self.kept, self.kept_in = {}, {}
        self.spec = spec
        self.charts, self.lenient, self.texts, self.where, self.doubt = 0, False, [], '', []
        self.own = set(tw.charts)
        DATA[0] = tw.tables is not None or tw.says is not None
        n = [sum(1 for _ in tables_of(self.book['shared'] if tw.parts['shared'] is None or isinstance(tw.parts['shared'], dict) else _blocks(tw.parts['shared'])))]
        self.first_table = {'shared': 0, 'body': n[0]}
        if tw.tables is not None:
            shown_ = n[0] + sum(1 for _ in tables_of(self.book['body'] if tw.parts['body'] is None or isinstance(tw.parts['body'], dict) else _blocks(tw.parts['body'])))
            if shown_ != len(tw.tables):
                raise Wrong(f'tables=[…] has {len(tw.tables)} tables, the question {shown_} (charts with known values count, too; None = stays)')

    # ------------------------------------------------------------ tables
    def cells(self, blocks, part):
        """the numbers of the tables and charts; everything else in them stays as it is"""
        given = self.tw.tables[self.first_table[part] :]
        for b in self.images(blocks):
            if b.get('data'):  # nobody sees the description of a chart that is drawn again
                b['alt'] = b.get('alt', '').translate(HIDE)
        for no, (t, rows) in enumerate(zip(tables_of(blocks), given), self.first_table[part] + 1):
            before = adds_up(t)
            for r, row in enumerate(t['rows'], 1):
                if sum(value_in(_text(c)) is not None for c in row) > 1 or len(row) < 3 and any(value_in(_text(c)) is not None for c in row):
                    self.rows[no, r] = _text(row[0]).translate(BACK)
            if rows is not None:
                if len(rows) != len(t['rows']):
                    raise Wrong(f"table {no} has {len(t['rows'])} rows, {len(rows)} are given (None = the row stays)")
                for r, (row, new) in enumerate(zip(t['rows'], rows)):
                    if new is not None:
                        was = [_text(c) for c in row]
                        self.row(row, list(new), f'table {no}, row {r + 1}')
                        for a, b in zip(was, (_text(c).translate(BACK) for c in row)):
                            if a != b:
                                self.moved.add((no, r + 1))
                                self.gone |= {tidy(m[0]) for m in NUMBER.finditer(a)}
                for what, sure in lost(before, t):
                    (self.problems if sure else self.hints).add(f'table {no}: {what}')
            self.lenient = True
            for r in [*(t.get('head') or []), *t['rows']]:
                for i, c in enumerate(r):
                    new = DONE + self.text(_text(c), 'label').translate(HIDE)
                    r[i] = new if isinstance(c, str) else {**c, 't': new}
            self.lenient = False

    def row(self, row, new, where):
        fit = cells_of(row, len(new))
        n = 0
        for i in fit:

            def put(m):
                nonlocal n
                if n >= len(new):
                    n += 1
                    return m[0]
                v = new[n]
                n += 1
                if v is None:
                    return m[0]
                digits = len(m[0].partition('.')[2])
                t = fixed(v.x, digits if v.digits is None else v.digits, ',' in m[0] or value_of(m[0]) < 1000) if isinstance(v, Rounded) else v if isinstance(v, str) else self.cell(m[0], v, digits)
                sign = m.string[: m.start()].rstrip()[-1:]
                if sign and sign in '−-△▲▼' and not isinstance(v, str):  # the sign belongs to the number of the book
                    t = '~' + t.replace('−', '') if t.startswith('−') else '~+' + t
                if self.base and t.replace('~+', '+').replace('~', '') != m[0]:
                    self.problems.add(f'{where}, number {n}: {sign if sign in "−-△▲▼" else ""}{m[0]} in the book, the function gives {t.replace("~+", "").replace("~", "−")}')
                return t

            c = row[i]
            s = NUMBER.sub(put, SUPER.sub(lambda m: m[0], _text(c)))
            s = re.sub(r'[−\-△▲▼]\s*~\+', '', s).replace('~', '')  # the new value is positive
            s = s.translate(HIDE)
            row[i] = s if isinstance(c, str) else {**c, 't': s}
        if n != len(new):
            self.problems.add(f'{where}: {len(new)} numbers are given, the book shows {n}')

    def cell(self, lit, v, digits):
        v = exact(v)
        d = decimals(v)
        if d is None or d > max(digits, 2):
            raise Wrong(f'{v} in a table, where the book shows {lit}: round it before you work with it, or approx(…) when the exact value counts')
        return fixed(v, max(d, digits), ',' in lit or value_of(lit) < 1000)

    def drawn(self, blocks, top=True):
        """pictures of charts whose numbers have changed become charts that the app draws; the figures are no longer those
        of the statistics that the book names"""
        out = []
        for b in blocks:
            if b['k'] == 'p' and SOURCE.match(b['t']):
                b = {**b, 't': '※ 연습을 위해 수치를 바꾼 자료로, 실제 통계와 다름'}
            if b['k'] == 'box':
                b = {**b, 'b': self.drawn(b['b'], False)}
                if not b['b']:
                    continue
            if b['k'] == 'img':
                if b['id'] in self.tw.drop or self.charts and not b.get('data') and '범례' in b.get('alt', ''):
                    continue
                if b.get('data') and self.tw.tables is not None and dumps(b['data']).translate(BACK) != self.pictures.get(b['id']):
                    self.own.discard(b['id'])
                    plain_, d = lambda v: walk(v, lambda t, _: t.translate(BACK)), b['data']
                    b = chart({**b, 'alt': b.get('alt', '').translate(BACK), 'data': {**d, **{f: plain_(d[f]) for f in ('head', 'rows') if d.get(f)}}}, self.tw.charts.get(b['id']))
                    b |= {f: walk(b[f], lambda t, _: DONE + t.translate(HIDE)) for f in ('x', 'series', 'head', 'rows') if b.get(f)}
            out.append(b)
        return out

    # ------------------------------------------------------------ statements
    def statements(self, place, rng):
        """(texts of the choices, right one 1-based) of a question about statements"""
        says, book = self.tw.says, [c.get('t') for c in self.q['choices']]
        truths = [x.truth for x in says]
        for i, x in enumerate(says, 1):
            for m in LIMIT.finditer(fill(x.text, self.tw.env, True).translate(BACK)):
                v = value_of(m[1])
                if not {v, v / 100, 1 / v if v else 0} & NOW[0].limits:
                    self.hints.add(f"statement {i} says '{m[0]}', and nothing is compared with {m[1]}: above(value, limit) with the limit of the text")
        a = self.q['answer'] - 1
        if all(LETTERS.fullmatch(t or '') for t in book):
            used = sorted({x for t in book for x in re.split(', ?', t)})
            lists = [b for b in self.lists([*(self.book['shared'] or []), *(self.book['body'] or [])]) if {i.get('m', '').strip('.) ') for i in b['items']} >= set(used)]
            if len(lists) != 1:
                raise Wrong(f'no list with the statements {used} in the question')
            marks = [i['m'] for i in lists[0]['items']]
            self.letters = [m.strip('.) ') for m in marks]
            if len(says) != len(marks):
                raise Wrong(f'{len(marks)} statements in the book, {len(says)} in says=[…]')
            sets = [tuple(self.letters.index(x) for x in re.split(', ?', t)) for t in book]
            if self.base:
                ask = next((k for k in (True, False) if {i for i, t in enumerate(truths) if t == k} == set(sets[a])), None)
                if ask is None:
                    self.problems.add(f"with the numbers of the book {', '.join(x for x, t in zip(self.letters, truths) if t) or 'none'} would be true; the answer of the book is {book[a]!r}")
                    ask = True
                self.spec['ask'] = ask
                self.right, self.order, self.those, self.spec['those'] = set(sets[a]), list(range(len(says))), book[a], book[a]
                return book, a + 1
            right = tuple(i for i, t in enumerate(truths) if t == self.spec['ask'])
            if not right or len(right) == len(says) and all(len(x) < len(says) for x in sets):
                raise Skip(f'{len(right)} of the statements fit')
            five = sets_of(right, len(says), [len(x) for x in sets], place, rng)
            self.right, self.order, self.those = set(right), list(range(len(says))), ', '.join(self.letters[i] for i in right)
            return [', '.join(self.letters[i] for i in x) for x in five], five.index(right) + 1
        if len(says) != len(book):
            raise Wrong(f'{len(book)} statements in the book, {len(says)} in says=[…]')
        if self.base:
            self.spec['ask'] = truths[a]
            same = [i + 1 for i, t in enumerate(truths) if t == truths[a] and i != a]
            if same:
                self.problems.add(f"with the numbers of the book statement {a + 1} is the answer, but {same} would be {truths[a]}, too")
            self.right, self.order = {a}, list(range(len(says)))
        else:
            fit = [i for i, t in enumerate(truths) if t == self.spec['ask']]
            if len(fit) != 1:
                raise Skip(f'{len(fit)} statements fit instead of one')
            self.right, self.order = {fit[0]}, rng.sample([i for i in range(len(says)) if i != fit[0]], len(says) - 1)
            self.order.insert(place, fit[0])
        self.texts = []
        got = [self.text(says[i].text, f'statement {i + 1}') for i in self.order]
        if self.base and got != book:
            i = next(i for i in range(len(book)) if got[i] != book[i])
            self.problems.add(f'statement {i + 1} is not the text of the book. {difference([book[i]], [got[i]])}')
        return got, self.order.index(next(iter(self.right))) + 1

    @staticmethod
    def lists(blocks):
        for b in blocks:
            if b['k'] == 'list':
                yield b
            elif b['k'] == 'box':
                yield from Maker.lists(b['b'])

    def mark(self, i):
        return next(b for b in self.lists([*(self.book['shared'] or []), *(self.book['body'] or [])]) if len(b['items']) == len(self.tw.says) and b['items'][0].get('m', '').strip('.) ') == self.letters[0])['items'][i]['m'] if self.letters else MARKS[self.order.index(i)]

    def why(self, i):
        x = self.tw.says[i]
        parts = [by_truth(t, x.truth) for t in ([x.why] if isinstance(x.why, str) else x.why)]
        said = fill(' '.join(parts), self.tw.env, True).translate(BACK).strip()
        for what, ok in claims(said, self.tw.let):
            if not ok:
                self.problems.add(f'statement {i + 1}: this does not hold as it is printed: {what}')
        if m := (WRONG if x.truth else RIGHT).search(WRONG.sub('', said) if not x.truth else said):
            self.problems.add(f"statement {i + 1} is {'true' if x.truth else 'false'}, but its explanation says {m[0]!r}: {{옳은|옳지 않은}}")
        return parts

    def told(self, own):
        """the solution, put together from the explanations in the way of the book: first the answer, then the others under
        a heading, or all in order; `own`: sol=[…] with ODD and REST in it"""
        book, n = self.book['sol'], len(self.tw.says)
        loud = [i for i in self.order if not (self.base and self.tw.says[i].silent)]
        entry = lambda i: {'m': self.mark(i), 't': '\n'.join(self.why(i))}
        first = [i for i in loud if i in self.right]
        rest = [i for i in loud if i not in self.right]
        odd = [ul_(entry(i) for i in first)] if self.letters else [{'k': 'p', 't': t} for i in first for t in self.why(i)]
        others = [ul_(entry(i) for i in rest)] if rest else []
        if own is not None:
            out = []
            for b in own:
                out += odd if b is ODD else others if b is REST else _blocks([b])
            return out
        full = [k for k, b in enumerate(book) if b['k'] == 'list' and len(b['items']) >= n and all('m' in i for i in b['items'])]
        if full:  # all of them in order, with the marks
            out = copy.deepcopy(book)
            hit = '(정답)' in dumps(book[full[0]])
            items = [entry(i) for i in self.order]
            if hit and not self.letters:
                items = [{**e, 't': e['t'].removesuffix('(정답)') + ('(정답)' if i in self.right else '')} for i, e in zip(self.order, items)]
            out[full[0]] = ul_(items)
            return out
        head = [b for b in book if b['k'] == 'p' and re.fullmatch(r'\*\*.*\*\*', b['t'].strip())]
        return odd + (head[:1] + others if others else [])

    def number(self, s, m):
        """the new text of the number (or fraction) at m, or None: not a fraction of ours"""
        lit = m[0]
        maths = is_maths(s, m.start())
        if '\\' in lit:
            for key, v in self.nums:
                if key.fraction and key.number == (tidy(m[1]), tidy(m[2])):
                    key.used += 1
                    if isinstance(v, Rounded):
                        raise Wrong(f'key {key.text!r}: a fraction cannot be approx(…)')
                    t = shown(frac(*v) if isinstance(v, tuple) else frac(v) if not isinstance(v, str) else v, True)
                    t = self.commas(t, lit)
                    if self.base and self.loose(t) != self.loose(lit):
                        self.problems.add(f'key {key.text!r}: {lit} in the book, but the value is {t}')
                    return t
            return None
        found = [(key, v) for key, v in self.nums + self.keep if not key.fraction and key.fits(s, m.start(), m.end())]
        if not found and self.lenient:
            return lit
        if not found and self.years and '.' not in lit and ',' not in lit and TIME.match(s, m.end()):
            if self.where.startswith(('sol', 'tip')) and self.chosen(s, m):
                self.doubt.append((s[max(0, m.start() - 24) : m.start()] + '⟪' + lit + '⟫' + s[m.end() : m.end() + 14]).translate(BACK))
            return lit
        if not found:
            near_ = s[max(0, m.start() - 14) : m.start()] + '⟪' + lit + '⟫' + s[m.end() : m.end() + 12]
            if value_of(lit) == 100 and (re.search(r'(×|\\times|\}\{)\s*$', s[: m.start()]) or s.startswith('%', m.end())):
                return lit
            self.problems.add(f'number without a value: {near_.translate(BACK)}')
            return lit
        top = max(k.weight for k, _ in found)
        found = [(k, v) for k, v in found if k.weight == top]
        key, v = found[0]
        for k, _ in found:
            k.used += 1
        if len(found) > 1:
            self.problems.add(f'keys {found[0][0].text!r} and {found[1][0].text!r} both mean the same number')
        if v is None:
            where = (s[max(0, m.start() - 8) : m.start()] + '⟪' + lit + '⟫' + s[m.end() : m.end() + 6]).translate(BACK)
            self.kept.setdefault(key.text, []).append(where)
            if self.where.startswith(('sol', 'tip')) and TIME.match(s, m.end()) and re.search(r'(?:해|연도|시기|시점|달|분기|때)(?:는|은|이|가)\s*$', s[: m.start()]):
                self.doubt.append((s[max(0, m.start() - 24) : m.start()] + '⟪' + lit + '⟫' + s[m.end() : m.end() + 14]).translate(BACK))
            self.kept_in.setdefault((tidy(lit), self.where.startswith(('sol', 'tip')), bool(COUNTED.match(s, m.end()))), where)
            return lit
        key.units.add(unit(s[m.end() :], maths))
        t = like(lit, v, maths)
        if self.base and t != lit:
            self.problems.add(f'key {key.text!r}: {lit} in the book, but the value is {t}')
        return t

    @staticmethod
    def chosen(s, m):
        """is the year (month, …) at m what a comparison comes to? "가장 많은 해는 2021년", not "2021년에는 A가 가장 많다"."""
        start, end = next(x for x in re.finditer(r'[^.]*(?:\.\d[^.]*)*(?:\.|$)', s) if x.end() >= m.end()).span()
        when = re.match(r'\s?(?:년|월|분기|학기|반기)(?:에|의|까지|부터|[과와]|\s?대비|\s?이후|\s?이전|\s[가-힣])', s[m.end() :])
        return bool(RESULT.match(s, m.end()) or CHOSEN.search(s, start, m.start() if when else end))

    @staticmethod
    def loose(t):
        return re.sub(r'\\[dt]frac', r'\\frac', tidy(t))

    @staticmethod
    def commas(t, lit):
        return tidy(t) if ',' in lit and '{,}' not in lit else t

    def text(self, s, path):
        if s.startswith(DONE):
            return s.translate(BACK)
        self.where = path
        for old, new in self.tw.edit.items():
            if old in s:
                self.edits[old] += 1
                s = s.replace(old, new)
        s = fill(s, self.tw.env, self.base)
        if path.startswith(('sol', 'tip')) and ((m := CHOICE.search(s)) or any(re.search(rf'[{MARKS}]\s*{re.escape(t)}', s) for t in self.texts if t)):
            self.problems.add(f"{path} speaks of the place of a choice ({(m[0] if m else s[:30]).translate(BACK)}), and places change: write [[right]], [[at(value)]] or [[places(test)]] there (see class Twin; only=… when it is 'the only one that …')")
        if path.startswith(('sol', 'tip')) and self.letters:
            s = self.sets(s)
        out, i = '', 0
        while m := SCAN.search(s, i):
            out += s[i : m.start()]
            if m[0] == '$':
                out += '$'
                i = m.end()
                continue
            t = self.number(s, m)
            if t is None:  # a fraction without a key of its own: its two numbers one by one
                cut = m[0].index('{') + 1
                out += m[0][:cut]
                i = m.start() + cut
                continue
            out += t.translate(HIDE)
            i = m.end()
            if not self.base and t != m[0]:
                s = s[:i] + particle(s[i:], t)
        return (out + s[i:]).translate(BACK)

    def sets(self, s):
        """the letters that a solution names in its sentences: "따라서 옳은 것은 ㄱ, ㄷ이다" gets those of this version"""
        one = f"[{''.join(self.letters)}]"

        def put(m):
            if re.sub(r'\s?[,·]\s?', ', ', m[0]) == self.spec['those'] and (len(m[0]) > 1 or m[0] > 'z'):
                return m[0] if self.base else self.those.translate(HIDE)
            if m[0] > 'z':
                self.hints.add(f'the text speaks of {m[0]}: does it hold in every version, whichever statements are right? …{s[max(0, m.start() - 16) : m.end() + 16].translate(BACK)}…  Letters of this version: [[those]], [[mark(1)]]')
            return m[0]

        return re.sub(rf'(?<![A-Za-zㄱ-ㅎ$\\]){one}(?:\s?[,·]\s?{one})*(?![A-Za-zㄱ-ㅎ])', put, s)

    def series(self, blocks):
        """the framed row of numbers of a series question"""
        left = [t for t in self.tw.terms if t is not None]
        n = [0]

        def one(s, path):
            def put(m):
                if m[0] == '$':
                    return '$'
                if n[0] >= len(left):
                    n[0] += 1
                    return m[0]
                v = left[n[0]]
                n[0] += 1
                maths = is_maths(s, m.start())
                if '\\' in m[0]:
                    t = self.commas(shown(frac(*v) if isinstance(v, tuple) else frac(v), True), m[0])
                elif isinstance(v, F) and v.denominator > 1 and decimals(v) is None or isinstance(v, tuple):
                    t = shown(v, maths)
                else:
                    t = like(m[2], v, maths)
                if m[1] == '-' and not maths:
                    t = t.replace('−', '-')
                if self.base and self.loose(t) != self.loose(m[0]):
                    self.problems.add(f'terms, number {n[0]}: {m[0]} in the book, but the value is {t}')
                return t.translate(HIDE)

            return TERM.sub(put, s)

        out = walk(blocks, one)
        if n[0] != len(left):
            self.problems.add(f'terms: {len(left)} numbers given, the book shows {n[0]}')
        return out

    def placed(self, blocks):
        """remarks on wrong choices under the marks that these have now"""
        out = []
        for b in blocks:
            if b['k'] == 'list' and any(isinstance(i.get('m'), Place) for i in b['items']):
                items = [{**i, 'm': self.tw.env['at'](i['m'].value)} if isinstance(i.get('m'), Place) else i for i in b['items']]
                b = {**b, 'items': sorted((i for i in items if i.get('m') != ''), key=lambda i: i.get('m', ''))}
                if not b['items']:
                    if out and out[-1]['k'] == 'p' and out[-1]['t'].startswith('**'):
                        out.pop()  # its heading
                    continue
            out.append(b)
        return out

    def write_statements(self, src):
        for b in self.lists(src):
            if [i.get('m', '').strip('.) ') for i in b['items']] == self.letters:
                for i, x in zip(b['items'], self.tw.says):
                    i['t'] = x.text

    def part(self, name):
        book, new = self.book[name], self.tw.parts[name]
        if book is None and new is None or not self.base and name in self.tw.drop:
            return None
        if new is None:
            src = copy.deepcopy(book)
        elif isinstance(new, dict) and all(isinstance(k, int) for k in new):
            src = copy.deepcopy(book)
            for i, b in new.items():
                if i >= len(src):
                    raise Wrong(f'{name} has no block no. {i}')
                src[i] = {**src[i], 't': b} if isinstance(b, str) and src[i]['k'] == 'p' else b if isinstance(b, dict) else {'k': 'p', 't': b}
        else:
            src = new if name == 'stem' else _blocks([new] if isinstance(new, (str, dict)) else new)
        if new is not None:
            src = walk(src, lambda t, _: re.sub(r' {2,}', GAP, t))
        if name == 'sol' and self.tw.says is not None:
            src = walk(self.told(None if new is None else [new] if isinstance(new, str) else new), lambda t, _: re.sub(r' {2,}', GAP, t))
        if isinstance(src, list):
            src = self.placed(src)
            if name in ('shared', 'body'):
                if self.tw.says is not None and self.letters:
                    self.write_statements(src)
                if self.tw.tables is not None:
                    self.cells(src, name)
                    self.charts += sum(1 for _ in tables_of(src))
                if not self.base:
                    src = self.drawn(src)
        if name == 'body' and self.tw.terms is not None:
            src = self.series(src)
        for b in self.lists(src) if isinstance(src, list) else ():
            b['items'] = [{**i, 'm': fill(i['m'], self.tw.env, True).translate(BACK)} if '[[' in str(i.get('m', '')) else i for i in b['items']]
        got = walk(src, self.text, name)
        if self.base and got != book and not self.tw.new:
            self.problems.add(f'{name} is not the text of the book. {difference(book, got)}')
        return got

    def make(self, place, rng):
        q, tw = self.q, self.tw
        self.pictures = {b['id']: dumps(b['data']) for b in self.images([*(self.book['shared'] or []), *(self.book['body'] or [])]) if b.get('data')}
        self.texts, answer = self.five(place, rng) if tw.says is None else self.statements(place, rng)
        tw.env['mark'] = lambda i: self.mark(i - 1).strip('.) ')
        tw.env['marks'] = lambda *which: ', '.join(sorted(tw.env['mark'](i) for i in which))
        values = self.plotted or (list(self.texts) if isinstance(tw.ans, str) or tw.says is not None else [self.read(t) for t in self.texts])
        if tw.only and [i for i, v in enumerate(values) if passes(tw.only, v)] != [answer - 1]:
            if self.base:
                self.problems.add('only=…: not exactly the right choice of the book passes this test')
            else:
                raise Skip('only=…')
        same_ = lambda a, b: a == (b if isinstance(b, str) or self.plotted else tuple(map(exact, b)) if isinstance(b, tuple) else exact(b))
        tw.env['right'] = MARKS[answer - 1]
        if self.letters:
            tw.env['those'] = self.those
        tw.env['at'] = lambda v: next((MARKS[i] for i, x in enumerate(values) if same_(x, v)), '')
        tw.env['places'] = lambda test: ', '.join(MARKS[i] for i, x in enumerate(values) if passes(test, x))
        tw.env['sifted'] = lambda test: self.sifted(test, values, answer)
        if self.plotted:
            tw.env['steps'] = lambda *a, **k: self.steps(answer - 1, *a, **k)
        out = {name: self.part(name) for name in self.book}
        for name in ('note', 'fix'):
            v = getattr(tw, name)
            if q.get(name) and v is None:
                self.problems.add(f"the question has a {name}: give {name}='' when it is not needed any more, or a text that fits: {q[name]}")
            out[name] = self.text(v, name) if v else None
        for name, blocks in out.items():
            if name in ('body', 'shared', 'sol', 'tip') and not tw.pictures and any(not self.fine(b, name) for b in self.images(blocks)):
                self.problems.add(f"{name} has a picture with the numbers of the book: leave it out (new='…'), or say in pictures='…' why it still fits")
        for name in ('sol', 'tip'):
            for b in self.images(out.get(name)):
                if b.get('data') and b['id'] not in tw.drop and tw.pictures and not self.base:
                    self.warn_picture = True
                    self.hints.add(f"{name}: the picture {b['id']} has numbers of its own, and pictures='{tw.pictures}' keeps it: do they still fit?")
        for key, v in self.nums + self.keep:
            if self.unused and v is None and key.text in self.unused:
                self.unused -= {key.text} if key.used else set()
            elif not key.used:
                self.problems.add(f'key {key.text!r} is not in the text (or a longer key takes all of it)')
            if len(key.units) > 1 and key.text not in _words(tw.same):
                self.problems.add(f"key {key.text!r} stands for {' and '.join(key.text + (u or ' (no unit)') for u in sorted(key.units))}: one key for each, or same='{key.text}'") if len(key.units - {''}) > 1 else None
        for old, n in self.edits.items():
            if not n:
                self.problems.add(f'edit: {old!r} is not in the text')
        for i in self.own - set(self.pictures):
            self.problems.add(f'charts: no chart {i!r} with known values in the question, only {sorted(self.pictures)}')
        for part in ('shared', 'body'):
            for b in walk_charts(out[part]):
                for f in ('title', 'unit', 'note'):
                    if b['k'] == 'chart' and re.search(r'\[\[|\]\]', b.get(f, '')):
                        self.problems.add(f'chart {b.get("title", "")!r}: [[…]] does not work inside charts={{…}}, use an f-string')
        out['choices'], out['graphs'], out['answer'] = self.texts, self.graphs, answer
        self.asked = out
        out['quick'] = tw.quick and self.quick(tw.quick, values, answer)
        return {k: v for k, v in out.items() if v is not None}

    # ------------------------------------------------------------ the quick solution
    def quick(self, q, values, answer):
        changed = {k.number for k, v in self.nums if v is not None and not k.fraction and like(k.number, v) != k.number} | {x for x in self.gone if len(x) > 2}
        done = Written(q, self.tw.env, self.tw.let, changed, self.base, self.problems, self.hints)
        self.left, first = [*range(len(values))], None
        if q.sift:  # before the steps: what it excludes is no news later
            test, why = q.sift
            if (what := self.sifted(test, values, answer)) and len(self.left) < len(values) - 1:
                first = done.text(why, 'sift') + what
            elif what:
                self.left = [*range(len(values))]  # one choice less is not worth a line of its own
        out = {'ways': q.ways, 'steps': [s for b in q.steps for s in (self.cuts(done, answer - 1, b) if isinstance(b, Cuts) else [done.block(b)])]}
        if self.tw.says is not None:
            if none := [i + 1 for i, x in enumerate(self.tw.says) if not x.quick]:
                self.problems.add(f'quick: say(…, quick=…) is missing for statement {none}')
                return None
            out['tests'] = self.tests(done)
        elif not q.steps or not isinstance(out['steps'][-1], str) or not shows(' '.join(re.findall(r'\*\*(.+?)\*\*', out['steps'][-1])) or out['steps'][-1], self.texts[answer - 1], MARKS[answer - 1], self.plotted):
            self.problems.add(f'quick: the last step has to come to the answer, {self.texts[answer - 1]!r}')
        if first:
            out['sift'] = first
        if q.tip:
            out['tip'] = done.text(q.tip, 'tip')
            for m in re.finditer(rf'보기에(?:도|는|서)?\s?(?:있는\s)?({NUM})', out['tip']):
                if value_of(m[1]) not in [value_of(x[0]) for t in self.texts for x in NUMBER.finditer(t)]:
                    self.problems.add(f'quick, tip: {m[0]} is not among the choices of this version: near(…, must=…)')
            seen = lambda t: {(value_of(m[1]), value_of(m[2])) if '\\' in m[0] else value_of(m[0]) for m in SCAN.finditer(t) if m[0] != '$'}
            told = seen(self.texts[answer - 1]) if self.tw.says is None else set()
            there = len(told) == 1 and told <= seen(out['tip'])
            if self.base:
                self.spec['tip names the answer'] = there
            elif there and not self.spec.get('tip names the answer') and (isinstance(x := next(iter(told)), tuple) or x > 9):
                self.hints.add(f"quick, tip: it names the answer here, {self.texts[answer - 1]}, but not with the numbers of the book: is it still true?")
        done.end()
        if not self.tw.only and any(isinstance(t, str) and re.search(r'보기(?:에서| 중에서| 중)\s?\[\[right\]\]\s?뿐', t) for t in [*q.steps, q.tip, q.sift and q.sift[1]]):
            self.problems.add('quick: 보기에서 [[right]]뿐 needs only=test, or [[sifted(test)]]')
        words = []
        walk([self.asked.get(k) for k in ('stem', 'body', 'shared') if self.asked.get(k)], lambda t, p: words.append(t) or t)
        num = lambda v: re.sub(r'[^\d.]', '', v.translate(BACK))
        for s in out['steps']:
            if isinstance(s, dict) and s.get('k') == 'lever':
                for one, other in (s['ends'], s['ends'][::-1]):
                    n = not re.search(r'\d', one['n'].translate(BACK)) and re.escape(one['n'])
                    near_ = n and re.findall(n + r'[^\d,.]{0,12}?(\d+(?:\.\d+)?)\s?%', ' '.join(words))
                    if near_ and num(one['v']) not in near_ + re.findall(r'(\d+(?:\.\d+)?)\s?%(?:의|인|짜리)[^\d,.]{0,8}?' + n, ' '.join(words)) and num(other['v']) in near_:
                        self.problems.add(f"quick, lever: in the question {one['n']} stands before {near_[0]}%, not {one['v'].translate(BACK)}: names turned round?")
        for t in [out.get('sift'), *(s for s in out['steps'] if isinstance(s, str))]:
            m = t and re.search(rf'([^.]*?)({NUM})의 배수(?:예요|이에요)\. 보기(?:에서|가) ([①-⑤](?:, [①-⑤])*)', t.replace('**', ''))
            if not m or re.search(r'의 배수|[+−]|빼|뺀|더하|더한|합|차이|나머지|곧', m[1]):  # it may be another number that is a multiple
                continue
            fit = [MARKS[i] for i, v in enumerate(values) if isinstance(v, (int, F)) and v % value_of(m[2]) == 0]
            if fit != m[3].split(', '):
                self.problems.add(f"quick: {m[0]!r}, but the multiples are {', '.join(fit)}")
        if self.base:
            told = [s for s in out['steps'] if isinstance(s, str)]
            if len(told) > 5:
                self.hints.add(f'quick: {len(told)} steps: is there a shorter way?')
            if self.tw.says is None and '**' not in told[-1]:
                self.hints.add('quick: the answer in the last step in **…**')
            if not q.tip:
                self.hints.add('quick: no tip=')
        return out

    def sifted(self, test, values, answer):
        """[[sifted(test)]] in a step of a quick solution, right after the sentence that gives the reason: ' 보기에서 ③뿐이에요.', ' 보기가
        ②, ④로 줄어요.', or nothing where no choice is excluded that was left before"""
        before, self.left = self.left, [i for i in self.left if passes(test, values[i])]
        left = [MARKS[i] for i in self.left]
        if MARKS[answer - 1] not in left:
            self.problems.add('quick: the right choice does not pass the test of sift= or sifted(…)')
        return '' if len(left) == len(before) else f' 보기에서 {left[0]}뿐이에요.' if len(left) == 1 else f" 보기가 {', '.join(left)}{particle('로', left[-1]) if left else ''} 줄어요."

    def tests(self, done):
        """one line for each statement, the cheap ones first; `end`: here the answer is known, the rest need not be looked at"""
        says, n = self.tw.says, len(self.tw.says)
        order = sorted(range(n), key=lambda i: (says[i].cost, i if self.letters else self.order.index(i)))
        sets = [{self.letters.index(x) for x in re.split(', ?', t)} for t in self.texts] if self.letters else None
        left, out, found = list(range(len(self.texts))), [], False
        for k_, i in enumerate(order, 1):
            x, hit = says[i], i in self.right
            line = {'m': self.mark(i).strip('.) '), 't': done.text(by_truth(x.quick, x.truth), f'statement {i + 1}'), 'ok': x.truth}
            if re.search('틀려요|틀렸|아니에요|옳지 않' if x.truth else '맞아요|맞네요|옳아요', line['t']):
                self.problems.add(f"quick, statement {i + 1} is {'true' if x.truth else 'false'}, but its line says {line['t'][-20:]!r}")
            if hit and not sets:
                line['hit'] = True
            if sets and not found:
                gone = [k for k in left if (i in sets[k]) != hit]
                left = [k for k in left if k not in gone]
                if gone:
                    line['gone'] = ', '.join(MARKS[k] for k in gone)
            if not found and (len(left) == 1 if sets else hit or k_ == n - 1):  # the only one that is left
                line['end'] = found = True
            out.append(line)
        return out

    @staticmethod
    def images(blocks):
        for b in blocks or []:
            if b['k'] == 'img':
                yield b
            elif b['k'] == 'box':
                yield from Maker.images(b['b'])

    def fine(self, img, part):
        """pictures that are drawn again, stay with their numbers on purpose, or are left out"""
        return img['id'] in self.tw.drop or part in ('shared', 'body') and self.tw.tables is not None and (bool(img.get('data')) or '범례' in img.get('alt', '') and self.charts > 0)

    @staticmethod
    def read(text):
        """the value of a choice as the function knows it"""
        if text is None:
            return None
        minus = lambda m: -1 if re.search(r'(?:^|[\s($])[−△-]\s*$', text[: m.start()]) else 1
        found = [minus(m) * (F(value_of(m[1]), value_of(m[2])) if '\\' in m[0] else value_of(m[0])) for m in SCAN.finditer(text) if m[0] != '$']
        return text if not found else exact(found[0]) if len(found) == 1 else tuple(map(exact, found))

    def cut(self, a, hows, among=None):
        """The right chart with as few calculations as can be: (column, places of the charts that it excludes), always the column
        that excludes most of the charts that are left"""
        columns = [[*zip(*v)] if self.tw.choices.names else v for v in self.plotted]
        left = [i for i, v in enumerate(self.plotted) if i == a or not among or passes(among, v)]
        gone = lambda k: [i for i in left if columns[i][k] != columns[a][k]]
        while len(left) > 1:
            k = max((k for k, how in enumerate(hows) if how), key=lambda k: (len(gone(k)), -k), default=0)
            marks = [MARKS[i] for i in gone(k)]
            if not marks:
                raise Wrong(f"steps(…): no sentence for a column in which {', '.join(MARKS[i] for i in left)} differ")
            left = [i for i in left if MARKS[i] not in marks]
            said = fill(hows[k], self.tw.env, True).translate(BACK)
            there = {abs(value_of(m[0])) for m in NUMBER.finditer(said)}
            col = columns[a][k]
            if not self.base and not any(abs(exact(v)) in there for v in (col if isinstance(col, tuple) else [col])):
                self.problems.add(f'steps(…): {said!r} does not come to the value of the right chart, {col}')
            yield k, ', '.join(marks) + particle('을', marks[-1])

    def steps(self, a, hows, among=None):
        """[[steps(hows)]]. hows[i]: how the value of column i is found, '2월은 250 − 200 = 50명', or None"""
        return ' '.join(f'{hows[k]}이므로 {those} 소거한다.' for k, those in self.cut(a, hows, among))

    def cuts(self, done, a, x):
        lines = [f"{done.text(x.hows[k], 'steps', worked_out=True)} → {those} 지" for k, those in self.cut(a, x.hows, x.among)]
        return [f'{t}워요.' for t in lines[:-1]] + [f'{t}우면 **{MARKS[a]}**만 남아요.' for t in lines[-1:]]

    def pictured(self, place, rng):
        """the choices of the book are pictures of charts: those of a version are drawn by the app"""
        ans, g, choices, a = self.tw.ans, self.tw.choices, self.q['choices'], self.q['answer'] - 1
        if not isinstance(g, graphs):
            raise Wrong('the choices of the book are pictures of charts: ans = the values of the right one, choices = graphs(…)')
        g.n, n = len(choices), len(g.x)
        if not self.base:
            self.plotted = g.make(ans, place, rng)
            self.graphs = [g.block(v) for v in self.plotted]
            return [g.text(v) for v in self.plotted], self.plotted.index(ans) + 1
        # the words that the pack has for a picture end with its values, sometimes read off the scale only
        flat, told = [v for r in g.rows(ans) for v in r], []
        for alt in (c['alt'] for c in choices):
            minus = lambda m: -1 if re.search(r'[−-]\s*$', alt[: m.start()]) else 1
            told.append([minus(m) * value_of(m[0]) for m in NUMBER.finditer(alt)][-len(flat) :])
        self.plotted = [[v[i : i + n] for i in range(0, len(v), n)] if g.names else v for v in told]
        rough = F(max(flat) - min(flat), 20) if re.search('약|눈금|어림', choices[a]['alt']) else 0
        if len(told[a]) != len(flat) or any(abs(x - y) > max(rough, F(1, 2 * 10**g.digits)) for x, y in zip(told[a], flat)):
            self.problems.add(f"the right picture of the book shows {' '.join(map(dec, told[a]))}, the function gives {' '.join(map(g.shown, flat))}")
        return [g.text(ans) if i == a else c['alt'] for i, c in enumerate(choices)], a + 1

    def five(self, place, rng):
        """the texts of the five choices, shaped like the right one of the book"""
        book = [c.get('t') for c in self.q['choices']]
        right = book[self.q['answer'] - 1]
        ans = self.tw.ans
        if None in book:
            return self.pictured(place, rng)
        if isinstance(self.tw.choices, graphs):
            raise Wrong('graphs(…): the choices of the book are no pictures')
        self.tw.choices.n = len(book)
        if isinstance(ans, str):
            if self.base:
                if ans != right:
                    self.problems.add(f'the answer of the book is {right!r}, not {ans!r}')
                return book, self.q['answer']
            got = self.tw.choices.make(ans, place, rng)
            return got, got.index(ans) + 1
        slots = [m for m in SCAN.finditer(right) if m[0] != '$']
        several = isinstance(ans, tuple)
        values = ans if several else (ans,)
        if len(slots) != len(values):
            raise Wrong(f'the right choice {right!r} shows {len(slots)} numbers, the answer has {len(values)}')
        digits = [len(tidy(m[0]).partition('.')[2]) if '\\' not in m[0] else 0 for m in slots]
        values = tuple(exact(rounded(v.x, d if v.digits is None else v.digits)) if isinstance(v, Rounded) else exact(v) for v, d in zip(values, digits))

        if self.base:  # −4 %: the function may give −4, or 4 when all choices stand behind a minus sign
            self.spec['signed'] = [v < 0 and bool(re.search(r'(?:^|[^\d)}\s])?[−-]$', right[: m.start()])) for m, v in zip(slots, values)]
        signed_ = self.spec['signed']

        def write(vs, need_=None):
            out, i = '', 0
            for j, (m, v) in enumerate(zip(slots, vs)):
                out += right[i : m.start() - signed_[j]]
                maths = is_maths(right, m.start())
                if '\\' in m[0]:
                    t = self.commas(frac(v), m[0])
                elif decimals(v) is None:
                    t = shown(v, maths)
                elif need_ and need_[j]:
                    t = fixed(v, max(need_[j], decimals(v)))
                else:
                    t = like(m[0], v, maths)
                out += t
                i = m.end()
            return out + right[i:]

        if self.base:
            t = write(values, digits)
            if self.loose(t) != self.loose(right):
                self.problems.add(f'the answer of the book is {right!r}, the function gives {t!r}')
            return book, self.q['answer']
        got = self.tw.choices.make(values if several else values[0], place, rng)
        rows = [g if several else (g,) for g in got]
        # 10.5%, 11.0%: the same number of decimals everywhere, when the book does so
        shape = [[len(tidy(x[0]).partition('.')[2]) for x in SCAN.finditer(t) if x[0] != '$' and '\\' not in x[0]] for t in book]
        even = len({tuple(s) for s in shape}) == 1
        wide = [max(decimals(r[j]) or 0 for r in rows) if even or '.' in slots[j][0] and slots[j][0].endswith('0') else 0 for j in range(len(slots))]
        list_ = [write(r, wide) for r in rows]
        firsts = [(-1 if signed_[0] and re.match(r'\s*[−-]', t) else 1) * value_of(NUMBER.search(t)[0]) if NUMBER.search(t) and '\\' not in t else None for t in book]
        at = rows.index(tuple(values))
        if None not in firsts and all(a > b for a, b in zip(firsts, firsts[1:])):
            list_, at = list_[::-1], len(book) - 1 - at
        return list_, at + 1


def shows(text, answer, mark, charts=None):
    """does the last step of a quick solution name the right choice?"""
    if mark in text:
        return True
    plain_ = lambda t: re.sub(r'\\[dt]frac', r'\\frac', tidy(t)).replace(',', '').replace('−', '-').replace(' ', '')
    found = [m[0] for m in SCAN.finditer(answer) if m[0] != '$']
    if charts or not found:
        return not charts and plain_(answer) in plain_(text)
    there = [plain_(m[0]) for m in SCAN.finditer(text)] + [plain_(m[0]) for m in NUMBER.finditer(text)]
    return all(plain_(x) in there for x in found)


CONSTANT = {'100', '1000', '1,000', '10000', '10,000', '60', '3600', '3,600', '24', '365', '7', '12', '180', '360'}


class Written:
    """the texts of a quick solution: all of them are ours, so a particle always follows its number, every sum has to hold,
    and a number outside [[…]] must be one that never changes"""

    def __init__(self, quick, env, let, changed, base, problems, hints):
        self.env, self.let, self.changed, self.base, self.problems, self.hints = env, let, changed, base, problems, hints
        self.keep, self.length = [Key(x) for k in quick.keep for x in spread(k)], 0

    def text(self, t, where, worked_out=False):
        s = fill(re.sub(r' {2,}', GAP, t), self.env, False, ours=True)
        for m in () if worked_out else SCAN.finditer(s):
            if m[0] == '$' or any(not k.fraction and k.fits(s, a, b) and setattr(k, 'used', k.used + 1) is None for k in self.keep for a, b in ([m.span()] if not m[1] else [m.span(1), m.span(2)])):
                continue
            if m[0] == '1' and re.match(r' ?[−-]', s[m.end() :]) or re.fullmatch(r'(?:19|20)\d\d', m[0]) and TIME.match(s, m.end()):
                continue  # 1 − p; a year
            for lit in [tidy(x) for x in m.groups() if x] or [tidy(m[0])]:
                near_ = f"{s[max(0, m.start() - 10) : m.start()]}⟪{m[0]}⟫{s[m.end() : m.end() + 8]}".translate(BACK)
                if lit in self.changed:
                    self.problems.add(f"quick, {where}: {near_} is a number of the book, and here it is another one: [[…]], or keep='{lit}…' when it means something else")
                elif self.base and value_of(lit) > 12 and lit not in CONSTANT:
                    self.hints.add(f'quick, {where}: {near_} is the same in every version: should it be worked out?')
        if m := re.search(rf'[{MARKS}]', s):
            self.problems.add(f'quick, {where}: {m[0]} is the place of a choice, and places change: [[right]], [[at(value)]], [[places(test)]], [[mark(n)]]')
        s = s.translate(BACK)
        if '[[' in s or ']]' in s:
            self.problems.add(f'quick, {where}: [[…]] inside of what a [[…]] gives is not worked out: join the texts outside of it')
        if m := re.search(r'\$[^$]*[\^_]\d\d[^$]*\$', s):
            self.problems.add(f'quick, {where}: more than one sign raised or lowered needs {{…}}: {m[0]}')
        found, rest = ratios(s, self.let)
        for what, ok in found + equations(rest, self.let, strict=True) + claims(s, self.let):
            if not ok:
                self.problems.add(f'quick, {where}: this does not hold: {what}')
        for m in re.finditer(r'\[\[((?:at|places)\()', t):
            if (j := _end(t, m.start(1))) is not None and eval(t[m.start(1) : j], self.env) == '':
                self.problems.add(f'quick, {where}: [[{t[m.start(1) : j]}]] is no choice in this version: near(…, must=…), or the sentence only where it is one')
        if m := re.search(r'(?<![\d)}\]])(?<![\d)}\]] )−(?:\d[\d,.]*|\$?\\frac\{\d+\}\{\d+\})\$?[가-힣%a-zA-Z]{0,4}\s?(?:더 )?(?:늘|줄|증가|감소|많|적|크|작)', s):
            self.problems.add(f'quick, {where}: a value below zero with a word for the direction: …{m[0]}…')
        if re.search(r'(?<![\d.,])\d+ : \d+(?![\d.,])', re.sub(r'\[\[.*?\]\]', '', t)) or re.search(r'\\frac\{\d+\}\{\d+\}', re.sub(r'\[\[.*?\]\]', '', t)):
            self.base and self.hints.add(f'quick, {where}: a ratio or a fraction written in figures is the same in every version: should it be worked out? {t[:60]}')
        if s.count('$') % 2 or (m := re.search(r'\\[A-Za-z]+', re.sub(r'\$[^$]*\$', '', s))):
            self.problems.add(f"quick, {where}: maths outside of $…$: …{m[0] if s.count('$') % 2 == 0 else '$'}…")
        if self.base and (m := re.search(r'\S*(?<![보마])다[.!](?=\s|$)', s)):
            self.hints.add(f'quick, {where}: 해요체, please: …{m[0]}')
        plain_ = re.sub(r'\\[a-z]+|[${}*_~]', '', s)
        self.length += len(plain_)
        if len(plain_) > 130:
            self.problems.add(f'quick, {where}: {len(plain_)} signs are too many for one step (130): shorter, or two steps')
        return s

    def block(self, b):
        if isinstance(b, str):
            return self.text(b, 'steps')
        return walk(b, lambda t, p: self.text(t, 'steps'))

    def end(self):
        for k in self.keep:
            if not k.used:
                self.problems.add(f'quick: keep={k.text!r} is not in its texts')
        if self.length > 700:
            self.problems.add(f'quick: {self.length} signs altogether are no quick solution (700 at most)')


def dumps(v):
    return json.dumps(v, ensure_ascii=False)


def difference(book, got):
    """the first place where two versions of a part differ"""
    a, b = [], []
    walk(book, lambda s, p: a.append((p, s)) or s)
    walk(got, lambda s, p: b.append((p, s)) or s)
    for (p, x), (_, y) in itertools.zip_longest(a, b, fillvalue=('', '')):
        if x != y:
            i = next((i for i, (c, d) in enumerate(zip(x, y)) if c != d), min(len(x), len(y)))
            return f'{p} book: …{x[max(0, i - 15) : i + 25]!r} twin: …{y[max(0, i - 15) : i + 25]!r}'
    return 'The blocks differ in kind or number.'


def differences(book, got, most=12):
    """all places where two versions of a part differ, word by word"""
    a, b = [], []
    walk(book, lambda s, p: a.append(s) or s)
    walk(got, lambda s, p: b.append(s) or s)
    if len(a) != len(b):
        return [f'{len(a)} texts → {len(b)} texts: {" / ".join(t for t in b if t not in a)[:400]!r} instead of {" / ".join(t for t in a if t not in b)[:400]!r}']
    out = []
    for x, y in zip(a, b):
        x, y = x.split(' '), y.split(' ')
        out += [f"{' '.join(x[max(0, i - 1) : j])!r} → {' '.join(y[max(0, k - 1) : l])!r}" for op, i, j, k, l in difflib.SequenceMatcher(None, x, y, False).get_opcodes() if op != 'equal']
    return out[:most] + [f'… {len(out) - most} more'] * (len(out) > most)


def sums(version, let):
    out = []
    for name in ('stem', 'body', 'sol', 'tip', 'note'):
        if name in version:
            walk(version[name], lambda s, p: out.extend((f'{p or name}: {t}', ok) for t, ok in equations(s, let)) or s, name)
    return out


def quick_alone(q, quick_):
    """(the quick solution, problems) of a question that keeps its numbers"""
    problems, texts_, a = Problems(), [c.get('t') or c.get('alt', '') for c in q['choices']], q['answer'] - 1
    values = [Maker.read(t) for t in texts_]
    env = {**globals(), 'right': MARKS[a], 'at': lambda v: next((MARKS[i] for i, x in enumerate(values) if x == v), ''), 'places': lambda test: ', '.join(MARKS[i] for i, x in enumerate(values) if passes(test, x))}
    done = Written(quick_, env, {}, set(), False, problems, Problems())
    out = {'ways': quick_.ways, 'steps': [done.block(b) for b in quick_.steps]}
    if not quick_.steps or not isinstance(quick_.steps[-1], str) or not shows(out['steps'][-1], texts_[a], MARKS[a], 'alt' in q['choices'][a]):
        problems.add(f'quick: the last step has to come to the answer, {texts_[a]!r}')
    if quick_.sift:
        problems.add('quick: sift=… is for questions with other numbers; here it is a step')
    if quick_.tip:
        out['tip'] = done.text(quick_.tip, 'tip')
    done.end()
    return out, problems


def run(fn, draw):
    NOW[0] = draw
    return fn(draw)


class One:
    """one of the questions that a function makes, with its versions so far"""

    def __init__(self, q, shared, spec):
        self.q, self.shared, self.spec = q, shared, dict(spec)
        self.versions, self.problems, self.warnings = [], Problems(), Problems()
        self.facts = {'kept': {}, 'sums': 0, 'changes': ''}

    def book(self, tw, checks):
        """with the numbers of the book it has to be the question of the book"""
        q, problems, warnings, facts = self.q, self.problems, self.warnings, self.facts
        self.maker = maker = Maker(q, self.shared, self.spec, tw, True, problems, warnings)
        self.base = base = maker.make(0, random.Random(0))
        facts['kept'], facts['quick'] = maker.kept, base.get('quick')
        self.moved, self.gone = set(), set()
        if tw.says and (down := written_down(self.spec['fn'])):
            problems.add(f'the truth of {down} is written down: work it out from the numbers')
        # what the solution says and the question does not is a result
        asked = set()
        walk([base.get(k) for k in ('stem', 'body', 'shared') if base.get(k)] + [t for t in base['choices'] if t], lambda s, p: asked.update(tidy(m[0]) for m in NUMBER.finditer(s)) or s)
        for (lit, told, counted), where in maker.kept_in.items() if DATA[0] else ():
            if told and lit not in asked and lit not in ('100', '1000', '1,000') and (counted or value_of(lit) > 12 and lit not in ('60', '24', '365')):
                warnings.add(f'keep {lit}: it stands only in the solution (…{where}…), so it is a result: should it be worked out?')
        for t in maker.doubt:
            warnings.add(f'does this year depend on the numbers? …{t}…  Then [[plain(…)]]')
        self.says, self.told = tw.says, tw.says is not None
        self.said = [[(t, x.truth)] for t, x in zip(self.shown(maker, base), tw.says or ())]
        if tw.new:
            facts['changes'] = '; '.join(d for k in maker.book if base.get(k) != maker.book[k] for d in differences(maker.book[k], base.get(k))) or 'nothing'
        if not checks and tw.terms is None and not self.told:
            problems.add('no check(): confirm the answer in another way')
        book_sums = sums(base, tw.let)
        self.good = [ok for _, ok in book_sums]
        for t, ok in book_sums:
            if not ok:
                warnings.add(f'this sum does not hold with the numbers of the book (misread, or a slip): {t}')
        facts['sums'] = sum(self.good)
        names = set()
        walk(base['sol'], lambda s, p: names.update(x for t in s.split('$')[1::2] if '=' in t for x in re.findall(r'(?<![\\A-Za-z])([a-z])(?![A-Za-z])', re.sub(r'\\[a-zA-Z]+(?:\{[^{}\d]*\})?', ' ', t))) or s)
        if names - set(tw.let):
            warnings.add(f"unknowns {' '.join(sorted(names - set(tw.let)))} in the solution: let={{…}} gives their values, so that its equations can be checked")
        # where the right choice should stand
        places = len(q['choices'])
        self.order = random.Random(q['id']).sample([p for p in range(places) if p != q['answer'] - 1], places - 1)
        self.order.insert(2, q['answer'] - 1)
        self.answers = {base['choices'][q['answer'] - 1]}
        self.turns = [frozenset(maker.right)] if self.told else []  # which statements were the answer

    @staticmethod
    def shown(m, version):
        """the statements as the learner reads them, in the order of the book"""
        if m.tw.says is None:
            return []
        if not m.letters:
            return [version['choices'][m.order.index(i)] for i in range(len(m.tw.says))]
        return next(([i['t'] for i in b['items']] for b in m.lists([*(version.get('shared') or []), *(version.get('body') or [])]) if [i.get('m', '').strip('.) ') for i in b['items']] == m.letters), [])

    def telling(self):
        """words and numbers that stand in a statement whenever it is true and never when it is false, or the other way round"""
        for i, seen in enumerate(self.said, 1):
            words = [t.split(' ') for t, _ in seen]
            if len({len(w) for w in words}) > 1:
                continue
            for all_ in zip(*words):
                for truth in (True, False):
                    here, there = [w for w, (_, t) in zip(all_, seen) if t == truth], [w for w, (_, t) in zip(all_, seen) if t != truth]
                    if len(here) > 2 and there and len({*here}) == 1 and here[0] not in there:
                        yield f"statement {i} is {'true' if truth else 'false'} whenever {here[0]!r} stands in it, and only then: that can be learned by heart"

    def attempt(self, tw, k, rng):
        if self.told and not self.maker.letters and (n := sum(x.truth == self.spec['ask'] for x in tw.says)) != 1:
            raise Skip(f'{n} statements fit instead of one')
        mine = Problems()
        m = Maker(self.q, self.shared, self.spec, tw, False, mine, self.warnings)
        return tw, mine, m.make(self.order[k % len(self.order)], rng), m

    def fresh(self, got):
        """an answer that was not there yet"""
        _, _, v, m = got
        if not self.told:
            return v['choices'][v['answer'] - 1] not in self.answers
        return frozenset(m.right) not in self.turns[-min(3 if m.letters else 4, max(1, NOW[0].odds - 1)) :]

    def add(self, k, values, got):
        tw, mine, v, m = got
        problems, warnings = self.problems, self.warnings
        if self.told:
            self.turns.append(frozenset(m.right))
            for seen, t, x in zip(self.said, self.shown(m, v), tw.says):
                seen.append((t, x.truth))
        self.moved |= m.moved
        self.gone |= m.gone
        for p in mine:
            problems.add(f'version {k + 1}: {p}')
        signs = re.compile(r'[−+-]\s?[−-]\s?\d')
        walk({x: v[x] for x in v if x not in ('answer', 'choices')}, lambda s, p: signs.search(s) and not signs.search(dumps(self.base)) and problems.add(f'version {k + 1}: two signs in a row: …{s[max(0, signs.search(s).start() - 12) :][:30]}…') or s)
        if len(set(v['choices'])) != len(self.q['choices']):
            problems.add(f"version {k + 1}: the choices are not {len(self.q['choices'])} different ones: {v['choices']}")
        elif not self.told and not isinstance(tw.ans, str) and not m.graphs and len({repr(Maker.read(t)) for t in v['choices']}) != len(v['choices']):
            problems.add(f"version {k + 1}: two choices have the same value: {v['choices']}")
        now = sums(v, tw.let)
        if len(now) != len(self.good):
            warnings.add(f'version {k + 1}: {len(now)} sums read, {len(self.good)} with the numbers of the book')
        for i, (t, ok) in enumerate(now):
            if not ok and (len(now) != len(self.good) or self.good[i]):
                problems.add(f'version {k + 1}, {values}: this sum does not hold: {t}')
        self.answers.add(v['choices'][v['answer'] - 1])
        self.versions.append(v)

    def finish(self, n):
        q, versions, problems, warnings, turns, few = self.q, self.versions, self.problems, self.warnings, self.turns, self.spec['few']
        if versions and self.maker.rows:
            still = {}
            for no, r in sorted(set(self.maker.rows) - self.moved):
                still.setdefault(no, []).append(r)
            for no, rows in still.items():
                all_ = [r for n, r in self.maker.rows if n == no]
                warnings.add(f'table {no} keeps the numbers of the book in every version' if rows == all_ else f"table {no}: row {', '.join(f'{r} ({self.maker.rows[no, r]})' for r in rows[:6])} keeps the numbers of the book in every version")
            for (lit, told, _), where in self.maker.kept_in.items():
                if lit in self.gone and (told or len(lit) > 2):
                    warnings.add(f'keep {lit}: the table shows this number in the book, but no longer in the versions (…{where}…)')
        if self.told:
            self.facts['answers'] = [''.join(self.maker.mark(i).strip('.) ') for i in sorted(x)) for x in turns[1:]]
            if versions and len(set(turns[1:])) < 3 and not few:
                problems.add(f"only {len(set(turns[1:]))} different statements are the answer in {n} versions: widen the numbers or the limits, or say in few='…' why not")
            never = [i + 1 for i in range(len(self.says)) if len({i in x for x in turns}) < 2]
            if versions and never:
                warnings.add(f'statement {never} (of the book) never changes between fitting the question and not fitting it')
            for t in self.telling():
                warnings.add(t)
            return
        if not versions or few:
            return
        if len(self.answers) - 1 < min(n, 6):
            problems.add(f"only {len(self.answers) - 1} different new answers in {n} versions: widen the numbers, or say in few='…' why not")
        got = [self.base['choices'][q['answer'] - 1], *(v['choices'][v['answer'] - 1] for v in versions)]
        if book := [k for k, t in enumerate(got) if k and t == got[0]]:
            warnings.add(f'version {book} has the answer of the book, {got[0]!r}')
        if twice := [k for k, (a, b) in enumerate(zip(got[1:], got[2:]), 2) if a == b]:
            warnings.add(f'version {twice} has the answer of the version before it')
        if len({v['answer'] for v in versions}) < 3:
            problems.add(f"the right choice stands only at {sorted({v['answer'] for v in versions})}: give more wrong values on both sides")


def make(q, shared, spec, tries=4000):
    """(versions, problems, warnings, facts) of one question"""
    return make_all([(q, shared)], spec, tries)[0]


def make_all(members, spec, tries=4000):
    """the same for each of the questions that one function makes. Those on one table get their versions together: the
    third version of one has the table of the third version of the other"""
    ones = [One(q, shared, spec) for q, shared in members]
    fn = spec['fn']
    several = lambda got: list(got) if isinstance(got, (tuple, list)) else [got]
    done = lambda: [(o.versions, o.problems, o.warnings, o.facts) for o in ones]
    draw = Draw()
    try:
        made = several(run(fn, draw))
        if len(made) != len(ones):
            raise Wrong(f'the function returns {len(made)} twins for {len(ones)} questions')
        left = draw.checks
        for o, tw in zip(ones, made):
            o.book(tw, left > 0)
            left -= tw.says is None and tw.terms is None  # one for each answer
    except Skip as e:
        return [([], [f'the numbers of the book do not pass {e}'], [], o.facts) for o in ones]
    except Exception as e:
        return [([], [*o.problems, f'with the numbers of the book: {type(e).__name__}: {e}'], [], o.facts) for o in ones]
    if ones[0].maker.unused is not None and (idle := set.intersection(*(o.maker.unused for o in ones))):
        ones[0].problems.add(f'keep: {sorted(idle)} is in none of the texts')
    if any(o.problems for o in ones):
        return done()
    # new numbers
    n = spec['n'] or (6 if any(o.told for o in ones) else 8)
    drawn, why = {repr(draw.values)}, {}
    for k in range(n):
        rng = random.Random(f"{members[0][0]['id']}/{k + 1}")
        got, spare, seen = None, None, 0
        for t in range(tries):
            d = Draw(rng)
            try:
                made = several(run(fn, d))
                if repr(d.values) in drawn:
                    continue
                now = [o.attempt(tw, k, rng) for o, tw in zip(ones, made)]
            except Skip as e:
                why[str(e)] = why.get(str(e), 0) + 1
                continue
            except ZeroDivisionError:
                continue
            except Exception as e:
                ones[0].problems.add(f'with {d.values}: {type(e).__name__}: {e}')
                return done()
            # rather answers that were not there yet, and most numbers other than those of the book
            fresh = all(o.fresh(x) for o, x in zip(ones, now))
            alike = 3 * sum(a == b for a, b in zip(d.values, draw.values)) > len(d.values)
            if fresh and not alike:
                got = (d, now)
                break
            seen += 1
            if fresh or spare is None:
                spare = (d, now)
            if seen >= 150:
                break
        got = got or spare
        if not got:
            ones[0].problems.add(f'only {k} of {n} versions found; skipped most often: {sorted(why.items(), key=lambda x: -x[1])[:3]}')
            break
        d, now = got
        for o, x in zip(ones, now):
            o.add(k, d.values, x)
        if len({dumps(x[2].get('shared')) for x in now}) > 1:
            ones[0].problems.add(f'version {k + 1}: the questions do not show the same table')
        drawn.add(repr(d.values))
    for o in ones:
        o.finish(n)
    return done()
