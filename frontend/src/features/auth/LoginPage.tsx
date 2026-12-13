import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { ApiError } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { FormField } from '../../components/FormField';
import { hasErrors, validateLoginInput, type FieldErrors } from '../../lib/validation';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { login, sessionNotice, clearSessionNotice } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    clearSessionNotice();

    const errors = validateLoginInput({ email, password });
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setSubmitting(true);
    try {
      await login(email, password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <main className="auth-card">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <Wallet size={20} />
          </span>
          <div>
            <h1 className="brand-name" style={{ fontSize: '1.25rem' }}>
              Sign in to LedgerFlow
            </h1>
            <p className="brand-sub">Track personal expenses and monthly budgets</p>
          </div>
        </div>

        {sessionNotice && (
          <AlertBanner variant="info" onDismiss={clearSessionNotice}>
            {sessionNotice}
          </AlertBanner>
        )}

        {serverError && (
          <AlertBanner variant="error" title="Sign-in failed">
            {serverError}
          </AlertBanner>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <FormField id="login-email" label="Email address" error={fieldErrors.email}>
            <input
              id="login-email"
              type="email"
              className="input"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              required
            />
          </FormField>

          <FormField
            id="login-password"
            label="Password"
            error={fieldErrors.password}
          >
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ paddingRight: 46 }}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'login-password-error' : undefined
                }
                required
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{
                  position: 'absolute',
                  right: 4,
                  top: '50%',
                  transform: 'translateY(-50%)',
                }}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? (
                  <EyeOff size={16} aria-hidden="true" />
                ) : (
                  <Eye size={16} aria-hidden="true" />
                )}
              </button>
            </div>
          </FormField>

          <Button type="submit" loading={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>

        <p className="field-hint" style={{ textAlign: 'center' }}>
          Sessions are kept in memory for this browser tab and automatically clear on
          reload or expiration.
        </p>

        <p className="auth-footer">
          New to LedgerFlow? <Link to="/register">Create an account</Link>
        </p>
      </main>
    </div>
  );
}
