import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { setAccessToken, setUnauthorizedHandler } from "@/api/client";
import { api } from "@/api/endpoints";
import { AuthContext, NotAdminError, type AuthState, type SignOutReason } from "./auth-context";
import { clearSession, isExpired, loadSession, saveSession, type StoredSession } from "./session";

// setTimeout overflows above ~24.8 days.
const MAX_TIMER_MS = 2 ** 31 - 1;

function initialState(): AuthState {
  const stored = loadSession();
  if (stored === null) return { status: "signedOut", reason: null };
  if (isExpired(stored.expiresAt) || stored.user.role !== "admin") {
    clearSession();
    return { status: "signedOut", reason: "expired" };
  }
  return { status: "signedIn", session: stored };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  // The API client gets the token synchronously, before any page's first query runs.
  const [state, setState] = useState<AuthState>(() => {
    const restored = initialState();
    if (restored.status === "signedIn") setAccessToken(restored.session.accessToken);
    return restored;
  });

  const signOut = useCallback(
    (reason: SignOutReason = "user") => {
      setAccessToken(null);
      clearSession();
      queryClient.clear(); // never show one admin's cached data to the next
      setState({ status: "signedOut", reason });
    },
    [queryClient],
  );

  // Any 401 from the API (revoked or expired token) signs the admin out. Responses always
  // arrive after effects have run, so registering the handler here is early enough.
  useEffect(() => {
    setUnauthorizedHandler(() => signOut("expired"));
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const expiresAt = state.status === "signedIn" ? state.session.expiresAt : null;

  // Auto-logout exactly at expiry, and re-check when the tab becomes visible again
  // (browsers throttle timers in background tabs).
  useEffect(() => {
    if (expiresAt === null) return;
    const timer = setTimeout(() => signOut("expired"), Math.min(Math.max(expiresAt * 1000 - Date.now(), 0), MAX_TIMER_MS));
    const onVisible = () => {
      if (document.visibilityState === "visible" && isExpired(expiresAt)) signOut("expired");
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [expiresAt, signOut]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password);
    // The API enforces the role on every admin route too; this check is for a clear message.
    if (result.user.role !== "admin") throw new NotAdminError();
    const session: StoredSession = {
      accessToken: result.session.accessToken,
      expiresAt: result.session.expiresAt,
      user: result.user,
    };
    saveSession(session);
    setAccessToken(session.accessToken);
    setState({ status: "signedIn", session });
  }, []);

  const user = state.status === "signedIn" ? state.session.user : null;
  return <AuthContext value={{ state, user, signIn, signOut }}>{children}</AuthContext>;
}
