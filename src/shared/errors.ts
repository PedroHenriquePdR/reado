/**
 * Error with a stable code (e.g. 'task.notFound'). Callers decide by the
 * code, never by the message text, which is Portuguese today and will come
 * from the i18n catalog later (plan E27c1).
 */
export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly params?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function isAppError(error: unknown, code?: string): error is AppError {
  return error instanceof AppError && (code === undefined || error.code === code)
}
