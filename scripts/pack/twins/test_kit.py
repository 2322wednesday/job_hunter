#!/usr/bin/env python3
"""python3 scripts/pack/twins/test_kit.py — the questions in here were written for this test."""
import pathlib
import random
import re
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import kit  # noqa: E402
from kit import *  # noqa: E402, F403
from sums import equations  # noqa: E402

CLUB = {
    'id': 'xx-demo-01',
    'stem': '어느 동아리의 작년 회원은 모두 80명이었다. 올해 남자 회원은 10% 늘고 여자 회원은 5% 줄어 전체 회원이 2명 늘었다. 올해 남자 회원은 몇 명인가?',
    'choices': [{'t': f'{n}명'} for n in (40, 42, 44, 46, 48)],
    'answer': 3,
    'sol': [{'k': 'p', 't': '작년 남자 회원을 $x$명, 여자 회원을 $y$명이라고 하면 $x+y=80$, $0.1x-0.05y=2$이다. 두 식을 연립하면 $x=40$이므로 올해 남자 회원은 40 × 1.1 = 44명이다.'}],
}
ROW = {
    'id': 'xx-demo-02',
    'stem': '빈칸에 들어갈 수는?',
    'body': [{'k': 'box', 'b': [{'k': 'p', 't': f'3{kit.GAP}7{kit.GAP}11{kit.GAP}(  )'}]}],
    'choices': [{'t': str(n)} for n in (13, 14, 15, 16, 17)],
    'answer': 3,
    'sol': [{'k': 'p', 't': '앞의 수에 4를 더하는 규칙이므로 11 + 4 = 15이다.'}],
}

#   two questions on one table: statements, and a value
SHOP = [
    {'k': 'p', 't': '다음은 세 가게의 판매량에 대한 자료이다.'},
    {'k': 'table', 'title': '가게별 판매량', 'unit': '(단위: 개)', 'head': [['가게', '2023년', '2024년']], 'rows': [['가', '1,200', '1,380'], ['나', '800', '1,000'], ['다', '1,500', '1,440'], ['합계', '3,500', '3,820']]},
    {'k': 'p', 't': '※ 출처: 어느 협회'},
]
SAID = {
    'id': 'xx-demo-14',
    'group': 'shop',
    'stem': '자료에 대한 설명으로 옳지 __않은__ 것을 고르시오.',
    'choices': [{'t': t} for t in ('2024년 판매량은 가 가게가 가장 많다.', '나 가게의 판매량 증가율은 20% 이상이다.', '2024년 판매량의 합은 전년보다 320개 많다.', '다 가게의 판매량은 전년보다 증가하였다.', '가 가게의 판매량은 전년보다 180개 증가하였다.')],
    'answer': 1,
    'sol': [
        {'k': 'p', 't': '2024년에는 다 가게가 1,440개로 가장 많으므로 옳지 않은 설명이다.'},
        {'k': 'p', 't': '**오답 체크**'},
        {'k': 'list', 'items': [
            {'m': '②', 't': '(1,000 − 800) ÷ 800 × 100 = 25%로 20% 이상이므로 옳은 설명이다.'},
            {'m': '③', 't': '3,820 − 3,500 = 320개 많으므로 옳은 설명이다.'},
            {'m': '④', 't': '1,440개로 1,500개에서 감소하였으므로 옳은 설명이다.'},
            {'m': '⑤', 't': '1,380 − 1,200 = 180개 증가하였으므로 옳은 설명이다.'},
        ]},
    ],
}
SAID['choices'][3]['t'] = '다 가게의 판매량은 전년보다 감소하였다.'
VALUE = {
    'id': 'xx-demo-15',
    'group': 'shop',
    'stem': '2024년 나 가게의 판매량은 전년 대비 몇 % 증가하였는가?',
    'choices': [{'t': f'{n}%'} for n in (15, 20, 25, 30, 35)],
    'answer': 3,
    'sol': [{'k': 'p', 't': '(1,000 − 800) ÷ 800 × 100 = 25%이다.'}],
}


