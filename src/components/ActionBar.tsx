// Sticky bar at the bottom of the fullscreen flows (확인 / 다음 / 제출).
import type { ReactNode } from 'react';

export function ActionBar({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`actionbar ${className}`}>
      <div className="actionbar-in">{children}</div>
    </div>
  );
}
