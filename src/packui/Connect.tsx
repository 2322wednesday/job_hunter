// "#/packs?do=connect": from nothing to a working read-only token, for somebody who has never made one.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icon';
import { toast, TopBar } from '../components/ui';
import { isIos } from '../lib/platform';
import { goBack } from '../lib/router';
import { PackError } from '../pack/format';
import { guessRepo, validRepo } from '../pack/remote';
import { cleanRepo, cleanToken, newTokenUrl, tokenComplaint } from './github';
import { connect, noteLink, usePackUi } from './store';

export function Connect() {
  const current = usePackUi((s) => s.repo);
  const [repo, setRepo] = useState(() => current ?? guessRepo());
  const [editRepo, setEditRepo] = useState(() => !repo);
  const [token, setToken] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const running = useRef<AbortController | null>(null);
  const alertRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => {
    if (error) alertRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  const target = cleanRepo(repo);
  const known = validRepo(target);
  const name = known ? target.split('/')[1] : 'job_hunter_data';
  const url = () => newTokenUrl(known ? target : '', Date.now());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (running.current) return;
    const t = cleanToken(token);
    const wrong = known ? tokenComplaint(t) : '저장소 이름을 "계정/저장소" 모양으로 적어 주세요.';
    setError(wrong);
    if (wrong) return;
    const ctrl = (running.current = new AbortController());
    setBusy(true);
    try {
      await connect(target, t, ctrl.signal);
      setToken('');
      toast(usePackUi.getState().meta.index.length ? '연결했어요' : '연결했어요. 저장소에 아직 문제팩이 없어요.', 3200);
      goBack('/packs');
    } catch (err) {
      if (!ctrl.signal.aborted) setError(err instanceof PackError ? err.message : '연결하지 못했어요. 다시 시도해 주세요.');
    } finally {
      running.current = null;
      setBusy(false);
    }
  };

  const copy = () =>
    navigator.clipboard.writeText(url()).then(
      () => {
        noteLink();
        toast('주소를 복사했어요. Safari에 붙여 넣어 주세요.');
      },
      () => toast('복사하지 못했어요. 위의 버튼으로 열어 주세요.'),
    );

  return (
    <div className="pk">
      <TopBar back="/packs" title={current ? '토큰 바꾸기' : '저장소 연결하기'} />
      <p className="muted">
        내 문제팩은 GitHub의 비공개 저장소에 있어요. 그 저장소를 읽기만 하는 열쇠, 토큰을 한 번 만들면 돼요. 3분쯤 걸려요.
      </p>

      <form onSubmit={submit} noValidate>
        <div className="pk-repo">
          {editRepo ? (
            <label className="field">
              <span className="h3">문제팩 저장소</span>
              <input
                className="input"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="계정/job_hunter_data"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="url"
              />
            </label>
          ) : (
            <div className="spread">
              <div>
                <div className="small muted">문제팩 저장소</div>
                <div className="pk-mono">{target}</div>
              </div>
              <button type="button" className="btn text" onClick={() => setEditRepo(true)}>
                고치기
              </button>
            </div>
          )}
        </div>

        <ol className="pk-steps">
          <li>
            <h2 className="h3">GitHub에서 새 토큰 화면 열기</h2>
            <p>로그인하라고 하면 로그인해 주세요. 이름, 1년 기간, 읽기 권한은 미리 채워 뒀어요.</p>
            <a
              className="btn ghost block"
              href={url()}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                e.currentTarget.href = url(); // the page may have been open since the first try
                noteLink();
              }}
            >
              토큰 화면 열기 <Icon name="external" />
            </a>
            {isIos() && (
              <button type="button" className="btn text pk-copy" onClick={copy}>
                Safari에서 열고 싶으면 주소 복사
              </button>
            )}
          </li>
          <li>
            <h2 className="h3">저장소 하나만 고르기</h2>
            <p>
              <b>Repository access</b>에서 <b>Only select repositories</b>를 누르고, 그 아래 목록에서 <b>{name}</b>만 골라요.
            </p>
          </li>
          <li>
            <h2 className="h3">권한 확인하기</h2>
            <p>
              <b>Permissions</b>에 <b>Contents</b>가 <b className="pk-nb">Read-only</b>로 있으면 돼요. 없으면 <b>+</b>(Add permissions)를 눌러 Contents를 <span className="pk-nb">Read-only</span>로 골라 주세요. 함께 있는 Metadata는 그대로 두세요.
            </p>
          </li>
          <li>
            <h2 className="h3">만들고 복사하기</h2>
            <p>
              맨 아래 <b>Generate token</b>을 눌러요. 확인 창이 뜨면 거기서도 한 번 더 눌러요. <b>github_pat_</b>로 시작하는 글자가 나오면 복사해요. 이 글자는 한 번만 보여 줘요. 복사했으면 GitHub 화면을 닫고 여기로 돌아와요.
            </p>
          </li>
          <li>
            <h2 className="h3">
              <label htmlFor="pk-token">여기에 붙여 넣기</label>
            </h2>
            <div className="pk-token">
              <input
                id="pk-token"
                className="input"
                type={show ? 'text' : 'password'}
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  setError('');
                }}
                placeholder="github_pat_…"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="go"
                aria-describedby={error ? 'pk-error' : undefined}
                aria-invalid={!!error || undefined}
              />
              <button type="button" className="icon-btn" aria-label={show ? '토큰 가리기' : '토큰 보기'} aria-pressed={show} onClick={() => setShow(!show)}>
                <Icon name={show ? 'eyeOff' : 'eye'} />
              </button>
            </div>
            {error && (
              <p className="pk-error" id="pk-error" role="alert" ref={alertRef}>
                {error}
              </p>
            )}
            <button type="submit" className="btn block" aria-disabled={busy}>
              {busy ? '확인하는 중…' : '연결하기'}
            </button>
          </li>
        </ol>
      </form>

      <p className="small muted pk-safe">
        <Icon name="lock" />
        <span>토큰은 이 휴대폰에만 저장되고 백업 파일에도 들어가지 않아요. 위의 설정대로 만들면 이 저장소를 읽을 수만 있고 아무것도 바꾸지 못해요. 같은 github.io 주소의 다른 앱도 이 토큰을 읽을 수 있으니, 꼭 저장소 하나만 고른 읽기 전용 토큰을 넣어 주세요. 문제팩 화면에서 언제든 연결을 끊거나 토큰을 바꿀 수 있어요.</span>
      </p>
    </div>
  );
}
