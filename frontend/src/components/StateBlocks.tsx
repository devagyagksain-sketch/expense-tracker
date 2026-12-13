import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="state-box">
      <div className="state-icon" aria-hidden="true">
        <Icon size={22} />
      </div>
      <h3>{title}</h3>
      <p style={{ color: 'var(--text-secondary)', maxWidth: 420 }}>{description}</p>
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}

interface LoadingStateProps {
  label?: string;
}

export function LoadingState({ label = 'Loading data...' }: LoadingStateProps) {
  return (
    <div className="state-box" role="status" aria-live="polite" aria-busy="true">
      <span
        className="spinner"
        style={{ width: 28, height: 28, color: 'var(--brand-primary)' }}
        aria-hidden="true"
      />
      <p style={{ color: 'var(--text-secondary)' }}>{label}</p>
    </div>
  );
}
