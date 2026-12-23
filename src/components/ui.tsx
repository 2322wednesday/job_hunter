// Shared UI primitives.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import type { Module } from '../types/state';
import { goBack, type Route, type RouteName } from '../lib/router';
import { Icon, type IconName } from './Icon';

// ---------------------------------------------------------------- bars
export function TopBar({ title, back, right }: { title?: ReactNode; /** route used when there is no in-app history */ back?: string; right?: ReactNode }) {
  return (
    <header className="topbar">
      {back !== undefined && (
        <button type="button" className="icon-btn" aria-label="뒤로" onClick={() => goBack(back)}>
          <Icon name="back" />
        </button>
      )}
      <h1 className="tb-title">{title}</h1>
      {right}
    </header>
  );
}

const TABS: { to: string; label: string; icon: IconName; m?: Module; routes: RouteName[] }[] = [
  { to: '#/', label: '오늘', icon: 'home', routes: ['today'] },
  { to: '#/apt', label: '인적성', icon: 'apt', m: 'apt', routes: ['apt', 'aptType', 'aptArea', 'question', 'notes'] },
  { to: '#/games', label: '역검', icon: 'game', m: 'game', routes: ['games', 'game'] },
  { to: '#/abc', label: '알파벳', icon: 'abc', m: 'abc', routes: ['abc'] },
  { to: '#/me', label: '나', icon: 'user', routes: ['me', 'settings', 'packs', 'diagnostics'] },
];

/** ms in which the tab bar is deaf after it came up */
const TAB_DEAF = 400;

export function TabBar({ route }: { route: Route }) {
  // it appears under the finger when a full-screen page closes: the second half of a double tap is not for it
  const [born] = useState(() => performance.now());
  return (
    <div className="tabbar" onClickCapture={(e) => performance.now() - born < TAB_DEAF && e.preventDefault()}>
      <nav aria-label="주요 메뉴">
        {TABS.map((t) => {
          const on = t.routes.includes(route.name);
          return (
            <a key={t.to} href={t.to} data-m={t.m} className={`tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
              <Icon name={t.icon} />
              <span>{t.label}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}

// ---------------------------------------------------------------- bottom sheet
/** what had the focus on the page before the first sheet came up: a sheet that opens another one goes away itself */
let opener: Element | null = null;

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  /** asked for before the sheet is there: a title or field in it takes the focus before the effect below runs */
  const before = useRef<Element | null>(null);
  if (open && !box.current) {
    before.current = document.activeElement;
    if (!before.current?.closest('.sheet')) opener = before.current;
  }
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const page = document.getElementById('root');
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true }); // unless something in it took it
    page?.setAttribute('inert', '');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    const onBack = () => close.current();
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onBack);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onBack);
      if (!document.querySelector('.sheet')) page?.removeAttribute('inert');
      const back = before.current?.isConnected ? before.current : opener;
      if (back instanceof HTMLElement) back.focus({ preventScroll: true });
    };
  }, [open]);
  if (!open) return null;
  // into <body>: an ancestor with a transform would trap the fixed sheet
  return createPortal(
    <>
      <div className="scrim" onClick={onClose} />
      <div ref={box} className="sheet" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        <div className="grabber" />
        {children}
      </div>
    </>,
    document.body,
  );
}

// ---------------------------------------------------------------- confirm (promise API)
interface ConfirmOpts {
  title: string;
  body?: ReactNode;
  ok?: string;
  cancel?: string;
  tone?: 'ok' | 'bad' | '';
}
const useConfirm = create<{ opts: ConfirmOpts | null; resolve: ((v: boolean) => void) | null }>()(() => ({ opts: null, resolve: null }));

/** `await confirmSheet({title, body, ok})` → true when confirmed. */
export function confirmSheet(opts: ConfirmOpts): Promise<boolean> {
  useConfirm.getState().resolve?.(false);
  return new Promise((resolve) => useConfirm.setState({ opts, resolve }));
}
function settle(v: boolean) {
  useConfirm.getState().resolve?.(v);
  useConfirm.setState({ opts: null, resolve: null });
}
const dismiss = () => settle(false);

/** Mounted once in App. */
export function ConfirmHost() {
  const opts = useConfirm((s) => s.opts);
  return (
    <Sheet open={!!opts} onClose={dismiss} label={opts?.title}>
      {opts && (
        <div className="stack">
          <h2 className="h2">{opts.title}</h2>
          {opts.body && <div className="muted">{opts.body}</div>}
          <div className="row" style={{ alignItems: 'stretch', marginTop: 4 }}>
            <button type="button" className="btn ghost grow" onClick={dismiss}>
              {opts.cancel ?? '취소'}
            </button>
            <button type="button" className={`btn grow ${opts.tone ?? ''}`} onClick={() => settle(true)}>
              {opts.ok ?? '확인'}
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------- toast
const useToast = create<{ msg: string | null }>()(() => ({ msg: null }));
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string, ms = 2600) {
  clearTimeout(toastTimer);
  useToast.setState({ msg });
  toastTimer = setTimeout(() => useToast.setState({ msg: null }), ms);
}
export function ToastHost() {
  const msg = useToast((s) => s.msg);
  // into <body>: while a sheet is open the page is inert, and nothing in it would be read out
  return createPortal(
    <div role="status" aria-live="polite">
      {msg && <div className="toast">{msg}</div>}
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- small widgets
export function ProgressBar({ value, max = 1, thin, tone = '', label }: { value: number; max?: number; thin?: boolean; tone?: 'ok' | ''; label?: string }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  return (
    <div className={`progress ${thin ? 'thin' : ''} ${tone}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Segmented choice between 2-4 short options. */
export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Horizontally scrolling filter chips. */
export function Chips<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={`chip ${o.value === value ? 'on' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <input type="checkbox" role="switch" className="switch" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} />;
}

export function EmptyState({ icon = 'info', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <Icon name={icon} size={36} />
      <div className="h3">{title}</div>
      {children && <div className="small">{children}</div>}
    </div>
  );
}
