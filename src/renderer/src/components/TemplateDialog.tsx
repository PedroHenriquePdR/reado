import { useEffect, useId, useState } from 'react'
import type { Template } from '@shared/types'
import { useAutoFocus } from '../lib/hooks'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import { useT } from '../lib/useT'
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
  const t = useT()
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
        label={t('templateDialog.title')}
        overlayClassName={styles.overlay}
        className={styles.dialog}
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 className={styles.title}>{t('templateDialog.title')}</h2>
        <p className={styles.description}>
          “{template.name}” · {t('templateDialog.sections', { count: template.sectionCount })} ·{' '}
          {t('templateDialog.tasks', { count: template.taskCount })}
        </p>

        <label className={styles.label} htmlFor={nameId}>
          {t('templateDialog.projectName')}
        </label>
        <input
          ref={inputRef}
          id={nameId}
          className={styles.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={busy}
        />

        <p className={styles.note}>{t('templateDialog.note')}</p>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.deleteButton}
            onClick={() => setConfirmDelete(true)}
          >
            {t('templateDialog.delete')}
          </button>
          <span className={styles.spacer} />
          <button type="button" className={styles.cancel} onClick={onCancel}>
            {t('common.cancel')}
          </button>
          <button type="submit" className={styles.confirm} disabled={busy || !name.trim()}>
            {busy ? t('templateDialog.creating') : t('templateDialog.create')}
          </button>
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirmDelete}
        title={t('templateDialog.deleteTitle')}
        description={t('templateDialog.deleteDescription', { name: template.name })}
        confirmLabel={t('templateDialog.delete')}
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
