import { useQueryClient } from "@tanstack/react-query";
import { createContext, use, useCallback, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { setApiAuth } from "@/api/client";
import { api } from "@/api/endpoints";
import type { ApiSession, Profile } from "@/api/schemas";
import { cancelLocalAlerts, clearNotificationsForSignOut } from "@/features/notifications/push";
import { clearSession, isExpired, loadSession, saveSession, type StoredSession } from "./session-storage";

export type SignOutReason = "user" | "expired";

type AuthState =
  | { status: "loading" }
  | { status: "signedOut"; reason: SignOutReason | null }
  | { status: "signedIn"; session: StoredSession };

export interface RegisterOutcome {
  signedIn: boolean;
  emailConfirmationRequired: boolean;
}

interface AuthContextValue {
  state: AuthState;
  user: Profile | null;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<RegisterOutcome>;
  signOut: (reason?: SignOutReason) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// setTimeout overflows above ~24.8 days; tokens never live that long, but stay safe.
const MAX_TIMER_MS = 2 ** 31 - 1;

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "loading" });

  const signOut = useCallback(
    async (reason: SignOutReason = "user") => {
      // While the token still works: stop this phone getting the signed-out user's alerts.
      if (reason === "user") await clearNotificationsForSignOut();
      else await cancelLocalAlerts().catch(() => undefined);
      setApiAuth(null, null);
      await clearSession();
      queryClient.clear(); // never show one user's data to the next
      setState({ status: "signedOut", reason });
    },
    [queryClient],
  );

  const startSession = useCallback(
    async (apiSession: ApiSession, user: Profile) => {
      const session: StoredSession = { accessToken: apiSession.accessToken, expiresAt: apiSession.expiresAt, user };
      await saveSession(session);
      setApiAuth(session.accessToken, () => void signOut("expired"));
      setState({ status: "signedIn", session });
    },
    [signOut],
  );

  // Restore the session on launch, unless it has already expired.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stored = await loadSession();
      if (cancelled) return;
      if (stored === null || isExpired(stored.expiresAt)) {
        if (stored !== null) await clearSession();
        setState({ status: "signedOut", reason: stored === null ? null : "expired" });
        return;
      }
      setApiAuth(stored.accessToken, () => void signOut("expired"));
      setState({ status: "signedIn", session: stored });
    })();
    return () => {
      cancelled = true;
    };
  }, [signOut]);

  // Auto-logout exactly when the token expires, and re-check whenever the app returns
  // to the foreground (timers don't run while the app is suspended).
  const expiresAt = state.status === "signedIn" ? state.session.expiresAt : null;
  useEffect(() => {
    if (expiresAt === null) return;
    const delay = Math.min(expiresAt * 1000 - Date.now(), MAX_TIMER_MS);
    const timer = setTimeout(() => void signOut("expired"), Math.max(delay, 0));
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active" && isExpired(expiresAt)) void signOut("expired");
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [expiresAt, signOut]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await api.login(email, password);
      await startSession(result.session, result.user);
    },
    [startSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string): Promise<RegisterOutcome> => {
      const result = await api.register(name, email, password);
      if (result.session !== null && result.user !== null) {
        await startSession(result.session, result.user);
        return { signedIn: true, emailConfirmationRequired: false };
      }
      return { signedIn: false, emailConfirmationRequired: result.emailConfirmationRequired };
    },
    [startSession],
  );

  const user = state.status === "signedIn" ? state.session.user : null;

  return <AuthContext value={{ state, user, signIn, register, signOut }}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === null) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

/** For screens that only render while signed in. */
export function useCurrentUser(): Profile {
  const { user } = useAuth();
  if (user === null) throw new Error("useCurrentUser used while signed out");
  return user;
}
