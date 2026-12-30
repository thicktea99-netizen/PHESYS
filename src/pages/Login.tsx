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
  const [logoFailed, setLogoFailed] = useState(false);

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
      <div className="login-container">
        <header className="login-brand">
          {logoFailed ? (
            <Shield className="login-brand-icon" size={44} />
          ) : (
            <img src="/images/phesys_logo.png" alt="" onError={() => setLogoFailed(true)} />
          )}
          <strong>PHESYS</strong>
          <span>Health, Safety &amp; Environment</span>
        </header>

        <form className="login-card" onSubmit={handleSubmit}>
          <div className="login-card-heading">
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
      </div>
    </main>
  );
}
