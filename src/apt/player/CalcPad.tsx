// The calculator of the SKCT, in the place of the 연습장.
import { Icon } from '../../components/Icon';
import { display, press, type Calc, type Key } from './calc';

const KEYS: Key[] = ['7', '8', '9', '÷', '⌫', '4', '5', '6', '×', 'C', '1', '2', '3', '−', '±', '0', '.', '%', '+', '='];
const NAMES: Partial<Record<Key, string>> = { '÷': '나누기', '×': '곱하기', '−': '빼기', '+': '더하기', '⌫': '한 자 지우기', C: '모두 지우기', '±': '부호 바꾸기', '=': '계산', '%': '퍼센트', '.': '소수점' };

export function CalcPad({ calc, onCalc, onClose }: { calc: Calc; onCalc: (f: (c: Calc) => Calc) => void; onClose: () => void }) {
  const text = display(calc);
  return (
    <section className="pl-panel pl-calc" aria-label="계산기">
      <div className="pl-calc-top">
        <div className="pl-calc-out">
          <div className="pl-calc-line">{calc.line || calc.last || '\u00a0'}</div>
          <output className={`pl-calc-num ${text.length > 13 ? 'long' : ''}`} aria-live="polite">
            {text}
          </output>
        </div>
        <button type="button" className="icon-btn" aria-label="계산기 접기" onClick={onClose}>
          <Icon name="down" />
        </button>
      </div>
      <div className="pl-keys">
        {KEYS.map((k) => (
          <button key={k} type="button" aria-label={NAMES[k]} className={k === '=' ? 'eq' : /[\d.]/.test(k) ? '' : 'op'} onClick={() => onCalc((c) => press(c, k))}>
            {k}
          </button>
        ))}
      </div>
    </section>
  );
}
