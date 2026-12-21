import { create } from 'zustand'
import type { FocusCommand, FocusStatus } from '@shared/focus'
import { translatorFor } from '../lib/i18n'
import { useAppStore } from './appStore'

interface State {
  status: FocusStatus | null
  sampledAt: number
  pending: FocusCommand | null
  unavailable: boolean
}

export const useFocusStore = create<State>(() => ({
  status: null, sampledAt: 0, pending: null, unavailable: false
}))

function applies(input: FocusCommand, { active, slot }: FocusStatus) {
  return input.action === 'start'
    ? !active && slot === input.revision
    : input.id === active?.id && input.revision === active.revision
}

/** Commands, events and reads can cross. A notification for a new session
 * or an empty slot also releases the controls if an old reply is delayed. */
function accept(status: FocusStatus) {
  const { status: current, pending } = useFocusStore.getState()
  if (current && status.serial <= current.serial) return
  useFocusStore.setState({
    status, sampledAt: performance.now(), unavailable: false,
    pending: pending && applies(pending, status) ? pending : null
  })
}

export async function refreshFocus(): Promise<void> {
  const before = useFocusStore.getState().status
  try {
    const result = await window.rea.focus.read()
    if (result.ok) return accept(result.data)
  } catch { /* Recovery is also available when the window is focused again. */ }
  if (before === useFocusStore.getState().status) useFocusStore.setState({ unavailable: true })
}

export function watchFocus(): () => void {
  const off = window.rea.focus.onChanged(accept)
  const refresh = () => { if (!document.hidden) void refreshFocus() }
  void refreshFocus()
  window.addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', refresh)
  return () => {
    off()
    window.removeEventListener('focus', refresh)
    document.removeEventListener('visibilitychange', refresh)
  }
}

export async function submitFocus(input: FocusCommand): Promise<void> {
  const { pending, status } = useFocusStore.getState()
  if (pending || !status || !applies(input, status)) return
  useFocusStore.setState({ pending: input })
  let code: string | undefined
  try {
    const result = await window.rea.focus.change(input)
    if (result.ok) {
      accept(result.data)
      return
    }
    code = result.code
  } catch { /* Report only a translated, stable error. */ }
  finally {
    if (useFocusStore.getState().pending === input) useFocusStore.setState({ pending: null })
  }
  const current = useFocusStore.getState().status
  if (!current || !applies(input, current)) return
  const app = useAppStore.getState()
  const t = translatorFor(app.settings.language, app.locale)
  const error = code === 'focus.busy' || code === 'focus.stale' || code === 'focus.unavailable'
    ? t(`errors.${code}`) : t('errors.generic')
  app.notify(error, 'error')
  await refreshFocus()
}
