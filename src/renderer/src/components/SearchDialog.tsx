import { Fragment, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { bindingKeys, COMMANDS } from '../lib/commands'
import { CheckCircle2, Circle, Filter as FilterIcon, Hash, History, Inbox, ListTree, Save, Search, Tag, X } from 'lucide-react'
import { normalizeText } from '@shared/text'
import type { Task } from '@shared/types'
import { colorVar } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { formatDue } from '../lib/format'
import { useAutoFocus } from '../lib/hooks'
import { looksLikeFilterQuery, recentSearches, rememberSearch, searchAll, type SearchResult } from '../lib/search'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { usePaletteCommands, type PaletteCommand } from './CommandPalette'
import { dismissOverlay } from '../lib/overlayMotion'
import { Dialog } from './Dialog'
import styles from './SearchDialog.module.css'

interface Entry {
  key: string
  section: string
  icon: React.ReactNode
  title: React.ReactNode
  subtitle?: React.ReactNode
  /** On the right, as the original's results (plan E80): a task's "/ Projeto #", a project's "Meus projetos". */
  aside?: React.ReactNode
  hint?: string
  /** The query goes to the recent searches when this runs (plan E46e). */
  remember?: boolean
  run: () => void
}

/** The matching part of `text` in bold, ignoring case and accents. */
function highlight(text: string, query: string): React.ReactNode {
  const needle = normalizeText(query.trim())
  const hay = normalizeText(text)
  const index = needle ? hay.indexOf(needle) : -1
  if (index < 0 || hay.length !== text.length) return text
  return (
    <>
      {text.slice(0, index)}
      <strong>{text.slice(index, index + needle.length)}</strong>
      {text.slice(index + needle.length)}
    </>
  )
}

/**
 * Quick Find (plan E46, decision 25): one menu for searching and commands,
 * as in the original. Empty, it shows the recent searches and the commands
 * (the focused task's first); with text, results by kind (projects,
 * sections, labels, filters, tasks, commands). A query in the filter syntax
 * runs through the filter engine and can be saved as a filter; "Buscar nas
 * concluídas" looks only in completed tasks. Ctrl+Shift+P opens it on the
 * commands.
 */
export function SearchDialog(): React.JSX.Element | null {
  const t = useT()
  const searchOpen = useAppStore((state) => state.searchOpen)
  const mode = useAppStore((state) => state.searchMode)
  const closeSearch = useAppStore((state) => state.closeSearch)
  const paletteTaskId = useAppStore((state) => state.paletteTaskId)
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const openTask = useAppStore((state) => state.openTask)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const createFilter = useAppStore((state) => state.createFilter)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const commands = usePaletteCommands()
  const inputRef = useAutoFocus<HTMLInputElement>(searchOpen)

  const initialQuery = useAppStore((state) => state.searchInitialQuery)
  const [query, setQuery] = useState(initialQuery)
  // The input answers every key; results over 10 000 tasks follow at a lower priority (E36g).
  const searchQuery = useDeferredValue(query)
  // A command can change a task. Enter must never run the previous match.
  const deferredQuery = mode === 'commands' ? query : searchQuery
  const [cursor, setCursor] = useState<{ key: string; keyboard: boolean } | null>(null)
  const pendingEnter = useRef<string | null>(null)
  const [inCompleted, setInCompleted] = useState(false)

  // Comments live in the main process: asked after a short pause (plan E19c).
  const [comments, setComments] = useState<{ query: string; matches: Map<string, string> } | null>(null)
  // Do not let the previous snippets enter a new result set during the
  // debounce, even for a single frame in which Enter could choose them.
  const commentMatches = comments?.query === deferredQuery.trim() ? comments.matches : undefined
  useEffect(() => {
    const trimmed = deferredQuery.trim()
    if (!trimmed || mode === 'commands') {
      setComments(null)
      return
    }
    let cancelled = false
    const timer = window.setTimeout(() => {
      void window.rea.search.comments(trimmed).then((result) => {
        if (!cancelled && result.ok) {
          setComments({ query: trimmed, matches: new Map(result.data.map(match => [match.taskId, match.snippet])) })
        }
      })
    }, 150)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [deferredQuery, mode])

  const entries = useMemo<Entry[]>(() => {
    const text = deferredQuery.trim()
    const task = paletteTaskId ? tasks.find((item) => item.id === paletteTaskId) : undefined
    const commandSection = (command: PaletteCommand): string =>
      command.section === 'task'
        ? t('commands.taskSection', { content: task?.content ?? '' })
        : t(command.section === 'actions' ? 'palette.actions' : 'palette.navigation')
    const commandEntry = (command: PaletteCommand, section = commandSection(command)): Entry => ({
      key: `command:${command.id}`,
      section,
      icon: command.icon,
      title: highlight(command.label, text),
      hint: command.hint,
      run: command.run
    })
    const matchingCommands = text ? commands.filter((command) => normalizeText(command.label).includes(normalizeText(text))) : commands

    if (mode === 'commands') return matchingCommands.map((command) => commandEntry(command))
    if (!text) {
      const recent = recentSearches().map<Entry>((item) => ({
        key: `recent:${item}`,
        section: t('quickFind.recent'),
        icon: <History size={16} />,
        title: item,
        run: () => setQuery(item)
      }))
      // As the original (plan E64): what was seen, then navigation, then actions.
      const rank = (command: PaletteCommand): number => (command.section === 'navigation' ? 0 : command.section === 'actions' ? 1 : 2)
      const ordered = [...commands].sort((a, b) => rank(a) - rank(b))
      return [...recent, ...ordered.map((command) => commandEntry(command))]
    }

    // As the original (plan E80): the description only when the match is in it, the project on the right.
    const taskEntry = (item: Task, extra: string[] = []): Entry => {
      const needle = normalizeText(text.trim())
      const descriptionLine = item.description.split('\n').find((line) => needle && normalizeText(line).includes(needle))
      const subtitleParts: React.ReactNode[] = []
      if (descriptionLine && !normalizeText(item.content).includes(needle)) subtitleParts.push(highlight(descriptionLine.trim(), text))
      for (const part of extra) subtitleParts.push(part)
      const project = item.projectId ? projects.find((entry) => entry.id === item.projectId) : undefined
      return {
        key: `task:${item.id}`,
        section: inCompleted ? t('quickFind.completed') : t('quickFind.tasks'),
        icon: item.isCompleted ? <CheckCircle2 size={16} /> : <Circle size={16} />,
        title: highlight(item.content, text),
        subtitle:
          subtitleParts.length > 0
            ? subtitleParts.map((part, index) => (
                <Fragment key={index}>
                  {index > 0 ? ' · ' : null}
                  {part}
                </Fragment>
              ))
            : undefined,
        aside: (
          <span className={styles.location}>
            <span>/ {project ? project.name : t('completedView.inbox')}</span>
            {project ? (
              <Hash size={13} aria-hidden style={{ color: colorVar(project.color) }} />
            ) : (
              <Inbox size={13} aria-hidden />
            )}
          </span>
        ),
        remember: true,
        run: () => openTask(item.id)
      }
    }

    if (inCompleted) {
      // Only by name and description, in completed tasks (plan E46d).
      const needle = normalizeText(text)
      return tasks
        .filter((item) => item.isCompleted && (normalizeText(item.content).includes(needle) || normalizeText(item.description).includes(needle)))
        .slice(0, 50)
        .map((item) => taskEntry(item))
    }

    const list: Entry[] = []
    if (looksLikeFilterQuery(text)) {
      // The filter syntax, through the filter engine (plan E46c).
      const result = runFilter(text, { tasks: tasks.filter((item) => !item.isCompleted), projects, labels, sections, startOfWeek })
      if (result.valid) {
        for (const item of result.tasks.slice(0, 50)) list.push(taskEntry(item))
        list.push({
          key: 'action:saveFilter',
          section: t('quickFind.actions'),
          icon: <Save size={16} />,
          title: t('quickFind.saveAsFilter'),
          subtitle: text,
          run: () =>
            void createFilter({ name: text, query: text }).then((filter) => {
              if (filter) setActiveView({ type: 'filter', id: filter.id })
            })
        })
      }
    } else {
      const results = searchAll(text, { tasks: tasks.filter((item) => !item.isCompleted), projects, sections, labels, filters, commentMatches }, 30)
      const order: Array<SearchResult['type']> = ['project', 'section', 'label', 'filter', 'task']
      for (const type of order) {
        for (const result of results.filter((item) => item.type === type)) list.push(resultEntry(result))
      }
    }
    for (const command of matchingCommands.slice(0, 8)) list.push(commandEntry(command, t('quickFind.commands')))
    list.push({
      key: 'action:completed',
      section: t('quickFind.actions'),
      icon: <Search size={16} />,
      title: t('quickFind.searchCompleted'),
      run: () => setInCompleted(true)
    })
    return list

    function resultEntry(result: SearchResult): Entry {
      switch (result.type) {
        case 'task': {
          const parts: string[] = []
          if (result.commentSnippet) parts.push(`💬 ${result.commentSnippet}`)
          const due = formatDue(result.task, new Date(), timeFormat)
          if (due) parts.push(due)
          return taskEntry(result.task, parts)
        }
        case 'project':
          return {
            key: `project:${result.project.id}`,
            section: t('quickFind.projects'),
            icon: <Hash size={16} style={{ color: colorVar(result.project.color) }} />,
            title: highlight(result.project.name, text),
            aside: <span className={styles.location}>{t('sidebar.projects')}</span>,
            remember: true,
            run: () => setActiveView({ type: 'project', id: result.project.id })
          }
        case 'section':
          return {
            key: `section:${result.section.id}`,
            section: t('quickFind.sections'),
            icon: <ListTree size={16} />,
            title: highlight(result.section.name, text),
            subtitle: result.project?.name,
            remember: true,
            run: () => setActiveView({ type: 'project', id: result.section.projectId })
          }
        case 'label':
          return {
            key: `label:${result.label.id}`,
            section: t('quickFind.labels'),
            icon: <Tag size={16} style={{ color: colorVar(result.label.color) }} />,
            title: highlight(`@${result.label.name}`, text),
            remember: true,
            run: () => setActiveView({ type: 'label', id: result.label.id })
          }
        case 'filter':
          return {
            key: `filter:${result.filter.id}`,
            section: t('quickFind.filters'),
            icon: <FilterIcon size={16} style={{ color: colorVar(result.filter.color) }} />,
            title: highlight(result.filter.name, text),
            remember: true,
            run: () => setActiveView({ type: 'filter', id: result.filter.id })
          }
      }
    }
  }, [deferredQuery, mode, inCompleted, commands, paletteTaskId, tasks, projects, sections, labels, filters, commentMatches, startOfWeek, timeFormat, t, openTask, setActiveView, createFilter])

  const activeIndex = cursor ? entries.findIndex(entry => entry.key === cursor.key) : query ? -1 : 0
  const active = entries[activeIndex]
  const resultsId = useId()
  const results = useRef<HTMLDivElement>(null)
  const keyboard = cursor?.keyboard ?? true
  useLayoutEffect(() => {
    if (results.current) results.current.scrollTop = 0
  }, [deferredQuery, inCompleted])

  useLayoutEffect(() => {
    const list = results.current
    if (!list || !keyboard || !cursor) return
    const reveal = (): void => list.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(list)
    return () => observer.disconnect()
  }, [activeIndex, keyboard, cursor])

  const choose = (entry: Entry | undefined): void => {
    if (!entry || query !== deferredQuery) return
    if (entry.key.startsWith('recent:') || entry.key === 'action:completed') {
      setCursor(null)
      entry.run()
      inputRef.current?.focus()
      return
    }
    if (entry.remember) rememberSearch(query)
    closeSearch()
    entry.run()
  }

  // Enter can arrive in the same frame as the last character. Wait for
  // that exact result set instead of running a command from the old list.
  useEffect(() => {
    if (pendingEnter.current !== query || query !== deferredQuery) return
    pendingEnter.current = null
    choose(entries[0])
  }, [query, deferredQuery, entries])

  if (!searchOpen) return null

  const changeQuery = (value: string): void => {
    pendingEnter.current = null
    setCursor(null)
    setQuery(value)
    if (!value.trim()) setInCompleted(false)
  }
  const title = mode === 'commands' ? t('commands.palette') : t('quickFind.title')
  const shortcut = COMMANDS.find(command => command.id === (mode === 'commands' ? 'palette' : 'search'))?.bindings[0]
  const groups: { name: string; start: number; items: Entry[] }[] = []
  entries.forEach((entry, index) => {
    const group = groups.at(-1)
    if (group?.name === entry.section) group.items.push(entry)
    else groups.push({ name: entry.section, start: index, items: [entry] })
  })

  return (
    <Dialog
      open
      motion="zoom"
      onClose={() => {
        pendingEnter.current = null
        dismissOverlay(inputRef, closeSearch)
      }}
      label={title}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      initialFocusRef={inputRef}
    >
      <div className={styles.inputRow}>
        <Search size={24} viewBox="-2 -2 28 28" strokeWidth={1.6} className={styles.searchIcon} aria-hidden />
        <input
          ref={inputRef}
          className={styles.input}
          role="combobox"
          aria-expanded={entries.length > 0}
          aria-autocomplete="list"
          aria-controls={resultsId}
          aria-activedescendant={active ? `${resultsId}-${activeIndex}` : undefined}
          aria-describedby={`${resultsId}-help`}
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              if (query !== deferredQuery || entries.length === 0) return
              const index = Math.max(0, Math.min(entries.length - 1, activeIndex + (event.key === 'ArrowDown' ? 1 : -1)))
              setCursor({ key: entries[index].key, keyboard: true })
            } else if (event.key === 'Enter') {
              event.preventDefault()
              if (query !== deferredQuery) pendingEnter.current = query
              else choose(cursor ? active : entries[0])
            }
          }}
          placeholder={mode === 'commands' ? t('palette.placeholder') : t('quickFind.placeholder')}
          aria-label={mode === 'commands' ? t('palette.input') : t('quickFind.input')}
        />
        {query ? (
          <button
            type="button"
            className={styles.clear}
            aria-label={t('quickFind.clear')}
            title={t('quickFind.clear')}
            onClick={() => {
              changeQuery('')
              inputRef.current?.focus()
            }}
          >
            <X size={18} aria-hidden />
          </button>
        ) : shortcut ? (
          <kbd className={styles.hint}>{bindingKeys(shortcut).join(' ')}</kbd>
        ) : null}
      </div>

      <div id={resultsId} ref={results} className={styles.results} role="listbox" aria-label={title}>
        {groups.map(group => (
          <div key={group.start} className={styles.section} role="group" aria-label={group.name}>
            {entries.length === 1 && entries[0].key === 'action:completed' ? null : (
              <div className={styles.groupLabel} aria-hidden>{group.name}</div>
            )}
            {group.items.map((entry, offset) => {
              const index = group.start + offset
              return (
                <div
                  key={entry.key}
                  id={`${resultsId}-${index}`}
                  role="option"
                  aria-selected={active === entry}
                  data-keyboard={(active === entry && keyboard) || undefined}
                  className={styles.result}
                  onMouseDown={event => event.preventDefault()}
                  onMouseMove={event => {
                    // A list moving under a stationary pointer keeps the keyboard selection.
                    if ((event.movementX || event.movementY) && (keyboard || active !== entry)) {
                      setCursor({ key: entry.key, keyboard: false })
                    }
                  }}
                  onClick={() => choose(entry)}
                >
                  <span className={styles.resultIcon} aria-hidden>{entry.icon}</span>
                  <span className={styles.resultText}>
                    <span className={styles.resultTitle}>{entry.title}</span>
                    {entry.subtitle ? <span className={styles.resultSubtitle}>{entry.subtitle}</span> : null}
                  </span>
                  {entry.aside ?? (entry.hint ? <kbd className={styles.hint}>{entry.hint}</kbd> : null)}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {entries.length === 0 ? (
        <div className={styles.empty} role="status">
          {query.trim() ? t('quickFind.empty', { query: query.trim() }) : t('palette.empty')}
        </div>
      ) : null}
      <span id={`${resultsId}-help`} className={styles.instructions}>
        {t('quickFind.instructions', { navigate: t('palette.navigate'), run: t('palette.run'), close: t('quickFind.close') })}{' '}
        {t('search.hint')}
      </span>
    </Dialog>
  )
}
