"""Twins of the questions that were written for the app itself (src/content/sample.json).

  python3 scripts/pack/twins/run.py check scripts/pack/twins/sample.py
  node scripts/pack/twins.mjs --sample        writes src/content/sample.twins.json
"""
from kit import *


@twin('sample-gsat-calc-01')
def _(r):
    total, up, down, t = r(600, 300, 900, 50), r(10, 6, 24, 2), r(5, 2, 8), r(2, 1, 9)
    a = F(up, down)
    need(whole(a, F(total * t, 100), F(100, down)), a >= 2, t < up)
    plus = F(total * t, 100)
    x = (total + F(100 * plus, down)) / (a + 1)
    y = total - x
    now_x, now = x * (1 + pct(up)), y * (1 - pct(down))
    need(whole(x, y, now_x, now), y >= 60, x >= 60, len({x, y, now_x, now}) == 4)
    check([v for v in range(total + 1) if (total - v) * up - v * down == 100 * plus] == [y], now_x + now == total + plus)
    all_down = total * pct(down)
    need(whole(all_down))
    return Twin(
        now,
        near(y, x, now_x, now + 12, now - 8, now + 24, now - 20, must=1),
        {
            '600': total, '10%': up, '5%': down, '2%': t, '0.02': pct(t), '12': plus, '0.1': pct(up), '0.05': pct(down), '<20>을': F(100, down), '$<2>x': a,
            '240': F(100 * plus, down), '3': a + 1, '840': total + F(100 * plus, down), '280': x, '320': y, '0.95': 1 - pct(down), '304': now,
            '30': all_down, '42': all_down + plus, '0.15': pct(up + down),
        },
        let={'x': x, 'y': y},
        sol={5: traps((x, '[[x]]명은 작년 하드웨어 직군의 수이다.'), (now_x, '[[now_x]]명은 올해 하드웨어 직군의 수이다.'), (y, '[[y]]명은 작년 소프트웨어 직군의 수이다. 묻는 것은 올해의 수이다.'))},
    )


@twin('sample-gsat-calc-02', keep=['<3>명을', '3명이', 'C_{<3>}', '$<1>-', '기획 <1>)과', '(개발 <1>,', '개발 <2>', '<2>)로'])
def _(r):
    a, b = r(4, 3, 9), r(3, 3, 8)
    n = a + b
    need(a != b)
    all_, one, two = comb(n, 3), comb(a, 3), comb(b, 3)
    x = 1 - F(one + two, all_)
    mixed = all_ - one - two
    need(mixed != x.numerator, one != two)
    people = [0] * a + [1] * b
    check(sum(0 < sum(c) < 3 for c in itertools.combinations(people, 3)) == mixed)
    return Twin(
        x,
        fracs(F(comb(a, 2) * b, all_), F(a * comb(b, 2), all_), 1 - F(one, all_), 1 - F(two, all_)),
        {
            '개발팀 <4>명': a, '기획팀 <3>명': b, '7': n, '35': all_, '_{<4>}': a, '=<4>$': one, '$_{<3>}': b, '=<1>$': two, '{<4>+': one, '+<1>}': two,
            '30/35': (mixed, all_), '6/7': x, '18': comb(a, 2) * b, '12': a * comb(b, 2), '30가지': mixed,
        },
    )


@twin('sample-gsat-calc-03', keep=['10', '<3>)$줄', '<3>)+'])
def _(r):
    few, over, last = r(8, 6, 9), r(5, 1, 8), r(3, 1, 9)
    need(over < few, last != over)
    x = F(over + 30 - last, 10 - few)
    need(whole(x), 9 <= x <= 40)
    n = few * x + over
    check([rows * few + over for rows in range(4, 200) if rows * few + over == (rows - 3) * 10 + last] == [n])
    return Twin(
        n,
        around(few),
        {
            '8': few, '5': over, '<3>개뿐': last, '<3>개만': last, '16': x, '133': n, '+<3>=': last, '27': 30 - last, '13줄': x - 3, '130': 10 * (x - 3),
            '<3>개를': last, '14': x - 2, '<3>개이므로': last, '<3>이고': last,
        },
        let={'x': x},
        only=lambda v: v % 10 == last,
    )


