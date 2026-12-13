import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loginUser, registerUser } from './auth';
import {
  ApiError,
  apiDownload,
  apiRequest,
  getAuthToken,
  registerUnauthorizedHandler,
  setAuthToken,
} from './client';

describe('API client', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    setAuthToken(null);
    registerUnauthorizedHandler(null);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('sends OAuth2 form-urlencoded credentials on login without bearer header', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ access_token: 'jwt-123', token_type: 'bearer' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const result = await loginUser('alice@example.com', 'secret123');
    expect(result.access_token).toBe('jwt-123');

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/auth\/login$/);
    expect(init.method).toBe('POST');
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(headers.get('Authorization')).toBeNull();
    expect(String(init.body)).toContain('username=alice%40example.com');
    expect(String(init.body)).toContain('password=secret123');
  });

  it('attaches Bearer token for protected requests', async () => {
    setAuthToken('token-abc');
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await apiRequest('/expenses/', { query: { month: 12, year: 2026 } });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/expenses/?month=12&year=2026');
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer token-abc');
  });

  it('clears in-memory token and fires unauthorized handler on 401 for protected routes', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);
    setAuthToken('expired-token');

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Could not validate credentials' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(apiRequest('/auth/me')).rejects.toBeInstanceOf(ApiError);
    expect(getAuthToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('does not trigger session-expired handler on 401 from /auth/login', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: 'Incorrect email or password' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    await expect(loginUser('a@b.com', 'wrong')).rejects.toThrow(
      /Incorrect email or password/i,
    );
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('maps duplicate email 400 error on register to friendly message', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: 'Email is already register SIR , try using a different one :).',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(
      registerUser({ name: 'Alice', email: 'a@b.com', password: 'password123' }),
    ).rejects.toThrow(/already exists/i);
  });

  it('formats FastAPI 422 validation error arrays', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          detail: [{ loc: ['body', 'day_of_month'], msg: 'Input should be <= 28' }],
        }),
        { status: 422, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await expect(apiRequest('/recurring/', { method: 'POST', body: {} })).rejects.toThrow(
      /day_of_month: Input should be <= 28/,
    );
  });

  it('extracts filename from Content-Disposition in apiDownload', async () => {
    setAuthToken('valid');
    fetchMock.mockResolvedValueOnce(
      new Response('id,amount\n1,100\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': 'attachment; filename=expenses_2026_12.csv',
        },
      }),
    );

    const res = await apiDownload('/expenses/export/csv', { month: 12, year: 2026 });
    expect(res.filename).toBe('expenses_2026_12.csv');
    expect(res.blob.size).toBeGreaterThan(0);
  });
});
