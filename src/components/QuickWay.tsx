// 속산 풀이: the quick way to the answer, in front of the solution of the book. A tap on the name of a method explains it.
import { Fragment, useCallback, useState } from 'react';
import methods from '../content/methods.json';
import type { Lever as LeverBlock, Quick, QuickTest } from '../types/question';
import { arrows, richPlain, sums } from '../lib/rich';
import { Blocks } from './Blocks';
import { Icon } from './Icon';
import { Rich } from './Rich';
import { Sheet } from './ui';

interface Method {
  name: string;
  /** when it fits */
  when: string;
  how: string;
  ex: { q: string; a: (string | LeverBlock)[] };
}
const METHODS = new Map((methods as unknown as Method[]).map((m) => [m.name, m]));

/** one line of a small phone, and how long a text is, both in em (roughly: it only decides where a line may end) */
const LINE = 16;
const width = (text: string) => [...richPlain(text)].reduce((n, c) => n + (/[가-힣①-⑤]/.test(c) ? 0.92 : c === ' ' ? 0.25 : 0.58), 0);

/** A calculation behind an arrow begins a line of its own when it does not fit behind the reason; what is longer than a line
 *  anyway flows on. */
const Line = ({ text }: { text: string }) =>
  arrows(text).map((t, i) =>
    i ? (
      <Fragment key={i}>
        {' '}
        <span className={width(t) <= LINE ? 'qw-to' : undefined}>
          <Rich text={sums(t)} />
        </span>
      </Fragment>
    ) : (
      <Rich key={i} text={sums(t)} />
    ),
  );

export function QuickWay({ quick }: { quick: Quick }) {
  const [open, setOpen] = useState<Method | null>(null);
  const close = useCallback(() => setOpen(null), []);
  return (
    <section className="qw" aria-label="속산 풀이">
      <h3 className="qw-h">
        <Icon name="bolt" size={18} /> 속산 풀이
      </h3>
      <div className="qw-ways">
        {quick.ways.map((name) => {
          const m = METHODS.get(name);
          return m ? (
            <button key={name} type="button" className="qw-way" aria-haspopup="dialog" onClick={() => setOpen(m)}>
              <span>
                {name}
                <Icon name="info" size={14} title="설명 보기" />
              </span>
            </button>
          ) : (
            <span key={name} className="qw-way">
              <span>{name}</span>
            </span>
          );
        })}
      </div>
      {quick.sift && (
        <p className="qw-sift">
          <b>보기 먼저</b> <Line text={quick.sift} />
        </p>
      )}
      <Steps steps={quick.steps} />
      {quick.tests && <Tests tests={quick.tests} />}
      {quick.tip && (
        <p className="qw-tip">
          <b>TIP</b>
          <span>
            <Line text={quick.tip} />
          </span>
        </p>
      )}
      <Sheet open={!!open} onClose={close} label={open?.name}>
        {open && <About m={open} onClose={close} />}
      </Sheet>
    </section>
  );
}

/** Numbered lines, pictures and tables between them. */
function Steps({ steps }: { steps: Quick['steps'] }) {
  if (!steps.length) return null;
  const lines = steps.filter((s) => typeof s === 'string').length;
  let n = 0;
  return (
    <div className="qw-steps" role="list">
      {steps.map((s, i) =>
        typeof s === 'string' ? (
          <div key={i} className={`qw-step ${lines === 1 ? 'only' : ''}`} role="listitem">
            {lines > 1 && <span className="qw-n num">{++n}</span>}
            <p>
              <Line text={s} />
            </p>
          </div>
        ) : (
          <div key={i} className="qw-fig" role="listitem">
            {s.k === 'lever' ? <Lever b={s} /> : <Blocks blocks={[s]} />}
          </div>
        ),
      )}
    </div>
  );
}

