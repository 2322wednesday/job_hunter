#!/usr/bin/env python3
"""python3 scripts/pack/twins/test_tables.py — questions about tables and charts; those in here were written for this test."""
import copy
import pathlib
import random
import re
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import kit  # noqa: E402
from kit import *  # noqa: E402, F403

TABLE = {'k': 'table', 'title': '월별 방문자', 'unit': '(단위: 명)', 'head': [['구분', '4월', '5월']], 'rows': [['동관', '240', '300'], ['서관', '500', '460'], ['합계', '740', '760']]}
#   three statements would do for a test, but the choices are always five
ASK = {
    'id': 'xx-demo-31',
    'stem': '자료에 대한 설명으로 옳지 __않은__ 것은?',
    'body': [TABLE],
    'choices': [{'t': t} for t in ('5월 방문자는 동관이 서관보다 많다.', '동관의 방문자는 전월 대비 20% 이상 증가하였다.', '5월 전체 방문자는 760명이다.', '4월 방문자는 서관이 동관보다 많다.', '서관의 방문자는 전월 대비 감소하였다.')],
    'answer': 1,
    'sol': [
        {'k': 'p', 't': '5월 방문자는 서관이 460명으로 더 많으므로 옳지 않은 설명이다.'},
        {'k': 'p', 't': '**오답 체크**'},
        {'k': 'list', 'items': [
            {'m': '②', 't': '(300 − 240) ÷ 240 × 100 = 25%로 20% 이상이므로 옳은 설명이다.'},
            {'m': '③', 't': '300 + 460 = 760명이므로 옳은 설명이다.'},
            {'m': '④', 't': '서관이 500명, 동관이 240명이므로 옳은 설명이다.'},
            {'m': '⑤', 't': '500명에서 460명으로 감소하였으므로 옳은 설명이다.'},
        ]},
    ],
}


def visitors(change=None, **more):
    """the twin of ASK; `change(says, v)` makes a mistake in it"""

    def fn(r):
        odd = r.odd(1, 2, 3, 5)
        a = [r(240, 240, 420, 20), r(500, 440, 600, 20)]
        b = [0, a[1] + r(-40, 30, 70, 10) * (1 if r.base or odd == 5 else -1)]
        b[0] = b[1] + r(-160, 40, 90, 10) * (-1 if odd == 1 and not r.base else 1)
        rate = F(b[0] - a[0], a[0]) * 100
        limit = r(20, [10, 15, 20, 25, 30, 40, 50])
        big, up, less = larger(b[0], b[1], 2), above(rate, limit, 3), larger(a[1], b[1], 2)
        need(b[0] > a[0], larger(a[1], a[0], 2), r.base or up == (odd != 2))
        n = r.claim(sum(b), sum(b) + 20, sum(b) - 20, true=odd != 3)
        says = [
            say('5월 방문자는 동관이 서관보다 많다.', big, '5월 방문자는 [["동관" if big else "서관"]]이 [[max(b)]]명으로 더 많으므로 {옳은|옳지 않은} 설명이다.'),
            say('동관의 방문자는 전월 대비 [[limit]]% 이상 증가하였다.', up, '([[b[0]]] − [[a[0]]]) ÷ [[a[0]]] × 100 [[about(rate, 1)]]%로 [[limit]]% {이상|미만}이므로 {옳은|옳지 않은} 설명이다.'),
            say('5월 전체 방문자는 [[n]]명이다.', n == sum(b), '[[b[0]]] + [[b[1]]] = [[sum(b)]]명이므로 {옳은|옳지 않은} 설명이다.'),
            say('4월 방문자는 서관이 동관보다 많다.', a[1] > a[0], '서관이 [[a[1]]]명, 동관이 [[a[0]]]명이므로 {옳은|옳지 않은} 설명이다.'),
            say('서관의 방문자는 전월 대비 감소하였다.', less, '[[a[1]]]명에서 [[b[1]]]명으로 {감소|증가}하였으므로 {옳은|옳지 않은} 설명이다.'),
        ]
        tables = [[[a[0], b[0]], [a[1], b[1]], [sum(a), sum(b)]]]
        got = change(says, tables, locals()) if change else None
        return got or Twin(tables=tables, says=says, **more)

    return fn


