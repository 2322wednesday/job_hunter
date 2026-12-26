// Talking to the private repository while connecting and looking for updates. src/pack/remote.ts downloads the
// packs; here every failure gets a kind, so the screens can say what to do and know what is worth a second try.
// Messages never contain the token.
import { PackError } from '../pack/format';
import type { PackSource, RemotePack } from '../pack/remote';
import { TWINS_ID } from '../pack/twins';

/** token = refused · permission = token without Contents · repo = not found for this token · empty = no index.json */
export type FailKind = 'token' | 'permission' | 'repo' | 'empty' | 'offline' | 'limit' | 'github';

export class GithubError extends PackError {
  kind: FailKind;
  constructor(kind: FailKind, message: string) {
    super(message);
    this.kind = kind;
  }
}

export interface IndexResult {
  /** the packs, then the file of number-changed questions */
  packs: RemotePack[];
  /** "YYYY-MM-DD" when GitHub told us. Browsers may read the header only once GitHub exposes it (not in 2026-12) */
  expires?: string;
}

const API = 'https://api.github.com';
const TIMEOUT = 20_000;

// ---------------------------------------------------------------- what the learner types
/** A pasted token without what comes along: spaces, line breaks, invisible characters, quotes, words around it. */
export const cleanToken = (s: string) => {
  const t = s.replace(/[\s\u200b-\u200d\u2060\ufeff]/g, '');
  return /github_pat_[a-z\d_]+/i.exec(t)?.[0] ?? t;
};

/** "https://github.com/me/data.git" → "me/data" */
export const cleanRepo = (s: string) =>
  s
    .replace(/\s/g, '')
    .replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/, '');

/** Why a pasted token need not even be tried; '' = try it. Unknown shapes are tried: GitHub may change them. */
export function tokenComplaint(token: string): string {
  if (!token) return '토큰을 붙여 넣어 주세요.';
  if (/^gh[a-z]_/.test(token)) return '다른 종류의 토큰이에요. 저장소를 바꿀 수도 있는 토큰이라 받지 않아요. 위의 링크로 새로 만들어 주세요.';
  if (!/^[\x21-\x7e]+$/.test(token)) return '토큰에는 영문, 숫자, 밑줄(_)만 있어요. github_pat_로 시작하는 글자만 복사해 주세요.';
  return '';
}

/** GitHub's form for a new fine-grained token with everything filled in that has a URL parameter. Which repository it
 *  may read has none (docs.github.com, "Pre-filling fine-grained personal access token details", 2026-12). */
export function newTokenUrl(repo: string, now: number): string {
  const owner = repo.split('/')[0];
  const q = new URLSearchParams({
    // GitHub refuses the name of an older token, also when the first try of the day went wrong: date and time in Korea
    name: `Job Hunter ${new Date(now + 9 * 3_600_000).toISOString().slice(0, 16).replace(/[T:]/g, '-')}`,
    description: 'Job Hunter 앱이 문제팩을 읽을 때 써요.',
    ...(owner && { target_name: owner }),
    expires_in: String(TOKEN_DAYS),
    contents: 'read',
  });
  return `https://github.com/settings/personal-access-tokens/new?${q}`;
}
export const TOKEN_DAYS = 365;

/** "2027-12-23 01:17:10 UTC" → "2027-12-23" */
export const expiryDay = (header: string | null): string | undefined => /^\d{4}-\d{2}-\d{2}/.exec(header ?? '')?.[0];

// ---------------------------------------------------------------- requests
async function call(src: PackSource, path: string, signal?: AbortSignal): Promise<{ res: Response; body: unknown }> {
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, TIMEOUT);
  let res: Response;
  let body: unknown = null;
  try {
    res = await fetch(API + path, {
      headers: { Authorization: `Bearer ${src.token}`, Accept: 'application/vnd.github.raw+json' },
      cache: 'no-store',
      signal: ctrl.signal,
    });
    const text = await res.text();
    try {
      body = JSON.parse(text);
    } catch {
      /* the caller sees null */
    }
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new GithubError('offline', ctrl.signal.aborted ? 'GitHub가 대답하지 않아요. 연결이 좋은 곳에서 다시 시도해 주세요.' : '인터넷에 연결되어 있지 않아요. 연결을 확인하고 다시 시도해 주세요.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
  // GitHub answers with JSON: a page comes from a Wi-Fi that wants a login, and says nothing about the token
  if (res.status < 500 && body === null && /html/i.test(res.headers.get('content-type') ?? '')) {
    throw new GithubError('offline', 'GitHub 대신 다른 페이지가 열려요. 와이파이에 로그인해야 하는지 확인하거나, 와이파이를 끄고 다시 시도해 주세요.');
  }
  return { res, body };
}

const hhmm = (t: number) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: 'numeric', minute: '2-digit' }).format(t);

