import { apiRequest } from './client';
import type {
  RecurringExpenseCreate,
  RecurringExpenseResponse,
} from '../types/api';

export function listRecurringExpenses(
  signal?: AbortSignal,
): Promise<RecurringExpenseResponse[]> {
  return apiRequest<RecurringExpenseResponse[]>('/recurring/', { signal });
}

export function createRecurringExpense(
  payload: RecurringExpenseCreate,
): Promise<RecurringExpenseResponse> {
  return apiRequest<RecurringExpenseResponse>('/recurring/', {
    method: 'POST',
    body: payload,
  });
}

export function toggleRecurringExpense(
  recurringId: number,
): Promise<RecurringExpenseResponse> {
  return apiRequest<RecurringExpenseResponse>(`/recurring/${recurringId}/toggle`, {
    method: 'PATCH',
  });
}
