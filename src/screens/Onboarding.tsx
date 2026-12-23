// 온보딩: hello → home screen (iPhone, not installed) → goal → name → question packs. The step is in the address
// ("?step=goal", so the browser's back button works) and remembered, the choices go into the store at once.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { GoalTier } from '../types/state';
import { ActionBar } from '../components/ActionBar';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/ui';
import { InstallSteps, needsInstall } from '../home/InstallHint';
import { iosBrowser } from '../home/install';
import { goBack, hashQuery, navigate, type Route } from '../lib/router';
import { requestPersistence } from '../lib/storage';
import { BackupRestore } from '../me/BackupSection';
import { TierPicker } from '../me/controls';
import { loadStep, saveStep, stepOf, stepsFor } from '../me/steps';
import { useLibrary } from '../pack/library';
import { DEFAULT_PET_NAME, nameLength, PET_NAME_MAX } from '../pet/pet';
import { PetFigure } from '../petui/PetFigure';
import { persistNow, useStore } from '../state/store';

const HERE = '#/onboarding';
/** the second half of a double tap must not answer the next step */
const SETTLE_MS = 450;

function finish(to: string) {
  useStore.getState().setSettings({ onboarded: true });
  void persistNow();
  void requestPersistence();
  saveStep(null);
  navigate(to, { replace: true });
}

