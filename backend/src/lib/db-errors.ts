import { AppError } from "./errors.js";

interface DbErrorLike {
  code?: string | undefined;
  message: string;
}

/**
 * SQLSTATE → HTTP status.
 * CPxxx codes are raised by our own SQL functions (see supabase/migrations) and carry
 * messages written for end users; everything else gets a generic message so database
 * internals never leak to the client.
 */
const STATUS_BY_CODE: Readonly<Record<string, number>> = {
  CP401: 401,
  CP403: 403,
  CP404: 404,
  CP409: 409,
  CP422: 422,
  "23505": 409, // unique_violation
  "23503": 422, // foreign_key_violation
  "23514": 422, // check_violation
  "22P02": 400, // invalid_text_representation
  "42501": 403, // insufficient_privilege (RLS / grants)
  PGRST116: 404, // .single() matched no rows
};

const GENERIC_MESSAGE: Readonly<Record<number, string>> = {
  400: "Invalid request",
  403: "You do not have permission to do this",
  404: "Not found",
  409: "This conflicts with existing data",
  422: "The data is not valid",
};

export function fromDbError(error: DbErrorLike, fallbackMessage = "Database request failed"): AppError {
  const statusCode = error.code === undefined ? undefined : STATUS_BY_CODE[error.code];
  if (statusCode === undefined) {
    return new AppError(500, fallbackMessage, { cause: error });
  }
  const message = error.code?.startsWith("CP") ? error.message : (GENERIC_MESSAGE[statusCode] ?? fallbackMessage);
  return new AppError(statusCode, message, { cause: error });
}

export function isUniqueViolation(error: DbErrorLike): boolean {
  return error.code === "23505";
}
