import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { authApi } from '../api/auth.api';
import { setAccessToken, setAuthFailureHandler } from '../api/client';
import { AuthResponse, Role, User } from '../types';

/**
 * Coalesces concurrent mount-time refresh calls (e.g. React StrictMode double-invoke)
 * so rotating refresh tokens are never replayed before the rotated cookie settles.
 */
let inFlightRestore: Promise<AuthResponse> | null = null;

function restoreOnce(): Promise<AuthResponse> {
  if (!inFlightRestore) {
    inFlightRestore = authApi.refresh().finally(() => {
      inFlightRestore = null;
    });
  }
  return inFlightRestore;
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    department?: string;
    mobileNumber?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateCurrentUser: (user: User) => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setAuthFailureHandler(clearSession);
  }, [clearSession]);

  // Silent session restoration via HttpOnly refresh cookie on initial load
  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        const res = await restoreOnce();
        if (!cancelled) {
          setAccessToken(res.accessToken);
          setUser(res.user);
        }
      } catch {
        if (!cancelled) {
          clearSession();
        }
      } finally {
        if (!cancelled) {
          setIsInitializing(false);
        }
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await authApi.login({ email, password });
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      department?: string;
      mobileNumber?: string;
    }) => {
      const res = await authApi.register(payload);
      setAccessToken(res.accessToken);
      setUser(res.user);
      return res.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateCurrentUser = useCallback((updated: User) => {
    setUser(updated);
  }, []);

  const hasRole = useCallback(
    (...roles: Role[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      register,
      logout,
      logoutAll,
      updateCurrentUser,
      hasRole,
    }),
    [
      user,
      isInitializing,
      login,
      register,
      logout,
      logoutAll,
      updateCurrentUser,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
