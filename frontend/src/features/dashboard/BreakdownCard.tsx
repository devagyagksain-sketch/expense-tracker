import { useId, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Card, CardHeader } from '../../components/Card';
import { EmptyState } from '../../components/StateBlocks';
import {
  formatCurrency,
  formatPercent,
  toAmountNumber,
} from '../../lib/formatters';

export interface BreakdownRowItem {
  key: string;
  label: string;
  total: string | number;
  count: number;
}

interface BreakdownCardProps {
  title: string;
  description: string;
  items: BreakdownRowItem[];
  totalSpent: number;
  emptyMessage: string;
}

export function BreakdownCard({
  title,
  description,
  items,
  totalSpent,
  emptyMessage,
}: BreakdownCardProps) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const headingId = useId();

  return (
    <Card>
      <CardHeader
        title={title}
        description={description}
        action={
          items.length > 0 ? (
            <div className="view-toggle" role="group" aria-label={`${title} view mode`}>
              <button
                type="button"
                className="view-toggle-btn"
                aria-pressed={view === 'chart'}
                onClick={() => setView('chart')}
              >
                Bars
              </button>
              <button
                type="button"
                className="view-toggle-btn"
                aria-pressed={view === 'table'}
                onClick={() => setView('table')}
              >
                Table
              </button>
            </div>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No spending recorded"
          description={emptyMessage}
        />
      ) : view === 'chart' ? (
        <div className="breakdown-list" aria-labelledby={headingId}>
          <span id={headingId} className="sr-only">
            {title}
          </span>
          {items.map((item) => {
            const amount = toAmountNumber(item.total);
            const share = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
            const barWidth = Math.min(100, Math.max(share, 2));

            return (
              <div key={item.key} className="breakdown-item">
                <div className="breakdown-row">
                  <div>
                    <strong>{item.label}</strong>
                    <span className="breakdown-meta">
                      {item.count} {item.count === 1 ? 'expense' : 'expenses'} (
                      {formatPercent(share)})
                    </span>
                  </div>
                  <span className="tabular-nums" style={{ fontWeight: 600 }}>
                    {formatCurrency(amount)}
                  </span>
                </div>
                <div
                  className="progress-track"
                  role="img"
                  aria-label={`${item.label}: ${formatCurrency(amount)}, ${formatPercent(share)} of spending across ${item.count} expenses`}
                >
                  <div
                    className="progress-fill"
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col" className="num">
                  Count
                </th>
                <th scope="col" className="num">
                  Share
                </th>
                <th scope="col" className="num">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const amount = toAmountNumber(item.total);
                const share = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
                return (
                  <tr key={item.key}>
                    <td>{item.label}</td>
                    <td className="num tabular-nums">{item.count}</td>
                    <td className="num tabular-nums">{formatPercent(share)}</td>
                    <td className="num tabular-nums" style={{ fontWeight: 600 }}>
                      {formatCurrency(amount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
