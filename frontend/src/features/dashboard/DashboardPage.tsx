import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus, Receipt } from 'lucide-react';
import { ApiError } from '../../api/client';
import {
  exportExpensesCsv,
  fetchMonthlyAnalytics,
  listExpenses,
} from '../../api/expenses';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { EmptyState, LoadingState } from '../../components/StateBlocks';
import { triggerBlobDownload } from '../../lib/download';
import {
  formatCategoryLabel,
  formatCurrency,
  formatDate,
  formatMonthYear,
  formatPaymentMethod,
  formatPercent,
  getCurrentMonthYear,
  toAmountNumber,
  toOptionalAmountNumber,
} from '../../lib/formatters';
import type {
  ExpenseCreateResponse,
  ExpenseResponse,
  MonthlyAnalyticsResponse,
} from '../../types/api';
import { ExpenseFormModal } from '../expenses/ExpenseFormModal';
import { BreakdownCard } from './BreakdownCard';

export function DashboardPage() {
  const [period, setPeriod] = useState(getCurrentMonthYear);
  const [analytics, setAnalytics] = useState<MonthlyAnalyticsResponse | null>(null);
  const [recentExpenses, setRecentExpenses] = useState<ExpenseResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    variant: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const loadDashboard = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        // Call listExpenses first so the backend runs recurring-expense sync
        // before computing monthly analytics totals.
        const expensesList = await listExpenses(
          { month: period.month, year: period.year },
          signal,
        );
        const summary = await fetchMonthlyAnalytics(period, signal);
        setRecentExpenses(expensesList.slice(0, 5));
        setAnalytics(summary);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setErrorMsg(
          error instanceof ApiError
            ? error.message
            : 'Unable to load dashboard analytics.',
        );
      } finally {
        setLoading(false);
      }
    },
    [period],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal);
    return () => controller.abort();
  }, [loadDashboard]);

  async function handleExportMonth() {
    setExporting(true);
    try {
      const { blob, filename } = await exportExpensesCsv(period);
      triggerBlobDownload(blob, filename);
      setBanner({
        variant: 'success',
        text: `Downloaded ${filename}.`,
      });
    } catch (error) {
      setBanner({
        variant: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'Could not export CSV for this month.',
      });
    } finally {
      setExporting(false);
    }
  }

  function handleExpenseCreated(result: ExpenseCreateResponse) {
    void loadDashboard();
    if (result.budget_exceeded) {
      setBanner({
        variant: 'warning',
        text:
          result.alert_message ||
          `Expense saved (${formatCurrency(result.expense.amount)}). Monthly budget exceeded.`,
      });
    } else {
      setBanner({
        variant: 'success',
        text: `Added ${formatCategoryLabel(result.expense.category)} expense of ${formatCurrency(result.expense.amount)}.`,
      });
    }
  }

  const totalSpent = toAmountNumber(analytics?.total_spent);
  const monthlyLimit = toOptionalAmountNumber(analytics?.monthly_limit);
  const remaining = toOptionalAmountNumber(analytics?.remaining_budget);
  const usedPercent = analytics?.budget_used_percent ?? null;

  const budgetTone =
    usedPercent === null
      ? ''
      : usedPercent >= 100
        ? 'is-danger'
        : usedPercent >= 80
          ? 'is-warning'
          : 'is-success';

  const periodLabel = formatMonthYear(period.year, period.month);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Spending and budget summary for <strong>{periodLabel}</strong>.
          </p>
        </div>

        <div className="page-actions">
          <MonthYearSelector
            month={period.month}
            year={period.year}
            onChange={setPeriod}
            idPrefix="dashboard-period"
          />
          <Button
            variant="secondary"
            onClick={handleExportMonth}
            loading={exporting}
          >
            <Download size={16} aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          <Button onClick={() => setAddModalOpen(true)}>
            <Plus size={16} aria-hidden="true" />
            <span>Add expense</span>
          </Button>
        </div>
      </div>

      {banner && (
        <AlertBanner variant={banner.variant} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AlertBanner>
      )}

      {loading ? (
        <Card>
          <LoadingState label={`Loading ${periodLabel} analytics...`} />
        </Card>
      ) : errorMsg ? (
        <AlertBanner variant="error" title="Dashboard unavailable">
          <div>{errorMsg}</div>
          <div style={{ marginTop: 10 }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void loadDashboard()}
            >
              Retry
            </Button>
          </div>
        </AlertBanner>
      ) : (
        <>
          {monthlyLimit === null ? (
            <AlertBanner variant="info" title="No monthly budget set">
              <span>
                Set a monthly budget to track remaining allowance and percentage used.{' '}
                <Link to="/budget">Set monthly budget</Link>
              </span>
            </AlertBanner>
          ) : usedPercent !== null && usedPercent >= 100 ? (
            <AlertBanner variant="error" title="Monthly budget exceeded">
              You have spent {formatCurrency(totalSpent)} against a{' '}
              {formatCurrency(monthlyLimit)} limit in {periodLabel} (
              {formatCurrency(Math.abs(remaining ?? 0))} over budget).
            </AlertBanner>
          ) : usedPercent !== null && usedPercent >= 80 ? (
            <AlertBanner variant="warning" title="Approaching monthly budget">
              You have used {formatPercent(usedPercent)} of your{' '}
              {formatCurrency(monthlyLimit)} budget for {periodLabel}.
            </AlertBanner>
          ) : null}

          <div className="stats-grid" aria-label="Monthly budget metrics">
            <Card className="metric-card">
              <span className="metric-label">Total spent</span>
              <span className="metric-value tabular-nums">
                {formatCurrency(totalSpent)}
              </span>
              <span className="metric-hint">{periodLabel}</span>
            </Card>

            <Card className="metric-card">
              <span className="metric-label">Monthly limit</span>
              <span className="metric-value tabular-nums">
                {monthlyLimit !== null ? formatCurrency(monthlyLimit) : 'Not set'}
              </span>
              <span className="metric-hint">
                <Link to="/budget">
                  {monthlyLimit !== null ? 'Update budget' : 'Set a limit'}
                </Link>
              </span>
            </Card>

            <Card className="metric-card">
              <span className="metric-label">Remaining budget</span>
              <span
                className={`metric-value tabular-nums ${
                  remaining !== null && remaining < 0
                    ? 'is-danger'
                    : remaining !== null
                      ? 'is-success'
                      : ''
                }`.trim()}
              >
                {remaining !== null ? formatCurrency(remaining) : '—'}
              </span>
              <span className="metric-hint">
                {remaining !== null && remaining < 0
                  ? 'Over monthly limit'
                  : remaining !== null
                    ? 'Available for this month'
                    : 'Set a limit to calculate'}
              </span>
            </Card>

            <Card className="metric-card">
              <span className="metric-label">Budget used</span>
              <span className={`metric-value tabular-nums ${budgetTone}`.trim()}>
                {formatPercent(usedPercent)}
              </span>
              {usedPercent !== null ? (
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuenow={Math.round(usedPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Percentage of monthly budget used"
                >
                  <div
                    className={`progress-fill ${budgetTone}`.trim()}
                    style={{ width: `${Math.min(100, Math.max(usedPercent, 0))}%` }}
                  />
                </div>
              ) : (
                <span className="metric-hint">No limit configured</span>
              )}
            </Card>
          </div>

          <div className="two-col-grid">
            <BreakdownCard
              title="Spending by category"
              description={`Category totals for ${periodLabel}`}
              totalSpent={totalSpent}
              emptyMessage={`No expenses recorded in ${periodLabel}.`}
              items={(analytics?.by_category ?? []).map((item) => ({
                key: item.category,
                label: formatCategoryLabel(item.category),
                total: item.total,
                count: item.count,
              }))}
            />

            <BreakdownCard
              title="Spending by payment method"
              description={`Payment method totals for ${periodLabel}`}
              totalSpent={totalSpent}
              emptyMessage={`No payment method activity in ${periodLabel}.`}
              items={(analytics?.by_payment_method ?? []).map((item) => ({
                key: item.payment_method,
                label: formatPaymentMethod(item.payment_method),
                total: item.total,
                count: item.count,
              }))}
            />
          </div>

          <Card>
            <CardHeader
              title={`Recent expenses (${periodLabel})`}
              description="Most recent entries in the selected month."
              action={
                <Link to="/expenses" className="btn btn-secondary btn-sm">
                  View all expenses
                </Link>
              }
            />

            {recentExpenses.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title={`No expenses in ${periodLabel}`}
                description="Log an expense to see it reflected in your monthly summary."
                action={
                  <Button onClick={() => setAddModalOpen(true)}>
                    <Plus size={16} aria-hidden="true" />
                    <span>Add expense</span>
                  </Button>
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <caption className="sr-only">
                    Recent expenses for {periodLabel}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Category</th>
                      <th scope="col">Description</th>
                      <th scope="col">Method</th>
                      <th scope="col" className="num">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentExpenses.map((item) => (
                      <tr key={item.id}>
                        <td className="tabular-nums">
                          {formatDate(item.expense_date)}
                        </td>
                        <td>
                          <span className="badge badge-brand">
                            {formatCategoryLabel(item.category)}
                          </span>
                        </td>
                        <td style={{ color: 'var(--text-secondary)' }}>
                          {item.description || '—'}
                        </td>
                        <td>{formatPaymentMethod(item.payment_method)}</td>
                        <td className="num tabular-nums" style={{ fontWeight: 600 }}>
                          {formatCurrency(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <ExpenseFormModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={handleExpenseCreated}
      />
    </>
  );
}
