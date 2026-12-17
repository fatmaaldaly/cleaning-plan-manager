import { createContext, use } from "react";
import type { Profile } from "@/api/schemas";
import type { StoredSession } from "./session";

export type SignOutReason = "user" | "expired";

export type AuthState =
  | { status: "signedOut"; reason: SignOutReason | null }
  | { status: "signedIn"; session: StoredSession };

export interface AuthContextValue {
  state: AuthState;
  user: Profile | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: (reason?: SignOutReason) => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Thrown when a valid account without the admin role tries to sign in. */
export class NotAdminError extends Error {
  constructor() {
    super("This dashboard is for admins only. Cleaning staff use the mobile app.");
    this.name = "NotAdminError";
  }
}

export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === null) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}

/** For pages that only render while signed in. */
export function useCurrentUser(): Profile {
  const { user } = useAuth();
  if (user === null) throw new Error("useCurrentUser used while signed out");
  return user;
}
