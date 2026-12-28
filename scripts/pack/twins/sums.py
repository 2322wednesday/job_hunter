"""Finds sums that do not add up in a solution: "250 × 0.8 = 200명", "$1.2x+0.85y=6{,}020$" with x and y given.

Reads as much as it can and says nothing about the rest: words and unknowns without a value end an expression. Only
equations with a value on both sides are compared, so what is reported deserves a look; silence proves nothing."""
import math
import re
from fractions import Fraction as F

_FN = {'C': 'comb', 'P': 'perm', 'H': 'multi', 'Π': 'power'}
_TOKEN = re.compile(r'(\d[\d,]*(?:\.\d+)?)|(\*\*|[-+*/()!])|(comb|perm|multi|power|sqrt)|([=≒])|(%)|(;)|(\s+)|(.)')
_UNIT = re.compile(r'[^\W\d_]|[℃°㎡㎥Ω]')
_LETTER = re.compile(r'(?<![\\A-Za-z])([A-Za-z])(?![A-Za-z(;])')


def _braces(s, i):
    """the end of the group that opens at s[i]"""
    depth = 0
    for j in range(i, len(s)):
        depth += (s[j] == '{') - (s[j] == '}')
        if depth == 0:
            return j
    return len(s) - 1


def _letters(s, let, unknown):
    def one(m):
        if m[1] in let:
            v = F(let[m[1]])
            return f'({v.numerator}/{v.denominator})' if v.denominator > 1 else f'({v.numerator})'
        return unknown(m)

    return _LETTER.sub(one, s)


def _plain(s, let):
    """LaTeX and the signs of a text as one line of arithmetic; whatever has no value becomes ' ? '"""
    s = re.sub(r'(?<=[\d)])([²³])', lambda m: '^2' if m[1] == '²' else '^3', s)
    for a, b in (('**', ''), ('{,}', ','), ('\\left', ''), ('\\right', ''), ('\\$', ''), ('\\%', '%')):
        s = s.replace(a, b)
    s = re.sub(r'\\[,;:! ]|\\quad|\\qquad', ' ', s)
    s = re.sub(r'(?<=\d)\((%p?|[가-힣]{1,4})\)', r'\1', s)  # 18.9(%), 320(명): the unit

    def maths(m):
        t = re.sub(r'(?<=[\d}])\s*\\(?:text|mathrm)\{\s*([^{}]*)\}', r'\1', m[1])  # a unit right after its number
        t = re.sub(r'\\(?:text|mathrm|mathbf|textbf)\{[^{}]*\}', ' ? ', t)
        t = re.sub(r'(?:\{\})?_\{?(\d+)\}?\s*(?:\{\})?\s*([CPHΠ])\s*_\{?(\d+)\}?', lambda c: f' {_FN[c[2]]}({c[1]};{c[3]}) ', t)
        return _letters(t, let, lambda c: ' ? ')

    parts = re.split(r'(\$[^$]*\$)', s)
    for i, t in enumerate(parts):
        # outside $…$ a letter is a unit (g, m, L) when it touches a number, unless it has a value or is a typical name
        parts[i] = maths(re.match(r'\$([^$]*)\$', t)) if i % 2 else _letters(t, let, lambda c: ' ? ' if c[1] in 'ABCDabcxyznk' else c[0])
    s = ''.join(parts)
    while m := re.search(r'\\[dt]?frac\s*\{', s):
        a = m.end() - 1
        b = _braces(s, a)
        c = s.find('{', b)
        if c < 0 or s[b + 1 : c].strip():
            s = f'{s[: m.start()]} ? {s[m.end() :]}'
            continue
        d = _braces(s, c)
        mixed = ' ? ' if re.search(r'\d\s*$', s[: m.start()]) else ''  # 2⅓ is no product
        s = f'{s[: m.start()]}{mixed}(({s[a + 1 : b]})/({s[c + 1 : d]})){s[d + 1 :]}'
    s = re.sub(r'\\sqrt\s*\{', ' sqrt{', s)
    for a, b in (('\\times', '*'), ('×', '*'), ('\\div', '/'), ('÷', '/'), ('\\cdot', '*'), ('−', '-'), ('–', '-'), ('\\fallingdotseq', '≒'), ('\\approx', '≒'), ('≈', '≒')):
        s = s.replace(a, b)
    s = re.sub(r'(?<=[가-힣]) -(?=[\d(])', ' , -', s)  # "2,574이니 −2,574": a value below zero, nothing is taken away
    s = re.sub(r'\^\{', '**(', s).replace('^', '**')
    s = s.replace('{', '(').replace('}', ')').replace('[', '(').replace(']', ')')
    return re.sub(r'\\[a-zA-Z]+', ' ? ', s)


