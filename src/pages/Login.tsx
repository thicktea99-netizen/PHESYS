import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import '../styles/Login.css';

export default function Login() {
  const { session, signIn, resetPassword } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  if (session) {
    const from = (location.state as { from?: string } | null)?.from || '/';
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);

    try {
      await signIn(email, password);
    } catch (signInError: unknown) {
      setError(signInError instanceof Error ? signInError.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }

    try {
      await resetPassword(email);
      setMessage('Password reset instructions have been sent to your email.');
    } catch (resetError: unknown) {
      setError(resetError instanceof Error ? resetError.message : 'Unable to send reset email.');
    }
  };

  return (
    <main className="login-page">
      <section className="login-shell">
        <aside className="login-brand-panel">
          <div className="login-brand-overlay" />
          <div className="login-brand-content">
            <div className="login-brand-logo">
              <img
                src="/images/phesys-logo.png"
                alt="PHESYS"
                onError={(event) => {
                  event.currentTarget.style.display = 'none';
                  event.currentTarget.nextElementSibling?.removeAttribute('hidden');
                }}
              />
              <Shield className="login-brand-logo-fallback" size={42} hidden />
              <div>
                <strong>PHESYS</strong>
                <span>Health, Safety & Environment</span>
              </div>
            </div>

            <div className="login-brand-copy">
              <h2>Protect people.<br />Improve performance.</h2>
              <p>
                Your central platform for safety operations, compliance,
                incident control, and workforce protection.
              </p>
            </div>
          </div>
        </aside>

        <section className="login-form-panel">
          <form className="login-card" onSubmit={handleSubmit}>
            <div className="login-card-heading">
              <span>Administrator Access</span>
              <h1>Welcome back</h1>
              <p>Sign in to continue to PHESYS.</p>
            </div>

            {error && <div className="login-alert login-alert-error">{error}</div>}
            {message && <div className="login-alert login-alert-success">{message}</div>}

            <div className="login-field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
            <button type="button" className="login-reset" onClick={handleReset}>
              Forgot password?
            </button>
          </form>

          <footer className="login-footer">
            <span>&copy; {new Date().getFullYear()} PHESYS</span>
            <span>Powered by <strong>ThickteaDev</strong></span>
          </footer>
        </section>
      </section>
    </main>
  );
}
