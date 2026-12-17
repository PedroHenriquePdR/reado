import { useEffect, useId, useMemo, useState } from 'react'
import { destinationNames, projectPaths } from '../lib/moveTargets'
import { ChoiceField } from './ChoiceField'
import { Check, Minus } from 'lucide-react'
import type { Task } from '@shared/types'
import { colorVar } from '../lib/colors'
import { buildBulkLabelInput, getBulkLabelState } from '../lib/bulk'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './BulkDialogs.module.css'

interface BulkMoveDialogProps {
  open: boolean
  onCancel: () => void
  onApply: (projectId: string | null, sectionId: string | null) => Promise<void> | void
}

export function BulkMoveDialog({
  open,
  onCancel,
  onApply
}: BulkMoveDialogProps): React.JSX.Element | null {
  const t = useT()
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const [projectId, setProjectId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const projectFieldId = useId()
  const sectionFieldId = useId()

  useEffect(() => {
    if (!open) return
    setProjectId('')
    setSectionId('')
  }, [open])

  const projectSections = useMemo(
    () => sections.filter((section) => section.projectId === projectId),
    [sections, projectId]
  )

  const projectOptions = useMemo(() => [
    { value: '', label: t('sidebar.inbox') },
    ...projectPaths(projects).map(({ node, path }) => ({ value: node.id, label: path }))
  ], [projects, t])
  const sectionOptions = useMemo(() => [
    { value: '', label: t('taskPanel.noSection') },
    ...Array.from(destinationNames(projectSections), ([value, label]) => ({ value, label }))
  ], [projectSections, t])
  const valid = projectOptions.some(item => item.value === projectId) &&
    sectionOptions.some(item => item.value === sectionId)
  if (!open) return null

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={t('bulk.moveTitle')}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <h2 className={styles.title}>{t('bulk.moveTitle')}</h2>
      <p className={styles.description}>{t('bulk.moveDescription')}</p>

      <label className={styles.label} htmlFor={projectFieldId}>
        {t('taskPanel.project')}
      </label>
      <ChoiceField inputId={projectFieldId} label={t('taskPanel.project')}
        value={projectId} options={projectOptions}
        onChange={id => {
          setProjectId(id)
          setSectionId('')
        }}
      />

      {projectId && projectSections.length > 0 ? (
        <>
          <label className={styles.label} htmlFor={sectionFieldId}>
            {t('taskPanel.section')}
          </label>
          <ChoiceField inputId={sectionFieldId} label={t('taskPanel.section')}
            value={sectionId} options={sectionOptions} onChange={setSectionId} />
        </>
      ) : null}

      <div className={styles.actions}>
        <button className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button
          className={styles.confirm}
          disabled={!valid}
          onClick={() =>
            void onApply(projectId || null, sectionId || null)
          }
        >
          {t('bulk.move')}
        </button>
      </div>
    </Dialog>
  )
}

interface BulkLabelsDialogProps {
  open: boolean
  tasks: Task[]
  onCancel: () => void
  onApply: (addLabelIds: string[], removeLabelIds: string[]) => Promise<void> | void
}

export function BulkLabelsDialog({
  open,
  tasks,
  onCancel,
  onApply
}: BulkLabelsDialogProps): React.JSX.Element | null {
  const t = useT()
  const labels = useAppStore((state) => state.labels)
  const [changes, setChanges] = useState<Record<string, boolean | undefined>>({})

  useEffect(() => {
    if (open) setChanges({})
  }, [open])

  if (!open) return null

  const toggle = (labelId: string): void => {
    const state = getBulkLabelState(tasks, labelId)
    const current = changes[labelId] ?? (state === 'all' ? true : state === 'none' ? false : 'mixed')
    const next = current === 'mixed' ? true : !current
    setChanges((value) => ({ ...value, [labelId]: next }))
  }

  const submit = (): void => {
    const input = buildBulkLabelInput(tasks, labels, changes)
    void onApply(input.addLabelIds, input.removeLabelIds)
  }

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label={t('bulk.labelsLabel')}
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <h2 className={styles.title}>{t('taskPanel.labels')}</h2>
      <p className={styles.description}>{t('bulk.labelsDescription')}</p>

      <div className={styles.labelList}>
        {labels.length === 0 ? (
          <p className={styles.empty}>{t('bulk.noLabels')}</p>
        ) : (
          labels.map((label) => {
            const state = getBulkLabelState(tasks, label.id)
            const current =
              changes[label.id] ??
              (state === 'all' ? true : state === 'none' ? false : 'mixed')
            const checked = current === true
            const mixed = current === 'mixed'
            return (
              <button
                key={label.id}
                className={styles.labelRow}
                onClick={() => toggle(label.id)}
              >
                <span
                  className={styles.labelCheckbox}
                  data-checked={checked}
                  data-mixed={mixed}
                >
                  {checked ? <Check size={12} /> : mixed ? <Minus size={12} /> : null}
                </span>
                <span
                  className={styles.labelDot}
                  style={{ background: colorVar(label.color) }}
                />
                <span className={styles.labelName}>{label.name}</span>
              </button>
            )
          })
        )}
      </div>

      <div className={styles.actions}>
        <button className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button className={styles.confirm} onClick={submit}>
          {t('bulk.apply')}
        </button>
      </div>
    </Dialog>
  )
}