@twin('sample-skct-arith-01')
def _(r):
    p, q = r(F(1, 4), [F(1, 3), F(1, 4), F(1, 5), F(1, 6), F(2, 5), F(3, 8)]), r(F(2, 5), [F(1, 3), F(1, 4), F(2, 5), F(3, 5), F(3, 7), F(2, 7), F(3, 8)])
    n = r(300, 160, 480, 20)
    rest = (1 - p) * (1 - q)
    left = n * rest
    third = r(63, 30, 120)
    need(p != q, whole(n * p, left), third < left, left - third >= 20, third != left - third, rest.denominator <= 40)
    check(n - n * p - (n - n * p) * q - third == left - third)
    return Twin(
        n,
        near(n - 30, n + 20, n + 60, n - 60, n + 40, n - 20),
        {'1/4': p, '2/5': q, '63': third, '72': left - third, '3/4': 1 - p, '3/5': 1 - q, '9/20': rest, '135': left, '20/9': (rest.denominator, rest.numerator), '300': n},
        let={'x': n},
    )


@twin('sample-skct-speed-01', keep=['<2>x'])
def _(r):
    fast, slow = r(120, 70, 240, 10), r(80, 50, 200, 10)
    lap = r('2.4', '1.2', '4.8', '0.2')
    meet, pass_ = F(lap * 1000, fast + slow), F(lap * 1000, fast - slow) if fast > slow else F(1, 2)
    need(fast > slow, whole(meet, pass_), meet >= 5, pass_ <= 120, fast - slow >= 20)
    check(meet * fast + meet * slow == lap * 1000, pass_ * fast - pass_ * slow == lap * 1000)
    s, d = fast + slow, fast - slow
    return Twin(
        fast,
        near(slow, F(s, 2), fast - 10, fast + 40, fast + 20, d, fast - 20, must=1),
        {
            '2.4': lap, '12분': meet, '60분': pass_, '2,400': lap * 1000, '$<12>(': meet, '$<60>(': pass_, '=<2400>': lap * 1000, '=<200>': s, '=<40>': d,
            '240': 2 * fast, '120': fast, '80': slow, '합이 <200>': s, '차가 <40>': d, '(<200> +': s, '+ <40>)': d, '(<200> −': s, '− <40>)': d, '÷ <2>': 2,
        },
        let={'x': fast, 'y': slow},
        sol={4: traps((slow, '분속 [[slow]]m는 은서의 속력이다.'))},
    )


@twin('sample-skct-conc-01', keep='100')
def _(r):
    low, high, mix, a = r(5, 2, 12), r(14, 8, 24), r(9, 4, 18), r(360, 120, 600, 20)
    need(low < mix < high)
    u, v = mix - low, high - mix
    x = F(a * u, v)
    need(whole(x), 60 <= x <= 900, gcd(u, v) == 1, u != v, u > 1, v > 1, x != a)
    check(F(a * low + x * high, a + x) == mix)
    wrong = F(a * v, u)
    need(whole(wrong))
    return Twin(
        x,
        near(wrong, x - 24, x + 16, x - 8, x + 32, x - 48, x + 60, must=1),
        {
            '5%': low, '360': a, '14%': high, '9%': mix, '<5>}{': low, '<14>}{': high, '<9>}{': mix, '1800': a * low, '<14>x=': high, '3240': a * mix, '<9>x$': mix,
            '$<5>x': v, '1440': a * u, '288': x, '이 <4>, 14': u, '이 <5>이다': v, '<5> : 4': v, '5 : <4>': u,
        },
        let={'x': x},
        sol={4: traps((wrong, '[[wrong]]g은 [[a]] × [[v]] ÷ [[u]]로, 비를 거꾸로 적용한 값이다.'))},
    )


