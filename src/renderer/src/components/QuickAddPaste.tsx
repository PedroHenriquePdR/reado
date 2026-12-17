import { useState, type ClipboardEvent } from 'react'
import { LIMITS, splitPastedTitle } from '@shared/limits'
import { splitPastedLines } from '../lib/taskText'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import type { ParsedQuickAdd } from '@shared/parser'
import { prepareTitlePaste } from './RichField'
import { ConfirmDialog } from './ConfirmDialog'

type Paste = NonNullable<ReturnType<typeof prepareTitlePaste>>

/**
 * Several lines pasted into the title (plan E40f): asks "Adicionar N
 * tarefas?" with Cancelar, Uma tarefa só and Uma por linha, as in the
 * original. What was already typed (date, priority, labels, project)
 * applies to every line.
 */
export function usePasteLines(
  state: QuickAddState,
  createMany: (parsedList: ParsedQuickAdd[]) => void,
  hasAttachments = false
): { onPaste: (event: ClipboardEvent<HTMLDivElement>) => void; dialog: React.JSX.Element } {
  const t = useT()
  const notify = useAppStore((store) => store.notify)
  const [pending, setPending] = useState<{ lines: string[]; paste: Paste; receivedAt: Date } | null>(null)
  const close = (): void => {
    pending?.paste.cancel()
    setPending(null)
  }
  const insert = (paste: Paste): void => {
    if (!paste.current()) return
    const { title, overflow } = splitPastedTitle({
      value: '', start: 0, end: 0, pasted: paste.text, limit: LIMITS.taskContent, markdown: true
    })
    if (!overflow) {
      paste.insert(Boolean(pending))
      return
    }
    const description = (state.description ?? '') + overflow
    if (description.length > LIMITS.taskDescription) {
      notify(t('format.limit', { count: LIMITS.taskDescription }))
      if (pending) paste.cancel()
      return
    }
    paste.insert(Boolean(pending), title)
    state.setDescription(description)
    notify(t('quickAdd.paste.overflow'), 'success')
  }
  const keepTogether = (): void => {
    if (pending) insert(pending.paste)
    setPending(null)
  }

  return {
    onPaste: event => {
      const text = event.clipboardData.getData('text/plain')
      if (!text || event.clipboardData.files.length) return
      event.preventDefault()
      const lines = splitPastedLines(text)
      const multiple = lines.length > 1
      const paste = prepareTitlePaste(event.currentTarget, multiple ? lines.join(' ') : text.replace(/[\r\n]+/g, ' '))
      if (!paste) return
      if (multiple) setPending({ paste, lines, receivedAt: new Date() })
      else insert(paste)
    },
    // Bulk creation cannot consume a picked file. Keep the draft intact on cancel.
    dialog: hasAttachments ? (
      <ConfirmDialog
        open={pending !== null}
        title={t('quickAdd.paste.keepTogether')}
        description={t('quickAdd.paste.withFiles')}
        confirmLabel={t('quickAdd.paste.oneTask')}
        onCancel={close}
        onConfirm={keepTogether}
      />
    ) : (
      <ConfirmDialog
        open={pending !== null}
        title={t('quickAdd.paste.title', { count: pending?.lines.length ?? 0 })}
        description={state.description?.trim()
          ? t('quickAdd.paste.description') + ' ' + t('quickAdd.paste.sharedDescription')
          : t('quickAdd.paste.description')}
        confirmLabel={t('quickAdd.paste.perLine')}
        secondaryLabel={t('quickAdd.paste.oneTask')}
        onCancel={close}
        onSecondary={keepTogether}
        onConfirm={() => {
          if (pending?.paste.current()) {
            const lines = pending.lines.map(line => state.parseLine(line, pending.receivedAt))
            if (lines.some(line => line.issues.includes('reminderNeedsTime') ||
              (!line.dueDatetime && line.reminders.some(alarm => 'relativeMinutes' in alarm)))) {
              notify(t('reminders.needsTime'))
              pending.paste.cancel()
            } else createMany(lines)
          }
          setPending(null)
        }}
      />
    )
  }
}
