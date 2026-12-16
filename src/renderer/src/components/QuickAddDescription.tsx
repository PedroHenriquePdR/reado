import { LIMITS } from '@shared/limits'
import { RichField, type TextRange } from './RichField'
import { LimitCounter } from './LimitCounter'
import { useEffect, useRef, useState } from 'react'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import styles from './QuickAddPreview.module.css'

/**
 * ArrowDown at the end of the title opens the description, as in the
 * original (plan E20b). Returns the key handler for the title field.
 */
export function titleKeyHandler(
  state: QuickAddState
): (event: React.KeyboardEvent<HTMLDivElement>, selection: TextRange) => void {
  return (event, selection) => {
    if (event.key === 'ArrowDown' && selection.atEnd && !event.shiftKey && state.description === null) {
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
  titleRef: React.RefObject<HTMLDivElement | null>
  onSubmit: () => void
}): React.JSX.Element | null {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const open = state.description !== null
  // Opening on overflow is an edit. A description received on launch is
  // the initial value and has no earlier version in this editor.
  const [prefilled, setPrefilled] = useState(open)
  useEffect(() => {
    if (open) ref.current?.focus()
    else setPrefilled(false)
  }, [open])
  if (!open) return null
  return (
    <>
      <RichField
        blocks
        recordReplacements={prefilled ? 'fromInitial' : 'fromEmpty'}
        ref={ref}
        className={styles.description}
        value={state.description ?? ''}
        placeholder={t('quickAdd.descriptionPlaceholder')}
        aria-label={t('quickAdd.description')}
        onChange={state.setDescription}
        onKeyDown={(event, selection) => {
          // Enter saves (Shift+Enter: a new line); ArrowUp at the start goes back to the title.
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            onSubmit()
          } else if (event.key === 'ArrowUp' && selection.atStart && !event.shiftKey) {
            event.preventDefault()
            titleRef.current?.focus()
          }
        }}
      />
      <LimitCounter length={(state.description ?? '').length} limit={LIMITS.taskDescription} />
    </>
  )
}
