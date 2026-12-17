import type { AuthError, Session as SupabaseSession } from "@supabase/supabase-js";
import type { FastifyBaseLogger } from "fastify";
import type { Env } from "../../config/env.js";
import { fromDbError } from "../../lib/db-errors.js";
import { AppError, unauthorized } from "../../lib/errors.js";
import { createAnonClient, createUserClient, type Db } from "../../lib/supabase.js";
import type { LoginInput, Profile, RegisterInput, Session } from "./schemas.js";

function toSession(session: SupabaseSession): Session {
  return {
    accessToken: session.access_token,
    tokenType: "bearer",
    expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
  };
}

function rateLimited(): AppError {
  return new AppError(429, "Too many attempts. Please wait a minute and try again.");
}

/** Maps Supabase Auth errors to API errors with user-facing messages. */
function fromAuthError(error: AuthError): AppError {
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return new AppError(409, "An account with this email already exists");
    case "weak_password":
      return new AppError(422, "Password is too weak. Use at least 8 characters with letters and numbers.");
    case "email_address_invalid":
      return new AppError(422, "This email address cannot be used");
    case "signup_disabled":
      return new AppError(403, "Sign-up is currently disabled");
    case "invalid_credentials":
      return unauthorized("Invalid email or password");
    case "email_not_confirmed":
      return new AppError(403, "Please confirm your email address before signing in");
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return rateLimited();
    default:
      return new AppError(502, "Authentication service error. Please try again.", { cause: error });
  }
}

async function readProfile(db: Db, userId: string, email: string | null): Promise<Profile> {
  const { data, error } = await db.from("profiles").select("id, name, role").eq("id", userId).single();
  if (error !== null) throw fromDbError(error, "Could not load profile");
  return { id: data.id, email, name: data.name, role: data.role };
}

export async function register(
  env: Env,
  service: Db,
  input: RegisterInput,
): Promise<{ user: Profile | null; session: Session | null; emailConfirmationRequired: boolean }> {
  const { data, error } = await createAnonClient(env).auth.signUp({
    email: input.email,
    password: input.password,
    options: { data: { name: input.name } },
  });
  if (error !== null) throw fromAuthError(error);

  // With email confirmation on, Supabase answers an already-registered email with a
  // look-alike user that has no identities, so the response doesn't reveal who has an account.
  if (data.user === null || data.user.identities?.length === 0) {
    return { user: null, session: null, emailConfirmationRequired: true };
  }

  const user = await readProfile(service, data.user.id, data.user.email ?? input.email);
  return {
    user,
    session: data.session === null ? null : toSession(data.session),
    emailConfirmationRequired: data.session === null,
  };
}

export async function login(env: Env, input: LoginInput): Promise<{ session: Session; user: Profile }> {
  const { data, error } = await createAnonClient(env).auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error !== null) throw fromAuthError(error);

  const user = await readProfile(
    createUserClient(env, data.session.access_token),
    data.user.id,
    data.user.email ?? input.email,
  );
  return { session: toSession(data.session), user };
}

/**
 * Sends the reset email. Always reports success (except rate limiting) so the
 * endpoint cannot be used to discover which emails have accounts.
 */
export async function forgotPassword(env: Env, email: string, log: FastifyBaseLogger): Promise<void> {
  const { error } = await createAnonClient(env).auth.resetPasswordForEmail(email, {
    ...(env.PASSWORD_RESET_REDIRECT_URL === undefined ? {} : { redirectTo: env.PASSWORD_RESET_REDIRECT_URL }),
  });
  if (error === null) return;
  if (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
    throw rateLimited();
  }
  log.warn({ code: error.code }, "Password reset email was not sent");
}

export async function getProfile(db: Db, userId: string, email: string | null): Promise<Profile> {
  return readProfile(db, userId, email);
}
