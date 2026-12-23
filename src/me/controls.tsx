// Rows of the settings page.
import type { ReactNode } from 'react';
import type { GoalTier } from '../types/state';
import { Icon } from '../components/Icon';
import { TIERS } from '../lib/gamify';

export function Group({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="me-group">
      <h2 className="section-title">{title}</h2>
      <div className="list">{children}</div>
    </section>
  );
}

/** A row with its control below the words. */
export function Block({ title, desc, children }: { title?: ReactNode; desc?: ReactNode; children?: ReactNode }) {
  return (
    <div className="me-block">
      {(title || desc) && (
        <div>
          {title && <div className="me-t">{title}</div>}
          {desc && <div className="me-d">{desc}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

function Text({ title, desc }: { title: ReactNode; desc?: ReactNode }) {
  return (
    <span className="grow">
      <span className="me-t">{title}</span>
      {desc && <span className="me-d">{desc}</span>}
    </span>
  );
}

/** Opens another screen (href) or a sheet (onClick). */
export function LinkRow({ title, desc, value, href, onClick }: { title: ReactNode; desc?: ReactNode; value?: ReactNode; href?: string; onClick?: () => void }) {
  const inner = (
    <>
      <Text title={title} desc={desc} />
      {value !== undefined && <span className="muted num me-v">{value}</span>}
      <Icon name="chev" />
    </>
  );
  return href ? (
    <a className="li me-link" href={href}>
      {inner}
    </a>
  ) : (
    <button type="button" className="li me-link" onClick={onClick}>
      {inner}
    </button>
  );
}

/** The whole row is the switch. */
export function SwitchRow({ title, desc, checked, onChange }: { title: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="li me-switch">
      <Text title={title} desc={desc} />
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function TierPicker({ value, onChange }: { value: GoalTier; onChange: (t: GoalTier) => void }) {
  return (
    <div className="me-tiers" role="radiogroup" aria-label="하루 목표">
      {(Object.keys(TIERS) as GoalTier[]).map((id) => {
        const t = TIERS[id];
        const on = id === value;
        return (
          <button key={id} type="button" role="radio" aria-checked={on} className={`me-tier ${on ? 'on' : ''}`} onClick={() => onChange(id)}>
            <span className="me-dot">{on && <Icon name="check" size={16} />}</span>
            <Text title={`${t.label} · ${t.minutes}`} desc={t.hint} />
            <span className="small muted num me-v">{t.xp} XP</span>
          </button>
        );
      })}
    </div>
  );
}
