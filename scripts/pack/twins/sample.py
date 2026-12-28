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
        quick=quick(
            ['가중평균법', '증감률 환산법'],
            lever(('소프트웨어', -down), ('하드웨어', up), ('전체', t), mark='%', signed=True),
            '작년 소프트웨어 직군은 [[total]] × [[F(up - t, up + down)]] = [[y]]명이에요.',
            '[[down]]% 줄면 [[1 - pct(down)]]배 → [[y]] × [[1 - pct(down)]] = **[[now]]명**',
            tip='전체 증가율에 가까운 쪽이 더 큰 집단이에요. 묻는 것이 작년인지 올해인지 끝에서 한 번 더 봐요.',
        ),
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
        quick=quick(
            '여사건',
            '반대는 3명이 모두 한 팀인 경우예요 → 개발팀만 [[one]]가지, 기획팀만 [[two]]가지',
            '전체는 $_{[[n]]}C_{3}$ = [[all_]]가지 → 1 − [[frac(one + two, all_)]] = **[[x]]**',
            tip='"모두 한 명 이상", "적어도 하나"가 보이면 반대 경우가 더 간단한지부터 봐요.',
            keep='3명이 C_{<3>}',
        ),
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
        quick=quick(
            ['끝자리 계산', '과부족 계산'],
            '모든 줄에 10개씩 채우려면 [[10 - last]] + 10 + 10 = [[30 - last]]개가 모자라요.',
            '남는 [[over]]개와 더하면 [[over + 30 - last]]개 차이, 한 줄에 10 − [[few]] = [[10 - few]]개 차이 → ' + ('[[over + 30 - last]] ÷ [[10 - few]] = [[x]]줄' if few < 9 else '[[x]]줄'),
            '[[x]] × [[few]] + [[over]] = **[[n]]개**',
            sift=(lambda v: v % 10 == last, '10개씩 놓고 [[last]]개가 남으니 끝자리는 [[last]]이에요.'),
            tip='10개씩 놓는다는 조건은 답의 끝자리를 바로 알려 줘요. 계산하기 전에 보기부터 지워요.',
        ),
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
        quick=quick(
            '역산',
            '셋째 날 전에 남은 쪽수 → [[third]] + [[left - third]] = [[left]]쪽',
            '둘째 날 [[q]]를 읽고 [[1 - q]]이 남았으니 그 전에는 [[left]] × [[1 / (1 - q)]] = [[left / (1 - q)]]쪽',
            '첫째 날 [[p]]을 읽고 [[1 - p]]이 남았으니 전체는 [[left / (1 - q)]] × [[1 / (1 - p)]] = **[[n]]쪽**',
            tip='읽은 비율이 아니라 남은 비율로 거꾸로 가요.',
        ),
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
        quick=quick(
            ['상대속력', '합차법'],
            '반대 방향이면 속력의 합 → [[lap * 1000]] ÷ [[meet]] = [[s]]',
            '같은 방향이면 속력의 차 → [[lap * 1000]] ÷ [[pass_]] = [[d]]',
            '빠른 쪽은 ([[s]] + [[d]]) ÷ 2 = **분속 [[fast]]m**',
            tip='합과 차를 알면 빠른 쪽은 더해서 반, 느린 쪽은 빼서 반이에요.',
        ),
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
        quick=quick(
            '가중평균법',
            lever(('연한 물', low), ('진한 물', high), ('섞은 뒤', mix), mark='%'),
            '연한 물 [[a]]g이 [[v]]칸이니 진한 물 [[u]]칸은 [[a]] ÷ [[v]] × [[u]] = **[[x]]g**',
            tip='섞은 농도에 가까운 쪽을 더 많이 넣은 거예요. 답을 고르기 전에 크기만 견줘도 실수를 막을 수 있어요.',
        ),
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
        quick=quick(
            ['여사건', '순서대로 곱하기'],
            '곱이 홀수인 반대 경우는 두 장이 모두 홀수예요. 홀수는 [[odd]]장',
            '차례로 뽑는다고 보면 [[frac(odd, n)]] × [[frac(odd - 1, n - 1)]] = [[1 - x]]',
            '1 − [[1 - x]] = **[[x]]**',
            tip='한꺼번에 뽑아도 한 장씩 차례로 뽑는 것과 확률이 같아요. 조합 대신 분수를 곱해 약분하면 빨라요.',
        ),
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
        quick=quick(
            '최소공배수법',
            '전체 일을 [[a]]와 [[b]]의 최소공배수 [[w]]로 놓으면 하루에 현수는 [[p]], 민아는 [[q]]를 해요.',
            '민아가 [[t]]일 동안 한 일은 [[q]] × [[t]] = [[q * t]], 나머지 [[w - q * t]]은 모두 현수가 했어요.',
            '현수가 일한 날 → [[w - q * t]] ÷ [[p]] = **[[days]]일**',
            tip='처음부터 끝까지 일한 사람을 찾으면 그 사람의 날수가 바로 답이에요.',
        ),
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
        quick=quick(
            ['100 가정법', '비례식'],
            '원가를 100으로 놓으면 정가는 [[100 + up]], 판매 가격은 [[100 + up]] × [[dec(q)]] = [[dec(100 * p * q)]]이에요.',
            '이익 [[dec(100 * p * q - 100)]]이 [[gain]]원이니 1은 [[gain]] ÷ [[dec(100 * p * q - 100)]] = [[F(cost, 100)]]원',
            '원가 100은 **[[cost]]원**이에요.',
            tip='할인은 정가의 [[off]]%예요. [[up]]%에서 [[off]]%를 빼면 틀려요.',
        ),
    )


