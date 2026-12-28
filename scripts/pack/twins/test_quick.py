#!/usr/bin/env python3
"""python3 scripts/pack/twins/test_quick.py — quick solutions; the questions in here were written for this test."""
import json
import pathlib
import re
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import kit  # noqa: E402
from kit import *  # noqa: E402, F403
from sums import claims, equations, ratios  # noqa: E402

TEAM = {
    'id': 'xx-quick-01',
    'stem': '어느 회사의 작년 직원은 모두 300명이었다. 올해 남자는 10% 늘고 여자는 5% 줄어 전체가 4% 늘었다. 올해 남자 직원은 몇 명인가?',
    'choices': [{'t': f'{n}명'} for n in (180, 188, 198, 205, 210)],
    'answer': 3,
    'sol': [{'k': 'p', 't': '작년 남자 직원은 180명이므로 올해 남자 직원은 180 × 1.1 = 198명이다.'}],
}
RIGHT = (
    lambda v: lever(('여자', -v['down']), ('남자', v['up']), ('전체', v['g']), mark='%', signed=True),
    '작년 남자는 [[total]] × [[F(g + down, up + down)]] = [[men]]명이에요.',
    '[[up]]% 늘면 [[1 + pct(up)]]배 → [[men]] × [[1 + pct(up)]] = **[[now]]명**',
)


def team(*steps, way='가중평균법', **more):
    """the twin of TEAM with these steps; a function among them gets the values"""

    def fn(r):
        total, up, down, g = r(300, 200, 900, 50), r(10, [5, 10, 20, 25]), r(5, [5, 10, 20]), r(4, 1, 12)
        men = total * F(g + down, up + down)
        now = men * (1 + pct(up))
        need(g < up, up != down, 20 <= men <= total - 20)
        need(whole(men, now, total * pct(g)))
        check([m for m in range(total + 1) if m * up - (total - m) * down == total * g] == [men])
        v = {'total': total, 'up': up, 'down': down, 'g': g, 'men': men}
        made_ = [s(v) if callable(s) else s for s in steps or RIGHT]
        return Twin(now, near(men, now - 10, now + 7, now + 12, now - 17, now + 21), {'300': total, '10%': up, '5%': down, '4%': g, '180': men, '1.1': 1 + pct(up), '198': now}, quick=quick(way, *made_, **{'tip': '거리를 거꾸로 쓴 비는 작년 인원의 비예요.', **more}))

    return fn


def made(q, fn, keep='', n=8):
    return kit.make(q, None, {'fn': fn, 'keep': keep, 'n': n, 'few': ''})


