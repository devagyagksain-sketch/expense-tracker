import { apiDownload, apiRequest } from './client';
import type {
  ExpenseCreate,
  ExpenseCreateResponse,
  ExpenseListFilters,
  ExpenseResponse,
  ExpenseUpdate,
  MonthlyAnalyticsResponse,
} from '../types/api';

export function listExpenses(
  filters: ExpenseListFilters = {},
  signal?: AbortSignal,
): Promise<ExpenseResponse[]> {
  return apiRequest<ExpenseResponse[]>('/expenses/', {
    query: {
      category: filters.category?.trim() || undefined,
      payment_method: filters.payment_method || undefined,
      month: filters.month,
      year: filters.year,
    },
    signal,
  });
}

export function createExpense(payload: ExpenseCreate): Promise<ExpenseCreateResponse> {
  return apiRequest<ExpenseCreateResponse>('/expenses/', {
    method: 'POST',
    body: payload,
  });
}

export function updateExpense(
  expenseId: number,
  payload: ExpenseUpdate,
): Promise<ExpenseResponse> {
  return apiRequest<ExpenseResponse>(`/expenses/${expenseId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export function deleteExpense(expenseId: number): Promise<void> {
  return apiRequest<void>(`/expenses/${expenseId}`, {
    method: 'DELETE',
  });
}

export function fetchMonthlyAnalytics(
  params: { year: number; month: number },
  signal?: AbortSignal,
): Promise<MonthlyAnalyticsResponse> {
  return apiRequest<MonthlyAnalyticsResponse>('/expenses/analytics/summary', {
    query: {
      year: params.year,
      month: params.month,
    },
    signal,
  });
}

export async function exportExpensesCsv(params: {
  month?: number;
  year?: number;
}): Promise<{ blob: Blob; filename: string }> {
  const { blob, filename } = await apiDownload('/expenses/export/csv', {
    month: params.month,
    year: params.year,
  });

  if (filename) {
    return { blob, filename };
  }

  if (params.year && params.month) {
    return {
      blob,
      filename: `expenses_${params.year}_${String(params.month).padStart(2, '0')}.csv`,
    };
  }
  if (params.year) {
    return { blob, filename: `expenses_${params.year}.csv` };
  }
  if (params.month) {
    return {
      blob,
      filename: `expenses_month_${String(params.month).padStart(2, '0')}.csv`,
    };
  }
  return { blob, filename: 'expenses_all.csv' };
}
