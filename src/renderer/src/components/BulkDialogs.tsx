import { useEffect, useId, useMemo, useState } from 'react'
import { buildProjectRows, indentedName } from '@shared/project-tree'
import { Check, Minus } from 'lucide-react'
import type { Task } from '@shared/types'
import { colorVar } from '../lib/colors'
import { buildBulkLabelInput, getBulkLabelState } from '../lib/bulk'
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

  if (!open) return null

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      label="Mover tarefas"
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <h2 className={styles.title}>Mover tarefas</h2>
      <p className={styles.description}>Escolha o projeto e, opcionalmente, a seção de destino.</p>

      <label className={styles.label} htmlFor={projectFieldId}>
        Projeto
      </label>
      <select
        id={projectFieldId}
        className={styles.select}
        value={projectId}
        onChange={(event) => {
          setProjectId(event.target.value)
          setSectionId('')
        }}
      >
        <option value="">Caixa de entrada</option>
        {buildProjectRows(projects).map((row) => (
          <option key={row.node.id} value={row.node.id}>
            {indentedName(row.node.name, row.depth)}
          </option>
        ))}
      </select>

      {projectId && projectSections.length > 0 ? (
        <>
          <label className={styles.label} htmlFor={sectionFieldId}>
            Seção
          </label>
          <select
            id={sectionFieldId}
            className={styles.select}
            value={sectionId}
            onChange={(event) => setSectionId(event.target.value)}
          >
            <option value="">Sem seção</option>
            {projectSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </>
      ) : null}

      <div className={styles.actions}>
        <button className={styles.cancel} onClick={onCancel}>
          Cancelar
        </button>
        <button
          className={styles.confirm}
          onClick={() =>
            void onApply(projectId || null, sectionId || null)
          }
        >
          Mover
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
      label="Etiquetas em lote"
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <h2 className={styles.title}>Etiquetas</h2>
      <p className={styles.description}>
        Marque para adicionar ou desmarque para remover nas tarefas selecionadas.
      </p>

      <div className={styles.labelList}>
        {labels.length === 0 ? (
          <p className={styles.empty}>Nenhuma etiqueta criada ainda.</p>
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
          Cancelar
        </button>
        <button className={styles.confirm} onClick={submit}>
          Aplicar
        </button>
      </div>
    </Dialog>
  )
}
