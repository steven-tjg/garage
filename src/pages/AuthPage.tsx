import { useState, type FormEvent } from 'react';
import { HardDrive, LogIn } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export function AuthPage() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, enterGuestMode, error, clearError } =
    useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === 'login') {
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

        {error && (
          <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-2.5 text-sm font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <LogIn className="w-4 h-4 text-emerald-500" />
          Continue with Google
        </button>

        <div className="relative flex items-center justify-center">
          <span className="border-t border-slate-200 dark:border-slate-800 w-full" />
          <span className="bg-white dark:bg-slate-900 px-2 text-[10px] uppercase tracking-wider text-slate-400 absolute">
            or email
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError();
            }}
            placeholder="Email address"
            required
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
          />
          <input
            type="password"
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
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 py-2.5 text-sm font-bold text-white"
          >
            {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            className="font-semibold text-emerald-600 dark:text-emerald-400"
          >
            {mode === 'login' ? 'Create an account' : 'Already have an account?'}
          </button>
          <button
            type="button"
            onClick={enterGuestMode}
            className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800"
          >
            <HardDrive className="w-3.5 h-3.5" />
            Local Mode
          </button>
        </div>
      </div>
    </div>
  );
}
