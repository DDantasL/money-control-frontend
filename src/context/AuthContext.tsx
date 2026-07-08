import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, setAuthToken } from "@/lib/api";
import type { Account } from "@/types/api";

const TOKEN_KEY = "money_control_token";

interface AuthContextValue {
  account: Account | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  setup: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setAccount(null);
  }, []);

  const applyToken = useCallback(
    async (token: string) => {
      sessionStorage.setItem(TOKEN_KEY, token);
      setAuthToken(token);
      const me = await api.getMe();
      setAccount(me);
    },
    [],
  );

  useEffect(() => {
    const storedToken = sessionStorage.getItem(TOKEN_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    void applyToken(storedToken).catch(() => {
      clearSession();
    }).finally(() => {
      setLoading(false);
    });
  }, [applyToken, clearSession]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { access_token } = await api.login({ email, password });
      await applyToken(access_token);
    },
    [applyToken],
  );

  const setup = useCallback(
    async (email: string, password: string) => {
      const { access_token } = await api.setup({ email, password });
      await applyToken(access_token);
    },
    [applyToken],
  );

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({
      account,
      loading,
      isAuthenticated: account !== null,
      login,
      setup,
      logout,
    }),
    [account, loading, login, setup, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }
  return context;
}
