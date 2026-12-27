import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ApiError } from "../lib/api";
import {
  changePassword,
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
} from "../lib/authApi";
import type { AuthUser } from "../lib/types";
import {
  AuthContext,
  type AuthContextValue,
  type AuthStatus,
} from "./AuthContext";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const currentUser = await fetchCurrentUser();
      if (!currentUser) {
        queryClient.clear();
        setUser(null);
        setStatus("unauthenticated");
        return;
      }
      setUser(currentUser);
      setStatus("authenticated");
    } catch (refreshError) {
      const message =
        refreshError instanceof Error
          ? refreshError.message
          : "Unable to load session.";
      setError(message);
      queryClient.clear();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, [queryClient]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // A session can end while a page is open. A query's 401 is confirmed against
  // /api/auth/me without `refresh`, whose "loading" status would unmount the page.
  useEffect(() => {
    if (status !== "authenticated") {
      return;
    }

    let active = true;
    let confirming = false;

    const confirmSession = async () => {
      confirming = true;
      try {
        const currentUser = await fetchCurrentUser();
        if (active && !currentUser) {
          queryClient.clear();
          setUser(null);
          setStatus("unauthenticated");
        }
      } catch {
        // The session could not be checked, so stay signed in.
      } finally {
        confirming = false;
      }
    };

    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (
        !confirming &&
        event.type === "updated" &&
        event.action.type === "error" &&
        event.action.error instanceof ApiError &&
        event.action.error.status === 401
      ) {
        void confirmSession();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [status, queryClient]);

  const login = useCallback(
    async (username: string, password: string) => {
      setError(null);
      const nextUser = await loginRequest({ username, password });
      queryClient.clear();
      setUser(nextUser);
      setStatus("authenticated");
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    setError(null);
    try {
      await logoutRequest();
    } catch {
      // Signing out should clear local state even when the backend session is already gone.
    } finally {
      queryClient.clear();
      setUser(null);
      setStatus("unauthenticated");
    }
  }, [queryClient]);

  const updatePassword = useCallback(
    async (currentPassword: string | undefined, nextPassword: string) => {
      setError(null);
      await changePassword({
        currentPassword,
        newPassword: nextPassword,
      });
      await refresh();
    },
    [refresh],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      login,
      logout,
      changePassword: updatePassword,
      refresh,
    }),
    [status, user, error, login, logout, updatePassword, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
