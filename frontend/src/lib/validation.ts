import { PAYMENT_METHODS, type PaymentMethod } from '../types/api';

export type FieldErrors<T extends string = string> = Partial<Record<T, string>>;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NUMERIC_10_2 = 99_999_999.99;

function parsePositiveAmount(raw: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { error: 'Amount is required.' };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num <= 0) {
    return { error: 'Enter an amount greater than 0.' };
  }
  if (num > MAX_NUMERIC_10_2) {
    return { error: 'Amount exceeds the maximum supported value (9,99,99,999.99).' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { error: 'Use up to 2 decimal places.' };
  }
  return { value: num };
}

export function validateLoginInput(input: {
  email: string;
  password: string;
}): FieldErrors<'email' | 'password'> {
  const errors: FieldErrors<'email' | 'password'> = {};
  const email = input.email.trim();
  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.password) {
    errors.password = 'Password is required.';
  }
  return errors;
}

export function validateRegisterInput(input: {
  name: string;
  email: string;
  password: string;
  monthlyLimit: string;
}): FieldErrors<'name' | 'email' | 'password' | 'monthlyLimit'> {
  const errors: FieldErrors<'name' | 'email' | 'password' | 'monthlyLimit'> = {};
  const name = input.name.trim();
  const email = input.email.trim();

  if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  } else if (name.length > 100) {
    errors.name = 'Name must be 100 characters or fewer.';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!EMAIL_REGEX.test(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (input.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  } else if (input.password.length > 100) {
    errors.password = 'Password must be 100 characters or fewer.';
  }

  if (input.monthlyLimit.trim() !== '') {
    const parsed = parsePositiveAmount(input.monthlyLimit);
    if (parsed.error) {
      errors.monthlyLimit = parsed.error;
    }
  }

  return errors;
}

export function validateBudgetInput(monthlyLimit: string): FieldErrors<'monthlyLimit'> {
  const parsed = parsePositiveAmount(monthlyLimit);
  return parsed.error ? { monthlyLimit: parsed.error } : {};
}

export function validateExpenseInput(input: {
  amount: string;
  category: string;
  paymentMethod: string;
  description: string;
  expenseDate: string;
}): FieldErrors<'amount' | 'category' | 'paymentMethod' | 'description' | 'expenseDate'> {
  const errors: FieldErrors<
    'amount' | 'category' | 'paymentMethod' | 'description' | 'expenseDate'
  > = {};

  const amountResult = parsePositiveAmount(input.amount);
  if (amountResult.error) {
    errors.amount = amountResult.error;
  }

  const category = input.category.trim();
  if (!category) {
    errors.category = 'Category is required.';
  } else if (category.length > 50) {
    errors.category = 'Category must be 50 characters or fewer.';
  }

  if (!PAYMENT_METHODS.includes(input.paymentMethod as PaymentMethod)) {
    errors.paymentMethod = 'Select a valid payment method.';
  }

  if (input.description.trim().length > 255) {
    errors.description = 'Description must be 255 characters or fewer.';
  }

  if (!input.expenseDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
    errors.expenseDate = 'Choose a valid expense date.';
  }

  return errors;
}

export function validateRecurringInput(input: {
  amount: string;
  category: string;
  paymentMethod: string;
  description: string;
  dayOfMonth: string;
}): FieldErrors<'amount' | 'category' | 'paymentMethod' | 'description' | 'dayOfMonth'> {
  const errors: FieldErrors<
    'amount' | 'category' | 'paymentMethod' | 'description' | 'dayOfMonth'
  > = {};

  const amountResult = parsePositiveAmount(input.amount);
  if (amountResult.error) {
    errors.amount = amountResult.error;
  }

  const category = input.category.trim();
  if (!category) {
    errors.category = 'Category is required.';
  } else if (category.length > 50) {
    errors.category = 'Category must be 50 characters or fewer.';
  }

  if (!PAYMENT_METHODS.includes(input.paymentMethod as PaymentMethod)) {
    errors.paymentMethod = 'Select a valid payment method.';
  }

  if (input.description.trim().length > 255) {
    errors.description = 'Description must be 255 characters or fewer.';
  }

  const day = Number(input.dayOfMonth);
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    errors.dayOfMonth = 'Day of month must be an integer between 1 and 28.';
  }

  return errors;
}

export function hasErrors(errors: Record<string, string | undefined>): boolean {
  return Object.values(errors).some(Boolean);
}
