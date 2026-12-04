import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Template } from '@shared/types'
import { useAutoFocus } from '../lib/hooks'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import styles from './TemplateDialog.module.css'

interface TemplateDialogProps {
  open: boolean
  template: Template | null
  onCancel: () => void
}

export function TemplateDialog({
  open,
  template,
  onCancel
}: TemplateDialogProps): React.JSX.Element | null {
  const createProjectFromTemplate = useAppStore((state) => state.createProjectFromTemplate)
  const deleteTemplate = useAppStore((state) => state.deleteTemplate)
  const [name, setName] = useState(template?.name ?? '')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (open && template) setName(template.name)
  }, [open, template])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCancel()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onCancel])

  if (!open || !template) return null

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const project = await createProjectFromTemplate({
      templateId: template.id,
      name: trimmed
    })
    setBusy(false)
    if (project) onCancel()
  }

  return createPortal(
    <>
      <div className={styles.overlay} onMouseDown={onCancel}>
        <form
          className={styles.dialog}
          role="dialog"
          aria-modal="true"
          aria-label="Usar template"
          onMouseDown={(event) => event.stopPropagation()}
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <h2 className={styles.title}>Usar template</h2>
          <p className={styles.description}>
            “{template.name}” · {template.sectionCount} seção(ões) · {template.taskCount} tarefa(s)
          </p>

          <label className={styles.label}>Nome do novo projeto</label>
          <input
            ref={inputRef}
            className={styles.input}
            value={name}
            onChange={(event) => setName(event.target.value)}
            disabled={busy}
          />

          <p className={styles.note}>
            Tarefas, subtarefas, prioridades, etiquetas e seções serão copiadas. Datas não são
            incluídas.
          </p>

          <div className={styles.actions}>
            <button
              type="button"
              className={styles.deleteButton}
              onClick={() => setConfirmDelete(true)}
            >
              Excluir template
            </button>
            <span className={styles.spacer} />
            <button type="button" className={styles.cancel} onClick={onCancel}>
              Cancelar
            </button>
            <button type="submit" className={styles.confirm} disabled={busy || !name.trim()}>
              {busy ? 'Criando…' : 'Criar projeto'}
            </button>
          </div>
        </form>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title="Excluir template?"
        description={`O template “${template.name}” será removido. Projetos já criados não são afetados.`}
        confirmLabel="Excluir template"
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          const deleted = await deleteTemplate(template.id)
          if (deleted) onCancel()
        }}
      />
    </>,
    document.body
  )
}