@twin('sample-gsat-data-01', 'sample-gsat-data-02', keep='years')
def _(r):
    odd = r.odd(4, 1, 2, 3, 5)
    names = '가나다라마'
    p = [r(n, [8, 10, 12, 14, 15, 16, 18, 20, 22, 25, 28, 30]) for n in (15, 25, 10, 15, 20)]
    goal = r(20, [15, 20, 25, 30])
    low = r.some([2, 3], range(5))  # the two centers below the goal in 2024
    old = [r(n, max(400, n - 400), n + 500, 100) for n in (1200, 800, 1500, 600, 900)]
    slow = r(25, [10, 15, 20, 25, 30, 40])
    fast = slow + r(0, [0, 5, 10] if odd == 4 else [5, 10, 20])
    rate = {1: slow, 3: fast} if odd == 4 else {1: fast, 3: slow}  # 나 grows by more boxes, but not by a higher rate
    new = [o * (1 + pct(rate[i])) if i in rate else r(b, o * 3 // 4, o * 3 // 2, 10) for i, (b, o) in enumerate(zip([1250, 1000, 1440, 750, 960], old))]
    need(odd != 4 or new[1] - old[1] > new[3] - old[3], new[1] - old[1] != new[3] - old[3])
    p2 = []
    for i, b in enumerate([20, 22, 15, 12, 25]):  # shares that make whole boxes
        fits = [n for n in range(8, 38) if new[i] * n % 100 == 0 and abs(n - p[i]) >= 2 and (goal - 9 < n < goal - 1 if i in low else n == goal or goal + 1 < n < goal + 7)]
        need(fits)
        p2.append(r(b, fits))
    green, green2 = [a * pct(b) for a, b in zip(old, p)], [a * pct(b) for a, b in zip(new, p2)]
    fell = [i for i in range(5) if not larger(new[i], old[i], 2)]
    up = [i for i in range(5) if p2[i] > p[i]]
    G, G2 = sum(green), sum(green2)
    grown = F(100 * (G2 - G), G)
    limits = [n for n in range(10, 65, 5) if whole(G * pct(n)) and 1 <= abs(grown - n) <= 8 and (grown < n) == (odd == 5)]
    need(1 <= len(fell) <= 3, 2 <= len(up) <= 4, limits)
    limit = r(25, limits)
    n = r.claim(len(fell), 1, 2, 3, true=odd != 1)
    best = r.claim(top(p, 5), *ranks(p)[1:3], true=odd != 2)
    m = r.claim(len(up), len(up) - 1, len(up) + 1, true=odd != 3)
    need(1 <= m <= 4)
    count = ['', '한', '두', '세', '네']
    said = lambda of: ', '.join(names[i] for i in of)
    quarter = lambda i: r'$\frac{%d}{%d}$' % (F(new[i] - old[i], old[i]).numerator, F(new[i] - old[i], old[i]).denominator)
    table = [[old[i], green[i], new[i], green2[i]] for i in range(5)] + [[sum(old), G, sum(new), G2]]

    more = [new[i] * pct(goal) - green2[i] for i in sorted(low)]
    a, b = sorted(low)
    x, trap = sum(more), sum(new) * pct(goal) - G2
    above_ = [i for i in range(5) if p2[i] > goal]
    need(whole(*more, trap), min(more) >= 10, trap >= 10, above_, len({*more, x, trap}) == 4)
    check(sum(max(0, -(-new[i] * goal // 100) - green2[i]) for i in range(5)) == x)
    return Twin(
        tables=[table],
        says=[
            say('2024년 출고량이 전년보다 줄어든 센터는 [[count[n]]] 곳이다.', n == len(fell),
                quick='2024년이 더 작은 줄만 찾아요 → [[said(fell)]]', cost=1, why='출고량이 전년보다 적은 곳은 [[", ".join(f"{old[i]:,}상자에서 {int(new[i]):,}상자로 줄어든 {names[i]} 센터" for i in fell)]][["뿐이" if len(fell) == 1 else f"의 {count[len(fell)]} 곳이"]]므로 {옳은|옳지 않은} 설명이다.'),
            say('2023년 친환경 포장 비율이 가장 높은 센터는 [[names[best]]] 센터이다.', best == top(p, 5), '2023년 친환경 포장 비율은 [[names[top(p)]]] 센터가 [[max(p)]]%로 가장 높으므로 {옳은|옳지 않은} 설명이다.',
                quick='친환경 포장이 출고량의 몇 분의 몇인지 봐요 → [[names[top(p)]]]가 [[frac(green[top(p)], old[top(p)])]] = [[max(p)]]%로 가장 높아요.'),
            say('2024년 친환경 포장 비율이 전년보다 높아진 센터는 [[count[m]]] 곳이다.', m == len(up), '2024년 친환경 포장 비율이 전년보다 높아진 곳은 [[said(up)]]의 [[count[len(up)]]] 곳이므로 {옳은|옳지 않은} 설명이다.',
                quick='친환경 물량이 출고량보다 더 큰 비율로 늘어난 곳만 세요 → [[said(up)]]', cost=3),
            say('2024년 출고량의 전년 대비 증가율은 나 센터가 라 센터보다 높다.', rate[1] > rate[3],
                '나 센터의 출고량 증가율은 ([[new[1]]] − [[old[1]]]) ÷ [[old[1]]] × 100 = [[rate[1]]]%이고, 라 센터는 ([[new[3]]] − [[old[3]]]) ÷ [[old[3]]] × 100 = [[rate[3]]]%이다. '
                + ('두 센터의 증가율이 같으므로' if rate[1] == rate[3] else '[["나" if rate[1] > rate[3] else "라"]] 센터가 더 높으므로') + ' {옳은|옳지 않은} 설명이다.',
                quick='늘어난 양 ÷ 처음 값 → 나 [[frac(new[1] - old[1], old[1])]] = [[rate[1]]]%, 라 [[frac(new[3] - old[3], old[3])]] = [[rate[3]]]%'),
            say('2024년 친환경 포장 물량의 합계는 전년보다 [[limit]]% 이상 늘었다.', above(grown, limit, 3),
                '[[G]]상자의 [[limit]]%는 [[G * pct(limit)]]상자이므로 [[G * (1 + pct(limit))]]상자 이상이면 [[limit]]% 이상 늘어난 것이다. 2024년 합계는 [[G2]]상자이므로 {옳은|옳지 않은} 설명이다.',
                quick='[[G]]의 [[limit]]%는 [[G * pct(limit)]] → 기준 [[G * (1 + pct(limit))]], 2024년은 [[G2]]'),
        ],
        quick=quick(
            ['소거법', '기준값 비교법', '분수 비교법'],
            tip='증가율을 묻는 설명은 늘어난 양이 처음 값의 몇 분의 몇인지만 봐요. 양이 많이 늘었다고 증가율이 높은 것은 아니에요.',
        ),
        sol=[ODD, '**오답 체크**', REST, '센터별 친환경 포장 비율은 다음과 같다.', tab([['2023년', *(f'[[p[{i}]]]%' for i in range(5))], ['2024년', *(f'[[p2[{i}]]]%' for i in range(5))]], head=['센터', *names])],
        tip='증가율은 늘어난 양이 아니라, 늘어난 양을 처음 값으로 나눈 값으로 견준다. 늘어난 [[new[1] - old[1]]]은 [[old[1]]]의 [[quarter(1)]], [[new[3] - old[3]]]은 [[old[3]]]의 [[quarter(3)]]이다.',
    ), Twin(
        x,
        near(trap, more[0], more[1], x + 12, x + 30, x - 12, G2 * pct(goal) - x, must=2, lo=1),
        {'20% 이상': goal},
        tables=[table],
        sol=[
            '2024년 친환경 포장 비율이 [[goal]]%보다 낮은 센터는 [[names[a]]] 센터([[p2[a]]]%)와 [[names[b]]] 센터([[p2[b]]]%)이다. 두 곳만 친환경 포장 물량을 늘리면 된다.',
            ul(*(f'[[names[{i}]]] 센터: [[new[{i}]]] × [[pct(goal)]] = [[new[{i}] * pct(goal)]]상자가 필요하므로 [[new[{i}] * pct(goal)]] − [[green2[{i}]]] = [[new[{i}] * pct(goal) - green2[{i}]]]상자를 늘린다.' for i in (a, b))),
            '따라서 최소 [[more[0]]] + [[more[1]]] = **[[x]]상자** 늘어야 한다.',
            '**오답 체크**',
            traps((trap, '합계로만 계산하면 [[sum(new)]] × [[pct(goal)]] − [[G2]] = [[trap]]상자가 나온다. 그러나 이미 [[goal]]%를 넘은 [[said(above_)]] 센터의 남는 물량으로 다른 센터의 모자란 물량을 채울 수는 없다.'),
                  (more[0], '[[more[0]]]상자는 [[names[a]]] 센터에서만 늘려야 하는 양이다.')),
        ],
        quick=quick(
            '기준값 비교법',
            '2024년에 [[goal]]%가 안 되는 센터만 봐요 → [[names[a]]], [[names[b]]]',
            '[[names[a]]]는 [[new[a]]]의 [[goal]]%인 [[new[a] * pct(goal)]]까지 [[more[0]]]상자가 모자라요.',
            '[[names[b]]]는 [[new[b]]]의 [[goal]]%인 [[new[b] * pct(goal)]]까지 [[more[1]]]상자 → [[more[0]]] + [[more[1]]] = **[[x]]상자**',
            tip='"모든 센터에서 각각"이라는 말이 있으면 합계로 계산하지 말고 모자란 곳만 채워요.',
        ),
    )


@twin('sample-gsat-data-03')
def _(r):
    a = r(3, 2, 9)
    xs = r([2, 4, 5, 10], [[2, 4, 5, 10], [2, 3, 4, 6], [2, 3, 6, 12], [3, 4, 6, 12], [2, 5, 10, 20], [3, 5, 6, 15], [2, 4, 8, 16]])
    b = r(60, 24, 240, 4)
    cost = lambda x, a, b: a * x + F(b, x)
    y = [cost(x, a, b) for x in xs]
    u, v = xs[:2]
    need(whole(*y), b > 3 * a, min(y) >= 10)
    one = [(k, (y[0] - k * u) * u) for k in range(1, 13) if k != a]  # fit the first row only
    two = [(k, (y[1] - k * v) * v) for k in range(1, 13) if k != a]  # fit the second row only
    ok = lambda k, m, x: m >= 10 and whole(cost(x, k, m)) and m != b
    one, two = [t for t in one if ok(*t, v)], [t for t in two if ok(*t, u)]
    one, two = (sorted(sorted(t, key=lambda k: abs(k[0] - a))[:2]) for t in (one, two))
    if r.base:
        one, two = [(2, 64), (6, 48)], [(4, 44), (5, 28)]
    need(len(one) == len(two) == 2, len({k for k, _ in one + two}) == 4)
    check([(k, m) for k in range(1, 60) for m in range(1, 900) if all(cost(x, k, m) == z for x, z in zip(xs, y))] == [(a, b)])
    first, second = (lambda t: cost(u, *t) == y[0]), (lambda t: cost(v, *t) == y[1])
    return Twin(
        (a, b),
        near(*one, *two, must=4),
        tables=[[[x, z] for x, z in zip(xs, y)]],
        let={'a': a, 'b': b},
        sol=[
            '표에서 계산하기 쉬운 두 값을 골라 식에 넣는다.',
            ul(*(f'로봇이 [[xs[{i}]]]대일 때: $[[xs[{i}]]]a+\\frac{{b}}{{[[xs[{i}]]]}}=[[y[{i}]]]$ → $[[xs[{i}]**2]]a+b=[[xs[{i}] * y[{i}]]]$' for i in (0, 1))),
            '두 식을 빼면 $[[v * v - u * u]]a=[[v * y[1] - u * y[0]]]$이므로 $a=[[a]]$이고, $b=[[u * y[0]]]-[[u * u * a]]=[[b]]$이다.',
            '나머지 값도 맞는지 확인하면 [[xs[2]]]대일 때 [[a * xs[2]]] + [[F(b, xs[2])]] = [[y[2]]], [[xs[3]]]대일 때 [[a * xs[3]]] + [[F(b, xs[3])]] = [[y[3]]]으로 표와 같다.',
            '**오답 체크**',
            {'k': 'list', 'items': [
                {'m': '[[places(lambda t: first(t) and not second(t))]]', 't': '[[u]]대일 때는 [[y[0]]]이 나오지만 [[v]]대일 때 각각 [[cost(v, *one[0])]], [[cost(v, *one[1])]]이 되어 표와 다르다.'},
                {'m': '[[places(lambda t: second(t) and not first(t))]]', 't': '[[v]]대일 때는 [[y[1]]]이 나오지만 [[u]]대일 때 각각 [[cost(u, *two[0])]], [[cost(u, *two[1])]]가 되어 표와 다르다.'},
            ]},
        ],
        tip='식을 풀지 말고 선택지를 넣어 보아도 된다. [[u]]대일 때 [[y[0]]]이 되는 것은 [[places(first)]]이고, 그중 [[v]]대일 때 [[y[1]]]이 되는 것은 [[right]]뿐이다.',
        quick=quick(
            '보기 대입법',
            '[[u]]대일 때 운영비가 [[y[0]]]이 되는 보기만 남겨요 → [[places(first)]]',
            '그중 [[v]]대일 때도 [[y[1]]]이 되는 것은 [[a]] × [[v]] + [[b]] ÷ [[v]] = [[y[1]]] → **[[right]]**',
            tip='상수 두 개를 묻는 문제는 식을 푸는 것보다 보기를 넣어 보는 쪽이 빨라요. 수가 작은 줄부터 넣어요.',
        ),
    )


@twin('sample-skct-dread-01', keep='2024년')
def _(r):
    """which of the four are right changes from version to version"""
    fit = r.odd('ㄴㄷ', 'ㄱㄴ', 'ㄱㄷ', 'ㄱㄹ', 'ㄴㄹ', 'ㄷㄹ')
    names = ['가람', '나루', '다온', '라온', '마루']
    it = [n + ('가' if n in ('나루', '마루') else '이') for n in names]
    docks = [r(n, max(40, n - 40), n + 40, 10) for n in (120, 80, 150, 60, 90)]
    bikes = [r(b, n * 12 // 100 * 100, n * 18, 100) for b, n in zip((1800, 1000, 2400, 900, 1500), docks)]
    rides = [n * r(t, [3, F('3.6'), 4, F('4.5'), 5, F('5.2'), 6, F('6.5')]) for n, t in zip(bikes, (5, 6, 4, 4, F('5.2')))]
    few = r(3, [3, 4])
    people = [r(n, sorted({b // few, b // (few + 1), b * 20 // (few * 20 + 10), b * 21 // (few * 200) * 10, b * 23 // (few * 200) * 10})) for n, b in zip((600, 250, 800, 300, 520), bikes)]
    per, use, have = ([F(a, b) for a, b in zip(x, y)] for x, y in ((bikes, docks), (rides, bikes), (bikes, people)))
    less = [i for i in range(5) if have[i] < few]
    need(all(n % 10 == 0 for n in people), len(set(people)) == 5, 1 <= len(less) <= 3, all(x == few or abs(x - few) * 100 >= few * 3 for x in have))
    A, B, total = top(per, 2), top(use, 5), sum(rides)
    big, busy = r.claim(A, *ranks(per)[1:3], book=1, true='ㄱ' in fit), r.claim(B, *ranks(use)[1:3], true='ㄴ' in fit)
    n = r.claim(len(less), len(less) + 1, len(less) - 1, true='ㄷ' in fit)
    share = F(rides[2] * 100, total)
    limits = [x for x in range(10, 50, 5) if whole(total * pct(x)) and 1 < abs(share - x) < 9 and (share >= x) == ('ㄹ' in fit)]
    need(1 <= n <= 4, limits)
    limit = r(30, limits)
    count = ['', '한', '두', '세', '네']
    each = lambda v, unit: ', '.join(f"{name} {'' if whole(x * 10) else '약 '}{plain(x) if whole(x) else dec(rounded(x, 1), 1)}{unit}" for name, x in zip(names, v))
    d = less[0]
    return Twin(
        tables=[[list(row) for row in zip(docks, bikes, rides, people)]],
        says=[
            say('대여소 한 곳당 자전거 수가 가장 많은 도시는 [[names[big]]]이다.', big == A,
                '{(○)|(×)} 대여소 한 곳당 자전거는 [[it[big]]] [[bikes[big]]] ÷ [[docks[big]]] [[about(per[big], 1)]]대' + ('로 가장 많다.' if big == A else '이고, [[it[A]]] [[bikes[A]]] ÷ [[docks[A]]] [[about(per[A], 1)]]대로 더 많다.'),
                quick='자전거 ÷ 대여소 → [[names[A]]] [[about(per[A], 1).lstrip("=≒ ")]]대가 가장 많아요.'),
            say('자전거 한 대당 하루 평균 대여 건수가 가장 많은 도시는 [[names[busy]]]이다.', busy == B, '{(○)|(×)} 자전거 한 대당 하루 대여 건수는 [[each(use, "건")]]으로 [[it[B]]] 가장 많다.',
                quick='대여 ÷ 자전거 → [[names[B]]] [[about(use[B], 1).lstrip("=≒ ")]]건이 가장 많아요.'),
            say('인구 천 명당 자전거 수가 [[few]]대보다 적은 도시는 [[count[n]]] 곳이다.', n == len(less),
                '{(○)|(×)} 인구 천 명당 자전거는 [[each(have, "대")]]이다. [[few]]대보다 적은 도시는 [[", ".join(names[i] for i in less)]]' + ('' if len(less) == 1 else '의') + ' [[count[len(less)]]] 곳이다.',
                quick='나누지 말고 인구 × [[few]]이 자전거 수보다 큰 곳을 세요 → [[", ".join(names[i] for i in less)]]', cost=3),
            say('다섯 도시의 하루 평균 대여 건수 합계에서 다온이 차지하는 비중은 [[limit]]% 이상이다.', above(share, limit, 3),
                '{(○)|(×)} 다섯 도시의 하루 평균 대여 건수는 모두 [[total]]건이고 그 [[limit]]%는 [[total * pct(limit)]]건이다. 다온은 [[rides[2]]]건이므로 [[limit]]%{ 이상이다|보다 적다}.',
                quick='합계 [[total]]의 [[limit]]%는 [[total * pct(limit)]], 다온은 [[rides[2]]]'),
        ],
        quick=quick(
            ['소거법', '기준값 비교법'],
            tip='"~당"은 뒤의 것이 분자예요. 대여소 한 곳당 자전거 수는 자전거 ÷ 대여소로 구해요.',
        ),
        tip='[[mark(3).rstrip(".")]]은 나누지 않고 인구 × [[few]][["과" if few == 3 else "와"]] 자전거 수를 견준다. [[names[d]]][["는" if d in (1, 4) else "은"]] [[people[d]]] × [[few]] = [[people[d] * few]]으로 [[bikes[d]]]보다 크므로 [[few]]대보다 적다는 것을 바로 알 수 있다.',
    )


@twin('sample-skct-dcalc-01', keep='2023년 2024년 1인당')
def _(r):
    x = r(25, [5, 8, 10, 12, 15, 16, 20, 24, 25, 28, 30, 32, 35, 40])
    n = [r(k, max(10, k - 15), k + 15, 5) for k in (20, 50, 40, 25)]
    n2 = [r(b, max(10, k - 15), k + 15, 5) for b, k in zip((25, 60, 40, 20), n)]
    c = [r(k, k - 16, k + 20, 2) for k in (60, 84, 40, 40)]
    c2 = [r(b, k, k + 14, 2) for b, k in zip((64, 90, 50), c)]
    T = sum(a * b for a, b in zip(n, c))
    T2 = T * (1 + pct(x))
    last = F(T2 - sum(a * b for a, b in zip(n2, c2)), n2[3])
    need(whole(last), c[3] - 4 <= last <= c[3] + 20, n != n2, T % 100 == 0)
    c2.append(last)
    wrong = F(100 * (T2 - T), T2)  # from the total of 2024
    flat = F(100 * (sum(c2) - sum(c)), sum(c))
    check(T + T * pct(x) == sum(b for a, b in zip(n2, c2) for _ in range(a)))
    teams = ['기획팀', '개발팀', '영업팀', '지원팀']
    more = sorted((d for d in (a * b - k * m for a, b, k, m in zip(n2, c2, n, c)) if d), key=lambda d: d < 0)  # what grew comes first
    return Twin(
        x,
        near(*([wrong] if whole(wrong) else []), x - 3, x + 3, x - 5, x + 5, x - 10, x + 7, *([flat] if whole(flat) else []), must=int(whole(wrong)), lo=1),
        tables=[[[a, b, a2, b2] for a, b, a2, b2 in zip(n, c, n2, c2)]],
        sol=[
            '팀별 교육비는 직원 수 × 1인당 교육비로 구한다.',
            tab([*([teams[i], f'[[n[{i}]]] × [[c[{i}]]] = [[n[{i}] * c[{i}]]]', f'[[n2[{i}]]] × [[c2[{i}]]] = [[n2[{i}] * c2[{i}]]]'] for i in range(4)), [{'t': '합계', 'h': True}, '[[T]]', '[[T2]]']], head=['팀', '2023년(만 원)', '2024년(만 원)']),
            '따라서 교육비 총액의 증가율은 ([[T2]] − [[T]]) ÷ [[T]] × 100 = **[[x]]%**이다.',
            *(['**오답 체크**', traps((wrong, '늘어난 [[T2 - T]]만 원을 2024년 총액 [[T2]]만 원으로 나눈 값이다. 증가율은 이전 해의 값으로 나누어야 한다.'))] if whole(wrong) else []),
        ],
        quick=quick(
            ['변화량법', '분수 환산법'],
            '2023년 총액 → ' + ' + '.join(f'[[n[{i}] * c[{i}]]]' for i in range(4)) + ' = [[T]]만 원',
            '팀별로 달라진 양만 더해요 → ' + ''.join((' − ' if d < 0 else ' + ' if i else '') + f'[[abs(more[{i}])]]' for i, d in enumerate(more)) + (' = [[T2 - T]]만 원' if len(more) > 1 else '만 원'),
            '[[T2 - T]] ÷ [[T]] = [[frac(pct(x))]] → **[[x]]%**',
            tip='증가율에는 올해 총액이 필요 없어요. 늘어난 양을 작년 총액으로 나누면 끝이에요.',
        ),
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
        quick=quick(
            '연산 반복 찾기',
            f'앞의 두 수에서 몇 배인지 봐요 → {g(s[1])} ÷ ${g(a)}$ = ${g(q)}$배',
            f'셋째 수도 ${g(s[1])}$ × ${g(q)}$ = ${g(s[2])}$으로 맞아요. 계속 같은 수를 곱해요.',
            f'${g(s[3])}$ × ${g(q)}$ = **${g(x)}$**',
            tip='분수 수열에서 차이가 지저분하면 바로 나눗셈으로 몇 배인지 봐요.',
        ),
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
        quick=quick(
            '계차 보기',
            '차이 → [[step[0]]], [[step[1]]], [[step[2]]], [[step[3]]]',
            '차이의 차이 → [[e]], [[e + 1]], [[e + 2]]이니 다음은 [[e + 3]], 다음 차이는 [[step[3]]] + [[e + 3]] = [[step[4]]]',
            '[[s[4]]] + [[step[4]]] = **[[x]]**',
            tip='차이가 1, 3, 6, 10처럼 조금씩 더 커지면 차이를 한 번 더 내려 적어요.',
            keep='1, 3, 6, 10처럼',
        ),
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
        quick=quick(
            '묶어 보기',
            '셋째 수가 크니 곱셈부터 → 첫 줄 [[a[0]]] × [[b[0]]] = [[a[0] * b[0]]], 셋째 수는 [[k]]만큼 더 커요.',
            '둘째 줄도 [[a[1]]] × [[b[1]]] + [[k]] = [[c[1]]]로 맞아요.',
            '[[a[3]]] × [[b[3]]] + [[k]] = **[[c[3]]]**',
            tip='규칙은 첫 줄에서 찾고 둘째 줄에서 바로 확인해요. 두 줄이 맞으면 답을 구해요.',
        ),
    )
