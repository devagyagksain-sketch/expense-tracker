import { describe, expect, it } from 'vitest';
import {
  hasErrors,
  validateBudgetInput,
  validateExpenseInput,
  validateRecurringInput,
  validateRegisterInput,
} from './validation';

describe('validation helpers', () => {
  it('validates registration fields and optional budget', () => {
    const invalid = validateRegisterInput({
      name: 'A',
      email: 'not-an-email',
      password: '123',
      monthlyLimit: '-50',
    });
    expect(hasErrors(invalid)).toBe(true);
    expect(invalid.name).toBeDefined();
    expect(invalid.email).toBeDefined();
    expect(invalid.password).toBeDefined();
    expect(invalid.monthlyLimit).toBeDefined();

    const validWithoutBudget = validateRegisterInput({
      name: 'Aarav',
      email: 'aarav@example.com',
      password: 'password123',
      monthlyLimit: '',
    });
    expect(hasErrors(validWithoutBudget)).toBe(false);
  });

  it('validates expense inputs matching backend constraints', () => {
    const invalid = validateExpenseInput({
      amount: '12.345',
      category: '   ',
      paymentMethod: 'crypto',
      description: 'x'.repeat(256),
      expenseDate: '',
    });
    expect(invalid.amount).toMatch(/2 decimal/);
    expect(invalid.category).toBeDefined();
    expect(invalid.paymentMethod).toBeDefined();
    expect(invalid.description).toBeDefined();
    expect(invalid.expenseDate).toBeDefined();

    const valid = validateExpenseInput({
      amount: '450.50',
      category: 'groceries',
      paymentMethod: 'upi',
      description: 'Market run',
      expenseDate: '2026-12-12',
    });
    expect(hasErrors(valid)).toBe(false);
  });

  it('restricts recurring day_of_month to integers 1 through 28', () => {
    expect(
      validateRecurringInput({
        amount: '1000',
        category: 'rent',
        paymentMethod: 'bank_transfer',
        description: '',
        dayOfMonth: '29',
      }).dayOfMonth,
    ).toMatch(/1 and 28/);

    expect(
      validateRecurringInput({
        amount: '1000',
        category: 'rent',
        paymentMethod: 'bank_transfer',
        description: '',
        dayOfMonth: '0',
      }).dayOfMonth,
    ).toBeDefined();

    expect(
      hasErrors(
        validateRecurringInput({
          amount: '1000',
          category: 'rent',
          paymentMethod: 'bank_transfer',
          description: '',
          dayOfMonth: '15',
        }),
      ),
    ).toBe(false);
  });

  it('requires a positive monthly budget', () => {
    expect(validateBudgetInput('0').monthlyLimit).toBeDefined();
    expect(validateBudgetInput('25000').monthlyLimit).toBeUndefined();
  });
});
