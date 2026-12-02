import { useEffect, useState } from 'react';
import QuickReferencePage from './pages/QuickReferencePage';
import LongTermPlanPage from './pages/LongTermPlanPage';
import WorkoutLogPage from './pages/WorkoutLogPage';
import { Dumbbell, BookOpen, ClipboardCheck } from 'lucide-react';
import { apiFetch, getApiError } from './lib/api';

type Page = 'quick' | 'plan' | 'log';
type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';

export default function App() {
  const [page, setPage] = useState<Page>('quick');
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [password, setPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  useEffect(() => {
    apiFetch('/api/auth/session')
      .then((response) => {
        setAuthStatus(response.ok ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => {
        setAuthMessage('Could not reach the server. Check your connection and try again.');
        setAuthStatus('unavailable');
      });
  }, []);

  const handleSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthBusy(true);
    setAuthMessage('');
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        setAuthMessage(await getApiError(response, 'Sign-in failed.'));
        return;
      }
      setPassword('');
      setAuthStatus('authenticated');
    } catch {
      setAuthMessage('Could not reach the server. Check your connection and try again.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthMessage('');
    try {
      const response = await apiFetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        setAuthMessage(await getApiError(response, 'Could not sign out.'));
        return;
      }
      setAuthStatus('unauthenticated');
      setPage('quick');
    } catch {
      setAuthMessage('Could not reach the server. Try signing out again.');
    }
  };

  if (authStatus === 'loading') {
    return <main className="auth-page"><p role="status">Checking sign-in…</p></main>;
  }

  if (authStatus !== 'authenticated') {
    return (
      <main className="auth-page">
        <form className="card auth-card" onSubmit={handleSignIn}>
          <div className="badge">Private workout tracker</div>
          <h1>Sign in</h1>
          <p className="subtitle">Enter your password to access your workout log.</p>
          {authStatus === 'unavailable' ? (
            <p className="auth-message" role="alert">{authMessage}</p>
          ) : (
            <>
              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <button className="primary-btn" type="submit" disabled={authBusy}>
                {authBusy ? 'Signing in…' : 'Sign in'}
              </button>
              {authMessage && <p className="auth-message" role="alert">{authMessage}</p>}
            </>
          )}
        </form>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <nav className="top-nav">
        <div className="brand">12-Week Tracker</div>
        <div className="nav-links">
          <button className={page === 'quick' ? 'active' : ''} onClick={() => setPage('quick')}>
            Quick Reference
          </button>
          <button className={page === 'plan' ? 'active' : ''} onClick={() => setPage('plan')}>
            12-Week Plan
          </button>
          <button className={page === 'log' ? 'active' : ''} onClick={() => setPage('log')}>
            Log Set
          </button>
        </div>
      </nav>

      <main className="main-content">
        <div className="account-bar">
          {authMessage && <span className="auth-message" role="alert">{authMessage}</span>}
          <button type="button" className="sign-out-btn" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
        {page === 'quick' && <QuickReferencePage />}
        {page === 'plan' && <LongTermPlanPage />}
        {page === 'log' && <WorkoutLogPage />}
      </main>

      <nav className="bottom-nav">
        <button className={page === 'quick' ? 'active' : ''} onClick={() => setPage('quick')}>
          <Dumbbell size={20} />
          <span>Gym Guide</span>
        </button>
        <button className={page === 'plan' ? 'active' : ''} onClick={() => setPage('plan')}>
          <BookOpen size={20} />
          <span>12-Wk Plan</span>
        </button>
        <button className={page === 'log' ? 'active' : ''} onClick={() => setPage('log')}>
          <ClipboardCheck size={20} />
          <span>Log Set</span>
        </button>
      </nav>
    </div>
  );
}
