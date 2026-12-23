// 백업: a file through the share sheet, or the same text through the clipboard. iOS wants both called directly in the
// tap with something that already exists, so the file is built when the section opens and after every change.
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Icon } from '../components/Icon';
import { confirmSheet, Seg, toast } from '../components/ui';
import { dayKey, diffDays, formatKoDate } from '../lib/dates';
import { forgetPicks } from '../home/picks';
import { appVersion } from '../lib/platform';
import { useLibrary } from '../pack/library';
import { persistNow, SCHEMA_VERSION, useStore } from '../state/store';
import { buildBackup, daysAfter, MAX_BYTES, missingPacks, numbersOf, parseBackup, type Numbers, type ParsedBackup } from './backup';
import { Block, Group } from './controls';
import { copyNow } from './copy';
import { num } from './stats';

const REMIND = [
  { value: 7, label: '7일' },
  { value: 14, label: '14일' },
  { value: 30, label: '30일' },
  { value: 0, label: '끄기' },
];

const ago = (at: number): string => {
  const n = diffDays(dayKey(at), dayKey());
  return n <= 0 ? '오늘' : n === 1 ? '어제' : `${n}일 전`;
};

interface Ready {
  json: string;
  /** null = this browser cannot share files */
  file: File | null;
}

/** Known before the first backup is built, so that the button does not change under the thumb. */
function sharesFiles(): boolean {
  try {
    return !!navigator.canShare?.({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] });
  } catch {
    return false;
  }
}

function build(): Ready {
  const { json, fileName } = buildBackup(useStore.getState().snapshot(), useLibrary.getState().packs, appVersion());
  try {
    const file = new File([json], fileName, { type: 'application/json' });
    return { json, file: navigator.canShare?.({ files: [file] }) ? file : null };
  } catch {
    return { json, file: null };
  }
}

/** The backup of the current records, always up to date; `get` is for inside a tap. */
function useBackup(): { get: () => Ready; canShare: boolean } {
  const ready = useRef<Ready | null>(null);
  const [canShare, setCanShare] = useState(sharesFiles);
  const get = useCallback(() => (ready.current ??= build()), []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      ready.current = null;
      clearTimeout(timer);
      timer = setTimeout(() => setCanShare(get().file !== null), 200);
    };
    soon();
    const stop = [useStore.subscribe(soon), useLibrary.subscribe(soon)];
    return () => {
      clearTimeout(timer);
      stop.forEach((f) => f());
    };
  }, [get]);
  return { get, canShare };
}

function booked(msg: string) {
  useStore.getState().markBackup();
  void persistNow();
  toast(msg);
}

export function BackupExport() {
  const last = useStore((s) => s.lastBackupAt);
  const packs = useLibrary((s) => s.packs);
  const { get, canShare } = useBackup();
  const sharing = useRef(false);

  const copy = () =>
    void copyNow(get().json).then((ok) => (ok ? booked('복사했어요. 메모 앱에 붙여 넣어 보관해 주세요.') : toast('복사하지 못했어요. 한 번 더 눌러 주세요.')));

  const share = () => {
    if (sharing.current) return;
    const { file } = get();
    if (!file) return copy();
    sharing.current = true;
    navigator
      .share({ files: [file] })
      .then(
        () => booked('백업 파일을 내보냈어요'),
        (e: unknown) => {
          if ((e as { name?: string })?.name !== 'AbortError') toast('파일을 내보내지 못했어요. 내용 복사로 백업해 주세요.');
        },
      )
      .finally(() => (sharing.current = false));
  };

  return (
    <Block
      title={last ? `마지막 백업 ${formatKoDate(dayKey(last))} · ${ago(last)}` : '아직 백업하지 않았어요'}
      desc={`기록, 메모, 설정, Hamchiz가 들어가요. 문제팩${packs.length ? ` ${packs.length}개와` : '과'} GitHub 토큰은 들어가지 않아요.`}
    >
      <button type="button" className="btn block" onClick={share}>
        <Icon name={canShare ? 'share' : 'copy'} /> {canShare ? '백업 파일 내보내기' : '백업 내용 복사하기'}
      </button>
      {canShare && (
        <>
          <p className="me-d">공유 창에서 ‘파일에 저장’을 고르면 iCloud Drive에 둘 수 있어요.</p>
          <button type="button" className="btn text" onClick={copy}>
            <Icon name="copy" /> 파일 대신 내용 복사
          </button>
        </>
      )}
    </Block>
  );
}

