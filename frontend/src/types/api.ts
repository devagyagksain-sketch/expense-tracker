/**
 * Payment methods accepted by the backend (`schemas.py`: ExpenseCreate, RecurringExpenseCreate).
 */
export const PAYMENT_METHODS = ['upi', 'card', 'cash', 'bank_transfer'] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * FastAPI + Pydantic v2 serializes `Decimal` fields as strings in JSON,
 * though numeric literals may also appear in tests or future updates.
 */
export type DecimalString = string | number;

export interface UserCreate {
  name: string;
  email: string;
  password: string;
  monthly_limit?: number | null;
}

export interface UserResponse {
  id: number;
  name: string;
  email: string;
  monthly_limit: DecimalString | null;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface BudgetUpdate {
  monthly_limit: number;
}

export interface ExpenseCreate {
  amount: number;
  category: string;
  payment_method: PaymentMethod;
  description?: string | null;
  expense_date?: string;
}

export interface ExpenseUpdate {
  amount?: number;
  category?: string;
  payment_method?: PaymentMethod;
  description?: string | null;
  expense_date?: string;
}

export interface ExpenseResponse {
  id: number;
  user_id: number;
  amount: DecimalString;
  category: string;
  payment_method: PaymentMethod | string;
  description: string | null;
  expense_date: string;
  created_at: string;
}

export interface ExpenseCreateResponse {
  expense: ExpenseResponse;
  monthly_spent: DecimalString;
  monthly_limit: DecimalString | null;
  budget_exceeded: boolean;
  alert_message: string | null;
}

export interface CategoryBreakdown {
  category: string;
  total: DecimalString;
  count: number;
}

export interface PaymentMethodBreakdown {
  payment_method: PaymentMethod | string;
  total: DecimalString;
  count: number;
}

export interface MonthlyAnalyticsResponse {
  year: number;
  month: number;
  total_spent: DecimalString;
  monthly_limit: DecimalString | null;
  remaining_budget: DecimalString | null;
  budget_used_percent: number | null;
  by_category: CategoryBreakdown[];
  by_payment_method: PaymentMethodBreakdown[];
}

export interface ExpenseListFilters {
  category?: string;
  payment_method?: PaymentMethod | '';
  month?: number;
  year?: number;
}

export interface RecurringExpenseCreate {
  amount: number;
  category: string;
  payment_method: PaymentMethod;
  description?: string | null;
  day_of_month: number;
}

export interface RecurringExpenseResponse {
  id: number;
  user_id: number;
  amount: DecimalString;
  category: string;
  payment_method: PaymentMethod | string;
  description: string | null;
  day_of_month: number;
  is_active: boolean;
  last_logged_month: string | null;
  created_at: string;
}

export interface HealthResponse {
  status: string;
}

export interface FastAPIValidationItem {
  loc?: Array<string | number>;
  msg: string;
  type?: string;
}
