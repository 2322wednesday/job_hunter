import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Sheet, toast } from '../components/ui';
import { cleanPetName, DEFAULT_PET_NAME, nameLength, PET_NAME_MAX, shownStage } from '../pet/pet';
import { PixelPet } from '../pet/PixelPet';
import { persistNow, useStore } from '../state/store';
import { calledLine } from './lines';

/** Enter that only finishes a Hangul syllable (Safari reports it after the composition, with key code 229). */
export const endsSyllable = (e: { key: string; keyCode: number; isComposing: boolean }): boolean => e.key === 'Enter' && (e.isComposing || e.keyCode === 229);

function Form({ onClose }: { onClose: () => void }) {
  const saved = useStore((s) => s.pet?.name);
  const stage = useStore((s) => shownStage(s.pet, s.stats.totalXp));
  const named = !!saved && saved !== DEFAULT_PET_NAME;
  const [draft, setDraft] = useState(() => (named ? saved : ''));
  const title = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const long = nameLength(draft) > PET_NAME_MAX;

  // the title, not the field: a keyboard nobody asked for would cover half of the sheet
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (long) return;
    const name = cleanPetName(draft);
    if (name !== saved) {
      useStore.getState().namePet(name);
      void persistNow();
      toast(calledLine(name));
    }
    onClose();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (endsSyllable({ key: e.key, keyCode: e.keyCode, isComposing: e.nativeEvent.isComposing })) e.preventDefault();
  };

  return (
    <form className="pet-name" onSubmit={save} noValidate>
      <PixelPet stage={stage} face="happy" bites={stage ? 0 : 3} size={96} crop={5} />
      <h2 className="pixel pet-name-t" tabIndex={-1} ref={title}>
        {named ? '이름 바꾸기' : '이름을 지어 주세요'}
      </h2>
      {/* field and button side by side: iOS keeps the focused line above the keyboard, so the button stays in sight */}
      <div className="pet-name-row">
        <input
          id={id}
          className="input"
          aria-label="햄스터 이름"
          value={draft}
          placeholder={DEFAULT_PET_NAME}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-invalid={long}
          aria-describedby={`${id}h`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="btn" disabled={long}>
          저장
        </button>
      </div>
      <p id={`${id}h`} className={`small ${long ? 'pet-bad' : 'muted'}`} role={long ? 'alert' : undefined}>
        {long ? `${PET_NAME_MAX}자까지 쓸 수 있어요. 조금 줄여 주세요.` : `${PET_NAME_MAX}자까지 쓸 수 있어요. 비워 두면 ${DEFAULT_PET_NAME}예요.`}
      </p>
    </form>
  );
}

/** Naming and renaming. Closing it keeps the name there was. */
export function NameSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="햄스터 이름">
      <Form onClose={onClose} />
    </Sheet>
  );
}
