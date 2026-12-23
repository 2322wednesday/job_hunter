// 연습: what to practise, in four choices that are remembered, and one button.
import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Seg } from '../components/ui';
import { navigate } from '../lib/router';
import { unlockAudio } from '../lib/sfx';
import { useStore } from '../state/store';
import { bestKey, BY_TEXT, countsForBest, DIR_TEXT, loadConfig, saveConfig, type AbcConfig } from './prefs';
import { DIRS, weakItems, type LetterStats } from './stats';

/** One line under the button: what is special about this choice. */
function note(c: AbcConfig, stats: LetterStats, best: Record<string, { ok: number }>): string {
  const dirs = c.dir === 'mix' ? DIRS : [c.dir];
  const weak = c.range === 'weak' ? new Set(weakItems(stats, dirs).map((i) => i.letter)) : null;
  if (weak && !weak.size) return Object.keys(stats).some((k) => dirs.some((d) => k.startsWith(d))) ? '지금은 약한 글자가 없어서 전체에서 나와요.' : '아직 기록이 없어서 전체에서 나와요.';
  if (weak) return `이번에 나올 글자: ${[...weak].sort().join(' ')}`;
  if (c.len === 20) return '틀린 글자는 몇 문제 뒤에 다시 나와요.';
  if (!countsForBest(c)) return '최고 기록은 범위를 전체로 할 때만 남아요.';
  const b = best[bestKey(c)];
  return b ? `최고 기록 ${b.ok}개` : '아직 최고 기록이 없어요.';
}

export function Setup() {
  const [cfg, setCfg] = useState(loadConfig);
  const stats = useStore((s) => s.abc.letters);
  const best = useStore((s) => s.abc.best);
  const set = (patch: Partial<AbcConfig>) => {
    const c = { ...cfg, ...patch };
    setCfg(c);
    saveConfig(c);
  };
  const start = () => {
    unlockAudio();
    saveConfig(cfg);
    navigate('/abc/play');
  };
  return (
    <section className="card ab-setup" aria-label="연습">
      <Seg label="방향" value={cfg.dir} onChange={(dir) => set({ dir })} options={(['a2n', 'n2a', 'mix'] as const).map((value) => ({ value, label: DIR_TEXT[value] }))} />
      <Seg
        label="범위"
        value={cfg.range}
        onChange={(range) => set({ range })}
        options={[
          { value: 'all', label: '전체' },
          { value: 'am', label: 'A–M' },
          { value: 'nz', label: 'N–Z' },
          { value: 'weak', label: '약한 글자' },
        ]}
      />
      <div className="ab-two">
        <Seg label="답하는 방법" value={cfg.by} onChange={(by) => set({ by })} options={(['choice', 'type'] as const).map((value) => ({ value, label: BY_TEXT[value] }))} />
        <Seg
          label="길이"
          value={cfg.len}
          onChange={(len) => set({ len })}
          options={[
            { value: 20, label: '20문제' },
            { value: 60, label: '60초' },
          ]}
        />
      </div>
      <button type="button" className="btn block ab-start" onClick={start}>
        <Icon name="play" />
        {cfg.len === 20 ? '20문제 풀기' : '60초 동안 풀기'}
      </button>
      <p className="ab-note small muted">{note(cfg, stats, best)}</p>
    </section>
  );
}
