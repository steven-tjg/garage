import { useState, type FormEvent } from 'react';
import { APP_VERSION } from '../config/version';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthPage() {
  const {
    isConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
    error,
    clearError,
  } = useAuth();
  useTheme('system');
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    clearError();
    setInfoMessage(null);
    setGoogleSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'reset') {
        const ok = await sendPasswordReset(email);
        if (ok) {
          setInfoMessage(
            `Password reset email sent to ${email.trim()}. Check your inbox or spam folder.`
          );
        }
      } else if (mode === 'login') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-800 flex items-center justify-center text-emerald-400 font-black text-xl">
            G
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">Garage</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sync your vehicle logs across phone & laptop via Firebase
          </p>
        </div>

        {!isConfigured && (
          <div className="rounded-xl bg-amber-500/12 border border-amber-500/30 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
            Firebase is not configured yet. Add your{' '}
            <code className="font-mono">VITE_FIREBASE_*</code> environment variables to sign in.
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        {infoMessage && (
          <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {infoMessage}
          </div>
        )}

        {mode !== 'reset' && (
          <>
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={!isConfigured || submitting || googleSubmitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-2.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <GoogleIcon />
              {googleSubmitting ? 'Signing in...' : 'Continue with Google'}
            </button>

            <div className="relative flex items-center justify-center">
              <span className="border-t border-slate-200 dark:border-slate-800 w-full" />
              <span className="bg-white dark:bg-slate-900 px-2 text-[10px] uppercase tracking-wider text-slate-400 absolute">
                or email
              </span>
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError();
            }}
            placeholder="Email address"
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
          />
          {mode !== 'reset' && (
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              placeholder="Password (min 6 chars)"
              minLength={6}
              required
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            />
          )}
          <button
            type="submit"
            disabled={!isConfigured || submitting || googleSubmitting}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-2.5 text-sm font-bold text-white"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'reset'
                ? 'Send Reset Email'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          {mode === 'login' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setInfoMessage(null);
                  setMode('register');
                }}
                className="font-semibold text-emerald-600 dark:text-emerald-400"
              >
                Create an account
              </button>
              <button
                type="button"
                onClick={() => {
                  clearError();
                  setInfoMessage(null);
                  setMode('reset');
                }}
                className="font-medium text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                clearError();
                setInfoMessage(null);
                setMode('login');
              }}
              className="mx-auto font-semibold text-emerald-600 dark:text-emerald-400"
            >
              Back to Sign In
            </button>
          )}
        </div>

        <p className="text-center text-[11px] font-mono text-slate-400 dark:text-slate-500">
          Garage v{APP_VERSION}
        </p>
      </div>
    </div>
  );
}