def value(choices, answer, sol='(96 − 100) ÷ 100 × 100 = −4%이다.'):
    return {'id': 'xx-demo-32', 'stem': '생산량의 변화율은?', 'body': [{'k': 'p', 't': '작년 생산량은 100개, 올해는 96개이다.'}], 'choices': [{'t': t} for t in choices], 'answer': answer, 'sol': [{'k': 'p', 't': sol}]}


def made(q, fn, keep='', few='', n=0, shared=None):
    return kit.make(q, shared, {'fn': fn, 'keep': keep, 'n': n, 'few': few})


class Tables(unittest.TestCase):
    def problem(self, words, *a, where=1, **k):
        got = made(*a, **k)
        self.assertTrue(any(words in p for p in got[where]), got[1:3])

    def hint(self, words, *a, **k):
        self.problem(words, *a, where=2, **k)

    def test_the_example_is_fine(self):
        versions, problems, warnings, facts = made(ASK, visitors(), keep='years')
        self.assertEqual((problems, warnings), ([], ['statement [4] (of the book) never changes between fitting the question and not fitting it']))
        self.assertEqual(len(versions), 6)
        self.assertGreater(len({v['choices'][v['answer'] - 1][-12:] for v in versions}), 3)

    # ---------------------------------------------------------------- statements
    def test_truth_must_be_worked_out(self):
        def fn(r):
            tw = visitors()(r)
            tw.says[3] = say('4월 방문자는 서관이 동관보다 많다.', True, tw.says[3].why)
            return tw

        self.problem('is written down', ASK, fn, keep='years')

    def test_explanation_fits_the_truth(self):
        def fixed(says, *_):
            says[1].why = says[1].why.replace('{옳은|옳지 않은}', '옳은')

        self.problem("statement 2 is false, but its explanation says '옳은'", ASK, visitors(fixed), keep='years')

        def turned(says, *_):
            says[0].truth = not says[0].truth
            says[0].why = says[0].why.replace('{옳은|옳지 않은}', '{옳지 않은|옳은}')

        self.problem('but its explanation says', ASK, visitors(turned), keep='years')

    def test_limit_of_the_text_is_the_one_that_counts(self):
        def other(says, tables, v):
            above(v['rate'], v['limit'] + 1)
            kit.NOW[0].limits = {F(v['limit'] + 1)}

        self.hint("statement 2 says '20% 이상', and nothing is compared with 20", ASK, visitors(other), keep='years')

    def test_all_in_order_with_the_right_one_marked(self):
        q = copy.deepcopy(ASK)
        items = [{'m': '①', 't': q['sol'][0]['t'] + '(정답)'}, *q['sol'][2]['items']]
        q['sol'] = [{'k': 'list', 'items': items}]
        for own in ('', '(정답)'):  # whether the author writes it or not

            def fn(r, own=own):
                tw = visitors()(r)
                tw.says[0].why += own
                return tw

            versions, problems, *_ = made(q, fn, keep='years')
            self.assertEqual(problems, [])
            for v in versions:
                self.assertEqual([i for i, x in enumerate(v['sol'][0]['items'], 1) if x['t'].endswith('(정답)')], [v['answer']])
                self.assertNotIn('(정답)(정답)', v['sol'][0]['items'][v['answer'] - 1]['t'])

    def test_marks_in_a_tip(self):
        q = {**ASK, 'tip': [{'k': 'p', 't': '②, ⑤는 두 달을 비교한다. ③은 더하기만 하면 된다.'}]}
        versions, problems, *_ = made(q, visitors(tip='[[marks(2, 5)]]는 두 달을 비교한다. [[mark(3)]]은 더하기만 하면 된다.'), keep='years')
        self.assertEqual(problems, [])
        for v in versions:
            t = v['tip'][0]['t']
            two = [v['choices']['①②③④⑤'.index(m)] for m in (t[0], t[3])]
            self.assertLess(t[0], t[3])
            self.assertTrue(all('전월 대비' in c for c in two), (t, v['choices']))

    def test_names_of_the_kit(self):
        def fn(r):
            right = r(3, 1, 9)
            return Twin(right, around(1), {'3': right})

        self.problem("['right']: these names belong to the kit", ASK, fn)

    def test_letters(self):
        """every set of letters: no letter in all of them or in none, and no letter that alone gives the answer away"""
        rng = random.Random(3)
        for n in (3, 4, 5):
            for right in [c for k in range(1, n) for c in kit.itertools.combinations(range(n), k)]:
                five = kit.sets_of(right, n, [1, 2, 2, 2, 3], rng.randrange(5), rng)
                self.assertEqual((len(set(five)), right in five), (5, True))
                often = [sum(i in c for c in five) for i in range(n)]
                self.assertTrue(0 < min(often) and max(often) < 5, (right, five))
                if n > 3:
                    self.assertFalse([i for i in range(n) if sum((i in c) == (i in right) for c in five) == 1], (right, five))

    def test_letters_that_the_solution_names(self):
        """"따라서 옳은 것은 ㄴ, ㄷ, ㄹ이다" says those of this version; a sentence about one letter is pointed out"""
        texts = [ASK['choices'][i]['t'] for i in (0, 1, 2, 4)]
        whys = ['5월 방문자는 서관이 460명으로 더 많으므로 옳지 않은 설명이다.', *(ASK['sol'][2]['items'][i]['t'] for i in (0, 1, 3))]
        lettered = lambda all_: {'k': 'list', 'items': [{'m': m + '.', 't': t} for m, t in zip('ㄱㄴㄷㄹ', all_)]}
        q = {**ASK, 'stem': '옳은 것을 모두 고르면?', 'answer': 5, 'body': [TABLE, {'k': 'box', 'title': '보기', 'b': [lettered(texts)]}],
             'choices': [{'t': t} for t in ('ㄱ, ㄴ', 'ㄴ, ㄷ', 'ㄱ, ㄴ, ㄷ', 'ㄱ, ㄷ, ㄹ', 'ㄴ, ㄷ, ㄹ')],
             'sol': [lettered(whys), {'k': 'p', 't': '따라서 옳은 것은 **ㄴ, ㄷ, ㄹ**이다.'}], 'tip': [{'k': 'p', 't': 'ㄷ은 계산하지 않아도 된다.'}]}
        versions, problems, warnings, _ = made(q, visitors(lambda says, tables, v: says.__delitem__(3)), keep='4월 5월')
        self.assertEqual(problems, [])
        self.assertEqual(len([w for w in warnings if 'the text speaks of ㄷ' in w]), 1, warnings)
        self.assertGreater(len({v['choices'][v['answer'] - 1] for v in versions}), 2)
        for v in versions:
            right = v['choices'][v['answer'] - 1]
            self.assertEqual(v['sol'][1]['t'], f'따라서 옳은 것은 **{right}**이다.')
            self.assertEqual([i['m'][0] for i in v['sol'][0]['items'] if '옳은 설명' in i['t']], right.split(', '))

    # ---------------------------------------------------------------- tables
    def test_what_adds_up(self):
        two = {'k': 'table', 'head': [[{'t': '구분', 'cs': 2}, {'t': '2023년', 'cs': 2}, {'t': '계', 'rs': 2}], ['', '', '남', '여']],
               'rows': [[{'t': '본사', 'rs': 3}, '영업', '12', '18', '30'], ['개발', '25', '11', '36'], ['소계', '37', '29', '66'], [{'t': '지사', 'cs': 2}, '20', '14', '34'], [{'t': '전체', 'cs': 2}, '57', '43', '100']]}
        found = kit.adds_up(two)
        kinds = {(kind, i, b) for kind, i, b, _ in found}
        self.assertEqual(kinds, {('row', 2, (0, 1)), ('row', 4, (0, 1, 3)), ('column', 4, (2, 3))})
        self.assertTrue(all(sure for sure, _ in found.values()))
        other = copy.deepcopy(two)
        other['rows'][2][2] = '30'
        self.assertEqual(sorted(kit.lost(found, kit.adds_up(other))), [
            ('column 5 is the sum of the columns 3–4 in the book, but not here (in row 3)', True),
            ('row 3 is the sum of the rows 1–2 in the book, but not here (in column 4)', True)])

    def test_a_number_over_two_rows_counts_once(self):
        t = {'k': 'table', 'head': [['구분', '남', '여', '비고']], 'rows': [['가', '10', '20', {'t': '35', 'rs': 2}], ['나', '30', '40'], ['합계', '40', '60', '70']]}
        self.assertEqual({k for k in kit.adds_up(t)}, {('row', 2, (0, 1), 1), ('row', 2, (0, 1), 2)})
        self.assertEqual([[kit.value_in(c) for c in r] for r in kit.spread_cells(t['rows'], once=True)][1][3], None)

    def test_shares(self):
        pie = {'k': 'table', 'unit': '(단위: %)', 'head': [['', '가', '나', '다', '라']], 'rows': [['비중', '37.8', '23.7', '17.1', '21.4']]}
        found = kit.adds_up(pie)
        self.assertEqual([*found], [('shares of row', 0, (1, 2, 3, 4), None)])
        pie['rows'][0][1] = '39.8'
        self.assertEqual([*kit.lost(found, kit.adds_up(pie))], [('the shares of row 1 make 100 in the book, but not here', True)])
        #   a total without its name is only a hint, and rates that happen to add up are none
        table = {'k': 'table', 'head': [['구분', '1월', '2월']], 'rows': [['매출', '620', '750'], ['내수', '500', '610'], ['수출', '120', '140']]}
        self.assertEqual({sure for sure, _ in kit.adds_up(table).values()}, {False})
        rates = {'k': 'table', 'unit': '(단위: %)', 'head': [['구분', '1월', '2월', '3월']], 'rows': [['갑', '30', '10', '20'], ['을', '25', '5', '20']]}
        self.assertEqual(kit.adds_up(rates), {})

    def test_a_total_has_to_stay_one(self):
        self.problem('row 3 is the sum of the rows 1–2 in the book', ASK, visitors(lambda says, tables, v: tables[0][2].__setitem__(0, v['a'][0] + (0 if v['r'].base else 5))), keep='years')

    def test_rows_that_stay(self):
        self.hint('table 1: row 2 (서관) keeps the numbers of the book', ASK, lambda r: stays(r), keep='years')
        q = {**ASK, 'body': [TABLE, {**TABLE, 'title': '작년'}]}

        def fn(r):
            tw = visitors()(r)
            tw.tables.append(None)
            return tw

        self.hint('table 2 keeps the numbers of the book in every version', q, fn, keep='years')

    def test_numbers_that_stay_by_mistake(self):
        q = copy.deepcopy(ASK)
        q['tip'] = [{'k': 'p', 't': '동관은 240명에서 시작하고, 3개의 값만 비교한다.'}]
        self.hint('keep 240: the table shows this number in the book', q, visitors(), keep='years 240명 3개')
        self.hint('keep 3: it stands only in the solution', q, visitors(tip='동관은 [[a[0]]]명에서 시작하고, 3개의 값만 비교한다.'), keep='years 3개')
        q['tip'] = [{'k': 'p', 't': '방문자가 가장 많은 달은 5월이다. 이곳은 2년 연속 붐볐다. 2021년의 자료는 없다.'}]
        got = made(q, visitors(), keep='years')
        self.assertEqual([re.search('⟪.*', w)[0][:8] for w in got[2] if 'does this year' in w], ['⟪5⟫월이다. ', '⟪2⟫년 연속 '], got[2])

    def test_zero_and_signs(self):
        for i in range(40):
            r = kit.Draw(random.Random(i))
            self.assertEqual(r.like([0, '0.0', 5])[:2], [0, 0])
            self.assertGreater(r.like(4), 0)
        q = value(['−5%', '−4%', '−2%', '6%', '12%'], 2)

        def fn(r):  # signed: some choices are above zero
            old, new = 100, r(96, 85, 115)
            need(new != old)
            check(old * (100 + (new - old)) == new * 100)
            return Twin(new - old, near(new - old + 1, new - old - 1, new - old + 2, old - new, new - old + 5, new - old - 3, 12), {'96': new}, sol='([[new]] − 100) ÷ 100 × 100 = [[new - old]]%이다.')

        versions, problems, *_ = made(q, fn, keep='100')
        self.assertEqual(problems, [])
        for v in versions:
            new = int(re.search(r'올해는 (\d+)개', v['body'][0]['t'])[1])
            self.assertEqual(v['choices'][v['answer'] - 1], f'{new - 100}%'.replace('-', '−'))
            self.assertEqual([*map(kit.Maker.read, v['choices'])], sorted(map(kit.Maker.read, v['choices'])))

        def turned(r):
            tw = fn(r)
            tw.parts['sol'] = '올해는 작년보다 −[[old - new]]% 늘었다.'
            tw.new = 'another way'
            return tw

        self.problem('two signs in a row', q, turned, keep='100')

        def below(r):  # all choices stand behind a minus sign: the function gives the number behind it
            new = r(96, 80, 99)
            check(100 - new == sum(1 for x in range(new, 100)))
            return Twin(100 - new, around(1), {'96': new, '4%': 100 - new})

        q = value(['−2%', '−3%', '−4%', '−5%', '−6%'], 3)
        versions, problems, *_ = made(q, below, keep='100')
        self.assertEqual(problems, [])
        self.assertTrue(all(t.startswith('−') and '−−' not in t for v in versions for t in v['choices']))

    def test_differences_are_all_told(self):
        q = {**ASK, 'sol': [{'k': 'p', 't': '서관이 460명으로 더 만으므로 옳지 않은 설명이다.'}, *ASK['sol'][1:]]}
        tw = made(q, visitors(new='misprint'), keep='years')
        self.assertEqual((tw[1], tw[3]['changes']), ([], "'' → '5월 방문자는'; '더 만으므로' → '더 많으므로'"))

    # ---------------------------------------------------------------- charts
    def draw(self, alt, head, rows, **more):
        return kit.chart({'id': 'x', 'alt': alt, 'title': more.pop('title', '[그림]'), 'data': {'k': 'table', 'head': [head], 'rows': rows, **more}})

    def test_kinds_of_charts(self):
        months = ['', '1월', '2월', '3월']
        both = self.draw('매출액 막대그래프와 증가율 꺾은선그래프', months, [['매출액', '10', '20', '30'], ['증가율', '5%', '7%', '9%']])
        self.assertEqual((both['kind'], [bool(s.get('line')) for s in both['series']]), ('bar', [False, True]))
        self.assertRaises(kit.Wrong, self.draw, '막대그래프와 꺾은선그래프', months, [['매출액', '10', '20', '30'], ['증가율', '5%', '7%', '9%']])
        pies = self.draw('원그래프 두 개', ['', '2020년', '2025년'], [['가', '40', '30'], ['나', '35', '45'], ['다', '25', '25']], unit='(단위: %)')
        self.assertEqual((pies['kind'], pies['x'], [s['name'] for s in pies['series']], pies['series'][1]['v']), ('pie', ['가', '나', '다'], ['2020년', '2025년'], ['30', '45', '25']))
        self.assertEqual(self.draw('꺾은선그래프', months, [['가', '1', '2', '3']])['kind'], 'line')
        self.assertEqual(self.draw('산점도', ['', '가격', '무게'], [['A', '1', '2'], ['B', '3', '4']])['kind'], 'points')
        stack = self.draw('누적 막대그래프', months, [['가', '40', '30', '20'], ['나', '60', '70', '80']], unit='(단위: %)')
        self.assertEqual((stack['kind'], stack['x'], len(stack['series'])), ('stack', ['1월', '2월', '3월'], 2))
        self.assertTrue(self.draw('가로 막대그래프', ['', '값'], [['가', '4'], ['나', '6'], ['다', '7']]).get('flat'))
        years = self.draw('막대그래프', ['', '가', '나'], [['2020년', '1', '2'], ['2021년', '3', '4']])  # time is the axis
        self.assertEqual((years['x'], years['series'][1]), (['2020년', '2021년'], {'name': '나', 'v': ['2', '4']}))

    def test_pictures_that_leave(self):
        q = {**ASK, 'body': [TABLE, {'k': 'img', 'id': 'f9', 'alt': '두 건물의 사진'}]}
        self.assertEqual(made(q, visitors(pictures='a photo'), keep='years')[0][0]['body'][1]['id'], 'f9')
        self.problem('has a picture with the numbers of the book', q, visitors(), keep='years')
        versions, problems, *_ = made(q, visitors(drop='f9'), keep='years')
        self.assertEqual((problems, [b['k'] for b in versions[0]['body']]), ([], ['table']))

    def test_parts_and_round_values(self):
        for i in range(60):
            r = kit.Draw(random.Random(i))
            try:
                self.assertEqual(sum(r.parts(['37.8', '23.7', '17.1', '21.4'], 20)), 100)
            except kit.Skip:
                pass
            self.assertEqual(r.like(8200) % 100, 0)
            self.assertEqual(r.like('20.0') * 10 % 1, 0)
            self.assertLessEqual(abs(r.like(8200, 10) - 8200), 820)

    def test_places_of_the_right_choice(self):
        versions = made(ASK, visitors(), keep='years')[0]
        self.assertGreater(len({v['answer'] for v in versions}), 3)
        q = value(['1%', '2%', '3%', '4%', '5%'], 4, '100 − 96 = 4%이다.')

        def fn(r):
            x = r(96, 60, 99)
            check(100 - x == len(range(x, 100)))
            return Twin(100 - x, near(*(100 - x + d for d in (1, -1, 2, -2, 3, -3, 4, -4))), {'96': x, '4%': 100 - x})

        versions, problems, *_ = made(q, fn, keep='100')
        self.assertEqual(problems, [])
        self.assertGreater(len({v['answer'] for v in versions}), 3)
        self.problem('the choices are not five different ones', q, lambda r: twice(fn(r)), keep='100')

    def test_two_questions_that_do_not_show_the_same_table(self):
        qs = [{k: v for k, v in {**ASK, 'id': f'xx-demo-4{i}'}.items() if k != 'body'} for i in (1, 2)]
        got = kit.make_all([(q, [TABLE]) for q in qs], {'fn': lambda r: (visitors()(r), visitors()(r)), 'keep': 'years', 'n': 2, 'few': 'x', 'ids': ('xx-demo-41', 'xx-demo-42')})
        self.assertTrue(any('do not show the same table' in p for p in got[0][1]), got[0][1])


def stays(r):
    tw = visitors(lambda says, tables, v: tables[0].__setitem__(1, None))(r)
    return tw


class Same(kit.Choices):
    def __init__(self, inner):
        self.inner = inner

    def make(self, ans, place, rng):
        got = self.inner.make(ans, place, rng)
        i = got.index(ans)
        got[i - 1 if i else 1] = got[i - 2 if i > 1 else 2]
        return got  # one value twice


def twice(tw):
    tw.choices = Same(tw.choices)
    return tw


unittest.main()
