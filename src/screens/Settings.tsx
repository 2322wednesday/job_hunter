// 설정. Every control writes to the store at once. "#/settings?section=backup" opens at the backup.
import { useEffect, useState } from 'react';
import type { AptPrefs, Settings as SettingsState } from '../types/state';
import { useScrollBack } from '../apt/hub/visit';
import { FEEDBACK_WORDS, NUMBERS_HINT, NUMBERS_WORDS, ORDER_HINT, ORDER_WORDS, TIMER_HINT, TIMER_WORDS } from '../apt/hub/words';
import { Seg, TopBar } from '../components/ui';
import { appVersion } from '../lib/platform';
import { hashQuery, type Route } from '../lib/router';
import { sfx, unlockAudio } from '../lib/sfx';
import { BackupSection } from '../me/BackupSection';
import { Block, Group, LinkRow, SwitchRow, TierPicker } from '../me/controls';
import { ReportsSection } from '../me/ReportsSection';
import { ResetSection } from '../me/ResetSection';
import { useLibrary } from '../pack/library';
import { DEFAULT_PET_NAME } from '../pet/pet';
import { NameSheet } from '../petui/NameSheet';
import { useStore } from '../state/store';

type Opt<T> = { value: T; label: string }[];
const THEME: Opt<SettingsState['theme']> = [
  { value: 'system', label: '휴대폰대로' },
  { value: 'light', label: '밝게' },
  { value: 'dark', label: '어둡게' },
];
const TEXT: Opt<SettingsState['textSize']> = [
  { value: 's', label: '작게' },
  { value: 'm', label: '보통' },
  { value: 'l', label: '크게' },
];
const COUNT: Opt<AptPrefs['count']> = [
  { value: 5, label: '5문제' },
  { value: 10, label: '10문제' },
  { value: 20, label: '20문제' },
];
const ORDER: Opt<AptPrefs['order']> = (['smart', 'random', 'book'] as const).map((value) => ({ value, label: ORDER_WORDS[value] }));
const FEEDBACK: Opt<AptPrefs['feedback']> = (['now', 'end'] as const).map((value) => ({ value, label: FEEDBACK_WORDS[value] }));
const NUMBERS: Opt<AptPrefs['numbers']> = (['new', 'book'] as const).map((value) => ({ value, label: NUMBERS_WORDS[value] }));
const TIMER: Opt<AptPrefs['timer']> = (['pace', 'exam', 'off'] as const).map((value) => ({ value, label: TIMER_WORDS[value] }));

function AptGroup() {
  const apt = useStore((s) => s.settings.apt);
  const changeable = useLibrary((s) => s.twinTypes.size > 0);
  const set = (patch: Partial<AptPrefs>) => useStore.getState().setSettings({ apt: { ...useStore.getState().settings.apt, ...patch } });
  return (
    <Group title="문제 세트">
      <Block title="문제 수">
        <Seg label="문제 수" value={apt.count} options={COUNT} onChange={(count) => set({ count })} />
      </Block>
      <Block title="순서" desc={ORDER_HINT[apt.order]}>
        <Seg label="순서" value={apt.order} options={ORDER} onChange={(order) => set({ order })} />
      </Block>
      <Block title="해설">
        <Seg label="해설" value={apt.feedback} options={FEEDBACK} onChange={(feedback) => set({ feedback })} />
      </Block>
      <Block title="시간" desc={TIMER_HINT[apt.timer]}>
        <Seg label="시간" value={apt.timer} options={TIMER} onChange={(timer) => set({ timer })} />
      </Block>
      {changeable && (
        <Block title="다시 푸는 수리 문제" desc={NUMBERS_HINT[apt.numbers]}>
          <Seg label="다시 푸는 수리 문제" value={apt.numbers} options={NUMBERS} onChange={(numbers) => set({ numbers })} />
        </Block>
      )}
    </Group>
  );
}

export default function Settings({ route }: { route: Route }) {
  const { goalTier, theme, textSize, sound } = useStore((s) => s.settings);
  const set = useStore((s) => s.setSettings);
  const pet = useStore((s) => s.pet?.name) ?? DEFAULT_PET_NAME;
  const packs = useLibrary((s) => s.packs.length);
  const [naming, setNaming] = useState(false);

  const [toBackup] = useState(() => hashQuery().get('section') === 'backup');
  useScrollBack(route.path, !toBackup);
  useEffect(() => {
    if (toBackup) document.getElementById('backup')?.scrollIntoView({ block: 'start' });
  }, [toBackup]);

  return (
    <div className="me-settings">
      <TopBar title="설정" back="/me" />
      <Group title="하루 목표">
        <TierPicker value={goalTier} onChange={(t) => set({ goalTier: t })} />
      </Group>
      <AptGroup />
      <Group title="화면과 소리">
        <Block title="화면 색">
          <Seg label="화면 색" value={theme} options={THEME} onChange={(v) => set({ theme: v })} />
        </Block>
        <Block title="문제 글자 크기">
          <Seg label="문제 글자 크기" value={textSize} options={TEXT} onChange={(v) => set({ textSize: v })} />
          <div className="q me-sample">
            <div className="q-stem">혼자 하면 A는 6일, B는 12일이 걸리는 일을 둘이 함께 하면 며칠이 걸리는가?</div>
          </div>
        </Block>
        <SwitchRow
          title="효과음"
          desc="무음 모드에서는 나지 않아요."
          checked={sound}
          onChange={(v) => {
            set({ sound: v });
            if (!v) return;
            unlockAudio();
            sfx.correct();
          }}
        />
      </Group>
      <Group title="Hamchiz와 문제팩">
        <LinkRow title="햄스터 이름" value={pet} onClick={() => setNaming(true)} />
        <LinkRow title="문제팩" value={packs ? `${packs}개` : '맛보기만'} href="#/packs" />
      </Group>
      <BackupSection />
      <ReportsSection />
      <Group title="앱 정보">
        <Block title={`Job Hunter ${appVersion()}`} desc="혼자 연습하려고 만든 비공식 앱이에요. 시험을 만드는 회사와 관계가 없고, 실제 시험은 PC로 봐요." />
        <LinkRow title="진단" desc="저장 공간과 문제팩이 잘 있는지 확인해요." href="#/diagnostics" />
      </Group>
      <ResetSection />
      <NameSheet open={naming} onClose={() => setNaming(false)} />
    </div>
  );
}
