import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { queryClient } from "@/lib/queryClient";
import { ApiError, fetchMeRequest, loginRequest, registerRequest } from "@/services/api";
import { clearToken, getToken, setToken } from "@/services/token";
import type { User } from "@/types/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "unreachable";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  totalKg: number;
  familiesHelped: number;
  bootstrapError: string | null;
  retrySession: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUser: (nextUser: User) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [totalKg, setTotalKg] = useState(0);
  const [familiesHelped, setFamiliesHelped] = useState(0);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const performRestore = useCallback(async (showLoading: boolean) => {
    if (showLoading) {
      setStatus("loading");
      setBootstrapError(null);
    }

    let storedToken: string | null = null;
    try {
      storedToken = await getToken();
    } catch {
      setUser(null);
      setStatus("unauthenticated");
      return;
    }

    if (!storedToken) {
      setUser(null);
      setTotalKg(0);
      setFamiliesHelped(0);
      setStatus("unauthenticated");
      return;
    }

    try {
      const me = await fetchMeRequest(storedToken);
      setUser(me.profile);
      setTotalKg(me.totalKg);
      setFamiliesHelped(me.familiesHelped);
      setStatus("authenticated");
    } catch (err) {
      // Only delete the stored token when the server explicitly rejects it with 401.
      if (err instanceof ApiError && err.status === 401) {
        await clearToken();
        setUser(null);
        setTotalKg(0);
        setFamiliesHelped(0);
        setStatus("unauthenticated");
        return;
      }

      // Server unreachable, timed out, or 5xx: keep the stored token and offer Retry.
      setBootstrapError(
        err instanceof Error
          ? err.message
          : "Can't reach server. Please check your connection and try again."
      );
      setStatus("unreachable");
    }
  }, []);

  const restoreSession = useCallback(async () => {
    await performRestore(true);
  }, [performRestore]);

  useEffect(() => {
    void Promise.resolve().then(() => performRestore(false));
  }, [performRestore]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRequest({ email: email.trim(), password });
    await setToken(res.token);
    setUser(res.user);
    setTotalKg(0);
    setFamiliesHelped(0);
    setBootstrapError(null);
    setStatus("authenticated");

    // Best-effort profile stats refresh; keep session even if unreachable.
    try {
      const me = await fetchMeRequest(res.token);
      setUser(me.profile);
      setTotalKg(me.totalKg);
      setFamiliesHelped(me.familiesHelped);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await clearToken();
        setUser(null);
        setStatus("unauthenticated");
      }
    }
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await registerRequest({ name: name.trim(), email: email.trim(), password });
    await setToken(res.token);
    setUser(res.user);
    setTotalKg(0);
    setFamiliesHelped(0);
    setBootstrapError(null);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    await clearToken();
    queryClient.clear();
    setUser(null);
    setTotalKg(0);
    setFamiliesHelped(0);
    setBootstrapError(null);
    setStatus("unauthenticated");
  }, []);

  const refreshProfile = useCallback(async () => {
    const storedToken = await getToken();
    if (!storedToken) return;
    try {
      const me = await fetchMeRequest(storedToken);
      setUser(me.profile);
      setTotalKg(me.totalKg);
      setFamiliesHelped(me.familiesHelped);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        await clearToken();
        queryClient.clear();
        setUser(null);
        setTotalKg(0);
        setFamiliesHelped(0);
        setStatus("unauthenticated");
      }
    }
  }, []);

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        totalKg,
        familiesHelped,
        bootstrapError,
        retrySession: restoreSession,
        refreshProfile,
        updateUser,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