def shop(r, over=0):
    odd = r.odd(1, 2, 3, 4, 5)
    old = r.like([1200, 800, 1500], 20)
    up, limit = r(25, [10, 15, 20, 25, 30, 35, 40, 45, 50, 60]), r(20, [15, 20, 25, 30, 40])
    new = [r(1380, 1000, 1700, 20), old[1] * (1 + pct(up)), r(1440, 1000, 1800, 20)]
    need(whole(new[1], F(new[1], 10)), new[1] > old[1], new[0] > old[0] + 50)
    most, rate, down = top(new, 2), F(new[1] - old[1], old[1]) * 100, larger(old[2], new[2], 2)
    first, more = r.claim('나다'[0] if most == 1 else '가다'[most == 2], '가', '나', '다', book=1, true=odd != 1), r.claim(new[0] - old[0], new[0] - old[0] + 40, new[0] - old[0] - 40, true=odd != 5)
    both, said = sum(new) - sum(old), 0
    need(both > 60)
    said = r.claim(both, both + 50, both - 50, true=odd != 3)
    table = [[*zip(old, new), (sum(old) + over, sum(new))]]
    check(rate == up)
    diff = '[[new[%d]]] − [[old[%d]]] = [[new[%d] - old[%d]]]개'
    return (
        Twin(tables=table, says=[
            say('2024년 판매량은 [[first]] 가게가 가장 많다.', first == '가나다'[most], '2024년에는 [["가나다"[most]]] 가게가 [[new[most]]]개로 가장 많으므로 {옳은|옳지 않은} 설명이다.'),
            say('나 가게의 판매량 증가율은 [[limit]]% 이상이다.', above(rate, limit, 2), '([[new[1]]] − [[old[1]]]) ÷ [[old[1]]] × 100 [[about(rate, 1)]]%로 [[limit]]% {이상|미만}이므로 {옳은|옳지 않은} 설명이다.'),
            say('2024년 판매량의 합은 전년보다 [[said]]개 많다.', said == both, '[[sum(new)]] − [[sum(old)]] = [[both]]개 많으므로 {옳은|옳지 않은} 설명이다.'),
            say('다 가게의 판매량은 전년보다 감소하였다.', down, '[[new[2]]]개로 [[old[2]]]개에서 {감소|증가}하였으므로 {옳은|옳지 않은} 설명이다.'),
            say('가 가게의 판매량은 전년보다 [[more]]개 증가하였다.', more == new[0] - old[0], diff % (0, 0, 0, 0) + ' 증가하였으므로 {옳은|옳지 않은} 설명이다.'),
        ]),
        Twin(rate, near(F(new[1] - old[1], new[1]) * 100 if whole(F(new[1] - old[1], new[1]) * 100) else rate + 15, rate - 10, rate - 5, rate + 5, rate + 10, rate + 20, lo=1, hi=90), {'1,000': new[1], '800': old[1], '25': rate}, tables=table),
    )


def club(nums=None, **more):
    def fn(r):
        total, up, down, men = r(80, 60, 400, 20), r(10, 5, 30, 5), r(5, 5, 30, 5), r(40, 20, 300, 20)
        women = total - men
        plus = men * pct(up) - women * pct(down)
        now = men * (1 + pct(up))
        need(women >= 20, whole(plus, now), plus >= 1, up != down)
        check([m for m in range(total + 1) if m * up - (total - m) * down == 100 * plus] == [men])
        all_ = {'80': total, '10%': up, '5%': down, '<2>명': plus, '0.1': pct(up), '0.05': pct(down), '=<2>$': plus, '40': men, '1.1': 1 + pct(up), '44': now}
        return Twin(now, near(men, now - 2, now + 2, now + 4, women, now - 4, men + plus, now + 8), {**all_, **(nums(locals()) if nums else {})}, let={'x': men, 'y': women}, **more)

    return fn


def made(q, fn, keep='', few=''):
    return kit.make(q, None, {'fn': fn, 'keep': keep, 'n': 8, 'few': few})