@twin('sample-skct-prob-01', keep=['1부터', '<2>장을', '_{<2>}', '$<1>-'], few='only the number of cards can change')
def _(r):
    n = r(9, 6, 25)
    odd = (n + 1) // 2
    even = n - odd
    all_, none = comb(n, 2), comb(odd, 2)
    x = 1 - F(none, all_)
    need((all_ - none) != x.numerator)
    check(x == F(sum(a * b % 2 == 0 for a, b in itertools.combinations(range(1, n + 1), 2)), all_))
    odds = ', '.join(str(k) for k in range(1, n + 1, 2)) if n < 12 else f'1, 3, 5, …, {2 * odd - 1}'
    return Twin(
        x,
        fracs(1 - x, F(odd * even, all_)),
        {'9까지': n, '9장': n, '_{<9>}': n, '=<36>$': all_, '_{<5>}': odd, '10/36': (none, all_), '26/36': (all_ - none, all_), '13/18': x, '5개이므로': odd},
        sol={
            1: '곱이 홀수가 되려면 두 수가 모두 홀수여야 한다. 홀수는 [[odds]]의 5개이므로 $_{5}C_{2}=[[none]]$가지이다.',
            4: traps((1 - x, '곱이 홀수일 확률이다.'), (F(odd * even, all_), '한 장은 홀수, 한 장은 짝수인 경우([[odd * even]]가지)만 센 값이다. 두 장 모두 짝수인 [[comb(even, 2)]]가지를 더해야 한다.')),
        },
    )


@twin('sample-skct-work-01')
def _(r):
    a, b, t = r(12, 6, 30), r(18, 8, 45), r(3, 2, 6)
    w = lcm(a, b)
    p, q = w // a, w // b
    need(a != b, w > a, w > b, w <= 180)
    done = (p + q) * t
    left = w - done
    alone = F(left, p)
    need(whole(alone), alone >= 2, alone != t)
    days = t + alone
    check(F(t, a) + F(t, b) + F(alone, a) == 1)
    return Twin(
        days,
        around(1),
        {
            '12': a, '18': b, '3일': t, '36': w, '현수는 <3>,': p, '민아는 <2>만큼': q, '(<3> + 2)': p, '(3 + <2>)': q, ') × <3> =': t, '15': done, '21': left, '÷ <3> = 7': p,
            '7': alone, '모두 <3> +': t, '10': days, '일 <6>을': q * t, '30': w - q * t, '÷ <3> = 10': p,
        },
        sol={4: traps((alone, '[[alone]]일은 현수가 혼자 일한 날수이다. 함께 일한 3일을 더해야 한다.'))},
    )


@twin('sample-skct-cost-01')
def _(r):
    up, off, cost = r(40, 20, 60, 5), r(20, 5, 30, 5), r(15000, 6000, 40000, 1000)
    p, q = 1 + pct(up), 1 - pct(off)
    gain = cost * (p * q - 1)
    need(p * q > F(104, 100), up > off, whole(gain), gain % 10 == 0)
    naive = gain / pct(up - off)
    need(whole(naive), naive % 100 == 0)
    check(cost * (100 + up) * (100 - off) / 10000 - cost == gain)
    return Twin(
        cost,
        near(naive, cost - 1000, cost + 1500, cost - 1500, cost + 3000, cost + 2000, must=1),
        {'40%': up, '20%': off, '1,800': gain, '1.4': p, '0.8': q, '1.12': p * q, '0.12': p * q - 1, '=<1800>': gain, '15000': cost, '15,000': cost},
        let={'x': cost},
        sol={3: traps((naive, '[[up]]%에서 [[off]]%를 그대로 빼서 이익을 원가의 [[up - off]]%로 보면 [[naive]]원이 나온다. 할인은 원가가 아니라 정가를 기준으로 하므로 이렇게 뺄 수 없다.'))},
    )


