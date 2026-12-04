import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../config/firebase';

const GUEST_KEY = 'garasiku_guest_mode';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  guestMode: boolean;
  error: string | null;
  clearError: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  enterGuestMode: () => void;
  exitGuestMode: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    if (!isFirebaseConfigured) return true;
    return localStorage.getItem(GUEST_KEY) === 'true';
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return unsub;
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const signInWithGoogle = useCallback(async () => {
    if (!auth || !googleProvider) {
      setError('Firebase is not configured yet.');
      return;
    }
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      localStorage.removeItem(GUEST_KEY);
      setGuestMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setError('Firebase is not configured yet.');
      return;
    }
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      localStorage.removeItem(GUEST_KEY);
      setGuestMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email sign-in failed.');
    }
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    if (!auth) {
      setError('Firebase is not configured yet.');
      return;
    }
    setError(null);
    try {
      await createUserWithEmailAndPassword(auth, email.trim(), password);
      localStorage.removeItem(GUEST_KEY);
      setGuestMode(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    }
  }, []);

  const signOut = useCallback(async () => {
    setError(null);
    if (auth && user) {
      await firebaseSignOut(auth);
    }
    localStorage.removeItem(GUEST_KEY);
    setGuestMode(!isFirebaseConfigured);
  }, [user]);

  const enterGuestMode = useCallback(() => {
    localStorage.setItem(GUEST_KEY, 'true');
    setGuestMode(true);
    setError(null);
  }, []);

  const exitGuestMode = useCallback(() => {
    localStorage.removeItem(GUEST_KEY);
    setGuestMode(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isConfigured: isFirebaseConfigured,
        guestMode,
        error,
        clearError,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        signOut,
        enterGuestMode,
        exitGuestMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
