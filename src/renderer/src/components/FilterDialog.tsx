import { LimitCounter } from './LimitCounter'
import { LIMITS } from '@shared/limits'
import { useEffect, useId, useMemo, useState } from 'react'
import type { Filter } from '@shared/types'
import { canonicalColor } from '@shared/palette'
import { colorVar, PROJECT_COLORS } from '../lib/colors'
import { formatFilterIssue, runFilter } from '../lib/filter'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './FilterDialog.module.css'

interface FilterDialogProps {
  open: boolean
  filter?: Filter | null
  onCancel: () => void
}

/** Longest query, as in the original app (decision 23). */
const MAX_QUERY_LENGTH = LIMITS.filterQuery

/** Queries shown as examples, in the interface language (both always work). */
const EXAMPLES_EN = [
  'today',
  'overdue',
  'p1',
  '@work',
  '#Personal',
  'no date',
  'next 7 days',
  'this week',
  'today, tomorrow',
  '##Work',
  'due before: monday',
  'deadline before: friday'
]
const EXAMPLES = [
  'hoje',
  'atrasadas',
  'p1',
  '@trabalho',
  '#Pessoal',
  'sem data',
  'próximos 7 dias',
  'esta semana',
  'hoje, amanhã',
  '##Trabalho',
  'vencimento antes de: segunda',
  // The deadline (plan E42d).
  'prazo antes de: sexta'
]

export function FilterDialog({
  open,
  filter = null,
  onCancel
}: FilterDialogProps): React.JSX.Element | null {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const sections = useAppStore((state) => state.sections)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const createFilter = useAppStore((state) => state.createFilter)
  const updateFilter = useAppStore((state) => state.updateFilter)
  const notify = useAppStore((state) => state.notify)
  const t = useT()
  const nameId = useId()
  const queryId = useId()
  const previewId = useId()

  const [name, setName] = useState(filter?.name ?? '')
  const [query, setQuery] = useState(filter?.query ?? '')
  const [color, setColor] = useState<string>(canonicalColor(filter?.color))
  const [busy, setBusy] = useState(false)
  const nameRef = useAutoFocus<HTMLInputElement>(open)

  useEffect(() => {
    if (!open) return
    setName(filter?.name ?? '')
    setQuery(filter?.query ?? '')
    setColor(canonicalColor(filter?.color))
  }, [open, filter])

  const preview = useMemo(
    () => runFilter(query, { tasks, projects, labels, sections, now: new Date(), startOfWeek }),
    [query, tasks, projects, labels, sections, startOfWeek]
  )

  if (!open) return null

  const errorText = preview.error ? formatFilterIssue(preview.error, t) : null

  const submit = async (): Promise<void> => {
    const trimmedName = name.trim()
    const trimmedQuery = query.trim()
    if (!trimmedName || !trimmedQuery || busy) return
    if (errorText) {
      notify(errorText)
      return
    }

    setBusy(true)
    const result = filter
      ? await updateFilter({ id: filter.id, name: trimmedName, query: trimmedQuery, color })
      : await createFilter({ name: trimmedName, query: trimmedQuery, color })
    setBusy(false)
    if (result) onCancel()
  }

  const title = filter ? t('filters.dialog.editTitle') : t('filters.dialog.newTitle')
  const openMatches = preview.tasks.filter((task) => !task.isCompleted).length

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
      <p className={styles.description}>{t('filters.dialog.description')}</p>

      <label className={styles.label} htmlFor={nameId}>
        {t('filters.dialog.name')}
      </label>
      <input
        id={nameId}
        ref={nameRef}
        className={styles.input}
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={t('filters.dialog.namePlaceholder')}
        disabled={busy}
      />
      <LimitCounter length={name.length} limit={LIMITS.name} />

      <label className={styles.label} htmlFor={queryId}>
        {t('filters.dialog.query')}
      </label>
      <textarea
        id={queryId}
        className={styles.query}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t('filters.dialog.queryPlaceholder')}
        rows={2}
        maxLength={MAX_QUERY_LENGTH}
        spellCheck={false}
        disabled={busy}
        aria-describedby={previewId}
      />
      <div className={styles.examples}>
        <span>{t('filters.dialog.examples')}</span>
        {(t.language === 'en' ? EXAMPLES_EN : EXAMPLES).map((example) => (
          <code key={example}>{example}</code>
        ))}
      </div>

      <div
        id={previewId}
        className={styles.preview}
        data-error={!preview.valid}
        aria-live="polite"
      >
        {errorText ?? t('filters.dialog.matches', { count: openMatches })}
        {preview.warnings.length > 0 ? (
          <ul className={styles.warnings}>
            {preview.warnings.map((issue) => {
              const text = formatFilterIssue(issue, t)
              return <li key={text}>{text}</li>
            })}
          </ul>
        ) : null}
      </div>

      <span className={styles.label}>{t('filters.dialog.color')}</span>
      <div className={styles.colors}>
        {PROJECT_COLORS.map((option) => (
          <button
            key={option}
            type="button"
            className={styles.colorButton}
            data-selected={color === option}
            style={{ background: colorVar(option) }}
            title={t.dynamic(`colors.names.${option}`, undefined, option)}
            onClick={() => setColor(option)}
            aria-label={t('filters.dialog.colorOption', {
              color: t.dynamic(`colors.names.${option}`, undefined, option)
            })}
            aria-pressed={color === option}
          />
        ))}
      </div>

      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className={styles.confirm}
          disabled={busy || !name.trim() || !query.trim() || !preview.valid}
        >
          {busy
            ? t('filters.dialog.saving')
            : filter
              ? t('filters.dialog.save')
              : t('filters.dialog.create')}
        </button>
      </div>
    </Dialog>
  )
}
