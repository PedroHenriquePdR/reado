import { useState } from 'react'
import { mergePastedLine, splitPastedLines } from '../lib/taskText'
import type { QuickAddState } from '../lib/useQuickAdd'
import { useT } from '../lib/useT'
import type { ParsedQuickAdd } from '@shared/parser'
import { ConfirmDialog } from './ConfirmDialog'

/**
 * Several lines pasted into the title (plan E40f): asks "Adicionar N
 * tarefas?" with Cancelar, Uma tarefa só and Uma por linha, as in the
 * original. What was already typed (date, priority, labels, project)
 * applies to every line.
 */
export function usePasteLines(
  state: QuickAddState,
  createMany: (parsedList: ParsedQuickAdd[]) => void
): { onPaste: (event: React.ClipboardEvent<HTMLInputElement>) => void; dialog: React.JSX.Element } {
  const t = useT()
  const [lines, setLines] = useState<string[] | null>(null)

  return {
    onPaste: (event) => {
      const found = splitPastedLines(event.clipboardData.getData('text'))
      if (found.length < 2) return
      event.preventDefault()
      setLines(found)
    },
    dialog: (
      <ConfirmDialog
        open={lines !== null}
        title={t('quickAdd.paste.title', { count: lines?.length ?? 0 })}
        description={t('quickAdd.paste.description')}
        confirmLabel={t('quickAdd.paste.perLine')}
        secondaryLabel={t('quickAdd.paste.oneTask')}
        onCancel={() => setLines(null)}
        onSecondary={() => {
          if (lines) state.setValue(`${state.value.trimEnd()} ${lines.join(' ')}`.trimStart())
          setLines(null)
        }}
        onConfirm={() => {
          if (lines) createMany(lines.map((line) => mergePastedLine(state.parseText(line), state.parsed)))
          setLines(null)
        }}
      />
    )
  }
}
