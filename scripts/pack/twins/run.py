#!/usr/bin/env python3
"""Twins of questions (the same question with other numbers): docs/TWINS.md

  run.py text  <id>…                 the question of the book as Python text, to write its twin from
  run.py pictures <folder> <id>…     writes the pictures of these questions into a folder, to look at them
  run.py check [--kept] [--hide] [<module.py>|<id>]…   makes all versions and reports mistakes (no name: everything);
                                     --kept also lists the numbers that stay as they are, --hide keeps the answers secret
  run.py show  <id> [k]…             versions as text, with answer and solution (0 = the book)
  run.py blind <k> <id>…             version k without answer and solution, to be solved by somebody else
  run.py key   <k> <id>…             the right answers of version k
  run.py quick <id> [k]…             only the quick solutions, below question and answer (0 = the book)
  run.py json  [--hide] [<module.py>|<id>]…   all versions as JSON, for programs that solve them (--hide: without answers
                                     and solutions)
  run.py json --quick …              {"versions": …, "quick": …} for scripts/pack/twins.mjs: with the quick solutions, also those
                                     with the numbers of the book
  run.py check --quick …             also names the questions that have no quick solution yet
"""
import importlib.util
import json
import multiprocessing
import os
import pathlib
import re
import struct
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
DATA = pathlib.Path(os.environ.get('PACK_DATA') or ROOT / 'pack-data')
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
import kit  # noqa: E402


def packs():
    out = {}
    for f in sorted((DATA / 'packs').glob('*.jhpack')):
        b = f.read_bytes()
        n = struct.unpack('<I', b[6:10])[0]
        p = json.loads(b[10 : 10 + n])
        p['file'], p['start'] = f, 10 + n
        out[p['id']] = p
    sample = json.loads((ROOT / 'src/content/sample.json').read_text())  # the questions written for the app itself
    return {**out, sample['id']: sample}


def pictures(folder, ids):
    folder = pathlib.Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    for i in ids:
        q, shared = QUESTIONS[i]
        p = PACKS[i.split('-')[0]]
        for a in re.findall(r'"(?:id|img)": "([^"]+)"', kit.dumps([shared, {k: v for k, v in q.items() if k != 'id'}])):
            if a in p['assets']:
                info = p['assets'][a]
                name = folder / f"{a.replace('/', '_')}.{info['m'].split('/')[1].split('+')[0]}"
                with p['file'].open('rb') as f:
                    f.seek(p['start'] + info['o'])
                    name.write_bytes(f.read(info['l']))
                print(name)


PACKS = packs()
QUESTIONS = {q['id']: (q, p['groups'].get(q.get('group'))) for p in PACKS.values() for q in p['questions']}


def load(files=None):
    for f in files or sorted((DATA / 'twins').glob('*/*.py')):
        f = pathlib.Path(f).resolve()
        spec = importlib.util.spec_from_file_location(f'twins_{f.parent.name}_{f.stem}'.replace('-', '_'), f)
        before = set(kit.REGISTRY)
        spec.loader.exec_module(importlib.util.module_from_spec(spec))
        for i in set(kit.REGISTRY) - before:
            kit.REGISTRY[i]['file'] = f


# ---------------------------------------------------------------- output
def cell(c):
    return c if isinstance(c, str) else c['t']


def lines(blocks, ind=''):
    for b in blocks or []:
        k = b['k']
        if k == 'p':
            yield ind + b['t']
        elif k == 'box':
            yield f"{ind}[{b.get('title') or 'box'}]"
            yield from lines(b['b'], ind + '  ')
        elif k == 'list':
            for i in b['items']:
                yield f"{ind}{i.get('m', '•')} {i['t']}"
        elif k == 'grid':
            for r in b['rows']:
                yield ind + '  '.join(r)
        elif k == 'chart':
            yield f"{ind}[chart, {b['kind']}: {b.get('title', '')} {b.get('unit', '')}]"
            yield ind + '  ' + ' | '.join(['', *b['x']])
            for s_ in b['series']:
                yield ind + '  ' + ' | '.join([s_['name'], *s_['v']]) + (' (line)' if s_.get('line') else '')
            if b.get('note'):
                yield f"{ind}  {b['note']}"
        else:
            t = b if k == 'table' else b.get('data') or {}
            yield f"{ind}[{k}: {b.get('title', '')} {t.get('unit', '')}] {b.get('alt', '')}"
            for r in [*(t.get('head') or []), *(t.get('rows') or [])]:
                yield ind + '  ' + ' | '.join(map(cell, r))
            if t.get('note'):
                yield f"{ind}  {t['note']}"