@twin('sample-skct-seq1-01')
def _(r):
    q = r(F(3, 2), [F(3, 2), F(4, 3), F(5, 2), F(5, 3), F(2, 3), F(3, 4), F(3, 5), F(5, 4)])
    a = r(F(2, 3), [F(2, 3), F(1, 2), F(3, 4), F(3, 2), F(4, 5), F(5, 6), F(4, 3), F(9, 2), F(5, 2), 6, 8, 9, 12])
    s = [a * q**i for i in range(6)]
    x = s[4]
    need(whole(s[1]), x.denominator > 1, all(F(y).denominator <= 200 and F(y).numerator <= 1000 for y in s), F(s[5]).denominator > 1)
    g = lambda y: '[[frac(%s)]]' % f'F({F(y).numerator}, {F(y).denominator})'
    return Twin(
        x,
        near(x * F(8, 9), x + F(1, 8), x + F(1, 4), x + F(3, 8), x - F(1, 8), x - F(1, 4), s[3] + (s[3] - s[2])),
        terms=[*s[:4], None, s[5]],
        sol=[
            f'앞의 수에 ${g(q)}$을 곱하면 다음 수가 되는 등비수열이다.',
            f'${g(a)}\\times{g(q)}={g(s[1])}$, ${g(s[1])}\\times{g(q)}={g(s[2])}$, ${g(s[2])}\\times{g(q)}={g(s[3])}$이므로 빈칸은 ${g(s[3])}\\times{g(q)}={g(x)}$이다.',
            f'확인: ${g(x)}\\times{g(q)}={g(s[5])}$으로 마지막 수와 같다.',
        ],
    )


@twin('sample-skct-seq2-01')
def _(r):
    a, d, e = r(4, 2, 40), r(1, 1, 9), r(2, 2, 6)
    step = [d]
    for i in range(5):
        step.append(step[-1] + e + i)
    s = [a]
    for x in step:
        s.append(s[-1] + x)
    x = s[5]
    need(a != d)
    return Twin(
        x,
        near(x - 2, x + 2, x + 3, x + 5, x - 4, s[4] + step[3] + 1, x + 1, x - 1),
        terms=[*s[:5], None, s[6]],
        sol=[
            '이웃한 두 수의 차이를 구하면 [[step[0]]], [[step[1]]], [[step[2]]], [[step[3]]], …이고, 이 차이는 다시 [[e]], [[e + 1]], [[e + 2]], …씩 커진다.',
            tab([[{'t': '차이', 'h': True}, *(f'[[step[{i}]]]' for i in range(6))], [{'t': '차이의 차이', 'h': True}, '', *(f'[[e + {i}]]' for i in range(5))]]),
            '따라서 빈칸은 [[s[4]]] + [[step[4]]] = **[[x]]**이다. 다음 수는 [[x]] + [[step[5]]] = [[s[6]]]으로 주어진 수와 같다.',
        ],
        tip='차이를 한 번 구해도 규칙이 보이지 않으면 한 번 더 구한다. 빈칸 뒤의 수가 주어졌으면 [[s[6]]] − [[s[4]]] = [[s[6] - s[4]]]이 두 차이의 합([[step[4]]] + [[step[5]]])인지 확인한다.',
    )


@twin('sample-skct-seq3-01')
def _(r):
    k = r(1, 1, 9)
    a, b = r.some([2, 3, 4, 7], range(2, 10)), r.some([9, 5, 6, 8], range(3, 13))
    c = [x * y + k for x, y in zip(a, b)]
    need(all(x != y for x, y in zip(a, b)))
    return Twin(
        c[3],
        near(c[3] - k, c[3] + k, a[3] * b[3] - k, c[3] + 3, c[3] + 5, c[3] - 3, c[3] + 8, c[3] - 5, sum((a[3], b[3], k)), c[3] + 1, c[3] - 1),
        terms=[n for row in zip(a[:3], b[:3], c[:3]) for n in row] + [a[3], b[3], None],
        sol=[
            '각 줄에서 첫째 수와 둘째 수를 곱한 뒤 [[k]]을 더하면 셋째 수가 된다.',
            ul(*(f'[[a[{i}]]] × [[b[{i}]]] + [[k]] = [[c[{i}]]]' for i in range(3))),
            '따라서 빈칸은 [[a[3]]] × [[b[3]]] + [[k]] = **[[c[3]]]**이다.',
        ],
    )
