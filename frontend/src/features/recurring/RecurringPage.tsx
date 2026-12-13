import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pause, Play, Plus, Repeat } from 'lucide-react';
import { ApiError } from '../../api/client';
import {
  createRecurringExpense,
  listRecurringExpenses,
  toggleRecurringExpense,
} from '../../api/recurring';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { FormField } from '../../components/FormField';
import { EmptyState, LoadingState } from '../../components/StateBlocks';
import {
  formatCategoryLabel,
  formatCurrency,
  formatOrdinalDay,
  formatPaymentMethod,
} from '../../lib/formatters';
import {
  hasErrors,
  validateRecurringInput,
  type FieldErrors,
} from '../../lib/validation';
import {
  PAYMENT_METHODS,
  type PaymentMethod,
  type RecurringExpenseResponse,
} from '../../types/api';

export function RecurringPage() {
  const [rules, setRules] = useState<RecurringExpenseResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    variant: 'success' | 'error';
    text: string;
  } | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // New rule form state
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<'amount' | 'category' | 'paymentMethod' | 'description' | 'dayOfMonth'>
  >({});
  const [submitting, setSubmitting] = useState(false);

  const loadRules = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await listRecurringExpenses(signal);
      setRules(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'Unable to load recurring rules.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRules(controller.signal);
    return () => controller.abort();
  }, [loadRules]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBanner(null);

    const errors = validateRecurringInput({
      amount,
      category,
      paymentMethod,
      description,
      dayOfMonth,
    });
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setSubmitting(true);
    try {
      const created = await createRecurringExpense({
        amount: Number(amount.trim()),
        category: category.trim(),
        payment_method: paymentMethod,
        description: description.trim() ? description.trim() : null,
        day_of_month: Number(dayOfMonth),
      });
      setRules((prev) => [...prev, created]);
      setAmount('');
      setCategory('');
      setDescription('');
      setDayOfMonth('1');
      setBanner({
        variant: 'success',
        text: `Recurring rule "${formatCategoryLabel(created.category)}" created for the ${formatOrdinalDay(created.day_of_month)} of each month.`,
      });
    } catch (error) {
      setBanner({
        variant: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'Unable to create recurring expense rule.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(rule: RecurringExpenseResponse) {
    setTogglingId(rule.id);
    setBanner(null);
    try {
      const updated = await toggleRecurringExpense(rule.id);
      setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setBanner({
        variant: 'success',
        text: `${formatCategoryLabel(updated.category)} rule is now ${updated.is_active ? 'active' : 'paused'}.`,
      });
    } catch (error) {
      setBanner({
        variant: 'error',
        text:
          error instanceof ApiError
            ? error.message
            : 'Could not update rule status.',
      });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Recurring Expenses</h1>
          <p className="page-subtitle">
            Automate monthly bills like rent, subscriptions, and utilities.
          </p>
        </div>
      </div>

      <AlertBanner variant="info">
        Active rules whose billing day (1–28) has arrived this month are automatically
        logged as expenses when you load your Expenses or Dashboard views.
      </AlertBanner>

      {banner && (
        <AlertBanner variant={banner.variant} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AlertBanner>
      )}

      <div className="two-col-grid" style={{ alignItems: 'start' }}>
        <Card>
          <CardHeader
            title="Create recurring rule"
            description="Billing day is restricted to 1–28 so every month is supported."
          />

          <form className="form-stack" onSubmit={handleCreate} noValidate>
            <div className="form-grid-2">
              <FormField
                id="rec-amount"
                label="Amount (INR)"
                error={fieldErrors.amount}
              >
                <input
                  id="rec-amount"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  step="0.01"
                  className="input tabular-nums"
                  placeholder="e.g. 12000"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.amount)}
                  aria-describedby={
                    fieldErrors.amount ? 'rec-amount-error' : undefined
                  }
                  required
                />
              </FormField>

              <FormField
                id="rec-day"
                label="Day of month (1–28)"
                error={fieldErrors.dayOfMonth}
              >
                <input
                  id="rec-day"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="28"
                  step="1"
                  className="input tabular-nums"
                  value={dayOfMonth}
                  onChange={(e) => setDayOfMonth(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.dayOfMonth)}
                  aria-describedby={
                    fieldErrors.dayOfMonth ? 'rec-day-error' : undefined
                  }
                  required
                />
              </FormField>
            </div>

            <div className="form-grid-2">
              <FormField
                id="rec-category"
                label="Category"
                error={fieldErrors.category}
              >
                <input
                  id="rec-category"
                  type="text"
                  maxLength={50}
                  className="input"
                  placeholder="e.g. rent"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.category)}
                  aria-describedby={
                    fieldErrors.category ? 'rec-category-error' : undefined
                  }
                  required
                />
              </FormField>

              <FormField
                id="rec-method"
                label="Payment method"
                error={fieldErrors.paymentMethod}
              >
                <select
                  id="rec-method"
                  className="select"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  aria-invalid={Boolean(fieldErrors.paymentMethod)}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {formatPaymentMethod(method)}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>

            <FormField
              id="rec-description"
              label="Description"
              optional
              error={fieldErrors.description}
            >
              <input
                id="rec-description"
                type="text"
                maxLength={255}
                className="input"
                placeholder="e.g. Apartment monthly rent"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={
                  fieldErrors.description ? 'rec-description-error' : undefined
                }
              />
            </FormField>

            <Button type="submit" loading={submitting}>
              <Plus size={16} aria-hidden="true" />
              <span>{submitting ? 'Creating rule...' : 'Add recurring rule'}</span>
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Your recurring rules"
            description="Pause or resume rules anytime. (Editing or deleting rules is not yet supported by the API.)"
          />

          {loading ? (
            <LoadingState label="Loading recurring rules..." />
          ) : errorMsg ? (
            <AlertBanner variant="error" title="Could not load rules">
              <div>{errorMsg}</div>
              <div style={{ marginTop: 10 }}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadRules()}
                >
                  Retry
                </Button>
              </div>
            </AlertBanner>
          ) : rules.length === 0 ? (
            <EmptyState
              icon={Repeat}
              title="No recurring rules yet"
              description="Create a rule on the left for monthly subscriptions, rent, or bills."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {rules.map((rule) => (
                <article key={rule.id} className="item-card">
                  <div className="item-card-top">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className="badge badge-brand">
                          {formatCategoryLabel(rule.category)}
                        </span>
                        <span
                          className={`badge ${
                            rule.is_active ? 'badge-success' : 'badge-neutral'
                          }`}
                        >
                          {rule.is_active ? 'Active' : 'Paused'}
                        </span>
                      </div>
                      {rule.description && (
                        <p style={{ marginTop: 6, fontWeight: 500 }}>
                          {rule.description}
                        </p>
                      )}
                    </div>
                    <strong
                      className="tabular-nums"
                      style={{ fontSize: '1.05rem' }}
                    >
                      {formatCurrency(rule.amount)}
                    </strong>
                  </div>

                  <div className="item-card-meta">
                    <span>Every {formatOrdinalDay(rule.day_of_month)} of month</span>
                    <span aria-hidden="true">•</span>
                    <span>{formatPaymentMethod(rule.payment_method)}</span>
                    <span aria-hidden="true">•</span>
                    <span>
                      Last logged:{' '}
                      <strong className="tabular-nums">
                        {rule.last_logged_month || 'Not yet'}
                      </strong>
                    </span>
                  </div>

                  <div className="item-card-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={togglingId === rule.id}
                      onClick={() => handleToggle(rule)}
                    >
                      {rule.is_active ? (
                        <>
                          <Pause size={14} aria-hidden="true" />
                          <span>Pause rule</span>
                        </>
                      ) : (
                        <>
                          <Play size={14} aria-hidden="true" />
                          <span>Enable rule</span>
                        </>
                      )}
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
