import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import {
  Archive,
  BarChart3,
  CalendarDays,
  CalendarRange,
  Check,
  Command,
  Filter,
  Flag,
  FolderInput,
  Hash,
  Inbox,
  Keyboard,
  Moon,
  Plus,
  Redo2,
  Search,
  Settings,
  SquareArrowOutUpRight,
  Sun,
  Tag,
  Trash2,
  Undo2
} from 'lucide-react'
import { normalizeText as normalize } from '@shared/text'
import { runGlobalCommand } from '../lib/commandActions'
import { bindingKeys, COMMANDS, type CommandId, type KeyBinding } from '../lib/commands'
import { useAutoFocus, useResolvedTheme } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import searchStyles from './SearchDialog.module.css'
import styles from './CommandPalette.module.css'

interface PaletteCommand {
  id: string
  label: string
  section: 'task' | 'actions' | 'navigation'
  hint?: string
  icon: React.ReactNode
  run: () => void
}

const ICONS: Partial<Record<CommandId, React.ReactNode>> = {
  quickAdd: <Plus size={16} />,
  search: <Search size={16} />,
  preferences: <Settings size={16} />,
  help: <Keyboard size={16} />,
  goInbox: <Inbox size={16} />,
  goToday: <CalendarDays size={16} />,
  goUpcoming: <CalendarRange size={16} />,
  goProductivity: <BarChart3 size={16} />,
  goArchive: <Archive size={16} />,
  undo: <Undo2 size={16} />,
  redo: <Redo2 size={16} />,
  openTask: <SquareArrowOutUpRight size={16} />,
  completeTask: <Check size={16} />,
  scheduleTask: <CalendarDays size={16} />,
  moveTask: <FolderInput size={16} />,
  deleteTask: <Trash2 size={16} />
}

/**
 * Command palette (plan E15c): the registry's commands, every place to go
 * (views, projects, labels, filters) and, when a task row had the focus,
 * that task's actions.
 */