const O = ({ ok }: { ok: boolean }) => (
  <svg className={`qw-ox ${ok ? 'o' : 'x'}`} viewBox="0 0 20 20" role="img" aria-label={ok ? '맞음' : '틀림'}>
    {ok ? <circle cx="10" cy="10" r="6.4" /> : <path d="M4.5 4.5 15.5 15.5M15.5 4.5 4.5 15.5" />}
  </svg>
);

/** The statements, the cheap ones first, and where one can stop. */
function Tests({ tests }: { tests: QuickTest[] }) {
  const end = tests.findIndex((t) => t.end);
  const rest = tests.slice(end + 1);
  const row = (t: QuickTest) => (
    <li key={t.m} className={t.hit ? 'hit' : undefined}>
      <span className="qw-m">{t.m}</span>
      <O ok={t.ok} />
      <span className="qw-t">
        <Line text={t.t} />
        {t.gone && <span className="qw-gone">{t.gone} 지워요</span>}
      </span>
    </li>
  );
  if (end < 0 || !rest.length) return <ul className="qw-tests">{tests.map(row)}</ul>;
  return (
    <>
      <ul className="qw-tests">{tests.slice(0, end + 1).map(row)}</ul>
      <p className="qw-end">
        <Icon name="check" size={16} />
        {rest.some((t) => t.hit) ? '남은 하나가 답이에요' : '여기서 답이 정해져요'}
      </p>
      <ul className="qw-tests rest" aria-label="확인하지 않아도 되는 설명">
        {rest.map(row)}
      </ul>
    </>
  );
}

/** Two values and their mean on a line; the distances turned round are the parts. */
function Lever({ b }: { b: LeverBlock }) {
  const at = Math.min(80, Math.max(20, b.at));
  const [one, other] = b.ends;
  const named = one.n && other.n;
  const words = `${[one, b.mid, other].map((e) => `${e.n} ${e.v}`.trim()).join(', ')}. 거리 ${b.gaps.join('와 ')}. ${named ? `${one.n} : ${other.n} = ` : '거꾸로 '}${b.parts.join(' : ')}`;
  const label = (e: { n: string; v: string }) => (
    <>
      {e.n && (
        <span className="lv-name">
          <Rich text={e.n} />
        </span>
      )}
      <b className="num">
        <Rich text={e.v} />
      </b>
    </>
  );
  return (
    <div className="lv" role="img" aria-label={richPlain(words)}>
      <div className="lv-ends">
        <span>{label(one)}</span>
        <span>{label(other)}</span>
      </div>
      <div className="lv-line">
        <i className="lv-dot" style={{ left: 0 }} />
        <span className="lv-gap num" style={{ left: `${at / 2}%` }}>
          {b.gaps[0]}
        </span>
        <i className="lv-mean" style={{ left: `${at}%` }} />
        <span className="lv-gap num" style={{ left: `${(at + 100) / 2}%` }}>
          {b.gaps[1]}
        </span>
        <i className="lv-dot" style={{ left: '100%' }} />
      </div>
      <div className="lv-mid">
        <span style={{ left: `${at}%` }}>{label(b.mid)}</span>
      </div>
      <div className="lv-parts">
        거리를 거꾸로{' '}
        {named && (
          <>
            → <Rich text={`${one.n} : ${other.n}`} />{' '}
          </>
        )}
        <span className="lv-eq">
          = <b className="num">{b.parts.join(' : ')}</b>
        </span>
      </div>
    </div>
  );
}

function About({ m, onClose }: { m: Method; onClose: () => void }) {
  return (
    <div className="stack qw-about q">
      <h2 className="h2">{m.name}</h2>
      <p>
        <span className="qw-label">이럴 때</span>
        <Rich text={sums(m.when)} />
      </p>
      <p>
        <span className="qw-label">이렇게</span>
        <Rich text={sums(m.how)} />
      </p>
      <div className="qw-ex">
        <span className="qw-label">예를 들면</span>
        <p>
          <Rich text={sums(m.ex.q)} />
        </p>
        <Steps steps={m.ex.a} />
      </div>
      <button type="button" className="btn ghost block" onClick={onClose}>
        닫기
      </button>
    </div>
  );
}