def _tokens(s, let):
    raw = []
    for m in _TOKEN.finditer(_plain(s, let)):
        kind = 'nof=%; x'[m.lastindex - 1]
        text = m[0]
        if kind == 'n' and text.endswith(','):
            raw += [('n', text.rstrip(',')), ('x', ',')]
        else:
            raw.append((kind, text))
    # words that touch a number are its unit: "40,600권", "72km/h"
    out = []
    i = 0
    while i < len(raw):
        if raw[i][0] == 'x' and out and out[-1][0] in 'n%' and _UNIT.match(raw[i][1]):
            j = i
            while j < len(raw) and (raw[j][0] == 'x' and _UNIT.match(raw[j][1]) or raw[j] == ('o', '/') and raw[j + 1 : j + 2] and raw[j + 1][0] == 'x' and raw[j + 1][1] != '?'):
                j += 1
            out.append(('u', ''.join(t for _, t in raw[i:j])))
            i = j
        else:
            out.append(raw[i])
            i += 1
    return out


def _value(toks, percent):
    """the value of a list of tokens, or None"""
    src = []
    last = ''
    for k, v in toks:
        if k in 'nf' or v == '(':
            if last in ('n', ')'):
                src.append('*')  # 1.2x, 3(x + 2)
            src.append(f"F('{v.replace(',', '')}')" if k == 'n' else v)
        elif k == 'o':
            src.append(v)
        elif k == ';':
            src.append(',')
        elif k == '%':
            if percent:
                src.append('/F(100)')
        elif k not in ' u':
            return None
        last = v if k == 'o' else k
    s = re.sub(r"F\('(\d+)'\)!", lambda m: f'F({math.factorial(min(int(m[1]), 200))})', ''.join(src))
    if not s or '!' in s or len(s) > 2000 or re.search(r'\*\*[^*]*\d{3}', s):
        return None
    f2 = lambda fn: lambda n, r: F(fn(int(n), int(r)))
    names = {'F': F, 'comb': f2(math.comb), 'perm': f2(math.perm), 'multi': f2(lambda n, r: math.comb(n + r - 1, r)), 'power': f2(pow), 'sqrt': lambda x: F(math.sqrt(x)).limit_denominator(10**9)}
    try:
        v = eval(s, {'__builtins__': {}}, names)  # only numbers, + - * / ** ( ) and these functions get here
        return F(v) if isinstance(v, (int, F)) else F(v).limit_denominator(10**9)
    except Exception:
        return None


def _side(toks, right):
    """the longest expression at the sign: the end of the left side or the start of the right side"""
    toks = list(toks)
    while toks and toks[0 if right else -1][0] == ' ':
        toks.pop(0 if right else -1)
    n = len(toks)
    for size in range(n, 0, -1):
        part, rest = (toks[:size], toks[size:]) if right else (toks[n - size :], toks[: n - size])
        near = [t for t in rest if t[0] != ' ']
        edge = (near[0] if right else near[-1]) if near else ('', '')
        if part[0][0] in ' u%' or part[-1][0] == ' ' or (not right and part[0][1] in ('-', '+') and edge[0] in tuple('nu%x')):
            continue
        a = _value(part, False)
        if a is None:
            continue
        cut = edge[0] == 'f' or (edge[0] == 'o' and edge[1] != (')' if right else '(')) or edge[1] in ('?', ';')
        return None if cut else (part, {a, _value(part, True)} - {None})
    return None


def _ratio(toks, right):
    """the values of the ratio at the sign, "20분 : 12분 : 8분"; None: none there, or not only values"""
    toks = [t for t in toks if t[0] != ' ']
    parts, now = [], []
    for t in toks if right else reversed(toks):
        if t == ('x', ':'):
            parts.append(now)
            now = []
        elif t[0] in 'nof%;u' or t[1] in '()':
            now.append(t)
        else:
            break
    parts.append(now)
    if len(parts) < 2:
        return None
    out = []
    for i, p in enumerate(parts):
        p = [t for t in (p if right else p[::-1]) if t[0] != 'u']
        # the outermost term: what follows (or stands before) it may be a word of the sentence
        found = _side(p, right) if i == len(parts) - 1 else (p, {_value(p, False)} - {None})
        if not found or not found[1]:
            return []
        out.append(min(found[1]) if len(found[1]) == 1 else _value(found[0], False))
    return out if right else out[::-1]


def ratios(s, let=None):
    """([(text, holds)] for "20 : 12 = 5 : 3", the text without them)"""
    s = re.sub(rf'(?<![\d.])\d[\d,.]*(?=\s?칸)', ' ? ', s)  # "1칸 = 8분" is no equation
    out, rest = [], s
    for m in re.finditer(r'(?:[^=≒→.]|(?<=\d)\.(?=\d))*:[^=≒→]*(?:[=≒][^=≒→]*:[^=≒→]*)+', s):
        sides = re.split('[=≒]', m[0])
        near = '≒' in m[0]
        for a, b in zip(sides, sides[1:]):
            x, y = _ratio(_tokens(a, let or {}), False), _ratio(_tokens(b, let or {}), True)
            if x is None or y is None or not x or not y:
                continue
            same = len(x) == len(y) and all(abs(p * y[0] - q * x[0]) <= (F(3, 100) * abs(p * y[0]) if near else 0) for p, q in zip(x, y))
            out.append((f'{a.strip()} = {b.strip()}'[-60:], same))
        rest = rest.replace(m[0], ' ? '.join(re.sub(r'[=≒]', ' ', m[0]).split('=')))
    return out, rest


