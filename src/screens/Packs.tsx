// "#/packs": question packs on this phone, the private repository they come from, and import from a file.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../components/Icon';
import { confirmSheet, EmptyState, toast, TopBar } from '../components/ui';
import { InstallHint } from '../home/InstallHint';
import { hashQuery, type Route } from '../lib/router';
import { dayKey, diffDays } from '../lib/dates';
import { formatBytes, isIos, isStandalone, prefersReducedMotion } from '../lib/platform';
import { useLibrary } from '../pack/library';
import type { InstalledPack } from '../pack/storage';
import { useStore } from '../state/store';
import { Connect } from '../packui/Connect';
import { ExpirySheet } from '../packui/ExpirySheet';
import { JobCard } from '../packui/JobCard';
import { dayKo, EXPIRY_NOTICE, expiryText, isTwins, updatesOf, whenKo, type Update } from '../packui/logic';
import { checkNow, currentUpdates, disconnect, fetchPacks, importFiles, openPackUi, quietCheck, removeInstalled, usePackUi } from '../packui/store';

const CONNECT = '#/packs?do=connect';

export default function Packs(_: { route: Route }) {
  const connecting = hashQuery().get('do') === 'connect';
  const ready = usePackUi((s) => s.ready);
  const status = useLibrary((s) => s.status);
  useEffect(() => {
    void openPackUi();
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [connecting]);
  if (!ready || status === 'loading') return <TopBar back="/me" title="문제팩" />;
  return connecting ? <Connect /> : <Overview failed={status === 'error'} />;
}

function Overview({ failed }: { failed: boolean }) {
  const packs = useLibrary((s) => s.packs);
  const twinFile = useLibrary((s) => s.twinFile);
  const { repo, meta, job } = usePackUi();
  const [anyway, setAnyway] = useState(false);
  useEffect(() => {
    void quietCheck();
  }, []);

  const wrongPlace = isIos() && !isStandalone();
  // first things first: whoever fills Safari with packs has to do it again in the app
  if (wrongPlace && !packs.length && !repo && !anyway) {
    return (
      <div className="pk">
        <TopBar back="/me" title="문제팩" />
        <SafariNote />
        <button type="button" className="btn text block" onClick={() => setAnyway(true)}>
          그래도 Safari에 받을래요
        </button>
      </div>
    );
  }

  const updates = updatesOf(repo ? meta.index : [], packs, meta.removed, twinFile);
  // a finished download stays until it is closed, maybe for days: what came up since then must not hide behind it
  const open = new Set(job?.items.filter((i) => i.row && i.state !== 'done').map((i) => i.key));
  const next = !job || (!job.running && repo && !(open.size && meta.problem));
  return (
    <div className="pk">
      <TopBar back="/me" title="문제팩" />
      {wrongPlace && <SafariNote />}
      {failed && (
        <EmptyState icon="alert" title="받아 둔 문제팩을 읽지 못했어요">
          <p>앱을 다시 열면 대부분 해결돼요. 그래도 안 되면 문제팩을 다시 받아 주세요. 푼 기록은 남아 있어요.</p>
          <button type="button" className="btn small" onClick={() => location.reload()}>
            다시 열기
          </button>
        </EmptyState>
      )}
      {job && <JobCard job={job} />}
      {next && <NextStep repo={repo} updates={updates.filter((u) => !open.has(u.row.id))} empty={!packs.length && !failed} />}
      <Installed packs={packs} />
      {repo && <Repository repo={repo} waiting={updates.some((u) => !u.removed)} />}
      <FileImport />
    </div>
  );
}

const SafariNote = () => <InstallHint why="문제팩은 홈 화면 앱에서 받아 주세요. Safari와 홈 화면 앱은 저장 공간이 따로라서, 여기에서 받은 문제팩은 홈 화면 앱에 나오지 않아요." />;

// ---------------------------------------------------------------- the one next step
function NextStep({ repo, updates, empty }: { repo: string | null; updates: Update[]; empty: boolean }) {
  const { problem, expires, linkAt } = usePackUi((s) => s.meta);
  const today = dayKey();
  if (!repo) {
    return (
      <section className={empty ? 'card pk-now' : 'card flat pk-now'}>
        <h2 className="h2">{empty ? '아직 맛보기 문제만 있어요' : '새 문제팩을 자동으로 받을 수 있어요'}</h2>
        <p className="muted">문제팩을 넣어 둔 내 GitHub 저장소를 한 번 연결하면, 책 문제를 받고 새 버전도 알려 드려요.</p>
        <a className={`btn block ${empty ? '' : 'ghost'}`} href={CONNECT}>
          {linkAt && Date.now() - linkAt < 3_600_000 ? '이어서 연결하기' : '저장소 연결하기'}
        </a>
      </section>
    );
  }
  if (problem) {
    return (
      <section className="card pk-now" role="alert">
        <h2 className="h2">{problem.kind === 'token' ? '토큰을 새로 만들어야 해요' : '저장소를 읽지 못했어요'}</h2>
        <p className="muted">{problem.kind === 'token' ? '토큰이 만료됐거나 GitHub에서 지워졌어요.' : problem.text} 받아 둔 문제팩은 그대로 쓸 수 있어요.</p>
        <a className="btn block" href={CONNECT}>
          {problem.kind === 'token' ? '새 토큰 만들기' : '연결 다시 하기'}
        </a>
      </section>
    );
  }
  const wanted = updates.filter((u) => !u.removed);
  const soon = expires && diffDays(today, expires.day) <= EXPIRY_NOTICE;
  return (
    <>
      {soon && (
        <section className="card pk-now">
          <h2 className="h2">{expiryText(expires.day, today)}</h2>
          <p className="muted">미리 새로 만들어 두면 문제팩을 계속 받을 수 있어요. 이미 받은 문제팩은 만료돼도 남아 있어요.</p>
          <a className={`btn block ${wanted.length ? 'ghost' : ''}`} href={CONNECT}>
            새 토큰 만들기
          </a>
        </section>
      )}
      {updates.length > 0 && <Waiting updates={updates} wanted={wanted} />}
    </>
  );
}

function Waiting({ updates, wanted }: { updates: Update[]; wanted: Update[] }) {
  const size = wanted.reduce((n, u) => n + (u.row.bytes || 0), 0);
  return (
    <section>
      <h2 className="section-title">{wanted.length ? '받을 수 있는 문제팩' : '지웠던 문제팩'}</h2>
      <div className="list">
        {updates.map((u) => (
          <div className="li" key={u.row.id}>
            <div className="grow">
              <div className="h3">{u.row.title}</div>
              <div className="small muted num">
                {u.from !== undefined ? `새 버전 ${u.row.version}` : isTwins(u.row) ? '빠른 풀이와 새 숫자' : u.removed ? '지웠던 문제팩' : '새 문제팩'} · {u.row.questions}문제 · {formatBytes(u.row.bytes)}
              </div>
            </div>
            <button type="button" className="icon-btn" aria-label={`${u.row.title} 받기`} onClick={() => void fetchPacks([u.row])}>
              <Icon name="download" />
            </button>
          </div>
        ))}
      </div>
      {wanted.length > 0 && (
        <button type="button" className="btn block pk-gap" onClick={() => void fetchPacks(wanted.map((u) => u.row))}>
          {wanted.length === 1 ? '받기' : `${wanted.length}개 모두 받기`} · {formatBytes(size)}
        </button>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- on this phone
function Installed({ packs }: { packs: InstalledPack[] }) {
  const busy = usePackUi((s) => !!s.job?.running);
  const twins = useLibrary((s) => s.twinFile);
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    navigator.storage
      ?.estimate?.()
      .then((e) => alive && setLeft(e.quota ? e.quota - (e.usage ?? 0) : null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [packs, twins]);
  if (!packs.length) return null;
  const now = Date.now();

  const remove = async (p: InstalledPack) => {
    const run = useStore.getState().run;
    const lib = useLibrary.getState().questions;
    const open = run && !run.done && run.qids.some((id) => lib.get(id)?.pack === p.pack.id);
    const yes = await confirmSheet({
      title: `${p.pack.title}, 지울까요?`,
      body: `문제와 그림만 지워요. 푼 기록, 오답, 메모는 남고, 다시 받으면 이어서 볼 수 있어요.${open ? ' 지금 풀던 세트에 이 책 문제가 있어서, 지우면 이어 풀 수 없어요.' : ''}`,
      ok: '지우기',
      tone: 'bad',
    });
    if (!yes) return;
    try {
      await removeInstalled(p.pack.id);
      toast('문제팩을 지웠어요. 기록은 남아 있어요.');
    } catch {
      toast('지우지 못했어요. 앱을 다시 열고 한 번 더 해 주세요.');
    }
  };

  return (
    <section>
      <h2 className="section-title">이 휴대폰에 있는 문제팩</h2>
      <div className="list">
        {packs.map((p) => (
          <div className="li" key={p.pack.id}>
            <div className="grow">
              <div className="h3">{p.pack.title}</div>
              <div className="small muted num">
                {p.pack.questions.length}문제 · {formatBytes(p.bytes)}
              </div>
              <div className="small muted num">
                버전 {p.pack.version} · {whenKo(p.installedAt, now)} 받음
              </div>
            </div>
            <button type="button" className="icon-btn" aria-label={`${p.pack.title} 지우기`} disabled={busy} onClick={() => void remove(p)}>
              <Icon name="trash" />
            </button>
          </div>
        ))}
        {twins && (
          <div className="li">
            <div className="grow">
              <div className="h3">{twins.title}</div>
              <div className="small muted num">
                문제 {twins.questions}개{twins.quick > 0 && ` · 풀이 ${twins.quick}개`} · {formatBytes(twins.bytes)}
              </div>
              <div className="small muted num">
                버전 {twins.version} · {whenKo(twins.installedAt, now)} 받음
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="small muted num pk-foot">
        문제팩이 쓰는 공간 {formatBytes(packs.reduce((n, p) => n + p.bytes, twins?.bytes ?? 0))}
        {left !== null && ` · 더 쓸 수 있는 공간 약 ${formatBytes(left)}`}
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- the private repository
function Repository({ repo, waiting }: { repo: string; waiting: boolean }) {
  const { meta, checking, checkError, job } = usePackUi();
  const [expiry, setExpiryOpen] = useState(false);
  const now = Date.now();
  const cut = async () => {
    const yes = await confirmSheet({
      title: '저장소 연결을 끊을까요?',
      body: '이 휴대폰에서 토큰을 지워요. 받은 문제팩과 기록은 그대로예요. GitHub에 있는 토큰까지 없애려면 GitHub의 토큰 목록에서 Delete를 눌러 주세요.',
      ok: '연결 끊기',
      tone: 'bad',
    });
    if (!yes) return;
    try {
      await disconnect();
      toast('연결을 끊었어요');
    } catch {
      toast('토큰을 지우지 못했어요. 앱을 다시 열고 한 번 더 해 주세요.');
    }
  };
  // what was found stands at the top of the page, this button near its end
  const check = async () => {
    await checkNow();
    const { checkError: failed, meta: found, repo: still } = usePackUi.getState();
    if (!still || !location.hash.startsWith('#/packs')) return;
    if (found.problem || (!failed && currentUpdates().some((u) => !u.removed))) window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    else if (!failed) toast(found.index.length ? '모두 최신이에요' : '저장소에 문제팩이 없어요');
  };
  const last = meta.checkedAt ? `${whenKo(meta.checkedAt, now)}에 확인` : '아직 확인하지 않았어요';
  return (
    <section>
      <h2 className="section-title">연결된 저장소</h2>
      <div className="list">
        <div className="li">
          <div className="grow">
            <div className="pk-mono">{repo}</div>
            <div className="small muted num" role="status">
              {checking ? '확인하는 중…' : `${last}${meta.checkedAt && !waiting && !meta.problem ? (meta.index.length ? ' · 모두 최신이에요' : ' · 저장소에 문제팩이 없어요') : ''}`}
            </div>
          </div>
        </div>
        <Row label="토큰 만료일" value={meta.expires ? `${dayKo(meta.expires.day)}${meta.expires.sure ? '' : ' (예상)'}` : '적어 두면 미리 알려 드려요'} onClick={() => setExpiryOpen(true)} />
        <a className="li" href={CONNECT}>
          <span className="grow h3">토큰 바꾸기</span>
          <Chev />
        </a>
        <button type="button" className="li" onClick={() => void cut()}>
          <span className="grow h3">연결 끊기</span>
          <Chev />
        </button>
      </div>
      {checkError && !meta.problem && (
        <p className="pk-error pk-gap" role="alert">
          {checkError}
        </p>
      )}
      <button type="button" className="btn ghost block pk-gap" disabled={checking || job?.running} onClick={() => void check()}>
        <Icon name="refresh" /> 업데이트 확인
      </button>
      <ExpirySheet open={expiry} onClose={() => setExpiryOpen(false)} />
    </section>
  );
}

const Chev = () => (
  <span className="chev">
    <Icon name="chev" />
  </span>
);

function Row({ label, value, onClick }: { label: string; value: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="li" onClick={onClick}>
      <span className="grow">
        <span className="h3 pk-block">{label}</span>
        <span className="small muted num">{value}</span>
      </span>
      <Chev />
    </button>
  );
}

// ---------------------------------------------------------------- from a file
function FileImport() {
  const input = useRef<HTMLInputElement>(null);
  const busy = usePackUi((s) => !!s.job?.running);
  const older = (title: string, have: number, file: number) =>
    confirmSheet({ title: '더 오래된 파일이에요', body: `${title} · 이 휴대폰: 버전 ${have} · 파일: 버전 ${file}. 오래된 버전으로 바꿀까요?`, ok: '바꾸기' });
  return (
    <section>
      <h2 className="section-title">파일로 넣기</h2>
      <p className="small muted pk-foot">컴퓨터에서 받은 .jhpack 파일이 있으면 저장소 연결 없이 넣을 수 있어요.</p>
      {/* no accept: iOS does not know .jhpack and would grey the file out */}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label="문제팩 파일"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ''; // the same file can be chosen again
          if (!files.length) return;
          window.scrollTo(0, 0);
          void importFiles(files, older);
        }}
      />
      <button type="button" className="btn ghost block pk-gap" disabled={busy} onClick={() => input.current?.click()}>
        파일 고르기
      </button>
    </section>
  );
}
