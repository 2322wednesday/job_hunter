// One option of 연습: a row of equal parts, or wrapped chips when the words need more room.
import type { OptionDef } from '../types';
import { Seg } from '../../components/ui';

/** width of a label in 15 px letters: Hangul, digits, thin signs */
const wide = (label: string): number => [...label].reduce((w, c) => w + (c >= '가' && c <= '힣' ? 14 : /[ .,()·]/.test(c) ? 5 : 9), 0);
/** Does every choice stand in one line in its part of a 328 px wide row? */
export const fitsRow = ({ choices }: Pick<OptionDef, 'choices'>): boolean =>
  choices.length <= 5 && Math.max(...choices.map((c) => wide(c.label))) + 12 <= (320 - 4 * (choices.length - 1)) / choices.length;

export function Choice({ def, value, onChange }: { def: OptionDef; value: string; onChange: (v: string) => void }) {
  return (
    <div className="gm-choice">
      <div className="small muted">{def.label}</div>
      {fitsRow(def) ? (
        <Seg label={def.label} value={value} options={def.choices} onChange={onChange} />
      ) : (
        <div className="gm-chips" role="radiogroup" aria-label={def.label}>
          {def.choices.map((c) => (
            <button key={c.value} type="button" role="radio" aria-checked={c.value === value} className={`chip ${c.value === value ? 'on' : ''}`} onClick={() => onChange(c.value)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {def.hint && <p className="tiny faint">{def.hint}</p>}
    </div>
  );
}
