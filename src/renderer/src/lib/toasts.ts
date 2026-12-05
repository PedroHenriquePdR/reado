/**
 * Toast queue (plan E31h): several messages can be on screen; an error is
 * announced as an alert; a toast can carry one action (e.g. "Desfazer").
 */

export interface ToastAction {
  label: string
  run: () => void
}

export interface ToastMessage {
  id: number
  kind: 'error' | 'success'
  message: string
  action?: ToastAction
}

export const MAX_TOASTS = 3

/** Errors stay longer; a toast with an action gives time to use it. */
export function toastDuration(toast: Pick<ToastMessage, 'kind' | 'action'>): number {
  if (toast.action) return 8_000
  return toast.kind === 'error' ? 7_000 : 4_500
}

/**
 * Adds `toast` at the end. The same text of the same kind replaces the older
 * copy instead of piling up; past `limit`, the oldest leaves.
 */
export function enqueueToast(
  queue: readonly ToastMessage[],
  toast: ToastMessage,
  limit = MAX_TOASTS
): ToastMessage[] {
  const rest = queue.filter((item) => item.kind !== toast.kind || item.message !== toast.message)
  return [...rest, toast].slice(-limit)
}
