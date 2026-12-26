// The bar above the tabs: how the next set is made, in words, and the button that starts it.
import { useMemo, useState, type ReactNode } from 'react';
import type { AptPrefs } from '../../types/state';
import { Icon } from '../../components/Icon';
import { Seg, Sheet } from '../../components/ui';
import { useLibrary } from '../../pack/library';
import { persistNow, useStore } from '../../state/store';
import { targetSec } from '../run';
import { useDraw, useWaiting } from './hooks';
import { Words } from './parts';
import { FEEDBACK_WORDS, NUMBERS_HINT, NUMBERS_WORDS, optionWords, ORDER_HINT, ORDER_WORDS, specOf, STATUS_WORDS, TIMER_HINT, TIMER_WORDS, type PackName, type Status } from './words';

/** Choices for this visit only; the rest is kept in settings.apt. */
export interface Pick {
  subs?: string[];
  packs: string[];
  status: Status;
}

const COUNTS = ([5, 10, 20] as const).map((value) => ({ value, label: `${value}문제` }));
const ORDERS = (['smart', 'random', 'book'] as const).map((value) => ({ value, label: ORDER_WORDS[value] }));
const FEEDBACKS = (['now', 'end'] as const).map((value) => ({ value, label: FEEDBACK_WORDS[value] }));
const TIMERS = (['pace', 'exam', 'off'] as const).map((value) => ({ value, label: TIMER_WORDS[value] }));
const NUMBERS = (['new', 'book'] as const).map((value) => ({ value, label: NUMBERS_WORDS[value] }));
const STATUSES = (['all', 'new', 'wrong'] as const).map((value) => ({ value, label: STATUS_WORDS[value] }));

export function StartBar({ title, types, from, view, onChange, packs, mixed }: { title: string; types: string[]; from: string; view: Pick; onChange: (p: Partial<Pick>) => void; packs: PackName[]; mixed?: boolean }) {
  const [open, setOpen] = useState(false);
  const prefs = useStore((s) => s.settings.apt);
  // the set that waits on this page is the next step then, not a new one
  const waiting = useWaiting(from);
  const changeable = useLibrary((s) => types.some((t) => s.twinTypes.has(t)));
  const { subs, packs: books, status } = view;
  const spec = useMemo(() => specOf(types, { subs, packs: books, status }), [types, subs, books, status]);
  const draw = useDraw(title, spec, from);
  const limit = useMemo(() => draw.qids.reduce((n, id) => n + targetSec(id), 0), [draw.qids]);
  const words = optionWords(prefs, status, packs.filter((p) => books.includes(p.id)).map((p) => p.name), limit);
  // nothing left under the chosen filters, e.g. the last wrong answer was put right: the button leads out
  const label = draw.n ? `${draw.n}문제 ${mixed ? '섞어 ' : ''}풀기` : '모든 문제에서 고르기';
  const set = (patch: Partial<AptPrefs>) => {
    const s = useStore.getState();
    s.setSettings({ apt: { ...s.settings.apt, ...patch } });
    void persistNow();
  };
  const start = () => {
    if (!draw.n) return onChange({ subs: [], packs: [], status: 'all' });
    setOpen(false);
    void draw.start();
  };

  return (
    <>
      <div className="ap-bar">
        <div className={`ap-bar-in ${words.length > 3 ? 'tall' : ''}`}>
          <button type="button" className="ap-opts" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Icon name="gear" />
            <span>
              <span className="sr-only">세트 바꾸기. 지금: </span>
              <Words list={words} />
            </span>
          </button>
          <button type="button" className={`btn ${waiting ? 'ghost' : ''}`} onClick={start}>
            {label}
          </button>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label="세트 바꾸기">
        <div className="ap-sheet" data-m="apt">
          <Option title="문제 수" hint={draw.n > prefs.count ? '같은 지문을 쓰는 문제는 함께 나와서 하나 늘었어요.' : !draw.n ? '고른 조건에 맞는 문제가 없어요.' : draw.n < prefs.count ? `고른 조건에 맞는 문제가 ${draw.n}개예요.` : undefined}>
            <Seg label="문제 수" value={prefs.count} options={COUNTS} onChange={(count) => set({ count })} />
          </Option>
          <Option title="순서" hint={ORDER_HINT[prefs.order]}>
            <Seg label="순서" value={prefs.order} options={ORDERS} onChange={(order) => set({ order })} />
          </Option>
          <Option title="해설">
            <Seg label="해설" value={prefs.feedback} options={FEEDBACKS} onChange={(feedback) => set({ feedback })} />
          </Option>
          <Option title="시간" hint={TIMER_HINT[prefs.timer]}>
            <Seg label="시간" value={prefs.timer} options={TIMERS} onChange={(timer) => set({ timer })} />
          </Option>
          {changeable && (
            <Option title="다시 푸는 수리 문제" hint={NUMBERS_HINT[prefs.numbers]}>
              <Seg label="다시 푸는 수리 문제" value={prefs.numbers} options={NUMBERS} onChange={(numbers) => set({ numbers })} />
            </Option>
          )}
          <div className="ap-once">
            <Option title="풀 문제" hint="여기부터는 이번에만 적용돼요.">
              <Seg label="풀 문제" value={status} options={STATUSES} onChange={(s) => onChange({ status: s })} />
            </Option>
            {packs.length > 1 && (
              <Option title="책">
                <div className="ap-books" role="group" aria-label="책">
                  <Toggle on={!books.length} onClick={() => onChange({ packs: [] })}>
                    모든 책
                  </Toggle>
                  {packs.map((p) => (
                    <Toggle key={p.id} on={books.includes(p.id)} onClick={() => onChange({ packs: toggled(books, p.id, packs.length) })}>
                      {p.name}
                    </Toggle>
                  ))}
                </div>
              </Option>
            )}
          </div>
          <div className="ap-sheet-end">
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>
              닫기
            </button>
            <button type="button" className="btn grow" onClick={start}>
              {label}
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

/** Adds or takes away one; all of them together is the same as no restriction. */
export function toggled(list: readonly string[], id: string, all = Infinity): string[] {
  const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  return next.length >= all ? [] : next;
}

function Option({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="ap-option">
      <div className="h3">{title}</div>
      {children}
      {hint && <p className="tiny muted">{hint}</p>}
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}
