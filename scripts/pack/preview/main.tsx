// Development only (scripts/pack/preview.mjs): questions of a pack as the app draws them, next to the scans.
import { useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../../src/styles/global.css';
import '../../../src/styles/question.css';
import { Blocks, PackId } from '../../../src/components/Blocks';
import { Choices, CIRCLED, QuestionBody, Solution } from '../../../src/components/QuestionView';
import { borrowAsset, useLibrary, type LibQuestion } from '../../../src/pack/library';
import type { Block } from '../../../src/types/question';

const blind = new URLSearchParams(location.search).has('blind');

function Scan({ id, by = 1.7 }: { id: string; by?: number }) {
  const pack = useContext(PackId);
  const [src, setSrc] = useState<string>();
  useEffect(() => void borrowAsset(pack, id).url.then((u) => setSrc(u ?? undefined)), [pack, id]);
  const w = useLibrary((s) => s.packs[0]?.pack.assets[id]?.w ?? 0);
  return <img className="scan" src={src} alt="" style={{ width: Math.min(by > 2 ? 1070 : 676, w * by) }} />;
}

const charts = (b: Block[] | undefined): Block[] => (b ?? []).flatMap((x) => (x.k === 'img' && x.data ? [{ k: 'table' as const, ...x.data, title: x.data.title ?? x.title ?? x.alt }] : x.k === 'box' ? charts(x.b) : []));

/** Pictures of a question, enlarged: figure puzzles are too small on the phone view to be solved from a screenshot. */
const images = (b: Block[] | undefined): string[] => (b ?? []).flatMap((x) => (x.k === 'img' ? [x.id] : x.k === 'box' ? images(x.b) : []));

function Large({ q }: { q: LibQuestion }) {
  const choices = q.choices.flatMap((c, i) => (typeof c === 'string' ? [] : images([c as Block]).map((id) => ({ id, label: CIRCLED[i] }))));
  const all = [...images([...(q.shared ?? []), ...(q.body ?? [])]).map((id) => ({ id, label: '' })), ...choices];
  return (
    <div className="large">
      {all.map(({ id, label }) => (
        <figure key={id}>
          <figcaption>{label}</figcaption>
          <Scan id={id} by={3} />
        </figure>
      ))}
    </div>
  );
}

function Sheet({ q }: { q: LibQuestion }) {
  const data = charts([...(q.shared ?? []), ...(q.body ?? [])]);
  return (
    <section className="sheet-row" id={q.id}>
      <h2>
        {q.id} · {q.typeInfo.name}
        {q.sub ? ` / ${q.sub}` : ''} · {q.src.section} {q.src.no}
        {q.level ? ` · 난이도 ${q.level}` : ''}
        {!blind && ` · 정답 ${CIRCLED[q.answer - 1]}`}
      </h2>
      <div className="cols">
        <div className="phone q" data-m="apt">
          <QuestionBody q={q} />
          <Choices q={q} pick={0} reveal={!blind} />
          {data.length > 0 && (
            <div className="extra">
              <b>값을 표로 보기:</b>
              <PackId.Provider value={q.pack}>
                <Blocks blocks={data} />
              </PackId.Provider>
            </div>
          )}
        </div>
        {!blind && (
          <div className="phone q">
            <Solution q={q} />
          </div>
        )}
        <PackId.Provider value={q.pack}>
          {blind ? (
            <Large q={q} />
          ) : (
            <div className="scans">
              {q.scan?.map((s) => <Scan key={s} id={s} />)}
              <hr />
              {q.solScan?.map((s) => <Scan key={s} id={s} />)}
            </div>
          )}
        </PackId.Provider>
      </div>
    </section>
  );
}

const style = document.createElement('style');
style.textContent = `
body{width:1500px;background:#ddd6c8} .sheet-row{background:#fff;margin:0 0 14px;padding:6px 10px 12px}
.sheet-row h2{font:700 15px/1.5 var(--font);margin:0 0 6px;color:#a00060} .cols{display:grid;grid-template-columns:390px 390px 1fr;gap:12px;align-items:start}
${blind ? '.cols{grid-template-columns:390px 1fr}' : ''} .large{display:flex;flex-wrap:wrap;gap:8px} .large figure{margin:0} .large figcaption{font:700 18px var(--font)}
.phone{background:var(--bg);padding:14px 16px;border:1px solid #bbb} .scan{display:block;max-width:100%;margin-bottom:6px;border:1px solid #9bd} .extra{margin-top:14px;padding-top:8px;border-top:2px dashed #c9a}`;
document.head.append(style);

(async () => {
  const buf = await (await fetch('/pack.jhpack')).arrayBuffer();
  await useLibrary.getState().install(buf);
  const ids = new URLSearchParams(location.search).get('ids')?.split(',').filter(Boolean) ?? [];
  const all = [...useLibrary.getState().questions.values()].filter((q) => !ids.length || ids.includes(q.id));
  createRoot(document.getElementById('root')!).render(all.map((q) => <Sheet key={q.id} q={q} />));
  document.title = 'ready';
})();
