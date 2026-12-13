import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import { ApiError } from '../../api/client';
import {
  deleteExpense,
  exportExpensesCsv,
  listExpenses,
} from '../../api/expenses';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { EmptyState, LoadingState } from '../../components/StateBlocks';
import { triggerBlobDownload } from '../../lib/download';
import {
  formatCategoryLabel,
  formatCurrency,
  formatDate,
  formatMonthYear,
  formatPaymentMethod,
  getMonthOptions,
  toAmountNumber,
} from '../../lib/formatters';
import {
  PAYMENT_METHODS,
  type ExpenseCreateResponse,
  type ExpenseResponse,
  type PaymentMethod,
} from '../../types/api';
import { ExpenseFormModal } from './ExpenseFormModal';

const MONTH_OPTIONS = getMonthOptions();

export function ExpensesPage() {
  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    return Array.from({ length: 8 }, (_, idx) => currentYear - 5 + idx);
  }, [currentYear]);

  const [categoryFilter, setCategoryFilter] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | ''>('');
  const [monthFilter, setMonthFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');

  const [expenses, setExpenses] = useState<ExpenseResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    variant: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseResponse | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<ExpenseResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Debounce free-text category filter gently so typing doesn't spam requests.
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedCategory(categoryFilter.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [categoryFilter]);

  const loadExpenses = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const data = await listExpenses(
          {
            category: appliedCategory || undefined,
            payment_method: paymentFilter || undefined,
            month: monthFilter ? Number(monthFilter) : undefined,
            year: yearFilter ? Number(yearFilter) : undefined,
          },
          signal,
        );
        setExpenses(data);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setErrorMsg(
          error instanceof ApiError
            ? error.message
            : 'Unable to load expenses. Please try again.',
        );
      } finally {
        setLoading(false);
      }
    },
    [appliedCategory, paymentFilter, monthFilter, yearFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadExpenses(controller.signal);
    return () => controller.abort();
  }, [loadExpenses]);

  const totalFiltered = useMemo(
    () => expenses.reduce((sum, item) => sum + toAmountNumber(item.amount), 0),
    [expenses],
  );

  const hasActiveFilters = Boolean(
    appliedCategory || paymentFilter || monthFilter || yearFilter,
  );

  function clearFilters() {
    setCategoryFilter('');
    setAppliedCategory('');
    setPaymentFilter('');
    setMonthFilter('');
    setYearFilter('');
  }

  function handleCreated(result: ExpenseCreateResponse) {
    void loadExpenses();
    if (result.budget_exceeded) {
      setBanner({
        variant: 'warning',
        text:
          result.alert_message ||
          `Expense saved (${formatCurrency(result.expense.amount)}). You have exceeded your monthly budget.`,
      });
    } else {
      setBanner({
        variant: 'success',
        text: `Expense of ${formatCurrency(result.expense.amount)} saved.`,
      });
    }
  }

  function handleUpdated(updated: ExpenseResponse) {
    void loadExpenses();
    setBanner({
      variant: 'success',
      text: `Updated "${formatCategoryLabel(updated.category)}" (${formatCurrency(updated.amount)}).`,
    });
  }

  async function confirmDelete() {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await deleteExpense(deletingTarget.id);
      setExpenses((prev) => prev.filter((item) => item.id !== deletingTarget.id));
      setBanner({
        variant: 'success',
        text: `Deleted expense (${formatCurrency(deletingTarget.amount)}).`,
      });
      setDeletingTarget(null);
    } catch (error) {
      setBanner({
        variant: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'Could not delete the selected expense.',
      });
      setDeletingTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const { blob, filename } = await exportExpensesCsv({
        month: monthFilter ? Number(monthFilter) : undefined,
        year: yearFilter ? Number(yearFilter) : undefined,
      });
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
            : 'Unable to export CSV right now.',
      });
    } finally {
      setExportingCsv(false);
    }
  }

  const csvScopeLabel = useMemo(() => {
    if (monthFilter && yearFilter) {
      return formatMonthYear(Number(yearFilter), Number(monthFilter));
    }
    if (yearFilter) return yearFilter;
    if (monthFilter) {
      return (
        MONTH_OPTIONS.find((m) => m.value === Number(monthFilter))?.label ??
        'Selected month'
      );
    }
    return 'All';
  }, [monthFilter, yearFilter]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            Log, filter, edit, and export your personal transactions.
          </p>
        </div>
        <div className="page-actions">
          <Button
            variant="secondary"
            onClick={handleExportCsv}
            loading={exportingCsv}
          >
            <Download size={16} aria-hidden="true" />
            <span>Export CSV ({csvScopeLabel})</span>
          </Button>
          <Button
            onClick={() => {
              setEditingExpense(null);
              setModalOpen(true);
            }}
          >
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

      <Card>
        <div className="filter-bar" role="search" aria-label="Filter expenses">
          <div className="field">
            <label className="field-label" htmlFor="filter-category">
              Category (exact match)
            </label>
            <input
              id="filter-category"
              type="search"
              className="input"
              placeholder="e.g. groceries"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="filter-method">
              Payment method
            </label>
            <select
              id="filter-method"
              className="select"
              value={paymentFilter}
              onChange={(e) =>
                setPaymentFilter(e.target.value as PaymentMethod | '')
              }
            >
              <option value="">All methods</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {formatPaymentMethod(method)}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="filter-month">
              Month
            </label>
            <select
              id="filter-month"
              className="select"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="">All months</option>
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={String(m.value)}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="filter-year">
              Year
            </label>
            <select
              id="filter-year"
              className="select"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="">All years</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <Button
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              Clear
            </Button>
          </div>
        </div>
        {(appliedCategory || paymentFilter) && (
          <p className="field-hint" style={{ marginTop: 10 }}>
            Note: CSV export filters by Month and Year (the API export endpoint does
            not filter by category or payment method).
          </p>
        )}
      </Card>

      <Card>
        {loading ? (
          <LoadingState label="Loading expenses..." />
        ) : errorMsg ? (
          <AlertBanner
            variant="error"
            title="Could not load expenses"
          >
            <div>{errorMsg}</div>
            <div style={{ marginTop: 10 }}>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadExpenses()}
              >
                Retry
              </Button>
            </div>
          </AlertBanner>
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title={hasActiveFilters ? 'No matching expenses' : 'No expenses yet'}
            description={
              hasActiveFilters
                ? 'Try clearing or adjusting your filters to see more transactions.'
                : 'Add your first expense to start tracking spending and monthly budgets.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters}>
                  Reset filters
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    setEditingExpense(null);
                    setModalOpen(true);
                  }}
                >
                  <Plus size={16} aria-hidden="true" />
                  <span>Add first expense</span>
                </Button>
              )
            }
          />
        ) : (
          <>
            <div
              className="card-header"
              style={{ marginBottom: 12, alignItems: 'center' }}
            >
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Showing <strong>{expenses.length}</strong>{' '}
                {expenses.length === 1 ? 'expense' : 'expenses'} totaling{' '}
                <strong className="tabular-nums">
                  {formatCurrency(totalFiltered)}
                </strong>
              </p>
              <span className="field-hint">Sorted newest first</span>
            </div>

            <div className="desktop-only table-wrap">
              <table className="data-table">
                <caption className="sr-only">Personal expenses list</caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Category</th>
                    <th scope="col">Description</th>
                    <th scope="col">Payment</th>
                    <th scope="col" className="num">
                      Amount
                    </th>
                    <th scope="col" className="num">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((expense) => (
                    <tr key={expense.id}>
                      <td className="tabular-nums">
                        {formatDate(expense.expense_date)}
                      </td>
                      <td>
                        <span className="badge badge-brand">
                          {formatCategoryLabel(expense.category)}
                        </span>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>
                        {expense.description || '—'}
                      </td>
                      <td>
                        <span className="badge badge-neutral">
                          {formatPaymentMethod(expense.payment_method)}
                        </span>
                      </td>
                      <td className="num tabular-nums" style={{ fontWeight: 600 }}>
                        {formatCurrency(expense.amount)}
                      </td>
                      <td className="num">
                        <div
                          style={{
                            display: 'inline-flex',
                            gap: 6,
                            justifyContent: 'flex-end',
                          }}
                        >
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${formatCategoryLabel(expense.category)} expense of ${formatCurrency(expense.amount)}`}
                            onClick={() => {
                              setEditingExpense(expense);
                              setModalOpen(true);
                            }}
                          >
                            <Pencil size={15} aria-hidden="true" />
                            <span>Edit</span>
                          </Button>
                          <Button
                            variant="danger-outline"
                            size="sm"
                            aria-label={`Delete ${formatCategoryLabel(expense.category)} expense of ${formatCurrency(expense.amount)}`}
                            onClick={() => setDeletingTarget(expense)}
                          >
                            <Trash2 size={15} aria-hidden="true" />
                            <span>Delete</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mobile-card-list" aria-label="Personal expenses list">
              {expenses.map((expense) => (
                <article key={expense.id} className="item-card">
                  <div className="item-card-top">
                    <div>
                      <span className="badge badge-brand">
                        {formatCategoryLabel(expense.category)}
                      </span>
                      {expense.description && (
                        <p
                          style={{
                            marginTop: 6,
                            color: 'var(--text-primary)',
                            fontWeight: 500,
                          }}
                        >
                          {expense.description}
                        </p>
                      )}
                    </div>
                    <strong
                      className="tabular-nums"
                      style={{ fontSize: '1.05rem' }}
                    >
                      {formatCurrency(expense.amount)}
                    </strong>
                  </div>

                  <div className="item-card-meta">
                    <span className="tabular-nums">
                      {formatDate(expense.expense_date)}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="badge badge-neutral">
                      {formatPaymentMethod(expense.payment_method)}
                    </span>
                  </div>

                  <div className="item-card-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEditingExpense(expense);
                        setModalOpen(true);
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="danger-outline"
                      size="sm"
                      onClick={() => setDeletingTarget(expense)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Delete</span>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </Card>

      <ExpenseFormModal
        open={modalOpen}
        expenseToEdit={editingExpense}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
        onUpdated={handleUpdated}
      />

      <ConfirmDialog
        open={Boolean(deletingTarget)}
        title="Delete expense?"
        description={
          deletingTarget
            ? `This will permanently delete the ${formatCategoryLabel(deletingTarget.category)} expense of ${formatCurrency(deletingTarget.amount)} dated ${formatDate(deletingTarget.expense_date)}.`
            : ''
        }
        confirmLabel="Delete expense"
        loading={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
