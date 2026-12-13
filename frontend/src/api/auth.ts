import { apiRequest } from './client';
import type {
  BudgetUpdate,
  TokenResponse,
  UserCreate,
  UserResponse,
} from '../types/api';

export function registerUser(payload: UserCreate): Promise<UserResponse> {
  return apiRequest<UserResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    auth: false,
  });
}

/**
 * FastAPI OAuth2PasswordRequestForm expects application/x-www-form-urlencoded
 * with the user's email placed in the `username` field.
 */
export function loginUser(email: string, password: string): Promise<TokenResponse> {
  const form = new URLSearchParams();
  form.set('username', email);
  form.set('password', password);

  return apiRequest<TokenResponse>('/auth/login', {
    method: 'POST',
    formBody: form,
    auth: false,
  });
}

export function fetchCurrentUser(): Promise<UserResponse> {
  return apiRequest<UserResponse>('/auth/me');
}

export function updateMonthlyBudget(payload: BudgetUpdate): Promise<UserResponse> {
  return apiRequest<UserResponse>('/auth/budget', {
    method: 'PATCH',
    body: payload,
  });
}
