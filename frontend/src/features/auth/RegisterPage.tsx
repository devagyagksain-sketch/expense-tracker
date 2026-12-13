import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Wallet } from 'lucide-react';
import { ApiError } from '../../api/client';
import { AlertBanner } from '../../components/AlertBanner';
import { Button } from '../../components/Button';
import { FormField } from '../../components/FormField';
import {
  hasErrors,
  validateRegisterInput,
  type FieldErrors,
} from '../../lib/validation';
import { useAuth } from './AuthContext';

export function RegisterPage() {
  const { register, clearSessionNotice } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    FieldErrors<'name' | 'email' | 'password' | 'monthlyLimit'>
  >({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setServerError(null);
    clearSessionNotice();

    const errors = validateRegisterInput({ name, email, password, monthlyLimit });
    setFieldErrors(errors);
    if (hasErrors(errors)) return;

    setSubmitting(true);
    try {
      const result = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        monthly_limit: monthlyLimit.trim() ? Number(monthlyLimit.trim()) : null,
      });

      navigate(result.autoSignedIn ? '/dashboard' : '/login', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setServerError(error.message);
      } else {
        setServerError('Unable to create your account right now. Please try again.');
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
              Create your account
            </h1>
            <p className="brand-sub">Start tracking expenses with calm clarity</p>
          </div>
        </div>

        {serverError && (
          <AlertBanner variant="error" title="Registration failed">
            {serverError}
          </AlertBanner>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <FormField id="reg-name" label="Full name" error={fieldErrors.name}>
            <input
              id="reg-name"
              type="text"
              className="input"
              autoComplete="name"
              placeholder="Aarav Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={fieldErrors.name ? 'reg-name-error' : undefined}
              required
            />
          </FormField>

          <FormField id="reg-email" label="Email address" error={fieldErrors.email}>
            <input
              id="reg-email"
              type="email"
              className="input"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
              required
            />
          </FormField>

          <FormField
            id="reg-password"
            label="Password"
            hint="Use at least 6 characters."
            error={fieldErrors.password}
          >
            <div style={{ position: 'relative' }}>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                className="input"
                style={{ paddingRight: 46 }}
                autoComplete="new-password"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'reg-password-error' : 'reg-password-hint'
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

          <FormField
            id="reg-budget"
            label="Monthly budget (INR)"
            optional
            hint="You can set or update this anytime later."
            error={fieldErrors.monthlyLimit}
          >
            <input
              id="reg-budget"
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              className="input tabular-nums"
              placeholder="e.g. 25000"
              value={monthlyLimit}
              onChange={(e) => setMonthlyLimit(e.target.value)}
              aria-invalid={Boolean(fieldErrors.monthlyLimit)}
              aria-describedby={
                fieldErrors.monthlyLimit ? 'reg-budget-error' : 'reg-budget-hint'
              }
            />
          </FormField>

          <Button type="submit" loading={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </Button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </main>
    </div>
  );
}
