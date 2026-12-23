// 외우기: rows of five, so that the anchors E J O T Y stand in one column.
import { useState } from 'react';
import { Seg } from '../components/ui';
import { useStore } from '../state/store';
import { explain, isAnchor, LETTERS, numOf } from './alphabet';
import { LEVEL_TEXT, letterLevel, type Level } from './stats';

type Cover = 'none' | 'number' | 'letter';

/** How well a letter sits, readable without colour: 1 to 3 bars. */
function Bars({ level }: { level: Level }) {
  return (
    <span className="ab-bars" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= level ? 'on' : ''} />
      ))}
    </span>
  );
}

export function Learn() {
  const stats = useStore((s) => s.abc.letters);
  const [cover, setCover] = useState<Cover>('none');
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [last, setLast] = useState<string | null>(null);

  const change = (c: Cover) => {
    setCover(c);
    setOpen(new Set());
    setLast(null);
  };
  const tap = (l: string) => {
    const hide = cover === 'none' ? last === l : open.has(l);
    if (cover !== 'none') {
      const o = new Set(open);
      if (hide) o.delete(l);
      else o.add(l);
      setOpen(o);
    }
    setLast(hide ? null : l);
  };
  const practised = Object.keys(stats).length > 0;

  return (
    <section aria-labelledby="ab-learn">
      <div className="spread ab-head">
        <h2 id="ab-learn" className="h2">
          외우기
        </h2>
        {open.size > 0 && (
          <button type="button" className="btn text small" onClick={() => change(cover)}>
            다시 가리기
          </button>
        )}
      </div>
      <p className="ab-how">
        <b>E 5 · J 10 · O 15 · T 20 · Y 25</b>만 외우면 나머지는 거의 한두 칸 옆이에요. N은 O 바로 앞이라 14, Q는 O에서 두 칸 뒤라 17.
      </p>
      <Seg
        label="가리기"
        value={cover}
        onChange={change}
        options={[
          { value: 'none', label: '모두 보기' },
          { value: 'number', label: '숫자 가리기' },
          { value: 'letter', label: '글자 가리기' },
        ]}
      />
      <p className="ab-line num" role="status">
        {last ? explain(last) : cover === 'none' ? '글자를 누르면 쉽게 세는 법이 나와요' : '떠올린 다음 칸을 눌러 확인해요'}
      </p>
      <div className="ab-grid">
        {LETTERS.map((l) => {
          const n = numOf(l);
          const level = letterLevel(stats, l);
          const covered = cover !== 'none' && !open.has(l);
          const noNum = covered && cover === 'number';
          const noLetter = covered && cover === 'letter';
          const label = `${noLetter ? n : noNum ? l : `${l} ${n}`}${covered ? ', 가려짐' : ''}, ${LEVEL_TEXT[level]}`;
          return (
            <button key={l} type="button" className={`ab-tile num ${isAnchor(l) ? 'anchor' : ''} ${last === l ? 'sel' : ''}`} aria-label={label} onClick={() => tap(l)}>
              <span className={`l ${noLetter ? 'hid' : ''}`}>{noLetter ? '?' : l}</span>
              <span className={`n ${noNum ? 'hid' : ''}`}>{noNum ? '?' : n}</span>
              <Bars level={level} />
            </button>
          );
        })}
        <div className="ab-legend tiny">
          {practised ? (
            ([1, 2, 3] as const).map((lv) => (
              <span key={lv}>
                <Bars level={lv} />
                {LEVEL_TEXT[lv]}
              </span>
            ))
          ) : (
            <span>연습하면 글자마다 막대가 최대 세 칸까지 차요.</span>
          )}
        </div>
      </div>
    </section>
  );
}
