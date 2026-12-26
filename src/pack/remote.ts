// Fetching packs from the learner's own PRIVATE GitHub repository with a read-only token.
// The token stays in this phone's IndexedDB under its own key: it is never part of the app state, so it
// cannot end up in a backup file or a diagnostics copy.
import { del, get, set } from 'idb-keyval';
import { smallStore } from '../lib/db';
import { PackError } from './format';

const KEY = 'job-hunter:source:v1';

export interface PackSource {
  /** "owner/name" */
  repo: string;
  token: string;
}

/** A row of index.json: a pack, or the file of number-changed questions (id = TWINS_ID). */
export interface RemotePack {
  id: string;
  version: number;
  title: string;
  file: string;
  bytes: number;
  sha256: string;
  questions: number;
}

/** undefined = not connected; rejects when the storage cannot be read (that is not the same) */
export const loadSource = () => get<PackSource>(KEY, smallStore);
export const saveSource = (s: PackSource) => set(KEY, s, smallStore);
export const forgetSource = () => del(KEY, smallStore);

/** "me.github.io/job_hunter/" → "me/job_hunter_data": the repository name to suggest. */
export function guessRepo(loc: Pick<Location, 'hostname' | 'pathname'> = location): string {
  const owner = /^([a-z\d-]+)\.github\.io$/i.exec(loc.hostname)?.[1];
  const app = loc.pathname.split('/').filter(Boolean)[0] ?? 'job_hunter';
  return owner ? `${owner}/${app}_data` : '';
}

export const validRepo = (s: string) => /^[\w.-]+\/[\w.-]+$/.test(s.trim());

/** Only seen after the list was read with the same token, so a missing file is not a matter of access. */
function explain(status: number, remaining: string | null): string {
  if (status === 401) return '토큰이 맞지 않거나 만료됐어요. 새 토큰을 만들어 다시 연결해 주세요.';
  if ((status === 403 || status === 429) && remaining === '0') return 'GitHub 요청 한도를 넘었어요. 한 시간쯤 뒤에 다시 시도해 주세요.';
  if (status === 403) return '이 토큰에는 읽기 권한이 없어요. Contents 권한을 Read-only로 준 토큰인지 확인해 주세요.';
  if (status === 404) return '목록에는 있는데 저장소에 파일이 없어요. 컴퓨터에서 문제팩을 다시 올린 뒤에 받아 주세요.';
  return `GitHub에서 받지 못했어요 (${status}). 잠시 뒤 다시 시도해 주세요.`;
}

async function getRaw(src: PackSource, path: string, signal?: AbortSignal): Promise<Response> {
  const url = `https://api.github.com/repos/${src.repo.trim()}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${src.token.trim()}`, Accept: 'application/vnd.github.raw+json' },
      cache: 'no-store',
      signal,
    });
  } catch (e) {
    if ((e as { name?: string })?.name === 'AbortError') throw e;
    throw new PackError('인터넷 연결을 확인해 주세요.');
  }
  if (!res.ok) throw new PackError(explain(res.status, res.headers.get('x-ratelimit-remaining')));
  return res;
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function downloadPack(src: PackSource, p: RemotePack, onProgress?: (done: number, total: number) => void, signal?: AbortSignal): Promise<ArrayBuffer> {
  const res = await getRaw(src, p.file, signal);
  let buf: ArrayBuffer;
  if (res.body && typeof res.body.getReader === 'function') {
    const parts: Uint8Array[] = [];
    let n = 0;
    const reader = res.body.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        n += value.length;
        onProgress?.(n, p.bytes);
      }
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') throw e;
      throw new PackError('받는 중에 연결이 끊겼어요. 다시 시도해 주세요.');
    }
    const all = new Uint8Array(n);
    let o = 0;
    for (const part of parts) {
      all.set(part, o);
      o += part.length;
    }
    buf = all.buffer;
  } else buf = await res.arrayBuffer();
  if (p.sha256 && globalThis.crypto?.subtle && hex(await crypto.subtle.digest('SHA-256', buf)) !== p.sha256) {
    throw new PackError('받은 파일이 원본과 달라요. 다시 시도해 주세요.');
  }
  return buf;
}