def show(q, shared=None, answers=True):
    out = []
    if shared:
        out += [*lines(shared, '  '), '']
    out += [q['stem']]
    if q.get('fix'):
        out += [f"(fix) {q['fix']}"]
    out += [*lines(q.get('body'), '  ')]
    texts = [c if isinstance(c, str) else c.get('t') or f"[picture] {c['alt']}" for c in q['choices']]
    charts = q.get('graphs') or any('img' in c for c in q['choices'])  # a line for each: they are to be compared
    out += [('\n' if charts else '  ').join(f'{"①②③④⑤"[i]} {t}' for i, t in enumerate(texts))]
    if answers:
        out += [f"answer {'①②③④⑤'[q['answer'] - 1]}", *lines(q['sol'], '    ')]
        if q.get('tip'):
            out += ['  tip', *lines(q['tip'], '    ')]
        if q.get('note'):
            out += [f"  note: {q['note']}"]
        if q.get('quick'):
            out += quick_lines(q['quick'])
    return '\n'.join(out)


def quick_lines(x):
    out = [f"  ⚡ {' · '.join(x['ways'])}"]
    if x.get('sift'):
        out += [f"    보기 먼저: {x['sift']}"]
    n = 0
    for b in x['steps']:
        if isinstance(b, str):
            n += 1
            out += [f'    {n}. {b}']
        elif b['k'] == 'lever':
            (a, c), m = b['ends'], b['mid']
            out += [f"       {a['n']} {a['v']} ──{b['gaps'][0]}── {m['n']} {m['v']} ──{b['gaps'][1]}── {c['n']} {c['v']}   → {a['n']} : {c['n']} = {' : '.join(b['parts'])}"]
        else:
            out += [*lines([b], '       ')]
    for t in x.get('tests', []):
        out += [f"    {t['m']} {'○' if t['ok'] else '×'} {t['t']}{' ← 정답' if t.get('hit') else ''}{'  (' + t['gone'] + ' 탈락)' if t.get('gone') else ''}{'  ■ 여기서 끝' if t.get('end') else ''}"]
    if x.get('tip'):
        out += [f"    TIP {x['tip']}"]
    return out


def s(t):
    t = t.replace(kit.GAP, '  ')
    if '\n' in t or "'" in t and '"' in t:
        return repr(t)
    return f"r'{t}'" if "'" not in t else f'r"{t}"'


def literal(v, ind=2):
    """blocks as the Python text of a template"""
    pad = ' ' * ind
    if isinstance(v, str):
        return s(v)
    items = []
    for b in v:
        if b['k'] == 'p' and set(b) == {'k', 't'}:
            items.append(s(b['t']))
        elif b['k'] == 'list':
            items.append('ul(' + ', '.join(f"({i['m']!r}, {s(i['t'])})" if 'm' in i else s(i['t']) for i in b['items']) + ')')
        elif b['k'] == 'box':
            inner = literal(b['b'], ind + 2).strip()[1:-1].strip().rstrip(',')
            items.append(f"box({b.get('title', '')!r}, {inner})")
        else:
            items.append(json.dumps(b, ensure_ascii=False).replace(kit.GAP, '  '))
    return '[\n' + ''.join(f'{pad}  {i},\n' for i in items) + pad + ']'


def text(qid):
    q, shared = QUESTIONS[qid]
    print(f"# {'=' * 20} {qid}  {q['type']} {q.get('sub', '')}  {q['src']['section']} {q['src']['no']}")
    if shared:
        print('shared =', literal(shared, 0))
    print('stem =', literal(q['stem']))
    if q.get('body'):
        print('body =', literal(q['body'], 0))
    if any('img' in c for c in q['choices']):
        print('choices are pictures:', *(f"  {'①②③④⑤'[i]} {c.get('alt') or c['t']}" for i, c in enumerate(q['choices'])), sep='\n')
        print('answer', q['answer'])
    else:
        print('choices =', [c['t'] for c in q['choices']], ' answer', q['answer'])
    print('sol =', literal(q['sol'], 0))
    for k in ('tip',):
        if q.get(k):
            print(k, '=', literal(q[k], 0))
    for k in ('fix', 'note'):
        if q.get(k):
            print(k, '=', repr(q[k]))


