// 진단: what this phone offers and whether everything is where it belongs. Every probe is guarded: a failing one
// becomes a row, never an exception. No personal data: no records, no notes, no repository name, no token.
import { del, get, set } from 'idb-keyval';
import { dayKey } from '../lib/dates';
import { smallStore } from '../lib/db';
import { lastSave } from '../lib/storage';
import { appVersion, formatBytes, isStandalone } from '../lib/platform';
import { useLibrary } from '../pack/library';
import { loadSource } from '../pack/remote';
import { readAsset } from '../pack/storage';
import type { InstalledPack } from '../pack/storage';
import { SCHEMA_VERSION, useStore } from '../state/store';
import { num } from './stats';

export interface DiagRow {
  label: string;
  value: string;
  /** false = needs attention */
  ok?: boolean;
}
export interface DiagSection {
  title: string;
  rows: DiagRow[];
}

const yesNo = (v: boolean) => (v ? '예' : '아니요');
const LIMIT = 5000;

/** "2026-12-22 10:30" in Korea */
export const kstStamp = (t: number): string => new Date(t + 9 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ');

/** A probe that fails or never answers is a result too. */
export async function guard(label: string, probe: () => Promise<DiagRow[]> | DiagRow[], limit = LIMIT): Promise<DiagRow[]> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve().then(probe),
      new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new Error('응답이 없어요')), limit);
      }),
    ]);
  } catch (e) {
    return [{ label, value: `확인하지 못했어요 (${e instanceof Error && e.message ? e.message : String(e)})`, ok: false }];
  } finally {
    clearTimeout(timer);
  }
}

function deviceRows(): DiagRow[] {
  return [
    { label: '홈 화면 앱', value: yesNo(isStandalone()) },
    { label: '브라우저', value: navigator.userAgent },
    { label: '화면', value: `${innerWidth}×${innerHeight}, ${devicePixelRatio}배` },
    { label: '언어', value: navigator.language },
    { label: '시간대', value: Intl.DateTimeFormat().resolvedOptions().timeZone },
    { label: '오늘로 치는 날', value: dayKey() },
    { label: '인터넷', value: navigator.onLine ? '연결됨' : '끊김' },
  ];
}

async function writeTest(): Promise<DiagRow[]> {
  const key = 'job-hunter:diag:v1';
  const value = `t${Date.now()}`;
  const t0 = performance.now();
  await set(key, value, smallStore);
  const back = await get<string>(key, smallStore);
  await del(key, smallStore);
  const ok = back === value;
  return [{ label: '쓰고 읽기', value: ok ? `잘 돼요 (${Math.round(performance.now() - t0)} ms)` : '쓴 내용이 그대로 돌아오지 않았어요', ok }];
}

const SAVED: Record<ReturnType<typeof lastSave>, string> = { db: '잘 돼요', copy: '임시 자리에 저장하고 있어요', none: '저장하지 못하고 있어요. 휴대폰 저장 공간을 비워 주세요.' };

function stateRows(): DiagRow[] {
  if (!useStore.getState().hydrated) return [{ label: '기록', value: '읽지 못했어요', ok: false }];
  const s = useStore.getState().snapshot();
  const plays = Object.values(s.games).reduce((n, r) => n + r.length, 0);
  return [
    { label: '기록 저장', value: SAVED[lastSave()], ok: lastSave() === 'db' },
    { label: '기록 크기', value: `${formatBytes(new Blob([JSON.stringify(s)]).size)} · 형식 ${SCHEMA_VERSION}` },
    { label: '기록 개수', value: `문제 ${num(Object.keys(s.q).length)} · 게임 ${num(plays)} · 연습한 날 ${num(Object.keys(s.stats.days).length)}` },
    { label: '마지막 백업', value: s.lastBackupAt ? kstStamp(s.lastBackupAt) : '없음' },
  ];
}

const storageRows = async (): Promise<DiagRow[]> =>
  (
    await Promise.all([
      guard('쓰고 읽기', writeTest),
      guard('지워지지 않게 보호', async () => {
        const on = await navigator.storage?.persisted?.();
        return [{ label: '지워지지 않게 보호', value: on === undefined ? '지원하지 않아요' : yesNo(on) }];
      }),
      guard('쓰는 공간', async () => {
        const e = await navigator.storage?.estimate?.();
        return [{ label: '쓰는 공간', value: e ? `${formatBytes(e.usage ?? NaN)} / ${formatBytes(e.quota ?? NaN)}` : '지원하지 않아요' }];
      }),
      guard('기록', stateRows),
    ])
  ).flat();