class Quick(unittest.TestCase):
    def problem(self, words, *a, where=1, **k):
        got = made(*a, **k)[where]
        self.assertTrue(any(words in p for p in got), got)

    def hint(self, words, *a, **k):
        self.problem(words, *a, where=2, **k)

    def test_the_example(self):
        versions, problems, warnings, facts = made(TEAM, team())
        self.assertEqual((problems, warnings, len(versions)), ([], [], 8))
        for v in [{**TEAM, 'choices': [c['t'] for c in TEAM['choices']], 'quick': facts['quick']}, *versions]:
            q, (total, up, down, g) = v['quick'], [int(x) for x in re.findall(r'(\d+)(?=명이었|%)', v['stem'])]
            self.assertEqual(q['ways'], ['가중평균법'])
            bar, one, two = q['steps']
            self.assertEqual([e['v'] for e in (*bar['ends'], bar['mid'])], [f'−{down}%', f'+{up}%', f'+{g}%'])
            self.assertEqual(bar['gaps'], [str(g + down), str(up - g)])
            women, men = map(int, bar['parts'])
            self.assertEqual(F(women, men), F(up - g, g + down))  # turned round
            self.assertEqual(bar['at'], round((g + down) / (up + down) * 100))
            self.assertTrue(two.endswith(f"**{v['choices'][v['answer'] - 1]}**"), two)
            self.assertIn(f'작년 남자는 {total:,} × ', one)
        # the words of a quick solution are no part of the version: the learner's answers hang on that
        plain_ = made(TEAM, lambda r: strip(team()(r)))[0]
        self.assertEqual([{k: x for k, x in v.items() if k != 'quick'} for v in versions], plain_)

    def test_mistakes_are_found(self):
        self.problem('this does not hold: 300 * 2', TEAM, team('[[total]] × 2 = [[total]]명 → **[[now]]명**', keep='2'))
        self.problem('this does not hold: 10 : 5 = 3 : 1', TEAM, team('[[up]] : [[down]] = 3 : 1 → **[[now]]명**'))
        self.problem('⟪180⟫명', TEAM, team('작년 남자는 180명이에요 → **[[now]]명**'))
        self.problem('the last step has to come to the answer', TEAM, team('작년 남자는 [[men]]명이에요.'))
        self.problem('① is the place of a choice', TEAM, team('답은 ①이 아니에요 → **[[now]]명**'))
        self.problem('signs are too many for one step', TEAM, team('아주 긴 설명이에요. ' * 14, '**[[now]]명**'))
        self.problem('signs altogether are no quick solution', TEAM, team(*['조금 긴 설명이에요. ' * 10] * 7, '**[[now]]명**'))
        self.problem('maths outside of $…$', TEAM, team(r'\frac{1}{2}이에요.', '**[[now]]명**'))
        self.problem("keep='9개' is not in its texts", TEAM, team('**[[now]]명**', keep='9개'))
        for way in ('암산', [], ['가중평균법'] * 2, ['비례식', '가중평균법', '변화량법', '역산']):
            with self.assertRaisesRegex(kit.Wrong, 'one to three methods'):
                quick(way, '1')

    def test_mistakes_behind_bold_and_arrows_are_found(self):
        end = '**[[now]]명**'
        self.problem('this does not hold: 180 * 2 = 198', TEAM, team('[[men]] × 2 = **[[now]]명**'))
        self.problem('this does not hold: 180 × 2 → 198명', TEAM, team('[[men]] × 2 → [[now]]명', end))
        self.problem('this does not hold: 180 > 198', TEAM, team('[[men]] > [[now]]', end))
        self.problem('this does not hold: 10% - 5% = 5% (%p)', TEAM, team('[[up]]% − [[down]]% = [[up - down]]%', end))
        self.problem('this does not hold: 10%로 20% 이상', TEAM, team('남자는 [[up]]%로 20% 이상이에요.', end))
        self.problem('this does not hold: 180 * 10% = 1,800명', TEAM, team('[[men]] × [[up]]% = [[men * up]]명', end))
        self.problem('the last step has to come to the answer', TEAM, team('올해 남자는 [[now]]명이니 **[[men]]명**'))
        self.problem('names turned round?', TEAM, team(lambda v: lever(('남자', -v['down']), ('여자', v['up']), ('전체', v['g']), mark='%', signed=True), end))
        self.problem('but the multiples are ①, ⑤', TEAM, team('올해 남자는 10의 배수예요.[[sifted(lambda v: v == now)]]', end))
        self.problem('a value below zero with a word for the direction', TEAM, team('여자는 −[[down]]% 줄었어요.', end))
        self.problem('is no choice in this version', TEAM, team('[[at(7)]]은 작년 값이에요.', end))
        self.problem('보기에 있는 199 is not among the choices', TEAM, team(tip='보기에 있는 [[now + 1]]명은 작년 인원이에요.'))
        self.problem('is not worked out: join the texts', TEAM, team('[["작년 남자는 [[" + "men]]명"]]', end))
        self.problem('needs {…}', TEAM, team('$2^11$이에요.', end))
        self.assertEqual(made(TEAM, team('$2^{11}$은 [[2 ** 11]]이에요.', end))[1], [])

    def test_hints(self):
        self.hint('해요체, please: …**', TEAM, team('올해 남자는 **[[now]]명**이다.'))
        self.hint('⟪17⟫', TEAM, team('17의 배수를 찾아요.', '**[[now]]명**'))
        self.hint('6 steps: is there a shorter way?', TEAM, team(*['한 걸음씩 가요.'] * 5, '**[[now]]명**'))
        self.hint('the answer in the last step in **…**', TEAM, team('[[now]]명'))
        self.hint('no tip=', TEAM, team(tip=''))
        self.hint('it names the answer here', TEAM, team(tip='작년 남자는 [[men if men == 180 else now]]명이에요.'))
        # what is always the same, or a year, may be written down
        self.assertEqual(made(TEAM, team('100명당 1 − [[pct(down)]]만 봐요. 60초면 2025년에도 돼요.', '**[[now]]명**'))[2], [])

    def test_what_a_step_may_be(self):
        q = made(TEAM, team(None, '', tab([['작년', '[[men]]'], ['올해', '[[now]]']], head=['', '남자']), '**[[now]]명**'))
        self.assertEqual(q[1], [])
        table, last = q[0][0]['quick']['steps']
        self.assertEqual((table['k'], table['head'], table['rows'][1][1]), ('table', [['', '남자']], last.strip('*명')))

    def test_choices_that_are_possible_at_all(self):
        """sift= leaves its line out where it excludes nothing, and says what is left where it does"""
        self.problem('the right choice does not pass', TEAM, team(*RIGHT, sift=(lambda v: v % 11 == 0, '올해 남자는 작년의 [[1 + pct(up)]]배예요.')))  # fits 10 % only

        def fn(r):
            tw = team()(r)
            up = 1 + pct(tw.env['up'])
            tw.quick.sift = (lambda v: v % up.numerator == 0, '올해 남자는 작년의 [[1 + pct(up)]]배이니 [[(1 + pct(up)).numerator]]의 배수예요.')
            return tw

        versions, problems, _, facts = made(TEAM, fn)
        self.assertEqual(problems, [])
        self.assertEqual(facts['quick']['sift'], '올해 남자는 작년의 $\\frac{11}{10}$배이니 11의 배수예요. 보기에서 ③뿐이에요.')
        for v in versions:
            n = (1 + F(int(re.search(r'(\d+)% 늘고', v['stem'])[1]), 100)).numerator
            left = ['①②③④⑤'[i] for i, c in enumerate(v['choices']) if int(c.replace(',', '')[:-1]) % n == 0]
            said = v['quick'].get('sift', '')
            self.assertEqual(re.findall('[①-⑤]', said), left if len(left) < 4 else [])  # one choice less is not worth a line
            self.assertEqual('뿐이에요' in said, len(left) == 1)
            self.assertEqual(not said, len(left) > 3)
        # the same in the middle of a step
        v = made(TEAM, team('끝자리는 [[now % 10]]이에요.[[sifted(lambda v: v % 10 == now % 10)]]', '**[[now]]명**'))
        self.assertEqual(v[1], [])
        self.assertEqual(v[3]['quick']['steps'][0], '끝자리는 8이에요. 보기가 ②, ③으로 줄어요.')
        # what is excluded once stays excluded, and is said once
        last, big = '[[sifted(lambda v: v % 10 == now % 10)]]', '[[sifted(lambda v: v > men)]]'
        v = made(TEAM, team(f'끝자리는 [[now % 10]]이에요.{last}', f'작년의 [[men]]명보다 많아요.{big}', f'끝자리를 다시 봐요.{last}', '**[[now]]명**'))
        self.assertEqual((v[1], v[3]['quick']['steps'][1:3]), ([], ['작년의 180명보다 많아요.', '끝자리를 다시 봐요.']))
        v = made(TEAM, team(f'작년의 [[men]]명보다 많아요.{big}', f'끝자리는 [[now % 10]]이에요.{last}', '200보다 작아요.[[sifted(lambda v: v < now + 1 and v > now - 5)]]', '**[[now]]명**', keep='200'))
        self.assertEqual((v[1], v[3]['quick']['steps'][:3]), ([], ['작년의 180명보다 많아요. 보기가 ②, ③, ④, ⑤로 줄어요.', '끝자리는 8이에요. 보기가 ②, ③으로 줄어요.', '200보다 작아요. 보기에서 ③뿐이에요.']))

    def test_particles_follow_the_numbers(self):
        """also behind bold and after a ratio, and in the version of the book"""
        for number, said in ((3, '비는 4 : 3이에요. **3**을 더하면 3과 같아요'), (2, '비는 4 : 2예요. **2**를 더하면 2와 같아요')):
            self.assertEqual(kit.fill('비는 4 : [[n]]이에요. **[[n]]**을 더하면 [[n]]와 같아요', {'n': number}, False, ours=True).translate(kit.BACK), said)
        for behind, after_three, after_two in (('"라서', '"이라서', '"라서'), ('와의 차이', '과의 차이', '와의 차이'), ('로는 ', '으로는 ', '로는 '), ('는?', '은?', '는?'), ('는: ', '은: ', '는: '), ('로부터 ', '으로부터 ', '로부터 ')):
            self.assertEqual((kit.particle(behind, '3', True), kit.particle(behind, '2', True)), (after_three, after_two))

    def test_helpers(self):
        self.assertEqual([ratio_of(20, 12), ratio_of('0.6', F(3, 4)), ratio_of(5, 10, 15), ratio_of(3000, 1)], ['5 : 3', '4 : 5', '1 : 2 : 3', '3,000 : 1'])
        self.assertRaises(kit.Wrong, ratio_of, 0, 3)
        self.assertEqual([cancel(2, 8), cancel(3, 8), cancel(4, 2)], [r'$\frac{2}{8}$ = ', '', r'$\frac{4}{2}$ = '])
        self.assertRaises(kit.Wrong, lever, ('가', 3), ('나', 5), ('전체', 5))
        bar = kit.walk(lever(('진한 물', 12), ('연한 물', 5), ('섞은 뒤', '9.5'), mark='%'), lambda t, _: t.translate(kit.BACK))  # in the order of the line
        self.assertEqual([[e['n'] for e in bar['ends']], bar['gaps'], bar['parts'], bar['at']], [['연한 물', '진한 물'], ['4.5', '2.5'], ['5', '9'], 64])

    def test_a_question_that_keeps_its_numbers(self):
        q = {'id': 'xx-quick-02', 'stem': '1부터 9까지의 합은?', 'choices': [{'t': str(n)} for n in (36, 40, 45, 50, 55)], 'answer': 3, 'sol': [{'k': 'p', 't': '45이다.'}]}
        got, problems = kit.quick_alone(q, quick('편차법', '가운데 수 5가 평균이에요 → 5 × 9 = **45**', tip='홀수 개면 가운데 수가 평균이에요.'))
        self.assertEqual((problems, got['steps']), ([], ['가운데 수 5가 평균이에요 → 5 × 9 = **45**']))
        self.assertTrue(any('has to come to the answer' in p for p in kit.quick_alone(q, quick('편차법', '5 × 9예요.'))[1]))
        self.assertTrue(any('does not hold' in p for p in kit.quick_alone(q, quick('편차법', '5 × 9 = 46 → **45**'))[1]))

    def test_ratios(self):
        for text, want in [
            ('속력비 4 : 6 = 2 : 3', [True]),
            ('속력비 4 : 6 = 3 : 2', [False]),
            ('시간비는 3 : 2, 모두 5칸 = 40분', []),
            ('2.5 : 7.5 = 1 : 3', [True]),
            ('30 × 4 : 70 × 2 = 6 : 7', [True]),
            ('11 : 21 ≒ 1 : 2', [False]),
            ('101 : 200 ≒ 1 : 2', [True]),
            ('20 : 12 : 8 = 5 : 3 : 2', [True]),
        ]:
            self.assertEqual([ok for _, ok in ratios(text)[0]], want, text)
        # what is left is read as sums
        self.assertEqual([ok for _, ok in equations(ratios('4 : 6 = 2 : 3 → 60 ÷ 5 = 12')[1])], [True])


