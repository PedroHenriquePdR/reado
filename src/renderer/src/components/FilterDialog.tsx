import { useId, useMemo, useState } from 'react'
import { LIMITS } from '@shared/limits'
import type { CreateFilterInput } from '@shared/api'
import type { Filter } from '@shared/types'
import { formatFilterIssue, runFilter } from '../lib/filter'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { SavedItemForm } from './SavedItemForm'
import styles from './FilterDialog.module.css'

interface FilterDialogProps {
  filter?: Filter | null
  placement?: CreateFilterInput['placement']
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

export function FilterDialog({ filter = null, placement, onCancel }: FilterDialogProps): React.JSX.Element {
  const positionLost = useAppStore(state => Boolean(placement &&
    state.filters.find(item => item.id === placement.id)?.filterOrder !== placement.expectedOrder))
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const sections = useAppStore((state) => state.sections)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const createFilter = useAppStore((state) => state.createFilter)
  const updateFilter = useAppStore((state) => state.updateFilter)
  const t = useT()
  const queryId = useId()
  const previewId = useId()
  const [query, setQuery] = useState(filter?.query ?? '')
  const preview = useMemo(
    () => runFilter(query, { tasks, projects, labels, sections, now: new Date(), startOfWeek }),
    [query, tasks, projects, labels, sections, startOfWeek]
  )

  const errorText = preview.error ? formatFilterIssue(preview.error, t) : null
  const openMatches = preview.tasks.filter((task) => !task.isCompleted).length

  return (
    <SavedItemForm
      kind="filter"
      item={filter}
      positionLost={positionLost}
      onCancel={onCancel}
      valid={Boolean(query.trim()) && query.trim().length <= MAX_QUERY_LENGTH && preview.valid}
      onSave={(fields) => {
        const data = { ...fields, query: query.trim() }
        if (!filter) return createFilter({ ...data, placement }).then(result => result?.filter ?? null)
        const { id, name, query: original, color, isFavorite } = filter
        return updateFilter({ id, ...data, expected: { name, query: original, color, isFavorite } })
      }}
      preview={
        <div>
          <div id={previewId} className={styles.preview} data-error={!preview.valid} aria-live="polite">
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
          <details className={styles.examples}>
            <summary>{t('filters.dialog.examples')}</summary>
            <p>{t('filters.dialog.description')}</p>
            {(t.language === 'en' ? EXAMPLES_EN : EXAMPLES).map((example) => (
              <code key={example}>{example}</code>
            ))}
          </details>
        </div>
      }
    >
      <div className={styles.queryField}>
        <label htmlFor={queryId}>{t('filters.dialog.query')}</label>
        <textarea
          id={queryId}
          className={styles.query}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('filters.dialog.queryPlaceholder')}
          maxLength={MAX_QUERY_LENGTH}
          spellCheck={false}
          aria-invalid={Boolean(query.trim()) && !preview.valid}
          aria-describedby={previewId}
        />
      </div>
    </SavedItemForm>
  )
}
