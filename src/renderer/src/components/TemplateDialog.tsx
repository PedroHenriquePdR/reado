import { useEffect, useId, useState } from 'react'
import type { Template } from '@shared/types'
import { useAutoFocus } from '../lib/hooks'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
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
  const nameId = useId()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const inputRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (open && template) setName(template.name)
  }, [open, template])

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

  return (
    <>
      <Dialog
        open={open}
        onClose={onCancel}
        label="Usar template"
        overlayClassName={styles.overlay}
        className={styles.dialog}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>Usar template</h2>
        <p className={styles.description}>
          “{template.name}” · {template.sectionCount} seção(ões) · {template.taskCount} tarefa(s)
        </p>

        <label className={styles.label} htmlFor={nameId}>
          Nome do novo projeto
        </label>
        <input
          ref={inputRef}
          id={nameId}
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
      </Dialog>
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
    </>
  )
}
