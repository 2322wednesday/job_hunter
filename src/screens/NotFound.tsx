import { EmptyState } from '../components/ui';

export default function NotFound() {
  return (
    <EmptyState icon="search" title="없는 화면이에요">
      <a className="btn small" href="#/" style={{ marginTop: 8 }}>
        오늘 화면으로
      </a>
    </EmptyState>
  );
}
