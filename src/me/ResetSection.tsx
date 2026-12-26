// 초기화: first what goes and what stays, then once more.
import { useRef, useState } from 'react';
import { confirmSheet, Sheet, toast } from '../components/ui';
import { dayKey, formatKoDate } from '../lib/dates';
import { useLibrary } from '../pack/library';
import { TWINS_ID } from '../pack/twins';
import { disconnect, openPackUi } from '../packui/store';
import { useStore } from '../state/store';
import { Block, Group } from './controls';

/** Small things screens remember (never the keys of other apps on the same origin). */
function clearLocal() {
  for (const store of [localStorage, sessionStorage]) {
    try {
      for (const k of Object.keys(store)) if (k.startsWith('job-hunter')) store.removeItem(k);
    } catch {
      /* nothing kept */
    }
  }
}

async function reset(packsToo: boolean): Promise<void> {
  if (packsToo) {
    // packs first: if one cannot be deleted, the records are still there and the learner can try again
    await openPackUi();
    await disconnect();
    const { packs, remove } = useLibrary.getState();
    for (const id of [...packs.map((p) => p.pack.id), TWINS_ID]) await remove(id);
  }
  clearLocal();
  await useStore.getState().resetAll();
  void useLibrary.getState().load(); // sample questions stay among the packs only while they have a record
}

export function ResetSection() {
  const [open, setOpen] = useState(false);
  const busy = useRef(false);
  const packs = useLibrary((s) => s.packs.length);
  const last = useStore((s) => s.lastBackupAt);

  const go = async (packsToo: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setOpen(false);
    try {
      const yes = await confirmSheet({
        title: packsToo ? '기록과 문제팩을 모두 지울까요?' : '기록을 모두 지울까요?',
        body: `되돌릴 수 없어요. ${last ? `마지막 백업은 ${formatKoDate(dayKey(last))}이에요.` : '아직 백업한 적이 없어요.'}`,
        ok: packsToo ? '모두 지우기' : '기록 지우기',
        cancel: '그만두기',
        tone: 'bad',
      });
      if (!yes) return;
      await reset(packsToo);
      toast(packsToo ? '모두 지웠어요' : '기록을 지웠어요');
    } catch {
      toast('다 지우지 못했어요. 앱을 다시 열고 한 번 더 해 주세요.', 4000);
    } finally {
      busy.current = false;
    }
  };

  return (
    <Group title="초기화">
      <Block desc="처음부터 다시 시작하고 싶을 때만 쓰세요. 무엇을 지울지 고르고, 한 번 더 확인해요.">
        <button type="button" className="btn ghost block me-danger" onClick={() => setOpen(true)}>
          기록 지우기
        </button>
      </Block>
      <Sheet open={open} onClose={() => setOpen(false)} label="무엇을 지울까요?">
        <div className="stack">
          <h2 className="h2">무엇을 지울까요?</h2>
          <button type="button" className="card tap" onClick={() => void go(false)}>
            <span className="h3 me-line">기록만</span>
            <span className="small muted">
              푼 기록, XP, 메모, 북마크, 설정과 Hamchiz가 지워져요. {packs ? `문제팩 ${packs}개와 GitHub 연결은 그대로 남아요.` : 'GitHub 연결은 그대로 남아요.'}
            </span>
          </button>
          <button type="button" className="card tap" onClick={() => void go(true)}>
            <span className="h3 me-line">문제팩까지</span>
            <span className="small muted">
              기록과 함께 {packs ? `문제팩 ${packs}개와 ` : ''}GitHub 연결에 쓴 토큰도 지워져요. 책 문제를 다시 풀려면 문제팩을 새로 받아야 해요.
            </span>
          </button>
          <button type="button" className="btn text" onClick={() => setOpen(false)}>
            그만두기
          </button>
        </div>
      </Sheet>
    </Group>
  );
}