export default function Onboarding(_: { route: Route }) {
  const onboarded = useStore((s) => s.settings.onboarded);
  const goalTier = useStore((s) => s.settings.goalTier);
  const packs = useLibrary((s) => s.packs.length);
  const [install] = useState(needsInstall);
  const [inApp] = useState(() => iosBrowser(navigator.userAgent) === 'inapp');
  const [added, setAdded] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [name, setName] = useState(() => useStore.getState().pet?.name ?? '');
  const steps = stepsFor(install);
  // read once: going back to the address without a step must not lead to the step that was just left
  const [remembered] = useState(loadStep);
  const step = stepOf(steps, hashQuery().get('step'), remembered);
  const at = steps.indexOf(step);
  const head = useRef<HTMLHeadingElement>(null);
  const shown = useRef('');
  const shownAt = useRef(0);

  // somebody comes back here with the browser's back button after everything was set up
  useEffect(() => {
    if (onboarded && location.hash.startsWith(HERE)) navigate('/', { replace: true });
  }, [onboarded]);

  const view = `${step}${added}`;
  useLayoutEffect(() => {
    if (!onboarded) saveStep(step);
    // a new step: back to the top, and screen readers start at its heading
    if (shown.current && shown.current !== view) {
      window.scrollTo(0, 0);
      head.current?.focus({ preventScroll: true });
      shownAt.current = performance.now();
    }
    shown.current = view;
  }, [step, view, onboarded]);

  const next = () => navigate(`${HERE}?step=${steps[at + 1]}`);
  const back = () => (added && step === 'install' ? setAdded(false) : goBack(`${HERE}?step=${steps[at - 1]}`));

  const keepTier = (t: GoalTier) => {
    useStore.getState().setSettings({ goalTier: t });
    void persistNow();
  };
  const tooLong = nameLength(name) > PET_NAME_MAX;
  const keepName = () => {
    if (tooLong) return;
    useStore.getState().namePet(name);
    setName(useStore.getState().pet?.name ?? '');
    void persistNow();
    next();
  };

  const settled = (then: () => void) => () => {
    if (performance.now() - shownAt.current > SETTLE_MS) then();
  };

  let title: ReactNode;
  let body: ReactNode;
  let main: ReactNode;
  let aside: ReactNode;
  const go = (label: string, onClick = next) => (
    <button type="button" className="btn block" onClick={settled(onClick)}>
      {label}
    </button>
  );
  const quiet = (label: string, onClick: () => void) => (
    <button type="button" className="btn text block" onClick={settled(onClick)}>
      {label}
    </button>
  );

  switch (step) {
    case 'hello':
      title = '하루 몇 분씩, 인적성과 역량검사';
      body = (
        <>
          <p>인적성은 유형별 문제로, 역량검사는 게임으로 연습해요. 틀린 문제는 잊을 때쯤 다시 나와요.</p>
          <p>치즈 속에는 햄스터가 한 마리 들어 있어요. 연습하면 치즈를 갉아 먹고 나와요.</p>
          <p className="small muted">혼자 연습하려고 만든 비공식 앱이에요. 시험을 만드는 회사와 관계가 없고, 실제 시험은 PC로 봐요.</p>
        </>
      );
      main = go('시작하기');
      // in Safari a restored backup would not reach the app on the home screen
      if (!install) aside = quiet('쓰던 백업 불러오기', () => setRestoring(true));
      break;

    case 'install':
      if (added) {
        title = '이제 홈 화면에서 열어 주세요';
        body = <p>이 창은 닫고 홈 화면의 Job Hunter 아이콘을 눌러 주세요. 거기서 이어서 안내할게요.</p>;
        aside = quiet('여기서 계속할게요', next);
        break;
      }
      title = '먼저 홈 화면에 추가해 주세요';
      body = (
        <>
          <p>기록과 문제팩은 앱을 연 곳에만 저장돼요. Safari에서 쓴 기록은 홈 화면 앱으로 옮겨지지 않아요.</p>
          <div className="me-ob-steps">
            <InstallSteps />
          </div>
        </>
      );
      if (!inApp) main = go('추가했어요', () => setAdded(true));
      aside = quiet('나중에 할게요', next);
      break;

    case 'goal':
      title = '하루에 얼마나 할까요?';
      body = (
        <>
          <p>목표를 못 채운 날도 문제 3개나 게임 한 판이면 연속 기록이 이어져요.</p>
          <div className="list">
            <TierPicker value={goalTier} onChange={keepTier} />
          </div>
          <p className="small muted">설정에서 언제든 바꿀 수 있어요.</p>
        </>
      );
      main = go('이만큼 할게요');
      break;

    case 'name':
      title = '햄스터 이름을 지어 주세요';
      body = (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            keepName();
          }}
        >
          <label className="field">
            <span className="small muted">이름 ({PET_NAME_MAX}자까지)</span>
            <input
              className="input"
              value={name}
              placeholder={DEFAULT_PET_NAME}
              onChange={(e) => setName(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-invalid={tooLong}
              aria-describedby="me-ob-name"
            />
          </label>
          <p id="me-ob-name" className={`small ${tooLong ? 'me-bad' : 'muted'}`} role={tooLong ? 'alert' : undefined}>
            {tooLong ? `${PET_NAME_MAX}자까지 쓸 수 있어요. 조금 줄여 주세요.` : `비워 두면 ${DEFAULT_PET_NAME}라고 부를게요. 이름은 나중에 바꿔도 돼요.`}
          </p>
        </form>
      );
      main = (
        <button type="button" className="btn block" disabled={tooLong} onClick={settled(keepName)}>
          다음
        </button>
      );
      break;

    case 'packs':
      if (packs) {
        title = '준비가 끝났어요';
        body = <p>문제팩 {packs}개가 이 휴대폰에 그대로 있어요. 바로 풀 수 있어요.</p>;
        main = go('연습하러 가기', () => finish('/'));
        break;
      }
      title = '책 문제는 문제팩으로 넣어요';
      body = (
        <>
          <p>앱에는 맛보기 문제가 조금 들어 있어요. 갖고 있는 문제집으로 만든 문제팩을 넣으면 그 책의 문제를 유형별로 풀 수 있어요.</p>
          <p>내 비공개 GitHub 저장소를 연결하거나, 받아 둔 .jhpack 파일을 고르면 돼요.</p>
        </>
      );
      main = go('문제팩 넣으러 가기', () => finish('/packs'));
      aside = quiet('나중에 넣을게요', () => finish('/'));
      break;
  }

  return (
    <div className="me-ob">
      <header className="me-ob-top">
        {at > 0 ? (
          <button type="button" className="icon-btn" aria-label="이전 단계" onClick={back}>
            <Icon name="back" />
          </button>
        ) : (
          <span className="me-ob-gap" />
        )}
        <ol className="me-ob-dots" aria-label={`${steps.length}단계 중 ${at + 1}단계`}>
          {steps.map((s, i) => (
            <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined} />
          ))}
        </ol>
        <span className="me-ob-gap" />
      </header>
      <div className="me-ob-body">
        {(step === 'hello' || step === 'name') && (
          <div className={`me-ob-pet ${step}`}>
            <PetFigure stage={0} size={step === 'hello' ? 160 : 112} />
          </div>
        )}
        <h1 className="title" tabIndex={-1} ref={head}>
          {title}
        </h1>
        {body}
      </div>
      <ActionBar className="me-ob-bar">
        {main}
        {aside}
      </ActionBar>
      <Sheet open={restoring} onClose={() => setRestoring(false)} label="백업 불러오기">
        <BackupRestore onDone={() => finish('/')} />
      </Sheet>
    </div>
  );
}