def strip(tw):
    tw.quick = None
    return tw


# ---------------------------------------------------------------- questions with statements
SHOPS = {'k': 'table', 'title': '가게별 판매량', 'unit': '(단위: 개)', 'head': [['가게', '4월', '5월']], 'rows': [['가', '200', '260'], ['나', '500', '460'], ['다', '300', '330']]}
FIVE = [
    ('나 가게의 판매량은 줄었다.', '500개에서 460개로 줄었으므로 옳은 설명이다.'),
    ('가 가게의 판매량은 20% 이상 늘었다.', '(260 − 200) ÷ 200 × 100 = 30%로 20% 이상이므로 옳은 설명이다.'),
    ('5월 판매량의 합은 1,100개이다.', '260 + 460 + 330 = 1,050개이므로 옳지 않은 설명이다.'),
    ('다 가게의 판매량은 30개 늘었다.', '330 − 300 = 30개 늘었으므로 옳은 설명이다.'),
    ('5월에는 나 가게가 가장 많이 팔았다.', '나 가게가 460개로 가장 많으므로 옳은 설명이다.'),
]
SAID = {
    'id': 'xx-quick-03', 'stem': '자료에 대한 설명으로 옳지 __않은__ 것은?', 'body': [SHOPS], 'choices': [{'t': t} for t, _ in FIVE], 'answer': 3,
    'sol': [{'k': 'p', 't': FIVE[2][1]}, {'k': 'p', 't': '**오답 체크**'}, {'k': 'list', 'items': [{'m': m, 't': t} for m, (_, t) in zip('①②③④⑤', FIVE) if m != '③']}],
}
LETTERS = {
    **SAID, 'id': 'xx-quick-04', 'stem': '자료에 대한 설명으로 옳은 것을 모두 고르면?', 'answer': 2,
    'body': [SHOPS, {'k': 'box', 'b': [{'k': 'list', 'items': [{'m': f'{m}.', 't': t} for m, (t, _) in zip('ㄱㄴㄷㄹ', FIVE)]}]}],
    'choices': [{'t': t} for t in ('ㄱ, ㄴ', 'ㄱ, ㄴ, ㄹ', 'ㄱ, ㄷ', 'ㄴ, ㄷ, ㄹ', 'ㄷ, ㄹ')],
    'sol': [{'k': 'list', 'items': [{'m': f'{m}.', 't': t} for m, (_, t) in zip('ㄱㄴㄷㄹ', FIVE)]}, {'k': 'p', 't': '따라서 옳은 것은 ㄱ, ㄴ, ㄹ이다.'}],
}


