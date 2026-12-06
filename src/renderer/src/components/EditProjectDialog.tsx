import { LIMITS } from '@shared/limits'
import { LimitCounter } from './LimitCounter'
import { useEffect, useId, useMemo, useState } from 'react'
import { buildProjectRows, indentedName, parentCandidates } from '@shared/project-tree'
import type { Project } from '@shared/types'
import { canonicalColor } from '@shared/palette'
import { colorVar, PROJECT_COLORS } from '../lib/colors'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './EditProjectDialog.module.css'

export interface ProjectDialogValues {
  /** Absent when creating. */
  id?: string
  name: string
  color: string
  parentId: string | null
}

interface EditProjectDialogProps {
  open: boolean
  /** The project to edit; null to create one under `parentId`. */
  project: Project | null
  /** Parent preselected when creating ("Adicionar subprojeto"). */
  parentId?: string | null
  onSubmit: (input: ProjectDialogValues) => Promise<boolean> | boolean
  onCancel: () => void
}

export function EditProjectDialog({
  open,
  project,
  parentId = null,
  onSubmit,
  onCancel
}: EditProjectDialogProps): React.JSX.Element | null {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const [name, setName] = useState(project?.name ?? '')
  const [color, setColor] = useState<string>(canonicalColor(project?.color))
  const [parent, setParent] = useState<string | null>(project?.parentId ?? parentId)
  const [busy, setBusy] = useState(false)
  const nameId = useId()
  const colorId = useId()
  const parentFieldId = useId()
  const inputRef = useAutoFocus<HTMLInputElement>(open)
  const creating = project === null

  useEffect(() => {
    if (!open) return
    setName(project?.name ?? '')
    setColor(canonicalColor(project?.color))
    setParent(project ? project.parentId : parentId)
  }, [open, project, parentId])

  // Only parents that keep the tree valid (no cycle, at most 3 levels),
  // shown in tree order and indented (plan E16b/E16e).
  const options = useMemo(() => {
    const allowed = new Set(parentCandidates(projects, project?.id ?? null).map((item) => item.id))
    return buildProjectRows(projects).filter((row) => allowed.has(row.node.id))
  }, [projects, project])

  if (!open) return null

  const title = creating
    ? parentId
      ? t('projectDialog.newSubprojectTitle')
      : t('projectDialog.newTitle')
    : t('projectDialog.editTitle')

  const submit = async (): Promise<void> => {
    const trimmed = name.trim()
    if (!trimmed || busy) return
    setBusy(true)
    const success = await onSubmit({
      ...(project ? { id: project.id } : {}),
      name: trimmed,
      color,
      parentId: parent
    })
    setBusy(false)
    if (success) onCancel()
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={title}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <h2 className={styles.title}>{title}</h2>
      <label className={styles.label} htmlFor={nameId}>
        {t('projectDialog.name')}
      </label>
      <input
        ref={inputRef}
        id={nameId}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        disabled={busy}
      />
      <LimitCounter length={name.length} limit={LIMITS.name} />
      <label className={styles.label} htmlFor={parentFieldId}>
        {t('projectDialog.parent')}
      </label>
      <select
        id={parentFieldId}
        className={styles.input}
        value={parent ?? ''}
        onChange={(event) => setParent(event.target.value || null)}
        disabled={busy}
      >
        <option value="">{t('projectDialog.noParent')}</option>
        {options.map((row) => (
          <option key={row.node.id} value={row.node.id}>
            {indentedName(row.node.name, row.depth)}
          </option>
        ))}
      </select>
      <span id={colorId} className={styles.label}>
        {t('projectDialog.color')}
      </span>
      <div className={styles.colors} role="group" aria-labelledby={colorId}>
        {PROJECT_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.colorButton}
            data-selected={color === option}
            style={{ background: colorVar(option) }}
            title={t.dynamic(`colors.names.${option}`, undefined, option)}
            onClick={() => setColor(option)}
            aria-label={t('colors.label', { color: t.dynamic(`colors.names.${option}`, undefined, option) })}
            aria-pressed={color === option}
          />
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.confirm} disabled={busy || !name.trim()}>
          {busy
            ? t('projectDialog.saving')
            : creating
              ? t('projectDialog.create')
              : t('projectDialog.save')}
        </button>
      </div>
    </Dialog>
  )
}
