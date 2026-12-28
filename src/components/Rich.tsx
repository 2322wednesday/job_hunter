// Renders question text (lib/rich.ts markup) and the small LaTeX subset (lib/latex.ts).
import { Fragment, memo, type ReactNode } from 'react';
import { isSign, mathToText, pieces, type MathNode } from '../lib/latex';
import { glue, parseRich, runs, wide, type RichToken } from '../lib/rich';

function kids(n: MathNode): ReactNode {
  return n.k === 'row' ? n.c.map((c, i) => <M key={i} n={c} sign={isSign(c, n.c[i - 1])} />) : <M n={n} sign={isSign(n)} />;
}

/** One formula node. `sign`: a minus that belongs to the number after it (no space around it). */
function M({ n, sign }: { n: MathNode; sign?: boolean }): ReactNode {
  switch (n.k) {
    case 'row':
      return <>{kids(n)}</>;
    case 'sym':
      if (n.cls === 'var') return <i>{n.s}</i>;
      if (n.cls === 'op') return <span className={sign && /[−±]/.test(n.s) ? undefined : 'm-op'}>{n.s}</span>;
      return <>{n.s}</>;
    case 'frac':
      return (
        <span className="m-frac">
          <span className="m-num">{kids(n.n)}</span>
          <span className="m-den">{kids(n.d)}</span>
        </span>
      );
    case 'sqrt':
      return (
        <span className="m-sqrt">
          {n.i && <sup className="m-root">{kids(n.i)}</sup>}
          <span className="m-surd">√</span>
          <span className="m-rad">{kids(n.c)}</span>
        </span>
      );
    case 'over':
      return <span className={n.mark === 'vec' ? 'm-vec' : 'm-bar'}>{kids(n.c)}</span>;
    case 'script':
      return (
        <>
          <M n={n.base} />
          {n.sup && n.sub ? (
            <span className="m-both">
              <span>{kids(n.sup)}</span>
              <span>{kids(n.sub)}</span>
            </span>
          ) : n.sup ? (
            <sup className="m-sup">{kids(n.sup)}</sup>
          ) : (
            <sub className="m-sub">{n.sub && kids(n.sub)}</sub>
          )}
        </>
      );
    case 'cases':
      return (
        <span className="m-cases">
          <span className="m-rows" style={{ gridTemplateColumns: `repeat(${Math.max(...n.rows.map((r) => r.length), 1)}, auto)` }}>
            {n.rows.map((r, i) => (
              <Fragment key={i}>
                {r.map((c, j) => (
                  <span key={j}>{kids(c)}</span>
                ))}
              </Fragment>
            ))}
          </span>
        </span>
      );
    case 'fence':
      return (
        <span className="m-fence">
          <span className="m-del">{n.l}</span>
          <span>{kids(n.c)}</span>
          <span className="m-del">{n.r}</span>
        </span>
      );
    case 'space':
      return n.w ? <span style={{ display: 'inline-block', width: `${n.w}em` }} /> : null;
  }
}

type Marks = Pick<Extract<RichToken, { k: 'text' }>, 'b' | 'u' | 'x'>;
function marked(t: Marks | undefined, node: ReactNode): ReactNode {
  if (t?.u) node = <u>{node}</u>;
  if (t?.x) node = <s>{node}</s>;
  if (t?.b) node = <b>{node}</b>;
  return node;
}

/** wider pieces (in letters) are left alone: with their neighbours they might not fit on a line */
const FITS = 24;

/**
 * A formula in pieces that stay whole, with line breaks between them. `before` and `after` are the characters that
 * touch it; they stay on the line of the first and the last piece. Screen readers find the whole formula at the first.
 */
function Formula({ n, marks, before, after, near = 0 }: { n: MathNode; marks: Marks; before?: ReactNode; after?: ReactNode; near?: number }) {
  const parts = pieces(n);
  const last = parts.length - 1;
  let prev: MathNode | undefined;
  return (
    <>
      {parts.map((p, i) => {
        const row: MathNode = { k: 'row', c: p };
        const tied = mathToText(row).length <= FITS || (parts.length === 1 && wide(row) + near <= FITS - 2);
        const piece = (
          <span className="math m-piece" {...(i ? { 'aria-hidden': true } : { role: 'math', 'aria-label': mathToText(n) })}>
            {p.map((c, j) => {
              const sign = isSign(c, prev);
              prev = c;
              return <M key={j} n={c} sign={sign} />;
            })}
          </span>
        );
        return (
          <span key={i} className={tied ? 'm-tied' : undefined}>
            {!i && before}
            {marked(marks, piece)}
            {i === last && after}
          </span>
        );
      })}
    </>
  );
}

export const Rich = memo(function Rich({ text }: { text: string }) {
  return (
    <>
      {runs(glue(parseRich(text))).map((t, i) => {
        if (t.k === 'br') return <br key={i} />;
        if (t.k === 'text') return <Fragment key={i}>{marked(t, t.s)}</Fragment>;
        if (t.k === 'run')
          return (
            <span key={i} className="m-tied">
              {t.t.map((x, j) => (x.k === 'math' ? <Formula key={j} n={x.n} marks={x} /> : x.k === 'text' && <Fragment key={j}>{marked(x, x.s)}</Fragment>))}
            </span>
          );
        const f = t.k === 'tied' ? t.math : t;
        const { before, after } = t.k === 'tied' ? t : {};
        const near = (before?.s.length ?? 0) + (after?.s.length ?? 0);
        return <Formula key={i} n={f.n} marks={f} near={near} before={before && marked(before, before.s)} after={after && marked(after, after.s)} />;
      })}
    </>
  );
});
