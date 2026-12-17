/** An error response from the API: always { statusCode, error, message }. */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly error: string;

  constructor(statusCode: number, error: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.error = error;
  }
}

/** The request never got an answer: no connection, DNS failure or timeout. */
export class NetworkError extends Error {
  constructor(message = "No connection to the server") {
    super(message);
    this.name = "NetworkError";
  }
}

export const isNetworkError = (error: unknown): error is NetworkError => error instanceof NetworkError;

/** 4xx errors will fail again on retry; network and 5xx errors may not. */
export function isPermanentError(error: unknown): boolean {
  return error instanceof ApiError && error.statusCode >= 400 && error.statusCode < 500 && error.statusCode !== 408 && error.statusCode !== 429;
}

/** A sentence that can be shown to the user for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return "You're offline or the server can't be reached.";
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}
