import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail, User, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AuthPage: React.FC = () => {
  const { login, signup, continueAsGuest } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res =
      mode === 'signup'
        ? signup(name, email, password)
        : login(email, password);

    if (!res.ok) {
      setError(res.error || 'Authentication failed');
      return;
    }
    navigate('/home', { replace: true });
  };

  const handleGuest = () => {
    continueAsGuest();
    navigate('/home', { replace: true });
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-primary)' }}
    >
      <div className="w-full max-w-[420px] space-y-6">
        {/* Wordmark */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2.5">
            <Zap className="h-6 w-6 fill-current" style={{ color: 'var(--accent-red)' }} />
            <span className="text-[24px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Zebatron
            </span>
          </div>
          <p className="text-[13px]" style={{ color: 'var(--text-muted)' }}>
            Fast LLM inference developer console &amp; API playground
          </p>
        </div>

        {/* Auth Card */}
        <div
          className="rounded-2xl border p-6 sm:p-7 shadow-2xl space-y-5"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {/* Mode Toggle */}
          <div
            className="grid grid-cols-2 rounded-lg border p-1"
            role="tablist"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className="rounded-md py-2 text-[13px] font-medium cursor-pointer"
              style={{
                backgroundColor: mode === 'login' ? 'var(--bg-raised)' : 'transparent',
                color: mode === 'login' ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className="rounded-md py-2 text-[13px] font-medium cursor-pointer"
              style={{
                backgroundColor: mode === 'signup' ? 'var(--bg-raised)' : 'transparent',
                color: mode === 'signup' ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-[12px] font-medium mb-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Full Name
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                    style={{ color: 'var(--text-dim)' }}
                  />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="w-full rounded-lg border py-2.5 pl-9 pr-3 text-[13px] focus:outline-none"
                    style={{
                      backgroundColor: 'var(--bg-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[12px] font-medium mb-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: 'var(--text-dim)' }}
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border py-2.5 pl-9 pr-3 text-[13px] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[12px] font-medium mb-1.5"
                style={{ color: 'var(--text-muted)' }}
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                  style={{ color: 'var(--text-dim)' }}
                />
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border py-2.5 pl-9 pr-3 text-[13px] focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {error && (
              <div
                className="rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  backgroundColor: 'rgba(74, 14, 14, 0.4)',
                  borderColor: 'var(--accent-red)',
                  color: 'var(--text-primary)',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-red-glow flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-[13px] font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-maroon)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{mode === 'login' ? 'Sign In to Zebatron' : 'Create Local Account'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t" style={{ borderColor: 'var(--border-subtle)' }} />
            <span className="mx-3 text-[11px] uppercase" style={{ color: 'var(--text-dim)' }}>
              or
            </span>
            <div className="flex-grow border-t" style={{ borderColor: 'var(--border-subtle)' }} />
          </div>

          <button
            type="button"
            onClick={handleGuest}
            className="flex w-full items-center justify-center gap-2 rounded-lg border py-2.5 text-[12.5px] font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-raised)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Zap className="h-3.5 w-3.5" style={{ color: 'var(--accent-red)' }} />
            <span>Continue as Guest Developer</span>
          </button>
        </div>

        <p className="text-center text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
          Local workspace session — no personal details are hardcoded or stored on external auth servers.
        </p>
      </div>
    </div>
  );
};
