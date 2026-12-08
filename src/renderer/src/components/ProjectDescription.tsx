import { useEffect, useRef, useState } from 'react'
import { LIMITS } from '@shared/limits'
import type { Filter, Project } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import styles from './ProjectDescription.module.css'

/**
 * The project's description under its title, as the original's "Adicionar
 * uma descrição" (plan E55): a click edits it in place, leaving the field or
 * Ctrl+Enter saves, Esc gives up.
 */
export function ProjectDescription({ project }: { project: Project }): React.JSX.Element {
  const updateProject = useAppStore((state) => state.updateProject)
  return (
    <DescriptionField
      description={project.description}
      onSave={(description) => void updateProject({ id: project.id, description })}
    />
  )
}

/** The filter's description, the same way as the project's (plan E77). */
export function FilterDescription({ filter }: { filter: Filter }): React.JSX.Element {
  const updateFilter = useAppStore((state) => state.updateFilter)
  return (
    <DescriptionField
      description={filter.description}
      onSave={(description) => void updateFilter({ id: filter.id, description })}
      fieldLabel="projectView.filterDescription"
      editLabel="projectView.editFilterDescription"
    />
  )
}

function DescriptionField({
  description,
  onSave,
  fieldLabel = 'projectView.description',
  editLabel = 'projectView.editDescription'
}: {
  description: string
  onSave: (description: string) => void
  fieldLabel?: 'projectView.description' | 'projectView.filterDescription'
  editLabel?: 'projectView.editDescription' | 'projectView.editFilterDescription'
}): React.JSX.Element {
  const t = useT()
  const project = { description }
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(project.description)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!editing) setDraft(project.description)
  }, [project.description, editing])

  useEffect(() => {
    if (!editing) return
    const field = fieldRef.current
    if (!field) return
    field.focus()
    field.setSelectionRange(field.value.length, field.value.length)
  }, [editing])

  const save = (): void => {
    setEditing(false)
    if (draft.trim() !== project.description) onSave(draft)
  }

  if (editing) {
    return (
      <textarea
        ref={fieldRef}
        className={styles.field}
        value={draft}
        maxLength={LIMITS.projectDescription}
        rows={Math.min(8, Math.max(2, draft.split('\n').length))}
        aria-label={t(fieldLabel)}
        placeholder={t('projectView.addDescription')}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') {
            event.preventDefault()
            setDraft(project.description)
            setEditing(false)
          } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault()
            save()
          }
        }}
      />
    )
  }
  return (
    <button
      type="button"
      className={project.description ? styles.text : styles.placeholder}
      onClick={() => setEditing(true)}
      aria-label={project.description ? t(editLabel) : undefined}
    >
      {project.description || t('projectView.addDescription')}
    </button>
  )
}
