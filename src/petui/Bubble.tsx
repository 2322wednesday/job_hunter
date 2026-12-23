import type { ReactNode } from 'react';

/** What Hamchiz says: always two lines high, so that nothing below moves when the line changes. */
export function Bubble({ children }: { children: ReactNode }) {
  return (
    <div className="pet-bubble pixel" role="status">
      <span key={String(children)}>{children}</span>
    </div>
  );
}
