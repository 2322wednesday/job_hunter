// Twelve weeks of practice: one column per week, Monday to Sunday; darker = closer to the daily goal.
import { Icon } from '../components/Icon';
import type { HeatWeek } from './stats';

const DAYS = ['월', '', '수', '', '금', '', '일'];

export function Heatmap({ weeks }: { weeks: HeatWeek[] }) {
  const cells = weeks.flatMap((w) => w.cells).filter((c) => !c.future);
  const studied = cells.filter((c) => c.qualified).length;
  const frozen = cells.some((c) => c.frozen);
  return (
    <figure className="me-heat">
      <div
        className="me-heat-grid"
        role="img"
        aria-label={`최근 ${weeks.length}주 중 ${studied}일 연습했고, ${cells.filter((c) => c.level === 4).length}일은 목표를 채웠어요`}
        style={{ gridTemplateColumns: `auto repeat(${weeks.length}, minmax(0, 1fr))` }}
      >
        <span className="me-heat-l" />
        {DAYS.map((d, i) => (
          <span key={i} className="me-heat-l">
            {d}
          </span>
        ))}
        {weeks.flatMap((w) => [
          <span key={w.monday} className="me-heat-l me-heat-m">
            {w.month}
          </span>,
          ...w.cells.map((c) => (
            <span key={`${c.key}c`} className={`me-cell l${c.level} ${c.today ? 'today' : ''} ${c.future ? 'future' : ''}`}>
              {c.frozen && <Icon name="shield" size={12} />}
            </span>
          )),
        ])}
      </div>
      <figcaption>
        <span>
          적게
          {[0, 1, 2, 3, 4].map((l) => (
            <i key={l} className={`me-cell l${l}`} />
          ))}
          목표 채움
        </span>
        {frozen && (
          <span>
            <Icon name="shield" size={13} /> 보호권 쓴 날
          </span>
        )}
      </figcaption>
    </figure>
  );
}
