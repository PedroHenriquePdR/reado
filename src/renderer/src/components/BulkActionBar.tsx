import { useState } from 'react'
import {
  Archive,
  CheckCircle2,
  Flag,
  FolderInput,
  Tag,
  Trash2,
  X
} from 'lucide-react'
import type { BulkTaskAction } from '@shared/api'
import { PRIORITY_LABELS } from '../lib/colors'
import { useAppStore } from '../store/appStore'
import { BulkLabelsDialog, BulkMoveDialog } from './BulkDialogs'
import { ConfirmDialog } from './ConfirmDialog'
import styles from './BulkActionBar.module.css'

interface BulkActionBarProps {
  selectedIds: string[]
  allIds: string[]
  onSelectAll: () => void
  onExit: () => void
}

export function BulkActionBar({
  selectedIds,
  allIds,
  onSelectAll,
  onExit
}: BulkActionBarProps): React.JSX.Element | null {
  const tasks = useAppStore((state) => state.tasks)
  const bulkTasks = useAppStore((state) => state.bulkTasks)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [labelsOpen, setLabelsOpen] = useState(false)

  const selectedTasks = tasks.filter((task) => selectedIds.includes(task.id))
  if (selectedIds.length === 0) return null

  const allCompleted = selectedTasks.every((task) => task.isCompleted)

  const execute = async (input: BulkTaskAction): Promise<boolean> => {
    setBusy(true)
    const success = await bulkTasks(input)
    setBusy(false)
    if (success) onExit()
    return success
  }

  return (
    <>
      <div className={styles.bar} role="toolbar" aria-label="Ações em lote">
        <span className={styles.count}>{selectedIds.length} selecionada(s)</span>
        {selectedIds.length < allIds.length ? (
          <button className={styles.textButton} onClick={onSelectAll}>
            Selecionar tudo
          </button>
        ) : null}
        <span className={styles.divider} />
        <button
          className={styles.action}
          onClick={() =>
            void execute({
              action: 'complete',
              ids: selectedIds,
              completed: !allCompleted
            })
          }
          disabled={busy}
        >
          <CheckCircle2 size={15} />
          {allCompleted ? 'Reabrir' : 'Concluir'}
        </button>
        <label className={styles.priorityControl}>
          <Flag size={15} />
          <select
            className={styles.prioritySelect}
            value=""
            onChange={(event) => {
              if (!event.target.value) return
              void execute({
                action: 'priority',
                ids: selectedIds,
                priority: Number(event.target.value) as 1 | 2 | 3 | 4
              })
            }}
            disabled={busy}
            aria-label="Prioridade"
          >
            <option value="">Prioridade</option>
            {([1, 2, 3, 4] as const).map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </label>
        <button className={styles.action} onClick={() => setLabelsOpen(true)} disabled={busy}>
          <Tag size={15} />
          Etiquetas
        </button>
        <button className={styles.action} onClick={() => setMoveOpen(true)} disabled={busy}>
          <FolderInput size={15} />
          Mover
        </button>
        <button
          className={styles.action}
          onClick={() => void execute({ action: 'archive', ids: selectedIds })}
          disabled={busy}
        >
          <Archive size={15} />
          Arquivar
        </button>
        <button
          className={`${styles.action} ${styles.danger}`}
          onClick={() => setConfirmDelete(true)}
          disabled={busy}
        >
          <Trash2 size={15} />
          Excluir
        </button>
        <button className={styles.close} onClick={onExit} aria-label="Sair da seleção">
          <X size={15} />
        </button>
      </div>

      <BulkMoveDialog
        open={moveOpen}
        onCancel={() => setMoveOpen(false)}
        onApply={async (projectId, sectionId) => {
          const success = await execute({
            action: 'move',
            ids: selectedIds,
            projectId,
            sectionId
          })
          if (success) setMoveOpen(false)
        }}
      />
      <BulkLabelsDialog
        open={labelsOpen}
        tasks={selectedTasks}
        onCancel={() => setLabelsOpen(false)}
        onApply={async (addLabelIds, removeLabelIds) => {
          const success = await execute({
            action: 'labels',
            ids: selectedIds,
            addLabelIds,
            removeLabelIds
          })
          if (success) setLabelsOpen(false)
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={`Excluir ${selectedIds.length} tarefa(s)?`}
        description="As tarefas selecionadas e suas subtarefas serão removidas. Cada exclusão pode ser desfeita pelo histórico."
        confirmLabel="Excluir"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          await execute({ action: 'delete', ids: selectedIds })
        }}
      />
    </>
  )
}
