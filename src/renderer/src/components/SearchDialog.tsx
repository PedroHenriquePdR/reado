import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import {
  CheckCircle2,
  Circle,
  CornerDownLeft,
  Hash,
  ListTree,
  Search,
  Tag
} from 'lucide-react'
import { colorVar } from '../lib/colors'
import { formatDue } from '../lib/format'
import { useAutoFocus } from '../lib/hooks'
import { searchAll, type SearchResult } from '../lib/search'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './SearchDialog.module.css'

export function SearchDialog(): React.JSX.Element | null {
  const t = useT()
  const searchOpen = useAppStore((state) => state.searchOpen)
  const closeSearch = useAppStore((state) => state.closeSearch)
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const openTask = useAppStore((state) => state.openTask)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const inputRef = useAutoFocus<HTMLInputElement>(searchOpen)

  const [query, setQuery] = useState('')
  // The input answers every key; results over 10 000 tasks follow at a lower priority (E36g).
  const deferredQuery = useDeferredValue(query)
  const [activeIndex, setActiveIndex] = useState(0)

  // Comments live in the main process: asked after a short pause (plan E19c).
  const [commentMatches, setCommentMatches] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    const trimmed = deferredQuery.trim()
    if (!trimmed) {
      setCommentMatches(new Map())
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void window.rea.search.comments(trimmed).then((result) => {
        if (!cancelled && result.ok) setCommentMatches(new Map(result.data.map((match) => [match.taskId, match.snippet])))
      })
    }, 150)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [deferredQuery])

  const results = useMemo(
    () => searchAll(deferredQuery, { tasks, projects, sections, labels, commentMatches }),
    [deferredQuery, tasks, projects, sections, labels, commentMatches]
  )

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!searchOpen) return null

  const select = (result: SearchResult): void => {
    if (result.type === 'task') {
      openTask(result.task.id)
    } else if (result.type === 'project') {
      setActiveView({ type: 'project', id: result.project.id })
    } else if (result.type === 'label') {
      setActiveView({ type: 'label', id: result.label.id })
    } else {
      setActiveView({ type: 'project', id: result.section.projectId })
    }
    closeSearch()
  }

  return (
    <Dialog
      open
      onClose={closeSearch}
      label="Buscar"
      overlayClassName={styles.overlay}
      className={styles.dialog}
    >
      <div className={styles.inputRow}>
        <Search size={18} className={styles.searchIcon} />
        <input
          ref={inputRef}
          className={styles.input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActiveIndex((index) =>
                results.length === 0 ? 0 : Math.min(index + 1, results.length - 1)
              )
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActiveIndex((index) => Math.max(index - 1, 0))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              const result = results[activeIndex]
              if (result) select(result)
            }
          }}
          placeholder="Buscar tarefas, projetos e etiquetas…"
          aria-label="Buscar tarefas, projetos e etiquetas"
        />
        <kbd className={styles.esc}>Esc</kbd>
      </div>

      <div className={styles.results}>
        {results.length === 0 ? (
          <div className={styles.empty}>
            {query.trim()
              ? `Nenhum resultado para “${query.trim()}”.`
              : 'Digite para buscar em suas tarefas, projetos e etiquetas.'}
          </div>
        ) : (
          <>
            {!query.trim() ? <div className={styles.groupLabel}>Recentes</div> : null}
            {results.map((result, index) => {
              const active = index === activeIndex
              return (
                <button
                  key={resultKey(result)}
                  className={clsx(styles.result, active && styles.resultActive)}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => select(result)}
                >
                  <span className={styles.resultIcon}>{resultIcon(result)}</span>
                  <span className={styles.resultText}>
                    <span
                      className={clsx(
                        styles.resultTitle,
                        result.type === 'task' &&
                          result.task.isCompleted &&
                          styles.completedTitle
                      )}
                    >
                      {resultTitle(result)}
                    </span>
                    <span className={styles.resultSubtitle}>{resultSubtitle(result, timeFormat)}</span>
                  </span>
                  {active ? (
                    <span className={styles.enterHint}>
                      <CornerDownLeft size={13} />
                    </span>
                  ) : null}
                </button>
              )
            })}
          </>
        )}
      </div>

      <footer className={styles.footer}>
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> navegar
        </span>
        <span>
          <kbd>Enter</kbd> abrir
        </span>
        <span className={styles.footerHint}>{t('search.hint')}</span>
      </footer>
    </Dialog>
  )
}

function resultKey(result: SearchResult): string {
  if (result.type === 'task') return `task:${result.task.id}`
  if (result.type === 'project') return `project:${result.project.id}`
  if (result.type === 'label') return `label:${result.label.id}`
  return `section:${result.section.id}`
}

function resultIcon(result: SearchResult): React.ReactNode {
  if (result.type === 'task') {
    return result.task.isCompleted ? <CheckCircle2 size={16} /> : <Circle size={16} />
  }
  if (result.type === 'project') {
    return <Hash size={16} style={{ color: colorVar(result.project.color) }} />
  }
  if (result.type === 'label') {
    return <Tag size={16} style={{ color: colorVar(result.label.color) }} />
  }
  return <ListTree size={16} />
}

function resultTitle(result: SearchResult): string {
  if (result.type === 'task') return result.task.content
  if (result.type === 'project') return result.project.name
  if (result.type === 'label') return `@${result.label.name}`
  return result.section.name
}

function resultSubtitle(result: SearchResult, timeFormat: '12' | '24'): string {
  if (result.type === 'task') {
    const parts = [result.subtitle]
    if (result.commentSnippet) parts.push(`💬 ${result.commentSnippet}`)
    const due = formatDue(result.task, new Date(), timeFormat)
    if (due) parts.push(due)
    if (result.task.isCompleted) parts.push('concluída')
    return parts.join(' · ')
  }
  if (result.type === 'project') return 'Projeto'
  if (result.type === 'label') return 'Etiqueta'
  return result.project ? `Seção em ${result.project.name}` : 'Seção'
}
