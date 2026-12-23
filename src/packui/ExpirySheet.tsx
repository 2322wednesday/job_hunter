import { useState } from 'react';
import { Sheet } from '../components/ui';
import { dayKey } from '../lib/dates';
import { dayKo, EXPIRY_NOTICE, realDay } from './logic';
import { setExpiry, usePackUi } from './store';

/** GitHub does not show browsers the end of a token, so the learner may correct our guess. */
export function ExpirySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} label="토큰 만료일">
      <Form onClose={onClose} />
    </Sheet>
  );
}

function Form({ onClose }: { onClose: () => void }) {
  const expires = usePackUi((s) => s.meta.expires);
  const [day, setDay] = useState(expires?.day ?? '');
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (!realDay(day)) return;
        setExpiry(day);
        onClose();
      }}
    >
      <h2 className="h2">토큰 만료일</h2>
      <p className="muted">
        {expires
          ? expires.sure
            ? '토큰을 만들 때 고른 날짜와 다르면 고쳐 주세요.'
            : `링크에 넣어 둔 1년으로 계산하면 ${dayKo(expires.day)}이에요. 다르게 골랐으면 고쳐 주세요.`
          : 'GitHub가 앱에 알려 주지 않는 날짜예요. 토큰을 만들 때 고른 날짜를 적어 주세요.'}{' '}
        {EXPIRY_NOTICE}일 전부터 알려 드려요.
      </p>
      <input className="input" type="date" aria-label="만료일" value={day} min={dayKey()} onChange={(e) => setDay(e.target.value)} />
      <button type="submit" className="btn block" disabled={!realDay(day)}>
        저장
      </button>
      <button
        type="button"
        className="btn text block"
        onClick={() => {
          if (expires) setExpiry(null);
          onClose();
        }}
      >
        {expires ? '알림 받지 않기' : '나중에 할게요'}
      </button>
    </form>
  );
}