def alone(qid):
    """a question that keeps its numbers, but has a quick solution"""
    got, problems = kit.quick_alone(QUESTIONS[qid][0], kit.REGISTRY[qid]['quick'])
    return [], [*problems], [], {'quick': got}


def made(qid):
    """(versions, problems, warnings, facts), or None for a question that is skipped on purpose"""
    if qid not in QUESTIONS:
        return [], ['no such question'], [], {}
    if qid not in kit.REGISTRY:
        return [], ['not written yet'], [], {}
    if not kit.REGISTRY[qid]['fn']:
        return alone(qid) if kit.REGISTRY[qid].get('quick') else None
    start = time.time()
    spec = kit.REGISTRY[qid]
    if gone := [i for i in spec['ids'] if i not in QUESTIONS]:
        return [], [f'no such question: {gone}'], [], {}
    all_ = kit.make_all([QUESTIONS[i] for i in spec['ids']], spec)
    if len(all_) > 1:  # version 3 of all of them belongs together: scripts/pack/twins.mjs gives it one key
        for k, same in enumerate(zip(*(x[0] for x in all_)), 1):
            joint = kit.dumps([{f: x for f, x in v.items() if f != 'quick'} for v in same])
            for v in same:
                v['joint'] = joint
    got = all_[spec['ids'].index(qid)]
    group = QUESTIONS[qid][0].get('group')
    if group and (apart := [i for i, (q, _) in QUESTIONS.items() if q.get('group') == group and i.split('-')[0] == qid.split('-')[0] and i not in spec['ids'] and kit.REGISTRY.get(i, {'fn': 1})['fn']]):
        got[2].append(f'{apart} is on the same table: write them together, @twin({qid!r}, {apart[0]!r}, …)')
    if time.time() - start > 5:
        got[2].append(f'takes {time.time() - start:.0f} s: put need(…) before a long check(…)')
    return got


def all_made(ids):
    """several at a time"""
    if len(ids) < 3:
        return [made(i) for i in ids]
    with multiprocessing.get_context('fork').Pool(min(12, os.cpu_count() or 1, len(ids))) as pool:
        return pool.map(made, ids, chunksize=1)