class Kit(unittest.TestCase):
    def test_versions(self):
        versions, problems, warnings, facts = made(CLUB, club())
        self.assertEqual((problems, warnings), ([], []))
        self.assertEqual(len(versions), 8)
        self.assertEqual(facts['sums'], 4)
        for v in versions:
            self.assertEqual(len(set(v['choices'])), 5)
            self.assertNotEqual(v['stem'], CLUB['stem'])
            self.assertTrue(v['sol'][0]['t'].endswith(f"= {v['choices'][v['answer'] - 1]}이다."))
        self.assertEqual(versions, made(CLUB, club())[0])  # the same numbers every time

    def problem(self, words, *a, **k):
        problems = made(*a, **k)[1]
        self.assertTrue(any(words in p for p in problems), problems)

    def test_mistakes_are_found(self):
        self.problem("but the value is 81", CLUB, club(lambda v: {'80': v['total'] + 1}))
        self.problem('is not in the text', CLUB, club(lambda v: {'77': 1}))
        self.problem('both mean the same number', CLUB, club(), keep='80')
        self.problem('this sum does not hold', CLUB, club(lambda v: {'1.1': F(11, 10)}))
        self.problem('is not the text of the book', CLUB, club(sol='올해 남자 회원은 [[now]]명이다.'))

    def test_forgotten_number(self):
        q = {**CLUB, 'stem': CLUB['stem'] + ' (단, 30세 이상은 없다.)'}
        self.problem('number without a value', q, club())
        self.assertEqual(made(q, club(), keep='30세')[1], [])

    def test_two_meanings(self):
        q = {**CLUB, 'stem': CLUB['stem'] + ' (모임은 80분이다.)'}
        self.problem("'80' stands for", q, club())

    def test_series(self):
        def fn(r):
            a, d = r(3, 1, 30), r(4, 2, 15)
            s = [a + i * d for i in range(4)]
            return Twin(s[3], around(1), {'<4>를': d, '+ <4>': d, '11': s[2], '15': s[3]}, terms=[*s[:3], None])

        versions, problems, *_ = made(ROW, fn)
        self.assertEqual(problems, [])
        v = versions[0]
        row = [int(x) for x in v['body'][0]['b'][0]['t'].split(kit.GAP)[:3]]
        step = row[1] - row[0]
        self.assertEqual(int(v['choices'][v['answer'] - 1]), row[2] + step)
        self.assertIn(f"{step}{'를' if step % 10 in (2, 4, 5, 9) else '을'} 더하는", v['sol'][0]['t'])

    def test_places_of_choices(self):
        q = {**CLUB, 'sol': [*CLUB['sol'], {'k': 'p', 't': '작년의 수인 ①번을 고르지 않게 조심한다. 정답은 ③이다.'}]}
        self.problem('speaks of the place of a choice', q, club())

        def fn(r):
            tw = club()(r)
            tw.choices = near(tw.env['men'], *tw.choices.wrong, must=1)
            tw.parts['sol'] = {1: '작년의 수인 [[at(men)]]번을 고르지 않게 조심한다. 정답은 [[right]]이다.'}
            return tw

        versions, problems, *_ = made(q, fn)
        self.assertEqual(problems, [])
        places = set()
        for v in versions:
            t = v['sol'][1]['t']
            men = re.search(r'\$x=(\d+)\$', v['sol'][0]['t'])[1]
            self.assertEqual(v['choices']['①②③④⑤'.index(t[7])], f'{men}명')
            self.assertIn(f"정답은 {'①②③④⑤'[v['answer'] - 1]}이다", t)
            places.add(t[7])
        self.assertGreater(len(places), 1)

    def test_only(self):
        def fn(r):
            tw = club()(r)
            tw.only = lambda v: v % 11 == 0
            return tw

        versions, problems, *_ = made(CLUB, fn, few='multiples of 11')
        self.assertEqual(problems, [])
        for v in versions:
            self.assertEqual([i + 1 for i, c in enumerate(v['choices']) if int(c.replace(',', '')[:-1]) % 11 == 0], [v['answer']])

    def test_numbers_as_text(self):
        self.assertEqual(kit.like('1,200', 900), '900')
        self.assertEqual(kit.like('900', 1200), '1,200')
        self.assertEqual(kit.like('1200', 3400), '3400')
        self.assertEqual(kit.like('900', 1200, True), '1{,}200')
        self.assertEqual(kit.like('12.0', 15), '15.0')
        self.assertEqual(kit.like('11.7', approx(F(35, 3))), '11.7')
        self.assertEqual(kit.shown(F(6, 8), False), '$\\frac{3}{4}$')
        self.assertEqual(kit.shown((6, 8), True), '\\frac{6}{8}')
        self.assertEqual(signed(-2) + signed(3), '−2+3')
        self.assertRaises(kit.Wrong, kit.like, '3', F(1, 3))
        self.assertRaises(kit.Wrong, kit.exact, 0.1)

    def both(self, fn=shop, qs=(SAID, VALUE)):
        return kit.make_all([(q, SHOP) for q in qs], {'fn': fn, 'keep': 'years', 'n': 0, 'few': '', 'ids': tuple(q['id'] for q in qs)})

    def test_statements_about_a_table(self):
        (said, problems, _, _), (value, more, _, _) = self.both()
        self.assertEqual((problems, more), ([], []))
        self.assertEqual((len(said), len(value)), (6, 6))
        self.assertGreater(len({v['choices'][v['answer'] - 1][:9] for v in said}), 2)  # not always the same statement
        for v, w in zip(said, value):
            self.assertEqual(v['shared'], w['shared'])  # one table for both
            rows = [[int(c.replace(',', '')) for c in r[1:]] for r in v['shared'][1]['rows']]
            self.assertEqual(rows[3], [sum(r[k] for r in rows[:3]) for k in (0, 1)])
            self.assertNotIn('어느 협회', v['shared'][2]['t'])  # these are not the figures of the source any more
            truth = {}
            for i, c in enumerate(v['choices']):
                n = [int(x.replace(',', '')) for x in re.findall(r'(?<!\d)[\d,]+(?=개|%)', c)]
                truth[i + 1] = (
                    rows['가나다'.index(c.split('판매량은 ')[1][0])][1] == max(r[1] for r in rows[:3]) if '가장 많다' in c
                    else (rows[1][1] - rows[1][0]) * 100 >= n[0] * rows[1][0] if '이상' in c
                    else rows[3][1] - rows[3][0] == n[0] if '합은' in c
                    else rows[2][1] < rows[2][0] if '다 가게' in c
                    else rows[0][1] - rows[0][0] == n[0])
            self.assertEqual([i for i, t in truth.items() if not t], [v['answer']])
            self.assertIn('옳지 않은', v['sol'][0]['t'])
            self.assertEqual([i['m'] for i in v['sol'][2]['items']], [m for i, m in enumerate('①②③④⑤', 1) if i != v['answer']])
            self.assertEqual((rows[1][1] - rows[1][0]) * 100, int(w['choices'][w['answer'] - 1][:-1]) * rows[1][0])

    def test_a_sum_has_to_stay_one(self):
        (_, problems, *_), _ = self.both(lambda r: shop(r, 0 if r.base else 10))
        self.assertTrue(any('row 4 is the sum of the rows 1–3 in the book' in p for p in problems), problems)

    def test_charts(self):
        img = {'k': 'img', 'id': 'f1', 'alt': '막대그래프: 달마다의 방문자 수(명)', 'title': '[방문자 수]', 'data': {'k': 'table', 'head': [['', '1월', '2월', '3월']], 'rows': [['방문자', '120', '150', '90']]}}
        q = {'id': 'xx-demo-16', 'stem': '1월부터 3월까지의 방문자는 모두 몇 명인가?', 'body': [img], 'choices': [{'t': f'{n}명'} for n in (340, 350, 360, 370, 380)], 'answer': 3, 'sol': [{'k': 'p', 't': '120 + 150 + 90 = 360명이다.'}]}

        def fn(r):
            v = r.like([120, 150, 90], 30)
            check(v[0] + v[2] == sum(v) - v[1])
            return Twin(sum(v), around(10), {'120': v[0], '150': v[1], '90': v[2], '360': sum(v)}, tables=[[v]])

        versions, problems, *_ = made(q, fn, keep='years')
        self.assertEqual(problems, [])
        b = versions[0]['body'][0]
        self.assertEqual((b['k'], b['kind'], b['x'], b['title']), ('chart', 'bar', ['1월', '2월', '3월'], '[방문자 수]'))
        self.assertEqual(sum(map(int, b['series'][0]['v'])), int(versions[0]['choices'][versions[0]['answer'] - 1][:-1]))

    def test_answers_with_an_order(self):
        rng = kit.random.Random(1)
        self.assertEqual(listed('가', '나', '다', '라', '마').make('라', 0, rng), list('가나다라마'))
        for place in range(5):
            five = listed(*range(2015, 2025)).make('2018', place, rng)
            self.assertEqual((len(five), five), (5, sorted(five)))
            self.assertIn('2018', five)
        self.assertRaises(kit.Wrong, listed('가', '나').make, '가', 0, rng)
        self.assertTrue(all(0 < x <= 100 for x in near(110, 105, 90, 80, 99, 70, lo=0, hi=100).make(95, 4, rng)))

    def test_comparing(self):
        kit.NOW[0] = kit.Draw(kit.random.Random(1))
        self.assertTrue(above(20, 20))
        self.assertFalse(above(19, 20, 2))
        self.assertRaises(kit.Skip, above, F(199, 10), 20, 2)
        self.assertRaises(kit.Skip, top, [5, 9, 9])
        self.assertEqual((ranks([5, 9, 7]), bottom([5, 9, 7]), moves([5, 9, 7]), way(3, 2)), ([1, 2, 0], 0, '+−', '감소'))
        self.assertEqual((about(F(25), 1), about(F(68, 3), 1)), ('= 25', '≒ 22.7'))

    def test_particles(self):
        for number, after, want in [('20', '는 짝수', '은 짝수'), ('24', '은', '는'), ('7', '로 나눈다', '로 나눈다'), ('6', '로', '으로'), ('30', '와 ', '과 '), ('3', '이다', '이다'), ('1.5', '을 ', '를 '), ('105', '이라고 하면', '라고 하면'), ('36', '라고 하면', '이라고 하면'),
                                    ('②', '이 정답이다', '가 정답이다'), ('③', '가 정답이다', '이 정답이다'), ('①, ④', '은 옳다', '는 옳다'), ('ㄹ', '으로', '로'), ('ㄷ', '는', '은'), ('서울', '라는', '이라는'),
                                    ('부산', '였으며', '이었으며'), ('제주', '이었다.', '였다.'), ('5', '이었다.', '였다.'), ('8', '는데', '는데')]:
            self.assertEqual(kit.particle(after, number), want, number)
        for value, one, want in [(5, '이에요', '예요'), (30, '예요', '이에요'), ('12kg', '예요', '이에요'), (kit.F(1, 3), '예요', '이에요'), (8, '라서', '이라서'), (24, '은', '는'), ('28.7', '으로', '로')]:
            self.assertEqual(kit.josa(value, one), want, value)

    def test_drawing(self):
        self.assertEqual([kit.Draw()('0.6', ['0.6', '0.75']), kit.Draw()('월요일', ['월요일', '화요일']), kit.Draw()(True, [True, False]), kit.Draw()('12', ['12', '15'])], [F(3, 5), '월요일', True, '12'])
        self.assertIsInstance(kit.Draw(random.Random(1))(3, ['2.5', 3]), (int, F))
        self.assertRaises(kit.Wrong, kit.Draw(), 0.6, [0.6])
        self.assertEqual([about(9, 1), about(9, 1, True), about(F(28, 3), 1), decimals(F(1, 8)), decimals(F(1, 3))], ['= 9', '= 9.0', '≒ 9.3', 3, None])
        with self.assertRaisesRegex(kit.Skip, r'^line \d+: need\(\) no\. 2$'):
            need(True, False)

    def test_sums(self):
        for text, let, want in [
            ('250 × 0.8 = 200명', {}, [True]),
            ('250 × 0.8 = 210명', {}, [False]),
            ('$1.2x+0.85y=6{,}020$', {'x': 3600, 'y': 2000}, [True]),
            ('$1.2x+0.85y=6{,}020$', {}, []),
            ('$_{4}C_{3}+{_{5}C_{3}}=14$가지', {}, [True]),
            ('$\\frac{180+60}{20} = \\frac{240}{20} = 12$m/s', {}, [True, True]),
            ('2,100 × 54% = 1,134원', {}, [True]),
            ('111 ÷ 945 × 100 ≒ 11.7%', {}, [True]),
            ('111 ÷ 945 × 100 ≒ 11.7(%)', {}, [True]),
            ('240(명) + 90(명) = 320(명)', {}, [False]),
            ('2 × (3 + 4) = 14', {}, [True]),
        ]:
            self.assertEqual([ok for _, ok in equations(text, let)], want, text)


unittest.main()
