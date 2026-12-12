'use client';
import { useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { ThemeSegmented } from '../components/ThemeControls';
import { useThemeMode } from '../hooks/useThemeMode';
import { authenticate } from '../services/api';

export default function Home() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const theme = useThemeMode();

  function switchMode(next: 'login' | 'register') {
    setMode(next);
    setError('');
    setPassword('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await authenticate(mode, email, password);
      location.href = '/workspace';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-context">
        <div className="auth-brand-row">
          <div className="brand">
            <BrandMark />
            <span>ViralLens</span>
          </div>
          <div className="auth-theme-mobile">
            <ThemeSegmented mode={theme.mode} setMode={theme.setMode} />
          </div>
        </div>
        <div className="auth-story">
          <h1>Find the exact page behind every answer.</h1>
          <p>Upload PDFs, ask questions, and verify every claim against its source excerpt.</p>
          <div className="preview">
            <span className="preview-label">Example</span>
            <strong>What is the annual leave allowance?</strong>
            <p>
              Employees accrue 20 days per calendar year <b>[1]</b>
            </p>
            <div className="preview-source">[1] Employee_Policy.pdf · p. 4</div>
          </div>
        </div>
        <p className="quiet">Scoped to your account. Answers cite uploaded PDFs only.</p>
      </section>
      <section className="auth-form-pane">
        <div className="auth-theme-desktop">
          <ThemeSegmented mode={theme.mode} setMode={theme.setMode} />
        </div>
        <div className="auth-form">
          <div className="mode-tabs" role="tablist">
            <button
              type="button"
              className={mode === 'login' ? 'active' : ''}
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
            >
              Sign in
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'active' : ''}
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
            >
              Create account
            </button>
          </div>
          <h2>{mode === 'login' ? 'Sign in' : 'Create your account'}</h2>
          {mode === 'register' ? <p className="form-subtitle">Start a private document workspace.</p> : null}
          <form onSubmit={submit}>
            <label htmlFor="auth-email">
              Email
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </label>
            <label htmlFor="auth-password">
              Password
              <span className="password-field">
                <input
                  id="auth-password"
                  name="password"
                  type={show ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={10}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                />
                <button type="button" className="show-button" aria-pressed={show} onClick={() => setShow(!show)}>
                  {show ? 'Hide' : 'Show'}
                </button>
              </span>
              {mode === 'register' ? (
                <small className={password.length >= 10 ? 'valid' : ''}>Use at least 10 characters.</small>
              ) : null}
            </label>
            {error ? (
              <div className="alert" role="alert">
                {error}
              </div>
            ) : null}
            <button className="primary-button" disabled={loading}>
              {loading
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
            </button>
          </form>
          <p className="switch-copy">
            {mode === 'login' ? 'New to ViralLens?' : 'Already have an account?'}{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
            >
              {mode === 'login' ? 'Create an account' : 'Sign in'}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
