import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { IconEye, IconEyeOff, KloudspotMark } from '../components/Icons';

export default function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login__inner">
        <h1 className="login__headline">Welcome to the Crowd Management System</h1>

        <section className="login__card">
          <div className="login__brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <KloudspotMark size={30} />
              <span style={{ color: '#fff', fontSize: 19, fontWeight: 600, letterSpacing: '-0.3px' }}>kloudspot</span>
            </div>
          </div>

          <form className="login__form" onSubmit={onSubmit}>
            <div className="field">
              <label className="field__label" htmlFor="email">
                Log In *
              </label>
              <div className="field__control">
                <input
                  id="email"
                  className="field__input"
                  type="email"
                  autoComplete="username"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label className="field__label" htmlFor="password">
                Password *
              </label>
              <div className="field__control">
                <input
                  id="password"
                  className="field__input"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  className="field__toggle"
                  onClick={() => setVisible((v) => !v)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  aria-pressed={visible}
                >
                  {visible ? <IconEyeOff size={17} /> : <IconEye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? 'Signing in...' : 'Login'}
            </button>

            <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-400)', textAlign: 'center' }}>
              Staging access: test@test.com / 1234567890
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