def main(argv):
    if not argv or argv[0] not in ('text', 'pictures', 'check', 'show', 'blind', 'key', 'quick', 'json'):
        sys.exit(__doc__)
    cmd, args, quick = argv[0], [a for a in argv[1:] if a not in ('--kept', '--hide', '--quick')], '--quick' in argv
    if cmd == 'text':
        for a in args:
            text(a)
        return
    if cmd == 'pictures':
        return pictures(args[0], args[1:])
    files = [a for a in args if a.endswith('.py')]
    load(files)
    if any(a.startswith('sample-') for a in args):
        load([HERE / 'sample.py'])
    ids = [a for a in args if a in QUESTIONS]
    unknown = [a for a in args if a not in files and a not in QUESTIONS and not a.lstrip('v').isdigit()]
    if unknown:
        sys.exit(f"not found: {' '.join(unknown)}")
    if cmd == 'check':
        bad = skipped = 0
        todo = ids or [i for i, x in kit.REGISTRY.items() if not files or x['file'] in {pathlib.Path(f).resolve() for f in files}]
        for i, got in zip(todo, all_made(todo)):
            if got is None:
                print(f"– {i}: skipped, {kit.REGISTRY[i]['why']}")
                skipped += 1
                continue
            versions, problems, warnings, facts = got
            if quick and not facts.get('quick') and not problems:
                warnings = [*warnings, 'no quick solution yet']
            bad += bool(problems)
            print(f"{'✗' if problems else '✓'} {i}: {len(versions)} versions, {facts.get('sums', 0)} sums checked{', quick' if facts.get('quick') else ''}" + (f", answers {[v['choices'][v['answer'] - 1] for v in versions]}" if versions and '--hide' not in argv else ''))
            for p in problems:
                print('    ✗', p)
            for w in warnings:
                print('    !', w)
            if facts.get('changes'):
                print('    ~ differs from the book:', facts['changes'])
            for k, where in facts.get('kept', {}).items() if '--kept' in argv else ():
                print(f'    = {k} stays:', ' · '.join(where[:6]) + (f' … ({len(where)})' if len(where) > 6 else ''))
        print(f'{len(todo)} questions: {len(todo) - bad - skipped} fine, {skipped} skipped, {bad} with mistakes')
        sys.exit(bool(bad))
    if cmd == 'quick':
        ks = [int(a) for a in args if a.isdigit()]
        for i, got in zip(ids, all_made(ids)):
            if got is None or got[1]:
                print(f'– {i}: skipped\n' if got is None else f'✗ {i}: {got[1]}\n')
                continue
            for k in ks or range(len(got[0]) + 1):
                if k <= len(got[0]):
                    v = got[0][k - 1] if k else {**QUESTIONS[i][0], 'quick': got[3].get('quick'), 'shared': QUESTIONS[i][1]}
                    print(f"{'=' * 8} {i} {k}: {' '.join(v['stem'].split())}")
                    tests, above = (v.get('quick') or {}).get('tests'), [*lines(v.get('shared'), '  '), *lines(v.get('body'), '  ')]
                    if above and (not k or tests or len(''.join(above)) < 300):  # what the statements are about, a row of numbers
                        print(*above, sep='\n')
                    texts = [c if isinstance(c, str) else c.get('t') or c['alt'] for c in v['choices']]
                    print('  ' + ('\n  ' if tests or len(''.join(texts)) > 90 else '  ').join(f"{'①②③④⑤'[j]} {t}{' ✓' if j == v['answer'] - 1 else ''}" for j, t in enumerate(texts)))
                    print('\n'.join(quick_lines(v['quick'])) if v.get('quick') else '  no quick solution yet', '\n')
        return
    if cmd in ('show', 'blind', 'key'):
        ks = [int(a) for a in args if a.isdigit()]
        for i, got in zip(ids, all_made(ids)):
            if got is None or got[1]:
                print(f'– {i}: skipped\n' if got is None else f'✗ {i}: {got[1]}\n')
                continue
            for k in ks or range(1, len(got[0]) + 1):
                if k > len(got[0]):
                    print(f'– {i}: has only {len(got[0])} versions\n')
                    continue
                v = got[0][k - 1] if k else {**QUESTIONS[i][0], 'quick': got[3].get('quick')}
                if cmd == 'key':
                    print(i, k, v['answer'])
                else:
                    shared = v.get('shared') if k else QUESTIONS[i][1]
                    print(f"{'=' * 16} {i} version {k}\n{show(v, shared, cmd == 'show')}\n")
        return
    todo = sorted((i for i, x in kit.REGISTRY.items() if (x['fn'] or quick and x.get('quick')) and (not ids or i in ids)), key=list(QUESTIONS).index)
    out, ways, bad = {}, {}, []
    for i, got in zip(todo, all_made(todo)):
        if got[0]:
            out[i] = got[0] if quick else [{k: x for k, x in v.items() if k != 'quick'} for v in got[0]]
        if got[3].get('quick'):
            ways[i] = got[3]['quick']
        bad += [f'{i}: {p}' for p in got[1]]
    if bad:
        sys.exit('\n'.join(bad))
    if quick:
        return json.dump({'versions': out, 'quick': ways}, sys.stdout, ensure_ascii=False)
    if '--hide' in argv:
        out = {i: [{k: x for k, x in v.items() if k not in ('answer', 'sol', 'tip', 'fix', 'note', 'joint')} for v in vs] for i, vs in out.items()}
    json.dump(out, sys.stdout, ensure_ascii=False)


if os.environ.get('PYTHONHASHSEED') != '0':  # a set of words has the same order in every run
    os.execve(sys.executable, [sys.executable, *sys.argv], {**os.environ, 'PYTHONHASHSEED': '0'})
main(sys.argv[1:])