export const packRow = ({ pack, bytes }: Pick<InstalledPack, 'pack' | 'bytes'>): DiagRow => ({
  label: pack.short,
  value: `${pack.id} · 버전 ${pack.version} · ${num(pack.questions.length)}문제 · 그림 ${num(Object.keys(pack.assets).length)}장 · ${formatBytes(bytes)}`,
});

async function packRows(): Promise<DiagRow[]> {
  const { packs, status, questions, twinFile } = useLibrary.getState();
  if (status !== 'ready') return [{ label: '문제팩', value: '읽지 못했어요', ok: false }];
  const connected = await guard('저장소 연결', async () => [{ label: '저장소 연결', value: (await loadSource()) ? '연결됨' : '연결 안 됨' }]);
  if (!packs.length) return [{ label: '문제팩', value: `맛보기만 (${num(questions.size)}문제)` }, ...connected];
  const changed = twinFile ? [{ label: '숫자 바꾼 문제', value: `버전 ${twinFile.version} · ${num(twinFile.questions)}문제 · 속산 풀이 ${num(twinFile.quick)}개 · ${formatBytes(twinFile.bytes)}` }] : [];
  return [...packs.map(packRow), ...changed, ...connected];
}

async function appRows(): Promise<DiagRow[]> {
  return [
    { label: '버전', value: `${appVersion()}${import.meta.env.DEV ? ' (개발)' : ''}` },
    ...(await guard('오프라인 준비', async () => {
      if (!('serviceWorker' in navigator)) return [{ label: '오프라인 준비', value: '지원하지 않아요' }];
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) return [{ label: '오프라인 준비', value: '아직 안 됐어요' }];
      const state = reg.active ? (navigator.serviceWorker.controller ? '됐어요' : '다음에 열 때부터 돼요') : '준비하는 중이에요';
      return [{ label: '오프라인 준비', value: `${state}${reg.waiting ? ' · 새 버전이 기다려요' : ''}` }];
    })),
    { label: '파일 공유', value: yesNo(typeof navigator.share === 'function' && typeof navigator.canShare === 'function') },
    { label: '화면 켜 두기', value: 'wakeLock' in navigator ? '지원해요' : '지원하지 않아요' },
  ];
}

export async function collect(): Promise<DiagSection[]> {
  const [app, device, storage, packs] = await Promise.all([guard('앱', appRows), guard('휴대폰', deviceRows), guard('저장 공간', storageRows), guard('문제팩', packRows)]);
  return [
    { title: '앱', rows: app },
    { title: '저장 공간', rows: storage },
    { title: '문제팩', rows: packs },
    { title: '휴대폰', rows: device },
  ];
}

// ---------------------------------------------------------------- hands-on: one picture, sound
/** A picture of the first pack that has one, straight from storage. */
export async function testPicture(): Promise<{ row: DiagRow; blob?: Blob }> {
  const label = '그림 한 장';
  for (const { pack } of useLibrary.getState().packs) {
    const id = Object.keys(pack.assets)[0];
    if (!id) continue;
    const buf = await readAsset(pack, id).catch(() => undefined);
    const info = pack.assets[id];
    if (!buf) return { row: { label, value: `${pack.id}: 저장된 그림이 없어요. 문제팩을 다시 받아 주세요.`, ok: false } };
    const whole = buf.byteLength === info.l;
    return {
      row: { label, value: `${pack.id}: ${whole ? '읽었어요' : '파일이 잘렸어요. 문제팩을 다시 받아 주세요.'} (${formatBytes(buf.byteLength)})`, ok: whole },
      blob: new Blob([buf], { type: info.m }),
    };
  }
  return { row: { label, value: '그림이 든 문제팩이 없어요' } };
}

/** Must be called inside a tap. An own context: the one of lib/sfx.ts is not visible from here. */
export async function audioRow(): Promise<DiagRow> {
  const label = '소리';
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return { label, value: '지원하지 않아요', ok: false };
  const ctx = new Ctor();
  try {
    await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1000))]);
    const { sound } = useStore.getState().settings;
    return { label, value: `${ctx.state === 'running' ? '낼 수 있어요' : `막혀 있어요 (${ctx.state})`} · 효과음 ${sound ? '켬' : '끔'}`, ok: ctx.state === 'running' };
  } catch (e) {
    return { label, value: `확인하지 못했어요 (${String(e)})`, ok: false };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

/** Plain text for the clipboard. */
export function diagText(sections: readonly DiagSection[], at: number): string {
  return [`Job Hunter 진단 · ${kstStamp(at)}`, ...sections.map((s) => [`[${s.title}]`, ...s.rows.map((r) => `${r.ok === false ? '! ' : ''}${r.label}: ${r.value}`)].join('\n'))].join('\n\n');
}
