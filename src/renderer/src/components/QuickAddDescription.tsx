import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useRef } from 'react'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import styles from './QuickAddPreview.module.css'

/**
 * ArrowDown at the end of the title opens the description, as in the
 * original (plan E20b). Returns the key handler for the title field.
 */
export function titleKeyHandler(
  state: QuickAddState
): (event: React.KeyboardEvent<HTMLInputElement>) => void {
  return (event) => {
    const input = event.currentTarget
    if (event.key === 'ArrowDown' && input.selectionStart === input.value.length && state.description === null) {
      event.preventDefault()
      state.setDescription('')
    }
  }
}

/** The description field of "Adicionar tarefa" (plan E20b). */
export function QuickAddDescription({
  state,
  titleRef,
  onSubmit
}: {
  state: QuickAddState
  titleRef: React.RefObject<HTMLInputElement | null>
  onSubmit: () => void
}): React.JSX.Element | null {
  const t = useT()
  const ref = useRef<HTMLTextAreaElement>(null)
  const open = state.description !== null
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])
  if (!open) return null
  return (
    <>
    <textarea
      ref={ref}
      className={styles.description}
      value={state.description ?? ''}
      rows={2}
      placeholder={t('quickAdd.descriptionPlaceholder')}
      aria-label={t('quickAdd.description')}
      onChange={(event) => state.setDescription(event.target.value)}
      onKeyDown={(event) => {
        const field = event.currentTarget
        // Enter saves (Shift+Enter: a new line); ArrowUp at the start goes back to the title.
        if (event.key === 'Enter' && !event.shiftKey) {
          event.preventDefault()
          onSubmit()
        } else if (event.key === 'ArrowUp' && field.selectionStart === 0 && field.selectionEnd === 0) {
          event.preventDefault()
          titleRef.current?.focus()
        }
      }}
    />
    <LimitCounter length={(state.description ?? '').length} limit={LIMITS.taskDescription} />
    </>
  )
}