def equations(s, let=None, strict=False):
    """[(text, holds)] for each pair of neighbours in a chain of equations. let = {'x': value of the unknown}"""
    toks = _tokens(s, let or {})
    marks = [i for i, t in enumerate(toks) if t[0] == '=']
    out = []
    for j, i in enumerate(marks):
        a = _side(toks[(marks[j - 1] + 1 if j else 0) : i], False)
        b = _side(toks[i + 1 : marks[j + 1] if j + 1 < len(marks) else len(toks)], True)
        if not a or not b:
            continue
        units = [x[0][1][1] if [k for k, _ in x[0]] == ['n', 'u'] else '' for x in (a, b)]
        if all(units) and units[0] != units[1]:
            continue  # 1시간 = 60분
        digits = [len(v.partition('.')[2]) for k, v in b[0] if k == 'n']
        rounded = len(digits) == 1 and (toks[i][1] == '≒' or digits[0])
        slack = F(51, 100) / 10 ** digits[0] if rounded else F(1, 10**6)
        ok = any(abs(x - y) <= slack for x in a[1] for y in b[1])
        if strict and ok:
            pct = [any(k == '%' for k, _ in x) for x in (a[0], b[0])]
            product = [any(t in (('o', '*'), ('o', '/')) for t in x) for x in (a[0], b[0])]
            left = {_value(a[0], True)} if pct[0] and product[0] and not pct[1] else a[1]
            right = {_value(b[0], True)} if pct[1] and product[1] and not pct[0] else b[1]
            ok = any(abs(x - y) <= (slack if toks[i][1] == '≒' else F(1, 10**6)) for x in left for y in right)
        words = f"{''.join(v for _, v in a[0])} {toks[i][1]} {''.join(v for _, v in b[0])}"
        out.append((re.sub(r'\s+', ' ', words), ok))
    return out


_LIMIT = re.compile(r'(\d[\d,]*(?:\.\d+)?)(%p|%)으?로[^.\d]{0,14}?(\d[\d,]*(?:\.\d+)?)\2\s?(이상|이하|미만|초과|보다 (?:높|크|많)|보다 (?:낮|작|적))(?!인\s)')  # not "25%로 30% 이상인 해는 없다"
_RESULT = re.compile(r'\s*(-?(?:\d[\d,]*(?:\.\d+)?|\$-?\\frac\{\d+\}\{\d+\}\$)%?)p?[가-힣A-Za-z㎡℃]*\s*(?:[.,]\s|[.,]?$)')


def claims(s, let=None):
    """[(text, holds)] for what is said without "=": "300 × 0.6 → 180", "180 > 150", "19.6%로 20% 미만", "30% − 25% = 5%" (%p)"""
    s, out = s.replace('**', '').replace('−', '-'), []
    parts = s.split('→')
    for a, b in zip(parts, parts[1:]):
        # only a sum of plain numbers right before the arrow, and nothing but its result behind it
        a, m = re.split(r'[=≒<>]|[.,:;](?=\s)', a)[-1], _RESULT.match(b)
        if not m or re.search(r'\([-+×÷]', a):
            continue
        x, y = _side(_tokens(a, {}), False), _side(_tokens(m[1], {}), True)
        if x and y and any(k == 'o' and v in '*/+-' for k, v in [t for t in x[0] if t[0] != ' '][1:]):
            out.append((f'{a.strip()[-30:]} → {b.strip()[:20]}', any(abs(v - w) <= F(1, 10**6) for v in x[1] for w in y[1])))
    t = s.replace('$', '')
    for m in re.finditer('[<>]', t):
        a, b = re.split('[<>=≒→]', t[: m.start()])[-1], re.split('[<>=≒→]', t[m.end() :])[0]
        x, y = _side(_tokens(a, {}), False), _side(_tokens(b, {}), True)
        if x and y:
            out.append((t[max(0, m.start() - 20) : m.end() + 14], (min(x[1]) < min(y[1])) == (m[0] == '<')))
    for m in re.finditer(r'(\d[\d.,]*)%\s?-\s?(\d[\d.,]*)%\s?[=≒]\s?(\d[\d.,]*)%(?!p)', s):
        out.append((m[0] + ' (%p)', False))
    for m in _LIMIT.finditer(s):
        x, y = (F(m[i].replace(',', '')) for i in (1, 3))
        w = m[4]
        out.append((m[0], x >= y if w == '이상' else x <= y if w == '이하' else x < y if w == '미만' or w[-1] in '낮작적' else x > y))
    return out