// ---------------------------------------------------------------- back in
const ROWS: [keyof Numbers, string, string][] = [
  ['xp', '모은 XP', ''],
  ['days', '연습한 날', '일'],
  ['questions', '푼 문제', '개'],
  ['wrong', '오답 복습 중', '개'],
  ['games', '게임', '판'],
  ['notes', '메모', '개'],
];

function Compare({ b }: { b: Extract<ParsedBackup, { ok: true }> }) {
  const now = numbersOf(useStore.getState());
  const newer = daysAfter(useStore.getState().stats.days, b.at);
  const missing = missingPacks(b.packs, useLibrary.getState().packs);
  return (
    <div className="stack">
      <p>
        이 휴대폰의 기록이 모두 백업 내용으로 바뀌어요.
        {newer > 0 ? <b> 백업한 뒤에 연습한 {newer}일의 기록은 사라져요.</b> : now.xp > b.numbers.xp && <b> 지금 기록이 백업보다 더 많아요.</b>}
      </p>
      <table className="me-compare">
        <thead>
          <tr>
            <td />
            <th scope="col">지금</th>
            <th scope="col">백업{b.at && <span> {formatKoDate(dayKey(b.at))}</span>}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([key, label, unit]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>
                {num(now[key])}
                {unit}
              </td>
              <td>
                {num(b.numbers[key])}
                {unit}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {missing.length > 0 && <p>문제팩은 백업에 없어요. 불러온 뒤 다시 넣어 주세요: {missing.map((p) => p.title).join(', ')}</p>}
    </div>
  );
}

/** Choosing or pasting a backup. `onDone` runs after the records were replaced. */
export function BackupRestore({ onDone }: { onDone?: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState('');
  const busy = useRef(false);

  const restore = async (raw: string) => {
    if (busy.current) return;
    const b = parseBackup(raw, SCHEMA_VERSION);
    if (!b.ok) return toast(b.error, 4000);
    busy.current = true;
    try {
      const yes = await confirmSheet({ title: '백업으로 바꿀까요?', body: <Compare b={b} />, ok: '백업으로 바꾸기', tone: 'bad' });
      if (!yes) return;
      useStore.getState().importState(b.raw);
      forgetPicks();
      void useLibrary.getState().load(); // the sample questions in these records count, too
      const kept = await persistNow();
      setText('');
      setPasting(false);
      toast(kept ? '백업을 불러왔어요' : '백업을 열었지만 저장하지 못했어요. 앱을 닫지 말고 휴대폰 저장 공간을 비워 주세요.', kept ? undefined : 6000);
      onDone?.();
    } catch {
      toast('불러오지 못했어요. 다른 백업 파일로 해 봐 주세요.', 4000);
    } finally {
      busy.current = false;
    }
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.currentTarget.files?.[0];
    e.currentTarget.value = ''; // the same file can be chosen again
    if (!f) return;
    if (/\.jhpack$/i.test(f.name) || f.size > MAX_BYTES) return toast('백업 파일이 아니에요. 문제팩은 나 › 문제팩에서 넣어 주세요.', 4000);
    f.text().then(restore, () => toast('파일을 읽지 못했어요. 다시 골라 주세요.'));
  };

  return (
    <Block title="백업 불러오기" desc="바꾸기 전에 지금 기록과 백업의 숫자를 보여 줘요.">
      <button type="button" className="btn ghost block" onClick={() => file.current?.click()}>
        <Icon name="upload" /> 백업 파일 고르기
      </button>
      {/* no `accept`: iOS greys out files whose type it does not know */}
      <input ref={file} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
      {pasting ? (
        <div className="stack">
          <label className="field">
            <span className="small muted">복사해 둔 백업 내용</span>
            <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </label>
          <button type="button" className="btn ghost block" disabled={!text.trim()} onClick={() => void restore(text)}>
            붙여 넣은 내용 불러오기
          </button>
        </div>
      ) : (
        <button type="button" className="btn text" onClick={() => setPasting(true)}>
          복사해 둔 내용 붙여 넣기
        </button>
      )}
    </Block>
  );
}

export function BackupSection() {
  const remind = useStore((s) => s.settings.backupRemindDays);
  const setSettings = useStore((s) => s.setSettings);
  return (
    <Group title="백업" id="backup">
      <BackupExport />
      <BackupRestore />
      <Block title="백업 알림" desc="마지막 백업에서 이만큼 지나면 오늘 화면에 알려 줘요.">
        <Seg label="백업 알림" value={remind} options={REMIND} onChange={(backupRemindDays) => setSettings({ backupRemindDays })} />
      </Block>
      <Block desc="기록은 이 휴대폰에만 있어요. 홈 화면에서 앱을 지우면 기록도 함께 지워지니 먼저 백업해 주세요." />
    </Group>
  );
}