function limited(res: Response, body: unknown): GithubError | null {
  if (res.status !== 403 && res.status !== 429) return null;
  const wait = Number(res.headers.get('retry-after'));
  const reset = Number(res.headers.get('x-ratelimit-reset'));
  const none = res.headers.get('x-ratelimit-remaining') === '0';
  const said = String((body as { message?: unknown } | null)?.message ?? '');
  if (res.status !== 429 && !none && !wait && !/rate limit|login attempts/i.test(said)) return null;
  const at = wait ? Date.now() + wait * 1000 : none && reset ? reset * 1000 : 0;
  return new GithubError('limit', `GitHub에 너무 자주 물어봤어요. ${at ? `${hhmm(at)} 이후에` : '한 시간쯤 뒤에'} 다시 시도해 주세요.`);
}

const REFUSED = 'GitHub가 이 토큰을 받지 않아요. 덜 복사됐거나, 만료됐거나, 지워진 토큰이에요. 전체를 다시 복사하거나 새로 만들어 주세요.';
const NO_CONTENTS = '토큰에 읽기 권한이 없어요. Contents를 Read-only로 골라서 새로 만들어 주세요.';

/** The list of packs in the repository. Rejects with GithubError (Korean message, no secrets in it). */
export async function readIndex(src: PackSource, signal?: AbortSignal): Promise<IndexResult> {
  const repo = src.repo.split('/').map(encodeURIComponent).join('/');
  const { res, body } = await call(src, `/repos/${repo}/contents/index.json`, signal);
  if (res.ok) {
    const raw = body as { format?: unknown; packs?: unknown; twins?: unknown } | null;
    if (typeof raw?.format === 'string' && /^jobhunter\.index\.v(?!1$)/.test(raw.format)) {
      throw new GithubError('github', '문제팩 목록을 읽으려면 더 새로운 앱이 필요해요. 오늘 화면에서 앱을 업데이트한 뒤 다시 확인해 주세요.');
    }
    if (raw?.format !== 'jobhunter.index.v1' || !Array.isArray(raw.packs)) {
      throw new GithubError('empty', '저장소에 연결했지만 문제팩 목록(index.json)을 읽을 수 없어요. 문제팩 저장소가 맞는지 확인해 주세요.');
    }
    // apart from the packs in index.json: apps that do not know this file would call it a broken pack
    const twins = (Array.isArray(raw.twins) ? raw.twins : []).filter(isRow).filter((r) => r.id === TWINS_ID);
    return { packs: [...raw.packs.filter(isRow), ...twins], expires: expiryDay(res.headers.get('github-authentication-token-expiration')) };
  }
  const limit = limited(res, body);
  if (limit) throw limit;
  if (res.status === 401) throw new GithubError('token', REFUSED);
  if (res.status === 403) throw new GithubError('permission', NO_CONTENTS);
  if (res.status === 404 || res.status === 409) {
    if (isEmpty(res, body)) return { packs: [] };
    return whyNotFound(src, repo, signal);
  }
  throw new GithubError('github', `GitHub에 문제가 있어요 (${res.status}). 잠시 뒤에 다시 시도해 주세요.`);
}

/** The answer for a repository without a single file. It proves that the token may read. */
const isEmpty = (res: Response, body: unknown): boolean => res.status === 409 || /repository is empty/i.test(String((body as { message?: unknown } | null)?.message ?? ''));

/** GitHub answers 404 for a wrong name, a repository the token may not see, and a missing file alike. A repository
 *  that can be read but has no list yet is a good connection: GitHub shows the token only once, so it must be kept. */
async function whyNotFound(src: PackSource, repo: string, signal?: AbortSignal): Promise<IndexResult> {
  const { res } = await call(src, `/repos/${repo}`, signal);
  if (res.ok) {
    const files = await call(src, `/repos/${repo}/contents/`, signal);
    if (files.res.ok || isEmpty(files.res, files.body)) return { packs: [] };
    throw new GithubError('empty', '저장소는 찾았지만 문제팩 목록(index.json)이 보이지 않아요. 토큰의 Contents 권한이 Read-only인지, 저장소에 문제팩을 올렸는지 확인해 주세요.');
  }
  const me = await call(src, '/user', signal);
  const login = me.res.ok ? String((me.body as { login?: unknown } | null)?.login ?? '') : '';
  const owner = src.repo.split('/')[0];
  if (login && login.toLowerCase() !== owner.toLowerCase()) {
    throw new GithubError('repo', `이 토큰은 ${login} 계정의 토큰인데, 저장소 주인은 ${owner} 계정이에요. 저장소 이름을 고치거나 ${owner} 계정으로 토큰을 만들어 주세요.`);
  }
  throw new GithubError('repo', `이 토큰으로는 ${src.repo} 저장소가 보이지 않아요. 이름이 맞는지 확인하고, 맞으면 이 저장소를 골라서 토큰을 새로 만들어 주세요.`);
}

function isRow(v: unknown): v is RemotePack {
  const r = v as Partial<RemotePack> | null;
  return !!r && typeof r.id === 'string' && typeof r.version === 'number' && typeof r.file === 'string' && typeof r.title === 'string';
}
