import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/App';
import { setAuthToken } from '../api/client';
import type { RecurringExpenseResponse } from '../types/api';
import { AuthProvider } from './auth/AuthContext';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderApp(initialEntries: string[] = ['/login']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Core user journeys', () => {
  const fetchMock = vi.fn();

  const mockUser = {
    id: 1,
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    monthly_limit: '10000.00',
    created_at: '2026-12-01T10:00:00Z',
  };

  const mockExpenses = [
    {
      id: 10,
      user_id: 1,
      amount: '2500.00',
      category: 'groceries',
      payment_method: 'upi',
      description: 'Weekly groceries',
      expense_date: '2026-12-10',
      created_at: '2026-12-10T10:00:00Z',
    },
  ];

  const mockAnalytics = {
    year: 2026,
    month: 12,
    total_spent: '2500.00',
    monthly_limit: '10000.00',
    remaining_budget: '7500.00',
    budget_used_percent: 25,
    by_category: [{ category: 'groceries', total: '2500.00', count: 1 }],
    by_payment_method: [{ payment_method: 'upi', total: '2500.00', count: 1 }],
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('logs in, renders dashboard metrics and breakdowns, and toggles chart/table view', async () => {
    const user = userEvent.setup();

    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({ access_token: 'jwt-valid', token_type: 'bearer' });
      }
      if (url.endsWith('/auth/me')) {
        return jsonResponse(mockUser);
      }
      if (url.includes('/expenses/analytics/summary')) {
        return jsonResponse(mockAnalytics);
      }
      if (url.includes('/expenses/')) {
        return jsonResponse(mockExpenses);
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });

    renderApp(['/login']);

    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/budget used/i)).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();
    expect(screen.getAllByText(/groceries/i).length).toBeGreaterThan(0);

    // Toggle category breakdown to Table mode for accessible tabular data
    const toggleGroup = screen.getByRole('group', {
      name: /spending by category view mode/i,
    });
    await user.click(within(toggleGroup).getByRole('button', { name: /table/i }));
    expect(screen.getByRole('table', { name: /spending by category/i })).toBeInTheDocument();
  });

  it('creates an expense with budget alert and confirms before deleting', async () => {
    const user = userEvent.setup();
    let expensesState = [...mockExpenses];

    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/login')) {
        return jsonResponse({ access_token: 'jwt-valid', token_type: 'bearer' });
      }
      if (url.endsWith('/auth/me')) {
        return jsonResponse(mockUser);
      }
      if (url.includes('/expenses/analytics/summary')) {
        return jsonResponse(mockAnalytics);
      }
      if (url.includes('/expenses/') && method === 'GET') {
        return jsonResponse(expensesState);
      }
      if (url.endsWith('/expenses/') && method === 'POST') {
        const newItem = {
          id: 11,
          user_id: 1,
          amount: '9000.00',
          category: 'electronics',
          payment_method: 'card',
          description: 'Monitor',
          expense_date: '2026-12-12',
          created_at: '2026-12-12T12:00:00Z',
        };
        expensesState = [newItem, ...expensesState];
        return jsonResponse(
          {
            expense: newItem,
            monthly_spent: '11500.00',
            monthly_limit: '10000.00',
            budget_exceeded: true,
            alert_message: 'You have exceeded your monthly budget.',
          },
          201,
        );
      }
      if (url.endsWith('/expenses/11') && method === 'DELETE') {
        expensesState = expensesState.filter((e) => e.id !== 11);
        return new Response(null, { status: 204 });
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });

    renderApp(['/login']);
    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await screen.findByRole('heading', { name: /^dashboard$/i });

    // Navigate to Expenses
    const sidebar = screen.getByRole('navigation', { name: /main sections/i });
    await user.click(within(sidebar).getByRole('link', { name: /expenses/i }));
    await screen.findByRole('heading', { name: /^expenses$/i });

    // Add expense
    await user.click(screen.getByRole('button', { name: /add expense/i }));
    const dialog = screen.getByRole('dialog', { name: /add expense/i });
    await user.type(within(dialog).getByLabelText(/amount/i), '9000');
    await user.type(within(dialog).getByLabelText(/category/i), 'electronics');
    await user.selectOptions(within(dialog).getByLabelText(/payment method/i), 'card');
    await user.type(within(dialog).getByLabelText(/description/i), 'Monitor');
    await user.click(within(dialog).getByRole('button', { name: /save expense/i }));

    expect(
      await screen.findByText(/you have exceeded your monthly budget/i),
    ).toBeInTheDocument();

    // Delete newly created expense with confirmation dialog
    const deleteButtons = screen.getAllByRole('button', {
      name: /delete electronics expense/i,
    });
    await user.click(deleteButtons[0]);

    const confirmDialog = screen.getByRole('dialog', { name: /delete expense\?/i });
    await user.click(
      within(confirmDialog).getByRole('button', { name: /^delete expense$/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText('Monitor')).not.toBeInTheDocument();
    });
  });

  it('renders Groups placeholder without making any API call and handles 401 session expiry', async () => {
    const user = userEvent.setup();

    fetchMock.mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return jsonResponse({ access_token: 'jwt-valid', token_type: 'bearer' });
      }
      if (url.endsWith('/auth/me')) {
        return jsonResponse(mockUser);
      }
      if (url.includes('/expenses/analytics/summary')) {
        return jsonResponse(mockAnalytics);
      }
      if (url.includes('/expenses/')) {
        return jsonResponse(mockExpenses);
      }
      if (url.includes('/recurring/')) {
        return jsonResponse({ detail: 'Could not validate credentials' }, 401);
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });

    renderApp(['/login']);
    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await screen.findByRole('heading', { name: /^dashboard$/i });

    const callCountBeforeGroups = fetchMock.mock.calls.length;
    const sidebar = screen.getByRole('navigation', { name: /main sections/i });
    await user.click(within(sidebar).getByRole('link', { name: /groups & splits/i }));

    expect(
      await screen.findByText(/groups and splits: coming soon/i),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls.length).toBe(callCountBeforeGroups);

    // Navigating to Recurring triggers 401 -> clears session -> redirects to /login
    await user.click(within(sidebar).getByRole('link', { name: /recurring/i }));
    expect(
      await screen.findByRole('heading', { name: /sign in to ledgerflow/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/session has expired/i)).toBeInTheDocument();
  });

  it('creates and toggles recurring rules and updates monthly budget', async () => {
    const user = userEvent.setup();
    let recurringRules: RecurringExpenseResponse[] = [
      {
        id: 1,
        user_id: 1,
        amount: '15000.00',
        category: 'rent',
        payment_method: 'bank_transfer',
        description: 'Flat rent',
        day_of_month: 5,
        is_active: true,
        last_logged_month: '2026-12',
        created_at: '2026-11-01T10:00:00Z',
      },
    ];
    let currentLimit = '10000.00';

    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/login')) {
        return jsonResponse({ access_token: 'jwt-valid', token_type: 'bearer' });
      }
      if (url.endsWith('/auth/me')) {
        return jsonResponse({ ...mockUser, monthly_limit: currentLimit });
      }
      if (url.endsWith('/auth/budget') && method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as { monthly_limit: number };
        currentLimit = String(body.monthly_limit);
        return jsonResponse({ ...mockUser, monthly_limit: currentLimit });
      }
      if (url.includes('/expenses/analytics/summary')) {
        return jsonResponse({ ...mockAnalytics, monthly_limit: currentLimit });
      }
      if (url.includes('/expenses/')) {
        return jsonResponse(mockExpenses);
      }
      if (url.endsWith('/recurring/') && method === 'GET') {
        return jsonResponse(recurringRules);
      }
      if (url.endsWith('/recurring/') && method === 'POST') {
        const created = {
          id: 2,
          user_id: 1,
          amount: '499.00',
          category: 'internet',
          payment_method: 'upi',
          description: 'Fiber broadband',
          day_of_month: 12,
          is_active: true,
          last_logged_month: null,
          created_at: '2026-12-12T10:00:00Z',
        };
        recurringRules = [...recurringRules, created];
        return jsonResponse(created, 201);
      }
      if (url.endsWith('/recurring/1/toggle') && method === 'PATCH') {
        recurringRules = recurringRules.map((r) =>
          r.id === 1 ? { ...r, is_active: !r.is_active } : r,
        );
        return jsonResponse(recurringRules[0]);
      }
      return jsonResponse({ detail: 'Not found' }, 404);
    });

    renderApp(['/login']);
    await user.type(screen.getByLabelText(/email address/i), 'aarav@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await screen.findByRole('heading', { name: /^dashboard$/i });

    const sidebar = screen.getByRole('navigation', { name: /main sections/i });
    await user.click(within(sidebar).getByRole('link', { name: /recurring/i }));
    expect(
      await screen.findByRole('heading', { name: /recurring expenses/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Flat rent')).toBeInTheDocument();

    // Pause existing rule
    await user.click(screen.getByRole('button', { name: /pause rule/i }));
    expect(await screen.findByText(/rule is now paused/i)).toBeInTheDocument();

    // Create a new rule
    await user.type(screen.getByLabelText(/amount/i), '499');
    await user.clear(screen.getByLabelText(/day of month/i));
    await user.type(screen.getByLabelText(/day of month/i), '12');
    await user.type(screen.getByLabelText(/category/i), 'internet');
    await user.selectOptions(screen.getByLabelText(/payment method/i), 'upi');
    await user.type(screen.getByLabelText(/description/i), 'Fiber broadband');
    await user.click(screen.getByRole('button', { name: /add recurring rule/i }));
    expect(await screen.findByText('Fiber broadband')).toBeInTheDocument();

    // Navigate to Budget and update limit
    await user.click(within(sidebar).getByRole('link', { name: /budget/i }));
    expect(
      await screen.findByRole('heading', { name: /monthly budget/i }),
    ).toBeInTheDocument();
    const budgetInput = screen.getByLabelText(/monthly limit/i);
    await user.clear(budgetInput);
    await user.type(budgetInput, '25000');
    await user.click(screen.getByRole('button', { name: /save budget/i }));
    expect(
      await screen.findByText(/monthly budget updated to/i),
    ).toBeInTheDocument();
  });
});