def shops(n=5, miss=0, costs=(1, 2, 3, 2, 1)):
    def fn(r):
        odd = {r.odd(3, 1, 2, 4, 5)} if n == 5 else {i for i in (1, 2, 3, 4) if r(i == 3, [True, False])}
        need(0 < len(odd) < n)
        a = [r(200, 200, 400, 20), r(500, 500, 700, 20), r(300, 200, 400, 20)]
        limit = r(20, [10, 20, 30, 40])
        b = [a[0] * (1 + pct(limit + r(10, [5, 10, 15]) * (-1 if 2 in odd else 1))), a[1] + (r(40, 20, 80, 10) * (1 if 1 in odd else -1)), a[2] + r(30, 20, 60, 10)]
        need(whole(b[0]))
        most = top(b, 2)
        need((most == 1) == (5 not in odd))
        total, more = r.claim(sum(b), sum(b) + 50, sum(b) - 50, book=1, true=3 not in odd), r.claim(b[2] - a[2], b[2] - a[2] + 10, b[2] - a[2] - 10, true=4 not in odd)
        fast = ['[[a[1]]] → [[b[1]]]', '[[limit]]% 늘면 [[a[0] * (1 + pct(limit))]]개예요. 실제 [[b[0]]]개는 그보다 {커요|작아요}.', '끝 두 자리만 더해도 {맞아요|달라요}.', '[[b[2]]] − [[a[2]]] = [[b[2] - a[2]]]', '[["가나다"[most]]] 가게가 [[b[most]]]개로 가장 많아요.']
        says = [
            say('나 가게의 판매량은 줄었다.', larger(a[1], b[1], 2), '[[a[1]]]개에서 [[b[1]]]개로 {줄었|늘었}으므로 {옳은|옳지 않은} 설명이다.'),
            say('가 가게의 판매량은 [[limit]]% 이상 늘었다.', above(F(b[0] - a[0], a[0]) * 100, limit, 2), '([[b[0]]] − [[a[0]]]) ÷ [[a[0]]] × 100 [[about(F(b[0] - a[0], a[0]) * 100, 1)]]%로 [[limit]]% {이상|미만}이므로 {옳은|옳지 않은} 설명이다.'),
            say('5월 판매량의 합은 [[total]]개이다.', total == sum(b), '[[b[0]]] + [[b[1]]] + [[b[2]]] = [[sum(b)]]개이므로 {옳은|옳지 않은} 설명이다.'),
            say('다 가게의 판매량은 [[more]]개 늘었다.', more == b[2] - a[2], '[[b[2]]] − [[a[2]]] = [[b[2] - a[2]]]개 늘었으므로 {옳은|옳지 않은} 설명이다.'),
            say('5월에는 나 가게가 가장 많이 팔았다.', most == 1, '[["가나다"[most]]] 가게가 [[b[most]]]개로 가장 많으므로 {옳은|옳지 않은} 설명이다.'),
        ][:n]
        for i, x in enumerate(says, 1):
            x.quick, x.cost = '' if i == miss else fast[i - 1], costs[i - 1]
        return Twin(tables=[list(zip(a, b))], says=says, quick=quick(['소거법', '기준값 비교법'], tip='쉬운 설명부터 봐요.'))

    return fn


