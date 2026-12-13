import { useEffect, useState, type FormEvent } from 'react';
import { createExpense, updateExpense } from '../../api/expenses';
import { ApiError } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { FormField } from '../../components/FormField';
import { Modal } from '../../components/Modal';
import {
  formatPaymentMethod,
  getTodayIsoDate,
  toAmountNumber,
} from '../../lib/formatters';
import {
  hasErrors,
  validateExpenseInput,
  type FieldErrors,
} from '../../lib/validation';
import {
  PAYMENT_METHODS,
  type ExpenseCreateResponse,
  type ExpenseResponse,
  type PaymentMethod,
} from '../../types/api';

const SUGGESTED_CATEGORIES = [
  'food',
  'groceries',
  'transport',
  'rent',
  'utilities',
  'health',
  'shopping',
  'entertainment',
];

interface ExpenseFormModalProps {
  open: boolean;
  expenseToEdit?: ExpenseResponse | null;
  onClose: () => void;
  onCreated?: (result: ExpenseCreateResponse) => void;
  onUpdated?: (expense: ExpenseResponse) => void;
}

export function ExpenseFormModal({
  open,
  expenseToEdit = null,
  onClose,
  onCreated,
  onUpdated,
}: ExpenseFormModalProps) {
  const isEditing = Boolean(expenseToEdit);

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [expenseDate, setExpenseDate] = useState(getTodayIsoDate());
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<'amount' | 'category' | 'paymentMethod' | 'description' | 'expenseDate'>
  >({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setServerError(null);

    if (expenseToEdit) {
      setAmount(String(toAmountNumber(expenseToEdit.amount)));
      setCategory(expenseToEdit.category);
      setPaymentMethod(
        PAYMENT_METHODS.includes(expenseToEdit.payment_method as PaymentMethod)
          ? (expenseToEdit.payment_method as PaymentMethod)
          : 'upi',
      );
      setExpenseDate(expenseToEdit.expense_date);
      setDescription(expenseToEdit.description ?? '');
    } else {
      setAmount('');
      setCategory('');
      setPaymentMethod('upi');
      setExpenseDate(getTodayIsoDate());
      setDescription('');
    }
  }, [open, expenseToEdit]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);

    const errors = validateExpenseInput({
      amount,
      category,
      paymentMethod,
      description,
      expenseDate,
    });
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setSubmitting(true);
    try {
      const normalizedDescription = description.trim() ? description.trim() : null;

      if (expenseToEdit) {
        const updated = await updateExpense(expenseToEdit.id, {
          amount: Number(amount.trim()),
          category: category.trim(),
          payment_method: paymentMethod,
          description: normalizedDescription,
          expense_date: expenseDate,
        });
        onUpdated?.(updated);
      } else {
        const created = await createExpense({
          amount: Number(amount.trim()),
          category: category.trim(),
          payment_method: paymentMethod,
          description: normalizedDescription,
          expense_date: expenseDate,
        });
        onCreated?.(created);
      }
      onClose();
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to save expense. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={isEditing ? 'Edit expense' : 'Add expense'}
      onClose={onClose}
    >
      <form className="form-stack" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <AlertBanner variant="error">{serverError}</AlertBanner>
        )}

        <div className="form-grid-2">
          <FormField id="exp-amount" label="Amount (INR)" error={fieldErrors.amount}>
            <input
              id="exp-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              className="input tabular-nums"
              placeholder="e.g. 450"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={Boolean(fieldErrors.amount)}
              aria-describedby={fieldErrors.amount ? 'exp-amount-error' : undefined}
              required
            />
          </FormField>

          <FormField
            id="exp-date"
            label="Expense date"
            error={fieldErrors.expenseDate}
          >
            <input
              id="exp-date"
              type="date"
              className="input"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              aria-invalid={Boolean(fieldErrors.expenseDate)}
              aria-describedby={fieldErrors.expenseDate ? 'exp-date-error' : undefined}
              required
            />
          </FormField>
        </div>

        <div className="form-grid-2">
          <FormField
            id="exp-category"
            label="Category"
            hint="Normalized to lowercase by the API."
            error={fieldErrors.category}
          >
            <input
              id="exp-category"
              type="text"
              list="expense-category-suggestions"
              className="input"
              placeholder="e.g. groceries"
              maxLength={50}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-invalid={Boolean(fieldErrors.category)}
              aria-describedby={
                fieldErrors.category ? 'exp-category-error' : 'exp-category-hint'
              }
              required
            />
            <datalist id="expense-category-suggestions">
              {SUGGESTED_CATEGORIES.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </FormField>

          <FormField
            id="exp-method"
            label="Payment method"
            error={fieldErrors.paymentMethod}
          >
            <select
              id="exp-method"
              className="select"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              aria-invalid={Boolean(fieldErrors.paymentMethod)}
              aria-describedby={fieldErrors.paymentMethod ? 'exp-method-error' : undefined}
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
          id="exp-description"
          label="Description"
          optional
          hint="Up to 255 characters."
          error={fieldErrors.description}
        >
          <textarea
            id="exp-description"
            className="textarea"
            maxLength={255}
            placeholder="e.g. Weekly vegetable market"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={
              fieldErrors.description ? 'exp-description-error' : 'exp-description-hint'
            }
          />
        </FormField>

        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {submitting
              ? 'Saving...'
              : isEditing
                ? 'Save changes'
                : 'Save expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
