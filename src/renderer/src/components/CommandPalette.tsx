import { useMemo } from 'react'
import { Timer, Pause, Play, Square } from 'lucide-react'
import { startFocusCommand } from '@shared/focus'
import { taskDisplayContent } from '@shared/postpone'
import { submitFocus, useFocusStore } from '../store/focusStore'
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
import { runGlobalCommand } from '../lib/commandActions'
import { bindingKeys, COMMANDS, type CommandId, type KeyBinding } from '../lib/commands'
import { useResolvedTheme } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'

export interface PaletteCommand {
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
 * The commands of the Quick Find (plan E15c, E46): the registry's commands,
 * every place to go (views, projects, labels, filters) and, when a task row
 * had the focus, that task's actions first.
 */
export function usePaletteCommands(): PaletteCommand[] {
  const t = useT()
  const focus = useFocusStore(state => state.status)
  const pending = useFocusStore(state => state.pending)
  const paletteTaskId = useAppStore((state) => state.paletteTaskId)
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const theme = useAppStore((state) => state.settings.theme)
  const resolvedTheme = useResolvedTheme(theme)

  return useMemo<PaletteCommand[]>(() => {
    const state = useAppStore.getState()
    const hintOf = (bindings: readonly KeyBinding[]): string | undefined =>
      bindings[0] ? bindingKeys(bindings[0], t('commands.space')).join(bindings[0].after ? ` ${t('palette.then')} ` : '+') : undefined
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

    if (focus && !pending && !focus.active && task && !task.isCompleted && !task.archivedAt) {
      list.push({
        id: `focus:start:${task.id}:${focus.slot}:${task.updatedAt}`,
        label: t('focusTime.command', { action: t('focusTime.start'), task: taskDisplayContent(task.content) }),
        section: 'task',
        icon: <Timer size={16} />,
        run: () => void submitFocus(startFocusCommand(task, focus.slot))
      })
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
    const active = focus?.active
    const target = active && tasks.find(item => item.id === active.taskId)
    if (active && target && !pending) {
      // SearchDialog keeps its cursor by key. A choice made before a remote
      // pause/resume must never transfer to another revision or session.
      for (const action of [active.state === 'running' ? 'pause' : 'resume', 'finish'] as const) {
        list.push({
          id: `focus:${action}:${active.id}:${active.revision}`,
          label: t('focusTime.command', { action: t(`focusTime.${action}`), task: taskDisplayContent(target.content) }),
          section: 'actions',
          icon: action === 'pause' ? <Pause size={16} /> : action === 'resume' ? <Play size={16} /> : <Square size={16} />,
          run: () => void submitFocus({ action, id: active.id, revision: active.revision })
        })
      }
    }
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
  }, [t, paletteTaskId, focus, pending, tasks, projects, labels, filters, resolvedTheme, setActiveView, updateSettings])
}
