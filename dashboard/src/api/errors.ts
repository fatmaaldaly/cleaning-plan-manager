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

/** The request never got an answer: no connection, server down or timeout. */
export class NetworkError extends Error {
  constructor(message = "Can't reach the server") {
    super(message);
    this.name = "NetworkError";
  }
}

/** 4xx errors fail again on retry; network errors, 408, 429 and 5xx may not. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof NetworkError) return true;
  if (error instanceof ApiError) return error.statusCode >= 500 || error.statusCode === 408 || error.statusCode === 429;
  return false;
}

/** A sentence that can be shown to the user for any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return "Can't reach the server. Check your connection and that the API is running.";
  if (error instanceof ApiError) return error.message;
  return "Something went wrong. Please try again.";
}
