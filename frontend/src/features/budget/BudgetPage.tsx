import { useState, type FormEvent, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { updateMonthlyBudget } from '../../api/auth';
import { fetchMonthlyAnalytics } from '../../api/expenses';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { FormField } from '../../components/FormField';
import { LoadingState } from '../../components/StateBlocks';
import {
  formatCurrency,
  formatMonthYear,
  formatPercent,
  getCurrentMonthYear,
  toAmountNumber,
  toOptionalAmountNumber,
} from '../../lib/formatters';
import {
  hasErrors,
  validateBudgetInput,
  type FieldErrors,
} from '../../lib/validation';
import type { MonthlyAnalyticsResponse } from '../../types/api';
import { useAuth } from '../auth/AuthContext';

export function BudgetPage() {
  const { user, setUserProfile } = useAuth();
  const currentPeriod = getCurrentMonthYear();

  const [limitInput, setLimitInput] = useState(
    user?.monthly_limit != null ? String(toAmountNumber(user.monthly_limit)) : '',
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'monthlyLimit'>>({});
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<MonthlyAnalyticsResponse | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  useEffect(() => {
    setLimitInput(
      user?.monthly_limit != null ? String(toAmountNumber(user.monthly_limit)) : '',
    );
  }, [user?.monthly_limit]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingAnalytics(true);
    setAnalyticsError(null);

    fetchMonthlyAnalytics(currentPeriod, controller.signal)
      .then((data) => {
        setAnalytics(data);
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setAnalyticsError(
          error instanceof ApiError
            ? error.message
            : 'Unable to load this month’s spending snapshot.',
        );
      })
      .finally(() => {
        setLoadingAnalytics(false);
      });

    return () => controller.abort();
  }, [currentPeriod.year, currentPeriod.month]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    const errors = validateBudgetInput(limitInput);
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setSaving(true);
    try {
      const updatedUser = await updateMonthlyBudget({
        monthly_limit: Number(limitInput.trim()),
      });
      setUserProfile(updatedUser);
      setSuccessMsg(
        `Monthly budget updated to ${formatCurrency(updatedUser.monthly_limit)}.`,
      );
      const refreshed = await fetchMonthlyAnalytics(currentPeriod);
      setAnalytics(refreshed);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiError
          ? error.message
          : 'Could not update your monthly budget.',
      );
    } finally {
      setSaving(false);
    }
  }

  const currentLimit = toOptionalAmountNumber(user?.monthly_limit);
  const spentThisMonth = toAmountNumber(analytics?.total_spent);
  const usedPercent = analytics?.budget_used_percent ?? null;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Monthly Budget</h1>
          <p className="page-subtitle">
            Set a monthly spending target to get timely budget alerts when logging
            expenses.
          </p>
        </div>
        <div className="page-actions">
          <Link to="/dashboard" className="btn btn-secondary">
            Back to dashboard
          </Link>
        </div>
      </div>

      {successMsg && (
        <AlertBanner variant="success" onDismiss={() => setSuccessMsg(null)}>
          {successMsg}
        </AlertBanner>
      )}
      {errorMsg && (
        <AlertBanner variant="error" onDismiss={() => setErrorMsg(null)}>
          {errorMsg}
        </AlertBanner>
      )}

      <div className="two-col-grid">
        <Card>
          <CardHeader
            title="Update monthly limit"
            description="Applies to all monthly analytics and budget-exceeded alerts."
          />
          <form className="form-stack" onSubmit={handleSubmit} noValidate>
            <FormField
              id="budget-limit"
              label="Monthly limit (INR)"
              hint="Amounts are formatted in INR for display; the API stores numeric amounts without currency conversion."
              error={fieldErrors.monthlyLimit}
            >
              <input
                id="budget-limit"
                type="number"
                inputMode="decimal"
                min="1"
                step="0.01"
                className="input tabular-nums"
                placeholder="e.g. 30000"
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                aria-invalid={Boolean(fieldErrors.monthlyLimit)}
                aria-describedby={
                  fieldErrors.monthlyLimit ? 'budget-limit-error' : 'budget-limit-hint'
                }
                required
              />
            </FormField>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Button type="submit" loading={saving}>
                {saving ? 'Saving...' : currentLimit ? 'Save budget' : 'Set budget'}
              </Button>
            </div>
          </form>

          <p className="field-hint" style={{ marginTop: 14 }}>
            Note: The backend requires a positive budget value (`&gt; 0`) and does not
            currently provide an endpoint to remove a budget once set.
          </p>
        </Card>

        <Card>
          <CardHeader
            title={`${formatMonthYear(currentPeriod.year, currentPeriod.month)} snapshot`}
            description="How your current spending compares against your budget."
          />

          {loadingAnalytics ? (
            <LoadingState label="Loading budget snapshot..." />
          ) : analyticsError ? (
            <AlertBanner variant="error">{analyticsError}</AlertBanner>
          ) : (
            <div className="form-stack">
              <div className="breakdown-row">
                <span style={{ color: 'var(--text-secondary)' }}>Current limit</span>
                <strong className="tabular-nums">
                  {currentLimit !== null ? formatCurrency(currentLimit) : 'Not set'}
                </strong>
              </div>
              <div className="breakdown-row">
                <span style={{ color: 'var(--text-secondary)' }}>Spent this month</span>
                <strong className="tabular-nums">
                  {formatCurrency(spentThisMonth)}
                </strong>
              </div>
              <div className="breakdown-row">
                <span style={{ color: 'var(--text-secondary)' }}>Remaining</span>
                <strong className="tabular-nums">
                  {analytics?.remaining_budget !== null &&
                  analytics?.remaining_budget !== undefined
                    ? formatCurrency(analytics.remaining_budget)
                    : '—'}
                </strong>
              </div>

              {usedPercent !== null ? (
                <div className="breakdown-item">
                  <div className="breakdown-row">
                    <span style={{ color: 'var(--text-secondary)' }}>Budget used</span>
                    <strong className="tabular-nums">{formatPercent(usedPercent)}</strong>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-valuenow={Math.round(usedPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Monthly budget used"
                  >
                    <div
                      className={`progress-fill ${
                        usedPercent >= 100
                          ? 'is-danger'
                          : usedPercent >= 80
                            ? 'is-warning'
                            : ''
                      }`.trim()}
                      style={{ width: `${Math.min(100, Math.max(usedPercent, 0))}%` }}
                    />
                  </div>
                </div>
              ) : (
                <AlertBanner variant="info">
                  No monthly limit is set yet. Enter an amount on the left to enable
                  percentage tracking.
                </AlertBanner>
              )}
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
