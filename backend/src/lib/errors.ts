import { STATUS_CODES } from "node:http";

/** The one error shape every endpoint returns. */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

/** An expected failure with a message that is safe to show to the client. */
export class AppError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AppError";
    this.statusCode = statusCode;
  }
}

export function httpErrorName(statusCode: number): string {
  return STATUS_CODES[statusCode] ?? "Error";
}

export function errorBody(statusCode: number, message: string): ErrorBody {
  return { statusCode, error: httpErrorName(statusCode), message };
}

export const badRequest = (message: string): AppError => new AppError(400, message);
export const unauthorized = (message = "Authentication required"): AppError => new AppError(401, message);
export const forbidden = (message = "You do not have permission to do this"): AppError =>
  new AppError(403, message);
export const notFound = (message = "Not found"): AppError => new AppError(404, message);
export const conflict = (message: string): AppError => new AppError(409, message);
export const unprocessable = (message: string): AppError => new AppError(422, message);