class Statements(unittest.TestCase):
    def test_the_cheap_ones_come_first(self):
        versions, problems, _, facts = made(SAID, shops(), keep='4월 5월', n=0)
        self.assertEqual((problems, len(versions)), ([], 6))
        for v in [{**SAID, 'quick': facts['quick']}, *versions]:
            tests, right = v['quick']['tests'], '①②③④⑤'[v['answer'] - 1]
            self.assertEqual({t['m'] for t in tests}, {*'①②③④⑤'})
            self.assertEqual([(t['m'], t.get('hit', False)) for t in tests if not t['ok']], [(right, True)])  # "옳지 않은"
            words = [c if isinstance(c, str) else c['t'] for c in v['choices']]
            cost = [next(k for k, w in zip((1, 2, 3, 2, 1), ('줄었다', '% 이상', '합은', '다 가게', '가장')) if w in words['①②③④⑤'.index(t['m'])]) for t in tests]
            self.assertEqual(cost, sorted(cost))
            # one stops at the answer, or when only one is left
            end = next(i for i, t in enumerate(tests) if t.get('end'))
            hit = next(i for i, t in enumerate(tests) if t.get('hit'))
            self.assertEqual(end, min(hit, 3))
            self.assertEqual(v['quick']['steps'], [])

    def test_each_needs_its_line(self):
        problems = made(SAID, shops(miss=4), keep='4월 5월', n=0)[1]
        self.assertTrue(any('quick=…) is missing for statement [4]' in p for p in problems), problems)

    def test_letters_exclude_choices(self):
        versions, problems, _, facts = made(LETTERS, shops(4), keep='4월 5월', n=0)
        self.assertEqual((problems, len(versions)), ([], 6))
        for v in [{**LETTERS, 'quick': facts['quick']}, *versions]:
            sets = [{*re.split(', ', c if isinstance(c, str) else c['t'])} for c in v['choices']]
            left, tests, ended = set(range(5)), v['quick']['tests'], False
            for t in tests:
                self.assertNotIn('hit', t)
                gone = {'①②③④⑤'.index(x) for x in re.findall('[①-⑤]', t.get('gone', ''))}
                if not ended:
                    self.assertEqual(gone, {i for i in left if (t['m'] in sets[i]) != t['ok']})
                left -= gone
                ended = ended or t.get('end', False)
                self.assertEqual(ended, len(left) == 1)
            self.assertEqual(left, {v['answer'] - 1})


