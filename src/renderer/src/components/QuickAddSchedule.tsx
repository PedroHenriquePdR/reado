import type { RefObject } from 'react'
import { describeSpec, rruleToSpec } from '@shared/recurrence-spec'
import { useAppStore } from '../store/appStore'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import { DueDatePicker, type DueChange } from './DueDatePicker'

/** The date and recurrence popovers share the same anchor and pending task. */
export function QuickAddSchedule({
  state, anchorRef, now, onClose, onApplied
}: {
  state: QuickAddState
  anchorRef: RefObject<HTMLButtonElement | null>
  now: Date
  onClose: () => void
  onApplied: () => void
}): React.JSX.Element {
  const settings = useAppStore((store) => store.settings)
  const t = useT()
  const { parsed } = state
  const spec = parsed.recurrence ? rruleToSpec(parsed.recurrence) : null
  const label = !parsed.recurrence
    ? t('recurrenceEditor.field')
    : [
        spec ? describeSpec(spec, t) : t('recurrenceEditor.custom'),
        parsed.recurrenceMode === 'completion' ? t('recurrenceEditor.fromCompletionShort') : null
      ].filter(Boolean).join(' · ')
  const apply = (change: DueChange): void => {
    state.applyDue(change)
    onApplied()
  }

  return (
    <DueDatePicker
      open
      onClose={onClose}
      anchorRef={anchorRef}
      due={parsed}
      now={now}
      startOfWeek={settings.startOfWeek}
      timeFormat={settings.timeFormat}
      onApply={apply}
      repeatLabel={label}
    />
  )
}
