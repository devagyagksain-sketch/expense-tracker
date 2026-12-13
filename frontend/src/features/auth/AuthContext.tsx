import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { fetchCurrentUser, loginUser, registerUser } from '../../api/auth';
import { registerUnauthorizedHandler, setAuthToken } from '../../api/client';
import type { UserCreate, UserResponse } from '../../types/api';

interface AuthContextValue {
  user: UserResponse | null;
  isAuthenticated: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (email: string, password: string) => Promise<UserResponse>;
  register: (payload: UserCreate) => Promise<{ autoSignedIn: boolean }>;
  logout: (notice?: string) => void;
  refreshUser: () => Promise<UserResponse>;
  setUserProfile: (user: UserResponse) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const handleUnauthorized = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSessionNotice('Your session has expired. Please sign in again to continue.');
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(handleUnauthorized);
    return () => registerUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const tokenResponse = await loginUser(email.trim(), password);
    setAuthToken(tokenResponse.access_token);
    try {
      const profile = await fetchCurrentUser();
      setUser(profile);
      setSessionNotice(null);
      return profile;
    } catch (error) {
      setAuthToken(null);
      setUser(null);
      throw error;
    }
  }, []);

  const register = useCallback(
    async (payload: UserCreate) => {
      await registerUser(payload);
      try {
        await login(payload.email, payload.password);
        return { autoSignedIn: true };
      } catch {
        setSessionNotice('Account created successfully. Please sign in.');
        return { autoSignedIn: false };
      }
    },
    [login],
  );

  const logout = useCallback((notice?: string) => {
    setAuthToken(null);
    setUser(null);
    setSessionNotice(notice ?? 'You have been signed out.');
  }, []);

  const refreshUser = useCallback(async () => {
    const profile = await fetchCurrentUser();
    setUser(profile);
    return profile;
  }, []);

  const setUserProfile = useCallback((nextUser: UserResponse) => {
    setUser(nextUser);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
      refreshUser,
      setUserProfile,
    }),
    [
      user,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
      refreshUser,
      setUserProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