class Claims(unittest.TestCase):
    """what is said without "=", and what is no claim at all"""

    def test_claims(self):
        for t, holds in (
            ('300 × 0.6 → 180', [True]), ('300 × 0.6 → 190', [False]), ('(3 + 5) × 2 → 16개', [True]), ('$\\frac{3}{4}$ × 20 → 15', [True]), ('$\\frac{3}{4}$ × 20 → 16', [False]),
            ('1.2 > 1.15', [True]), ('$\\frac{1}{3}$ < $\\frac{1}{4}$', [False]), ('19.6%로 20% 미만', [True]), ('19.6%로 20% 이상', [False]), ('25%로 30% 이상인 해는 없으므로', []), ('25% − 20% = 5%', [False]), ('25% − 20% = 5%p', []),
            ('남은 1은 3의 $\\frac{1}{3}$ → 60 × $\\frac{1}{3}$ = 20분', []), ('−12(−2배) → −6(+6)', []), ('1, 2, 3, A, 5 → 1씩 커져요', []), ('시간비 3 : 2 → 거꾸로 2 : 3', []),
        ):
            self.assertEqual([ok for _, ok in claims(t)], holds, t)

    def test_equations_that_are_none(self):
        self.assertEqual([equations(t, strict=True) for t in ('1시간 = 60분', '1gal = 3.78L')], [[], []])
        self.assertEqual([ok for _, ok in equations('11² = 121, 2³ = 8, 5² = 26', strict=True)], [True, True, False])
        self.assertEqual([ok for _, ok in equations('39 × 66 = 2,574이니 −2,574', strict=True)], [True])


class Methods(unittest.TestCase):
    """what the app says about each method (src/content/methods.json)"""

    def test_the_examples_are_right(self):
        methods = json.loads((pathlib.Path(kit.__file__).resolve().parents[3] / 'src/content/methods.json').read_text())
        self.assertEqual(len({m['name'] for m in methods}), len(methods))
        self.assertEqual({m['name'] for m in methods}, {*kit.METHODS})
        n = 0
        for m in methods:
            for t in (m['when'], m['how'], m['ex']['q'], *m['ex']['a']):
                if isinstance(t, dict):
                    (a, b), z = [F(e['v'].strip('%')) for e in t['ends']], F(t['mid']['v'].strip('%'))
                    self.assertEqual(([dec(z - a), dec(b - z)], ratio_of(b - z, z - a), round((z - a) / (b - a) * 100)), (t['gaps'], ' : '.join(t['parts']), t['at']), m['name'])
                    continue
                found, rest = ratios(t)
                for what, ok in found + equations(rest):
                    self.assertTrue(ok, f"{m['name']}: {what}")
                    n += 1
            self.assertIn('**', m['ex']['a'][-1], m['name'])
        self.assertGreater(n, 30)


unittest.main()
