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

        def planned(r):
            tw, odd = visitors()(r), 4
            if not r:
                odd = r.odd(4)
            tw.says[3] = say('4월 방문자는 서관이 동관보다 많다.', odd != 4, tw.says[3].why)
            return tw

        self.problem('is written down', ASK, planned, keep='years')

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

    def test_a_statement_that_gives_itself_away(self):
        #   "동관이 서관보다 많다" is false in some versions, too: the words alone tell nothing
        self.assertFalse(any('learned by heart' in w for w in made(ASK, visitors(), keep='years')[2]))

        q = copy.deepcopy(ASK)
        q['choices'][4]['t'] = '서관의 방문자는 한 번 감소하였다.'

        def fn(r):  # "한 번" is always right, "두 번" always wrong
            tw = visitors()(r)
            tw.env['times'] = '한' if tw.says[4].truth else '두'
            tw.says[4].text = '서관의 방문자는 [[times]] 번 감소하였다.'
            return tw

        self.hint("statement 5 is true whenever '한' stands in it, and only then", q, fn, keep='years')

    def test_solution_by_number_and_statements(self):
        self.problem('sol={n: …} does nothing together with says=[…]', ASK, visitors(sol={1: '**오답**'}), keep='years')

    def test_a_limit_that_is_the_name_of_a_group(self):
        texts = ['15세 이상 인구는 20% 이상 늘었다.', '3인 이하 가구가 가장 많다.', '30분 이상 걸린다.', '7범 이상인 사람은 5명 미만이다.']
        self.assertEqual([[m[1] for m in kit.LIMIT.finditer(t)] for t in texts], [['20'], [], ['30'], ['5']])

    # ---------------------------------------------------------------- tables
    def test_names_change_once(self):
        """an edit that swaps two names: the table shows the same as the question"""
        q = {**value(['140명', '150명', '160명', '170명', '180명'], 3, '서관은 460명, 동관은 300명이므로 460 − 300 = 160명이다.'), 'stem': '5월에 서관은 동관보다 몇 명 더 많은가?', 'body': [TABLE]}

        def fn(r):
            who = ['동관', '서관'] if r.base else ['서관', '동관']
            a, b = [r(240, 200, 400, 10), r(300, 200, 400, 10)], [r(500, 420, 700, 10), r(460, 420, 700, 10)]
            more = b[1] - a[1]
            check(a[1] + more == b[1])
            return Twin(more, around(10), {'460': b[1], '300': a[1], '160': more}, edit={'동관': '[[who[0]]]', '서관': '[[who[1]]]'}, tables=[[a, b, [a[0] + b[0], a[1] + b[1]]]])

        versions, problems, *_ = made(q, fn, keep='years')
        self.assertEqual(problems, [])
        for v in versions:
            rows = {r[0]: int(r[2].replace(',', '')) for r in v['body'][0]['rows']}
            self.assertEqual([r[0] for r in v['body'][0]['rows']], ['서관', '동관', '합계'])
            self.assertEqual(v['stem'], '5월에 동관은 서관보다 몇 명 더 많은가?')
            self.assertEqual(v['choices'][v['answer'] - 1], f"{rows['동관'] - rows['서관']}명")

    def test_what_adds_up(self):
        two = {'k': 'table', 'head': [[{'t': '구분', 'cs': 2}, {'t': '2023년', 'cs': 2}, {'t': '계', 'rs': 2}], ['', '', '남', '여']],
               'rows': [[{'t': '본사', 'rs': 3}, '영업', '12', '18', '30'], ['개발', '25', '11', '36'], ['소계', '37', '29', '66'], [{'t': '지사', 'cs': 2}, '20', '14', '34'], [{'t': '전체', 'cs': 2}, '57', '43', '100']]}
        found = kit.adds_up(two)
        kinds = {(kind, i, b) for kind, i, b, _ in found}
        self.assertEqual(kinds, {('row', 2, (0, 1)), ('row', 4, (0, 1, 3)), ('column', 4, (2, 3))})
        self.assertTrue(all(sure for sure, _ in found.values()))
        other = copy.deepcopy(two)
        other['rows'][2][2] = '30'
        self.assertEqual(sorted(kit.lost(found, other)), [
            ('column 5 is the sum of the columns 3–4 in the book, but not here (in row 3)', True),
            ('row 3 is the sum of the rows 1–2 in the book, but not here (in column 4)', True)])

    def test_sums_of_rounded_values(self):
        """33.3 + 33.3 + 33.3 = 100: a new table may be off by as much as rounding, not by more"""
        t = {'k': 'table', 'head': [['구분', '가', '나', '다', '합계']], 'rows': [['무게', '33.3', '33.3', '33.3', '100.0'], ['길이', '12.4', '20.1', '7.5', '40.0']]}
        found = kit.adds_up(t)
        self.assertEqual({k[0] for k in found}, {'column'})
        other = {**t, 'rows': [['무게', '16.7', '16.7', '66.7', '100.0'], ['길이', '12.4', '20.1', '8.5', '41.0']]}
        self.assertEqual([*kit.lost(found, other)], [])
        other['rows'][0][1] = '17.7'
        self.assertEqual([x for x, _ in kit.lost(found, other)], ['column 5 is the sum of the columns 2–4 in the book, but not here (in row 1)'])
        self.assertEqual([x for x, _ in kit.lost(found, {**t, 'rows': [t['rows'][0], ['길이', '12.4', '20.1', '7.6', '40.0']]})], ['column 5 is the sum of the columns 2–4 in the book, but not here (in row 2)'])

    def test_a_number_over_two_rows_counts_once(self):
        t = {'k': 'table', 'head': [['구분', '남', '여', '비고']], 'rows': [['가', '10', '20', {'t': '35', 'rs': 2}], ['나', '30', '40'], ['합계', '40', '60', '70']]}
        self.assertEqual({k for k in kit.adds_up(t)}, {('row', 2, (0, 1), 1), ('row', 2, (0, 1), 2)})
        self.assertEqual([[kit.value_in(c) for c in r] for r in kit.spread_cells(t['rows'], once=True)][1][3], None)

    def test_shares(self):
        pie = {'k': 'table', 'unit': '(단위: %)', 'head': [['', '가', '나', '다', '라']], 'rows': [['비중', '37.8', '23.7', '17.1', '21.4']]}
        found = kit.adds_up(pie)
        self.assertEqual([*found], [('shares of row', 0, (1, 2, 3, 4), None)])
        pie['rows'][0][1] = '39.8'
        self.assertEqual([*kit.lost(found, pie)], [('the shares of row 1 make 100 in the book, but not here', True)])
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

    def test_a_chart_reads_the_years_of_its_rows(self):
        """the numbers of a version are hidden from the kit's own checks, but not from chart()"""
        rows = [['2021년', '40', '60'], ['2022년', '50', '80'], ['2023년', '70', '90']]
        img = {'k': 'img', 'id': 'f3', 'alt': '연도별 두 제품의 판매량, 막대그래프', 'title': '제품별 판매량', 'data': {'head': [['', '갑', '을']], 'rows': rows, 'unit': '(단위: 개)'}}
        q = {**value(['10개', '15개', '20개', '25개', '30개'], 3, '90 − 70 = 20개이다.'), 'stem': '2023년 두 제품의 판매량의 차는?', 'body': [img]}

        def fn(r):
            t = [[r.like(40), r.like(60)], [r.like(50), r.like(80)], [r(70, 40, 80, 5), r(90, 90, 150, 5)]]
            n = t[2][1] - t[2][0]
            check(t[2][0] + n == t[2][1])
            return Twin(n, around(5), {'90': t[2][1], '70': t[2][0], '20': n}, tables=[t], charts={'f3': {'note': f'※ 합계는 {sum(t[2])}개'}}, same='70')

        versions, problems, *_ = made(q, fn, keep='years')
        self.assertTrue(problems and all('number without a value: ※ 합계는' in p for p in problems), problems)
        for v in versions:
            c = v['body'][0]
            self.assertEqual((c['k'], c['x'], [s['name'] for s in c['series']]), ('chart', ['2021년', '2022년', '2023년'], ['갑', '을']))
            self.assertEqual(v['choices'][v['answer'] - 1], f"{int(c['series'][1]['v'][2]) - int(c['series'][0]['v'][2])}개")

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
        self.problem('the choices are not 5 different ones', q, lambda r: twice(fn(r)), keep='100')

    def test_four_choices(self):
        """a few questions of the books have four"""
        q = value(['2%', '3%', '4%', '5%'], 3, '100 − 96 = 4%이다.')
        words = {**q, 'choices': [{'t': t} for t in ('봄', '여름', '가을', '겨울')], 'answer': 2, 'body': [{'k': 'p', 't': '96일째 되는 날의 계절은?'}], 'sol': [{'k': 'p', 't': '96일째이므로 여름이다.'}]}
        for choices in (lambda n: near(*(n + d for d in (1, -1, 2, -2, 3, -3))), lambda n: around(1)):

            def fn(r):
                x = r(96, 60, 97)
                check(100 - x == len(range(x, 100)))
                return Twin(100 - x, choices(100 - x), {'96': x, '4%': 100 - x})

            versions, problems, *_ = made(q, fn, keep='100')
            self.assertEqual(problems, [])
            self.assertEqual({len(v['choices']) for v in versions}, {4})
            self.assertEqual(sorted(v['answer'] for v in versions), [1, 1, 2, 2, 3, 3, 4, 4])
        falling = {**q, 'choices': q['choices'][::-1], 'answer': 2}
        versions, problems, *_ = made(falling, fn, keep='100')
        self.assertEqual(problems, [])
        for v in versions:
            left = int(re.search(r'올해는 (\d+)개', v['body'][0]['t'])[1])
            self.assertEqual(v['choices'][v['answer'] - 1], f'{100 - left}%')
            self.assertEqual([*map(kit.Maker.read, v['choices'])], sorted(map(kit.Maker.read, v['choices']), reverse=True))
        for choices in (lambda: listed('봄', '여름', '가을', '겨울'), lambda: texts('봄', '여름', '가을', '겨울')):

            def season(r):
                x = r(96, 1, 360)
                name = ['봄', '여름', '가을', '겨울'][(x - 1) // 90]
                check(name)
                return Twin(name, choices(), {'96': x}, sol='[[x]]일째이므로 [[name]]이다.')

            versions, problems, *_ = made(words, season, few='four seasons')
            self.assertEqual((problems, {len(v['choices']) for v in versions}), ([], {4}))

    def test_charts_as_choices(self):
        """the choices of the book are pictures of charts: the app draws those of a version"""
        months = ['4월', '5월', '6월']
        told = lambda *v: {'img': 'p', 'alt': '막대그래프, 4~6월 증감률(%): ' + ', '.join(map(str, v))}
        q = {
            'id': 'xx-demo-33',
            'stem': '전월 대비 방문자의 증감률을 그래프로 바르게 나타낸 것은?',
            'body': [{'k': 'table', 'unit': '(단위: 명)', 'head': [['3월', '4월', '5월', '6월']], 'rows': [['200', '250', '200', '300']]}],
            'choices': [told(25, '−20', 40), told(20, '−25', 50), told(25, '−20', 50), told(25, 20, 50), told('−20', 25, 50)],
            'answer': 3,
            'sol': [{'k': 'p', 't': '4월은 (250 − 200) ÷ 200 × 100 = 25%, 5월은 (200 − 250) ÷ 250 × 100 = −20%, 6월은 (300 − 200) ÷ 200 × 100 = 50%이다.'}],
        }
        rate, keep = lambda a, b: F(b - a, a) * 100, '100 4월 5월 6월'

        def fn(r, turn=lambda v: v, few=False, **more):
            v = [r(200, 100, 400, 50), r(250, 100, 400, 50), r(200, 100, 400, 50), r(300, 100, 400, 50)]
            ups = [rate(a, b) for a, b in zip(v, v[1:])]
            need(all(x.denominator == 1 and x for x in map(F, ups)), len(set(ups)) == 3)
            base = [rate(b, a) * -1 for a, b in zip(v, v[1:])]
            wrong = [[abs(x) for x in ups], [-x for x in ups], [ups[1], ups[0], ups[2]], [ups[0], ups[2], ups[1]], [rounded(x, 0) for x in base]]
            check(all(a + a * u / 100 == b for a, b, u in zip(v, v[1:], ups)))
            sol = ', '.join(f'{m}은 ([[v[{i + 1}]]] − [[v[{i}]]]) ÷ [[v[{i}]]] × 100 = [[ups[{i}]]]%' for i, m in enumerate(months)) + '이다.'
            return Twin(turn(ups), graphs(*(wrong[:2] if few else wrong), kind=more.pop('kind', 'bar'), x=months, unit='(단위: %)', **more), tables=[[v]], sol=sol)

        versions, problems, *_ = made(q, fn, keep=keep)
        self.assertEqual(problems, [])
        places = [v['answer'] for v in versions]
        self.assertEqual({*places}, {1, 2, 3, 4, 5})
        self.assertLessEqual(max(map(places.count, places)), 2)
        for v in versions:
            a = [int(t) for t in v['body'][0]['rows'][0]]
            right = v['graphs'][v['answer'] - 1]
            self.assertEqual(right, {'k': 'chart', 'kind': 'bar', 'unit': '(단위: %)', 'x': months, 'series': [{'name': '', 'v': [dec(rate(x, y)) for x, y in zip(a, a[1:])]}]})
            # the same in words, beside each
            self.assertEqual(v['choices'], [f"막대그래프 (단위: %). {', '.join(f'{m} {t}' for m, t in zip(months, g['series'][0]['v']))}" for g in v['graphs']])
            self.assertEqual(len({*v['choices']}), 5)
        self.problem('the right picture of the book shows 25 −20 50, the function gives −20 25 50', q, lambda r: fn(r, lambda v: [v[1], v[0], v[2]]), keep=keep)
        self.problem('too few wrong graphs', q, lambda r: fn(r, few=True), keep=keep)
        self.problem('does not fit x=', q, lambda r: fn(r, lambda v: v[:2]), keep=keep)
        self.problem('round the values first', q, lambda r: fn(r, lambda v: [x + F(1, 4) for x in v]), keep=keep)
        self.problem('ans = the values of the right one', q, lambda r: Twin(1, around(1)))
        self.problem('are no pictures', value(['2%', '3%', '4%', '5%', '6%'], 3), lambda r: Twin([1, 2], graphs(x=['a', 'b'])))
        self.problem('kind is one of', q, lambda r: fn(r, kind='bars'), keep=keep)
        # read off the scale: as near as the eye can tell
        rough = {**q, 'choices': [{**c, 'alt': c['alt'].replace('): ', ', 눈금으로 읽은 값): 약 ').replace('50', '47')} for c in q['choices']]}
        self.assertEqual(made(rough, fn, keep=keep)[1], [])
        exact_ = {**q, 'choices': [{**c, 'alt': c['alt'].replace('50', '47')} for c in q['choices']]}
        self.problem('the right picture of the book shows 25 −20 47, the function gives 25 −20 50', exact_, fn, keep=keep)
        off = {**q, 'choices': [{**c, 'alt': c['alt'].replace('): ', ', 눈금으로 읽은 값): 약 ').replace('50', '44')} for c in q['choices']]}
        self.problem('the right picture of the book shows 25 −20 44,', off, fn, keep=keep)

    def test_a_solution_that_excludes_charts(self):
        """the marks fit the charts of the version, and the shortest way is taken"""
        q = {
            'id': 'xx-demo-34',
            'stem': '연도별 완주자 수를 그래프로 바르게 나타낸 것은?',
            'body': [{'k': 'table', 'head': [['구분', '2021년', '2022년', '2023년']], 'rows': [['참가자(명)', '500', '600', '800'], ['완주율(%)', '40', '35', '45']]}],
            'choices': [{'img': 'p', 'alt': f'막대그래프, 2021~2023년(명): {v}'} for v in ('200, 210, 320', '200, 180, 360', '200, 210, 360', '240, 210, 360', '200, 180, 320')],
            'answer': 3,
            'sol': [
                {'k': 'p', 't': '2022년은 600 × 0.35 = 210명이므로 ②, ⑤를 소거한다. 2021년은 500 × 0.4 = 200명이므로 ④를 소거한다. 2023년은 800 × 0.45 = 360명이므로 ①을 소거한다. 따라서 정답은 ③임을 알 수 있다.'},
                {'k': 'p', 't': '2023년에 가장 많은 그래프는 ①, ②, ③, ④, ⑤이다.'},
            ],
        }
        seen = []

        def fn(r, known=(0, 1, 2), only=None):
            n = [r(500, 300, 900, 100), r(600, 300, 900, 100), r(800, 300, 900, 100)]
            p = [r(40, 20, 60, 5), r(35, 20, 60, 5), r(45, 20, 60, 5)]
            v = [F(a * b, 100) for a, b in zip(n, p)]
            need(len({*v}) == 3)
            check(all(a * b == 100 * c for a, b, c in zip(n, p, v)))
            slip = lambda i, d: [x + d * (k == i) for k, x in enumerate(v)]
            hows = [f'{2021 + i}년은 {a} × {dec(F(b, 100))} = {dec(c)}명' if i in known else None for i, (a, b, c) in enumerate(zip(n, p, v))]
            top = v.index(max(v))
            seen.append((v, top))
            return Twin(v, graphs(slip(0, 40), slip(1, -30), slip(2, -40), slip(1, 60), slip(0, -20), x=['2021년', '2022년', '2023년']), tables=[[n, p]], only=only and only(v),
                sol=['[[steps(hows)]] 따라서 정답은 [[right]]임을 알 수 있다.', '[[plain(2021 + top)]]년에 가장 많은 그래프는 [[places(lambda w: max(w) == w[top])]]이다.'])

        versions, problems, *_ = made(q, fn, keep='years')
        self.assertEqual(problems, [])
        self.assertEqual(len(versions), 8)
        for x in versions:
            n, p = ([int(t) for t in row[1:]] for row in x['body'][0]['rows'])
            v = [F(a * b, 100) for a, b in zip(n, p)]
            charts = [[int(t) for t in g['series'][0]['v']] for g in x['graphs']]
            left, steps = {0, 1, 2, 3, 4}, re.findall(r'(\d{4})년은 (\d+) × ([\d.]+) = (\d+)명이므로 ([①-⑤, ]+)[을를] 소거한다', x['sol'][0]['t'])
            for year, a, b, c, marks in steps:
                i = int(year) - 2021
                self.assertEqual((int(a), F(b) * 100, int(c)), (n[i], p[i], v[i]))
                gone = {kit.MARKS.index(t) for t in marks.split(', ')}
                self.assertEqual(gone, {k for k in left if charts[k][i] != v[i]})
                left -= gone
            self.assertEqual(left, {x['answer'] - 1})
            self.assertLessEqual(len(steps), 3)
            self.assertTrue(x['sol'][0]['t'].endswith(f"정답은 {kit.MARKS[x['answer'] - 1]}임을 알 수 있다."))
            top = v.index(max(v))
            self.assertEqual(x['sol'][1]['t'], f"{2021 + top}년에 가장 많은 그래프는 {', '.join(kit.MARKS[k] for k, c in enumerate(charts) if max(c) == c[top])}이다.")
        self.problem('no sentence for a column in which', q, lambda r: fn(r, known=(0, 1)), keep='years')
        way = lambda v: lambda w: moves(w) == moves(v)
        self.problem('not exactly the right choice of the book passes', q, lambda r: fn(r, only=way), keep='years')

        def level(v):  # moves() of a chart with two equal neighbours: other numbers are not needed for that
            raise kit.Skip('two neighbours are equal')

        self.assertEqual([kit.passes(level, [1, 1]), kit.passes(rising, [1, 1, 2]), kit.passes(lambda v: v[0], [3])], [False, False, True])

    def test_charts_of_several_series_as_choices(self):
        parts = graphs(kind='stack', x=['4월', '5월'], names=['동관', '서관'], digits=1, mark='%', title='방문자 비중', flat=True)
        self.assertEqual(parts.block([[40, 50], [60, F(101, 2)]]), {'k': 'chart', 'kind': 'stack', 'flat': True, 'title': '방문자 비중', 'x': ['4월', '5월'], 'series': [{'name': '동관', 'v': ['40.0%', '50.0%']}, {'name': '서관', 'v': ['60.0%', '50.5%']}]})
        self.assertEqual(parts.text([[40, 50], [60, F(101, 2)]]), '방문자 비중 누적 막대그래프. 동관: 4월 40.0%, 5월 50.0% / 서관: 4월 60.0%, 5월 50.5%')
        for bad in ([[40, 50]], [40, 50], [[40, 50], [60]]):
            with self.assertRaises(Exception):
                parts.text(bad)
        # two that show the same are one
        g = graphs([1, 2], [1, 2], [2, 1], [2, 2], x=['a', 'b'])
        with self.assertRaises(kit.Skip):
            g.make([2, 1], 0, random.Random(1))
        with self.assertRaisesRegex(kit.Wrong, 'the shares of a wrong chart make 110'):
            graphs([60, 50], [40, 60], [30, 70], [20, 80], x=['a', 'b'], kind='pie').make([50, 50], 1, random.Random(1))
        g = graphs([100, 50], [100, 51], ['100.5', 50], [90, 50], [100, 60], [80, 50], [100, 70], x=['a', 'b'], digits=1)
        g.make([100, 50], 1, random.Random(1))  # 0.5 less is not to be seen
        for i in range(20):
            self.assertNotIn([F('100.5'), 50], [[*map(F, v)] for v in g.make([100, 50], 1, random.Random(i))])
        g = graphs([1, 2], [1, 2], [2, 1], [2, 2], [3, 1], [3, 2], x=['a', 'b'])
        for seed in range(12):
            got = g.make([2, 1], 2, random.Random(seed))
            self.assertEqual((got[2], len({*map(g.text, got)})), ([2, 1], 5))

    def test_wrong_charts_do_not_give_the_right_one_away(self):
        """not one value finds it, nor is it the chart that has most in common with the others"""
        right = [20, 35, 15, 40, 25]
        g = graphs([20, 35, 15, 40, 28], [20, 30, 15, 40, 25], [20, 35, 18, 40, 25], [25, 35, 15, 40, 20], [20, 35, 15, 45, 25], x=[*'abcde'])
        pairs = 0
        for seed in range(40):
            place = seed % 5
            got = g.make(right, place, random.Random(seed))
            self.assertEqual((got[place], len({*map(g.text, got)})), (right, 5))
            others = [w for w in got if w != right]
            for i, x in enumerate(right):
                self.assertTrue(any(w[i] == x for w in others), got)
            like = [sum(x == y for w in got if w is not v for x, y in zip(v, w)) for v in got]
            self.assertLessEqual(like[place], max(n for k, n in enumerate(like) if k != place), got)
            for w in others:  # each has one of the given mistakes, or two at once
                wrong = [i for i, x in enumerate(right) if w[i] != x]
                self.assertIn(len(wrong), (1, 2), got)
                pairs += w not in g.wrong
        self.assertGreater(pairs, 20)
        # two rows that make 100 together still do when two mistakes meet
        share = lambda *v: [[*v], [100 - x for x in v]]
        g = graphs(share(60, 52, 55, 58), share(62, 50, 55, 58), share(60, 50, 51, 58), share(60, 50, 55, 57), x=[*'abcd'], names=['남', '여'], kind='stack')
        seen = [w for seed in range(20) for w in g.make(share(60, 50, 55, 58), 0, random.Random(seed))]
        self.assertTrue(all(x + y == 100 for w in seen for x, y in zip(*w)))
        self.assertTrue(any(w not in g.wrong for w in seen))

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