export function CommandPalette(): React.JSX.Element | null {
  const t = useT()
  const commandOpen = useAppStore((state) => state.commandOpen)
  const closeCommandPalette = useAppStore((state) => state.closeCommandPalette)
  const paletteTaskId = useAppStore((state) => state.paletteTaskId)
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const theme = useAppStore((state) => state.settings.theme)
  const resolvedTheme = useResolvedTheme(theme)
  const inputRef = useAutoFocus<HTMLInputElement>(commandOpen)

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const commands = useMemo<PaletteCommand[]>(() => {
    const state = useAppStore.getState()
    const hintOf = (bindings: readonly KeyBinding[]): string | undefined =>
      bindings[0] ? bindingKeys(bindings[0], t('commands.space')).join(bindings[0].after ? ' ' : '+') : undefined
    const task = paletteTaskId ? tasks.find((item) => item.id === paletteTaskId) : undefined
    const list: PaletteCommand[] = []

    if (task) {
      const runTask = (id: CommandId): void => {
        switch (id) {
          case 'openTask':
            state.openTask(task.id)
            break
          case 'completeTask':
            void state.toggleTask(task.id, !task.isCompleted)
            break
          case 'priority1':
          case 'priority2':
          case 'priority3':
          case 'priority4':
            void state.updateTask({ id: task.id, priority: Number(id.slice(-1)) as 1 | 2 | 3 | 4 })
            break
          case 'scheduleTask':
            state.requestRowAction(task.id, 'schedule')
            break
          case 'moveTask':
            state.requestRowAction(task.id, 'move')
            break
          case 'deleteTask':
            state.requestRowAction(task.id, 'delete')
            break
          case 'indentTask':
            void state.indentTask(task.id)
            break
          case 'outdentTask':
            void state.outdentTask(task.id)
            break
          case 'commentTask':
            state.openTask(task.id, { focus: 'comment' })
            break
          case 'changeLabels':
            state.openTask(task.id, { focus: 'labels' })
            break
          case 'reminders':
            state.openTask(task.id, { focus: 'reminders' })
            break
          case 'removeDate':
            void state.updateTask({ id: task.id, dueDate: null })
            break
          case 'setDeadline':
            state.requestRowAction(task.id, 'deadline')
            break
          case 'removeDeadline':
            void state.updateTask({ id: task.id, deadline: null })
            break
          case 'openInProject':
            state.revealTask(task)
            break
          case 'copyTaskLink':
            void state.copyTaskLink(task.id)
            break
        }
      }
      for (const command of COMMANDS) {
        if (command.scope !== 'task' || !('palette' in command)) continue
        list.push({
          id: `task:${command.id}`,
          label: t(command.label),
          section: 'task',
          hint: hintOf(command.bindings),
          icon: ICONS[command.id] ?? <Flag size={16} />,
          run: () => runTask(command.id)
        })
      }
    }

    for (const command of COMMANDS) {
      if (command.scope !== 'global' || !('palette' in command)) continue
      list.push({
        id: command.id,
        label: t(command.label),
        section: command.group === 'navigate' ? 'navigation' : 'actions',
        hint: hintOf(command.bindings),
        icon: ICONS[command.id] ?? <Command size={16} />,
        run: () => void runGlobalCommand(command.id)
      })
    }
    list.push({
      id: 'theme',
      label: resolvedTheme === 'dark' ? t('palette.themeLight') : t('palette.themeDark'),
      section: 'actions',
      icon: resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
      run: () => void updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
    })
    for (const project of projects) {
      list.push({
        id: `project:${project.id}`,
        label: t('commands.goProject', { name: project.name }),
        section: 'navigation',
        icon: <Hash size={16} />,
        run: () => setActiveView({ type: 'project', id: project.id })
      })
    }
    for (const label of labels) {
      list.push({
        id: `label:${label.id}`,
        label: t('commands.goLabel', { name: label.name }),
        section: 'navigation',
        icon: <Tag size={16} />,
        run: () => setActiveView({ type: 'label', id: label.id })
      })
    }
    for (const filter of filters) {
      list.push({
        id: `filter:${filter.id}`,
        label: t('commands.goFilter', { name: filter.name }),
        section: 'navigation',
        icon: <Filter size={16} />,
        run: () => setActiveView({ type: 'filter', id: filter.id })
      })
    }
    // Grouped: the task first, then actions, then places (sort is stable).
    const order = { task: 0, actions: 1, navigation: 2 }
    return list.sort((a, b) => order[a.section] - order[b.section])
  }, [t, paletteTaskId, tasks, projects, labels, filters, resolvedTheme, setActiveView, updateSettings])

  const filtered = useMemo(() => {
    const term = normalize(query)
    return term ? commands.filter((command) => normalize(command.label).includes(term)) : commands
  }, [commands, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!commandOpen) return null

  const run = (command: PaletteCommand): void => {
    closeCommandPalette()
    command.run()
  }
  const task = paletteTaskId ? tasks.find((item) => item.id === paletteTaskId) : undefined
  const sectionTitle = (section: PaletteCommand['section']): string =>
    section === 'task'
      ? t('commands.taskSection', { content: task?.content ?? '' })
      : t(section === 'actions' ? 'palette.actions' : 'palette.navigation')

  return (
    <Dialog
      open
      onClose={closeCommandPalette}
      label={t('commands.palette')}
      overlayClassName={searchStyles.overlay}
      className={searchStyles.dialog}
    >
      <div className={searchStyles.inputRow}>
        <Command size={18} className={searchStyles.searchIcon} />
        <input
          ref={inputRef}
          className={searchStyles.input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActiveIndex((index) =>
                filtered.length === 0 ? 0 : Math.min(index + 1, filtered.length - 1)
              )
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActiveIndex((index) => Math.max(index - 1, 0))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              const command = filtered[activeIndex]
              if (command) run(command)
            }
          }}
          placeholder={t('palette.placeholder')}
          aria-label={t('palette.input')}
        />
        <kbd className={searchStyles.esc}>Esc</kbd>
      </div>

      <div className={searchStyles.results}>
        {filtered.length === 0 ? (
          <div className={searchStyles.empty}>{t('palette.empty')}</div>
        ) : (
          filtered.map((command, index) => {
            const active = index === activeIndex
            const startsSection = index === 0 || filtered[index - 1].section !== command.section
            return (
              <div key={command.id}>
                {startsSection ? (
                  <div className={searchStyles.groupLabel}>{sectionTitle(command.section)}</div>
                ) : null}
                <button
                  className={clsx(searchStyles.result, active && searchStyles.resultActive)}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => run(command)}
                >
                  <span className={searchStyles.resultIcon}>{command.icon}</span>
                  <span className={searchStyles.resultText}>
                    <span className={searchStyles.resultTitle}>{command.label}</span>
                  </span>
                  {command.hint ? <kbd className={styles.hint}>{command.hint}</kbd> : null}
                </button>
              </div>
            )
          })
        )}
      </div>

      <footer className={searchStyles.footer}>
        <span>
          <kbd>↑</kbd> <kbd>↓</kbd> {t('palette.navigate')}
        </span>
        <span>
          <kbd>Enter</kbd> {t('palette.run')}
        </span>
        <span className={searchStyles.footerHint}>
          <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>
        </span>
      </footer>
    </Dialog>
  )
}
