import { TodayIcon } from './TodayIcon'
import { calendarIcon, inboxIcon } from './iconGeometry'
import { ViewHistoryArrows } from './ViewHistoryArrows'
import { FilterDescription, ProjectDescription } from './ProjectDescription'
import { UpcomingWeekBar } from './UpcomingWeekBar'
import { weekStart } from '@shared/goals'
import { ProjectInspire } from './ProjectInspire'
import { ProjectCommentsDialog } from './ProjectCommentsDialog'
import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import clsx from 'clsx'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import {
  Activity,
  AlertTriangle,
  Archive,
  Upload,
  Download,
  FileSpreadsheet,
  ArrowDownToLine,
  MessageSquare,
  ExternalLink,
  ArrowUpToLine,
  Link2,
  Copy,
  FolderCog,
  CircleArrowRight,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Filter,
  FolderPlus,
  GripVertical,
  Hash,
  Inbox,
  Keyboard,
  LayoutTemplate,
  ListChecks,
  ListPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Star,
  Tag,
  Trash2,
  Redo2,
  Undo2
} from 'lucide-react'
import { MAX_TASK_LEVELS } from '@shared/tree'
import {
  hasViewFilter,
  isManualOrder,
  normalizeViewOptions,
  viewOptionsKey,
  withViewOptions,
  type ListViewType,
  type ViewOptions,
  type ViewLayout
} from '@shared/view-options'
import {
  MAX_PROJECT_LEVELS,
  projectAncestors,
  projectDescendantIds,
  projectLevel
} from '@shared/project-tree'
import { TASK_FOCUS, taskIdAt, taskTarget } from '../lib/taskKeys'
import { matchCommand, nextRowIndex } from '../lib/commands'
import { layers, useLayer } from '../lib/layers'
import type { ActiveView, CompletionRecord } from '@shared/types'
import { colorVar } from '../lib/colors'
import { formatFilterIssue } from '../lib/filter'
import { useClock } from '../lib/clock'
import { dndAccessibility } from '../lib/dndAccessibility'
import { useT } from '../lib/useT'
import {
  COMPLETED_PAGE,
  buildViewData,
  flattenTree,
  type TaskNode,
  type ViewGroup
} from '../lib/selectors'
import { childOrderForDrop, dayOrderForDrop, orderAfterDrop } from '../lib/reorder'
import { listCollision, listKeyboardCoordinates } from '../lib/listDrag'
import {
  flattenVisible,
  groupRowLimits,
  nodeHeight,
  orderBetween,
  projectDrop,
  visibleRowCount,
  withoutDescendants
} from '../lib/taskTree'
import { quickAddDefaults } from '../lib/viewDefaults'
import { addDays, formatDateKey, parseDateKey } from '@shared/date'
import { extendSelection, selectRange } from '../lib/selection'
import { markSidebarDropTarget, sidebarDropAction, sidebarDropTargetAt, sidebarDropTargets } from '../lib/sidebarDrop'
import { useAppStore, type QuickAddDefaults } from '../store/appStore'
import { BoardView } from './BoardView'
import { GroupBoardView } from './GroupBoardView'
import { BulkActionBar } from './BulkActionBar'
import { CalendarView } from './CalendarView'
import { TaskSelection, useBoardOrder } from './TaskSelection'
import { TableView } from './TableView'
import { ConfirmDialog } from './ConfirmDialog'
import { MoveTaskDialog } from './MoveTaskDialog'
import { DueDatePicker } from './DueDatePicker'
import { EditProjectDialog } from './EditProjectDialog'
import { useSavedItemEditor } from './SavedItemEditor'
import { Menu } from './Menu'
import { PromptDialog } from './PromptDialog'
import { SortableTask } from './SortableTask'
import { TaskComposer, useComposerGuard } from './TaskComposer'
import { TaskRow } from './TaskRow'
import { ViewOptionsButton } from './ViewOptionsButton'
import styles from './MainView.module.css'
import { intlLocale } from '../lib/locale'

const TASK_PAGE_SIZE = 200
/** Rows a view mounts in its first render, then per slice (E36). */
const FIRST_ROWS = 60
const ROW_SLICE = 80
/** Indentation of one level, in px (TaskRow.module.css). */
const INDENT_WIDTH = 28

interface TaskDragData {
  type: 'task'
  taskId: string
  groupId: string
  projectId?: string | null
  sectionId?: string | null
}

interface GroupDropData {
  type: 'group'
  groupId: string
  projectId?: string | null
  sectionId?: string | null
}

export function MainView(): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const filters = useAppStore((state) => state.filters)
  const recurringCompletedToday = useAppStore((state) => state.recurringCompletedToday)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const t = useT()
  const dndA11y = useMemo(() => dndAccessibility(t), [t])
  const activeView = useAppStore((state) => state.activeView)
  const timeFormat = useAppStore((state) => state.settings.timeFormat)
  const viewOptionsMap = useAppStore((state) => state.settings.viewOptions)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const openShortcutsHelp = useAppStore((state) => state.openShortcutsHelp)
  const deleteProject = useAppStore((state) => state.deleteProject)
  const updateProject = useAppStore((state) => state.updateProject)
  const createProject = useAppStore((state) => state.createProject)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const deleteFilter = useAppStore((state) => state.deleteFilter)
  const deleteLabel = useAppStore((state) => state.deleteLabel)
  const updateFilter = useAppStore((state) => state.updateFilter)
  const updateLabel = useAppStore((state) => state.updateLabel)
  const createSection = useAppStore((state) => state.createSection)
  const reorderSections = useAppStore((state) => state.reorderSections)
  const reorderTasks = useAppStore((state) => state.reorderTasks)
  const moveTasks = useAppStore((state) => state.moveTasks)
  const updateTask = useAppStore((state) => state.updateTask)
  const collapsedTaskIds = useAppStore((state) => state.collapsedTaskIds)
  const collapsedSet = useMemo(() => new Set(collapsedTaskIds), [collapsedTaskIds])
  const createTemplateFromProject = useAppStore((state) => state.createTemplateFromProject)
  const createProjectFromTemplate = useAppStore((state) => state.createProjectFromTemplate)
  const templates = useAppStore((state) => state.templates)
  const copyLink = useAppStore((state) => state.copyLink)
  const archiveProject = useAppStore((state) => state.archiveProject)
  const duplicateProject = useAppStore((state) => state.duplicateProject)
  const notifyUndoable = useAppStore((state) => state.notifyUndoable)
  const refresh = useAppStore((state) => state.refresh)
  // The project's CSV (plan E49): the export dialog and the import's preview.
  const [exportCsvOpen, setExportCsvOpen] = useState(false)
  const [relativeDates, setRelativeDates] = useState(true)
  const [csvPreview, setCsvPreview] = useState<{ tasks: number } | null>(null)
  const pickCsv = async (): Promise<void> => {
    const result = await window.rea.projects.pickCsv()
    if (!result.ok) return notify(result.error)
    if (result.data) setCsvPreview({ tasks: result.data.tasks })
  }
  const history = useAppStore((state) => state.history)
  const undo = useAppStore((state) => state.undo)
  const redo = useAppStore((state) => state.redo)
  const notify = useAppStore((state) => state.notify)
  const now = useClock()

  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editProjectOpen, setEditProjectOpen] = useState(false)
  const [addSubprojectOpen, setAddSubprojectOpen] = useState(false)
  const [addSectionOpen, setAddSectionOpen] = useState(false)
  const [saveTemplateOpen, setSaveTemplateOpen] = useState(false)
  // Pin the destination while drafting. Another window can remove it.
  const [commentTarget, setCommentTarget] = useState<string | null>()
  // "Adicionar projeto acima/abaixo" (plan E58).
  const [addBeside, setAddBeside] = useState<'above' | 'below' | null>(null)
  const editSavedItem = useSavedItemEditor()
  const [confirmDeleteFilter, setConfirmDeleteFilter] = useState(false)
  const [confirmDeleteLabel, setConfirmDeleteLabel] = useState(false)
  const [draggedSection, setDraggedSection] = useState<{ name: string; projectId: string } | null>(null)
  const sectionKeyTarget = useRef<string | null>(null)
  useLayer(draggedSection !== null, 'drag')
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null)
  const [completedLimit, setCompletedLimit] = useState(COMPLETED_PAGE)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null)
  const projectMenuPoint = useAppStore((state) => state.projectMenuPoint)
  const extraControls = useAppStore((state) => state.settings.extraControls)
  const setProjectMenuPoint = useAppStore((state) => state.setProjectMenuPoint)
  const closeMenu = useCallback(() => {
    setMenuOpen(false)
    setProjectMenuPoint(null)
  }, [setProjectMenuPoint])
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: listKeyboardCoordinates(sectionKeyTarget) })
  )

  // Sort and group options of this view (plan E17a).
  const optionsKey = viewOptionsKey(activeView)
  const listType = optionsKey ? (activeView.type as ListViewType) : null
  const viewOptions = useMemo(
    () => normalizeViewOptions(optionsKey ? viewOptionsMap[optionsKey] : undefined, listType ?? undefined),
    [viewOptionsMap, optionsKey, listType]
  )
  const changeViewOptions = useCallback(
    (options: ViewOptions) => {
      if (!optionsKey) return
      // Entries of projects, labels and filters that no longer exist go away.
      const { projects, labels, filters, settings } = useAppStore.getState()
      const live = new Set([
        'inbox',
        'today',
        'upcoming',
        ...projects.map((item) => `project:${item.id}`),
        ...labels.map((item) => `label:${item.id}`),
        ...filters.map((item) => `filter:${item.id}`)
      ])
      const kept = Object.fromEntries(
        Object.entries(settings.viewOptions).filter(([key]) => live.has(key))
      )
      void updateSettings({ viewOptions: withViewOptions(kept, optionsKey, options) })
    },
    [optionsKey, updateSettings]
  )

  // "Em breve": the week in the strip above the list (plan E59).
  const todayKeyForWeek = formatDateKey(now)
  const [upcomingWeek, setUpcomingWeek] = useState(() => weekStart(todayKeyForWeek, startOfWeek ?? 'monday'))
  // E65: the days go on as the list scrolls (4 weeks at a time), and the
  // strip follows the day at the top of the list, as the original.
  const [upcomingHorizon, setUpcomingHorizon] = useState(() => formatDateKey(addDays(now, 27)))
  const [visibleDay, setVisibleDay] = useState(todayKeyForWeek)
  useEffect(() => {
    if (activeView.type !== 'upcoming') return
    setUpcomingWeek(weekStart(todayKeyForWeek, startOfWeek ?? 'monday'))
    setUpcomingHorizon(formatDateKey(addDays(parseDateKey(todayKeyForWeek), 27)))
    setVisibleDay(todayKeyForWeek)
  }, [activeView.type, todayKeyForWeek, startOfWeek])
  const upcomingMoreRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const sentinel = upcomingMoreRef.current
    if (activeView.type !== 'upcoming' || !sentinel) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setUpcomingHorizon((current) => formatDateKey(addDays(parseDateKey(current), 28)))
      }
    })
    observer.observe(sentinel)
    return () => observer.disconnect()
  })
  // E67: past the big title, the top bar shows it small, as the original.
  const [titleScrolled, setTitleScrolled] = useState(false)
  const followScroll = useCallback(
    (container: HTMLElement) => {
      const scrolled = container.scrollTop > (activeView.type === 'upcoming' ? 50 : 64)
      setTitleScrolled((current) => (current === scrolled ? current : scrolled))
      if (activeView.type !== 'upcoming') return
      const bar = container.querySelector<HTMLElement>('[data-upcoming-bar]')
      const limit = (bar?.getBoundingClientRect().bottom ?? container.getBoundingClientRect().top) + 4
      const groups = Array.from(container.querySelectorAll<HTMLElement>('[data-group]'))
      const top = groups.find((group) => group.getBoundingClientRect().bottom > limit)
      const id = top?.dataset.group
      const day = !id || id === 'today' || id === 'overdue' ? todayKeyForWeek : id
      // A scroll event from Today may arrive after the next week key. Only
      // changing the day at the top should override the user's week choice.
      if (day === visibleDay) return
      setVisibleDay(day)
      const week = weekStart(day, startOfWeek ?? 'monday')
      setUpcomingWeek((current) => (current === week ? current : week))
    },
    [activeView.type, todayKeyForWeek, startOfWeek, visibleDay]
  )
  const scrollToDay = useCallback((day: string) => {
    const target = day <= todayKeyForWeek ? 'today' : day
    // Later days mount in slices (E36): try again for a few frames.
    let tries = 0
    const attempt = (): void => {
      const element = document.querySelector<HTMLElement>(`[data-region="view"] [data-group="${target}"]`)
      if (element) {
        element.scrollIntoView({ block: 'start' })
      } else if (tries++ < 30) requestAnimationFrame(attempt)
    }
    requestAnimationFrame(attempt)
  }, [todayKeyForWeek])

  // Both the week bar and the keyboard use the same lower bound and scroll target.
  const showUpcomingDay = (day: string): void => {
    setVisibleDay(day)
    setUpcomingWeek(weekStart(day, startOfWeek ?? 'monday'))
    scrollToDay(day)
  }
  const moveUpcomingWeek = (direction: -1 | 0 | 1): void => {
    if (direction === 0) return showUpcomingDay(todayKeyForWeek)
    const currentWeek = weekStart(todayKeyForWeek, startOfWeek ?? 'monday')
    setUpcomingWeek((week) =>
      direction < 0 && week <= currentWeek ? week : formatDateKey(addDays(parseDateKey(week), direction * 7))
    )
  }

  const view = useMemo(
    () =>
      buildViewData(
        {
          tasks,
          projects,
          sections,
          labels,
          filters,
          recurringCompletedToday,
          startOfWeek,
          completedLimit,
          viewOptions,
          upcomingUntil:
            activeView.type === 'upcoming'
              ? [formatDateKey(addDays(parseDateKey(upcomingWeek), 6)), upcomingHorizon].sort().at(-1)
              : undefined
        },
        activeView,
        now
      ),
    [
      tasks,
      projects,
      sections,
      labels,
      filters,
      recurringCompletedToday,
      startOfWeek,
      completedLimit,
      viewOptions,
      activeView,
      now,
      t.language,
      upcomingWeek,
      upcomingHorizon
    ]
  )

  // A view mounts its first rows at once and the rest in slices (plan E36):
  // "Em breve" with thousands of tasks took seconds in one render.
  const viewKey = useMemo(() => JSON.stringify(activeView), [activeView])
  // What each group shows before its "Mostrar mais": the slices stop there.
  const groupRowCounts = useMemo(
    () => view.groups.map((group) => Math.min(TASK_PAGE_SIZE, visibleRowCount(group.tasks, collapsedSet))),
    [view.groups, collapsedSet]
  )
  const totalRows = groupRowCounts.reduce((sum, count) => sum + count, 0)
  const [mounted, setMounted] = useState({ key: viewKey, rows: FIRST_ROWS })
  const mountedRows = mounted.key === viewKey ? mounted.rows : FIRST_ROWS
  useEffect(() => {
    if (mountedRows >= totalRows) return
    const timer = setTimeout(() => {
      startTransition(() => setMounted({ key: viewKey, rows: mountedRows + ROW_SLICE }))
    }, 0)
    return () => clearTimeout(timer)
  }, [viewKey, mountedRows, totalRows])
  // Once the slices are done, each group is limited only by its own page.
  const groupLimits = useMemo(
    () =>
      mountedRows >= totalRows
        ? groupRowCounts.map(() => Number.POSITIVE_INFINITY)
        : groupRowLimits(groupRowCounts, mountedRows),
    [groupRowCounts, mountedRows, totalRows]
  )

  const activeTask = activeTaskId
    ? tasks.find((task) => task.id === activeTaskId)
    : undefined

  // Projects and the Inbox are trees; other views only reorder top-level tasks.
  // Dragging needs manual order and the view's own grouping; labels and
  // filters show tasks of many projects, so a drag there would scramble the
  // project order (plan E17a, E17c).
  const canDrag =
    isManualOrder(viewOptions) && activeView.type !== 'label' && activeView.type !== 'filter'
  const canNest = canDrag && (activeView.type === 'project' || activeView.type === 'inbox')

  // Dropping on the sidebar (plan E41f): the item under the pointer, or the
  // one chosen with F6 and the arrows in a keyboard drag.
  const sidebarTargetRef = useRef<HTMLElement | null>(null)
  const [sidebarAnnouncement, setSidebarAnnouncement] = useState('')
  const setSidebarTarget = (target: HTMLElement | null): void => {
    sidebarTargetRef.current = target
    markSidebarDropTarget(target)
  }
  const dropOnSidebar = async (taskId: string, target: HTMLElement): Promise<void> => {
    const action = sidebarDropAction(target.dataset.dropTarget ?? '', [taskId], formatDateKey(new Date()))
    if (!action) return
    if (action.kind === 'move') await moveTasks(action.input)
    else await useAppStore.getState().bulkTasks({ action: 'schedule', ids: action.ids, dueDate: action.dueDate })
    setSidebarAnnouncement(t('dnd.sidebarDropped', { target: target.textContent?.trim() ?? '' }))
  }

  // Keyboard drag (plan E41f): F6 takes the task to the sidebar and back;
  // there the arrows choose the item, Space or Enter drops, Esc cancels.
  const keyboardDragRef = useRef(false)
  useEffect(() => {
    if (!activeTaskId || !keyboardDragRef.current) return
    const releaseTarget = (): void => {
      setSidebarTarget(null)
      if (useAppStore.getState().sidebarDropOpen) useAppStore.setState({ sidebarDropOpen: false })
    }
    const announce = (target: HTMLElement | null): void =>
      setSidebarAnnouncement(
        target ? t('dnd.sidebarOver', { target: target.textContent?.trim() ?? '' }) : t('dnd.sidebarBack')
      )
    const onKeyDown = (event: KeyboardEvent): void => {
      const marked = sidebarTargetRef.current
      if (event.key === 'F6' && !marked && !useAppStore.getState().sidebarOpen) {
        // Mount the targets for this keystroke. Keep the sensor focused
        // and the user's layout unchanged, even on a wide hidden sidebar.
        flushSync(() => useAppStore.setState({ sidebarDropOpen: true }))
      }
      const targets = sidebarDropTargets()
      if (event.key === 'F6') {
        event.preventDefault()
        event.stopPropagation()
        if (!marked && targets.length > 0) {
          targets[0].scrollIntoView({ block: 'nearest' })
          setSidebarTarget(targets[0])
          announce(targets[0])
        } else {
          releaseTarget()
          announce(null)
        }
        return
      }
      if (!marked) return
      if (event.key === 'Escape') {
        releaseTarget()
        return
      }
      event.preventDefault()
      event.stopPropagation()
      // A second window can reorder or archive the marked project.
      // Its old index must never become a different drop destination.
      const index = targets.indexOf(marked)
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (index < 0) {
          releaseTarget()
          announce(null)
          return
        }
        const next = targets[index + (event.key === 'ArrowDown' ? 1 : -1)] ?? marked
        next.scrollIntoView({ block: 'nearest' })
        setSidebarTarget(next)
        announce(next)
      } else if (event.key === ' ' || event.key === 'Enter') {
        const target = index < 0 ? null : marked
        const taskId = activeTaskId
        releaseTarget()
        // End dnd-kit's drag without its drop, then move the task. The Escape
        // goes out after this Space event: dispatched inside it, dnd-kit
        // sometimes missed it and the drag stayed open (the E41f failures).
        setTimeout(() => {
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
          if (target) void dropOnSidebar(taskId, target)
        }, 0)
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      releaseTarget()
    }
  }, [activeTaskId])

  const handleDragStart = (event: DragStartEvent): void => {
    if (event.active.data.current?.type === 'section') {
      const { label, projectId } = event.active.data.current
      sectionKeyTarget.current = event.activatorEvent instanceof KeyboardEvent ? String(event.active.id) : null
      setDraggedSection({ name: label, projectId })
      return
    }
    setActiveTaskId(String(event.active.id))
    keyboardDragRef.current = event.activatorEvent instanceof KeyboardEvent
    setSidebarTarget(null)
  }

  const handleDragMove = (event: DragMoveEvent): void => {
    if (event.active.data.current?.type === 'section') return
    const start = event.activatorEvent
    if (!(start instanceof PointerEvent || start instanceof MouseEvent)) return
    setSidebarTarget(sidebarDropTargetAt(start.clientX + event.delta.x, start.clientY + event.delta.y))
  }

  const handleDragEnd = async (event: DragEndEvent): Promise<void> => {
    const source = event.active.data.current
    const keyTarget = sectionKeyTarget.current
    sectionKeyTarget.current = null
    setDraggedSection(null)
    setActiveTaskId(null)
    if (source?.type === 'section') {
      if (!view.project || view.project.id !== source.projectId) return
      const over = event.over?.data.current
      const destination = keyTarget ? keyTarget.slice('section:'.length) : over?.type === 'section' ? over.sectionId : null
      if (!destination) return
      const sections = view.groups.flatMap((group) => group.sectionId ? [group.sectionId] : [])
      const next = orderAfterDrop(sections, source.sectionId, destination)
      if (next) await reorderSections({ items: next.map((id, index) => ({ id, sectionOrder: index + 1 })) })
      return
    }
    if (source?.type !== 'task') {
      setSidebarTarget(null)
      return
    }
    // With the mouse, the final position decides: the last move may not have
    // been handled yet when the button is released (seen under load).
    const start = event.activatorEvent
    const sidebarTarget =
      start instanceof PointerEvent || start instanceof MouseEvent
        ? sidebarDropTargetAt(start.clientX + event.delta.x, start.clientY + event.delta.y)
        : sidebarTargetRef.current
    setSidebarTarget(null)
    if (sidebarTarget) {
      await dropOnSidebar(String(event.active.id), sidebarTarget)
      return
    }
    const { active, over, delta } = event
    if (!over) return

    const activeData = active.data.current as TaskDragData | undefined
    const overData = over.data.current as TaskDragData | GroupDropData | undefined
    if (!activeData || !overData) return

    const sourceGroup = view.groups.find((group) => group.id === activeData.groupId)
    const targetGroup = view.groups.find((group) => group.id === overData.groupId)
    if (!sourceGroup || !targetGroup) return

    // Dropping on another day (Hoje, Em breve) reschedules it, keeping the
    // time (E12b).
    if (sourceGroup.id !== targetGroup.id && targetGroup.dueDate) {
      await updateTask({ id: String(active.id), dueDate: targetGroup.dueDate })
      return
    }

    // Hoje and Em breve: a drop inside a day sets the order of that day and
    // leaves the project order alone (plan E17b).
    if ((activeView.type === 'today' || activeView.type === 'upcoming') && sourceGroup.id === targetGroup.id) {
      const order = dayOrderForDrop(targetGroup.tasks, String(active.id), overData.type === 'task' ? overData.taskId : null)
      if (order) await reorderTasks(order)
      return
    }

    // Cross-group moves only make sense inside a project (between sections).
    if (sourceGroup.id !== targetGroup.id && activeView.type !== 'project') return

    // Projects and the Inbox are trees: the horizontal offset sets the level
    // (dnd-kit tree pattern, plan E14a).
    if (canNest && overData.type === 'task') {
      const activeId = String(active.id)
      const activeRow = flattenVisible(sourceGroup.tasks, collapsedSet).find(
        (row) => row.node.id === activeId
      )
      if (!activeRow) return
      let rows = withoutDescendants(flattenVisible(targetGroup.tasks, collapsedSet), activeId)
      if (!rows.some((row) => row.node.id === activeId)) rows = [...rows, activeRow]
      const projection = projectDrop(
        rows,
        activeId,
        overData.taskId,
        delta.x,
        INDENT_WIDTH,
        MAX_TASK_LEVELS - nodeHeight(activeRow.node)
      )
      if (!projection) return
      const byId = new Map(tasks.map((task) => [task.id, task]))
      const current = byId.get(activeId)
      if (!current) return
      const sameSpot =
        activeId === overData.taskId &&
        projection.parentId === current.parentId &&
        sourceGroup.id === targetGroup.id
      if (sameSpot) return
      const previous = projection.previousSiblingId ? byId.get(projection.previousSiblingId) : null
      const next = projection.nextSiblingId ? byId.get(projection.nextSiblingId) : null
      await moveTasks({
        ids: [activeId],
        parentId: projection.parentId,
        childOrder: orderBetween(previous?.childOrder ?? null, next?.childOrder ?? null),
        ...(projection.parentId === null && activeView.type === 'project'
          ? { projectId: targetGroup.projectId ?? null, sectionId: targetGroup.sectionId ?? null }
          : {})
      })
      return
    }
    if (active.id === over.id) return

    const location =
      activeView.type === 'project'
        ? {
            projectId: targetGroup.projectId ?? null,
            sectionId: targetGroup.sectionId ?? null
          }
        : {}
    const overTaskId = overData.type === 'task' ? overData.taskId : null
    const childOrder = childOrderForDrop(targetGroup.tasks, String(active.id), overTaskId)

    if (childOrder !== null) {
      await reorderTasks({
        items: [{ id: String(active.id), childOrder, ...location }]
      })
      return
    }

    // Floating point gap exhausted: renumber the target group once.
    const targetIds = targetGroup.tasks
      .map((task) => task.id)
      .filter((id) => id !== String(active.id))

    let targetIndex = targetIds.length
    if (overTaskId) {
      const overIndex = targetGroup.tasks.findIndex((task) => task.id === overTaskId)
      if (overIndex >= 0) targetIndex = overIndex
    }

    targetIds.splice(targetIndex, 0, String(active.id))

    const items: Array<{
      id: string
      childOrder: number
      projectId?: string | null
      sectionId?: string | null
    }> = targetIds.map((id, childOrder) => ({
      id,
      childOrder,
      ...location
    }))

    if (sourceGroup.id !== targetGroup.id) {
      const sourceIds = sourceGroup.tasks
        .map((task) => task.id)
        .filter((id) => id !== String(active.id))
      items.push(
        ...sourceIds.map((id, childOrder) => ({
          id,
          childOrder,
          ...(activeView.type === 'project'
            ? {
                projectId: sourceGroup.projectId ?? null,
                sectionId: sourceGroup.sectionId ?? null
              }
            : {})
        }))
      )
    }

    await reorderTasks({ items })
  }

  const defaults = quickAddDefaults(activeView, { filters, labels, projects, sections })
  const hasTasks = view.groups.some((group) => group.tasks.length > 0)
  const isEmpty = !hasTasks && view.completed.length === 0
  const isFirstRun =
    tasks.length === 0 &&
    projects.length === 0 &&
    labels.length === 0 &&
    filters.length === 0
  const isProjectView = activeView.type === 'project'
  // A file pasted on the Inbox or a project list becomes a task with the file
  // attached, as in the original (plan E19b). Not while typing in a field.
  const pasteFilesAsTasks = useAppStore((state) => state.pasteFilesAsTasks)
  useEffect(() => {
    if (activeView.type !== 'inbox' && activeView.type !== 'project') return
    const projectId = activeView.type === 'project' ? activeView.id : null
    const onPaste = (event: ClipboardEvent): void => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable="true"], [role="dialog"]')) return
      const files = [...(event.clipboardData?.files ?? [])]
      if (files.length === 0) return
      event.preventDefault()
      void pasteFilesAsTasks(files, projectId)
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [activeView, pasteFilesAsTasks])
  // Layout per view (plan E45a): the saved one, else a project's view_style, else the list.
  const layout: ViewLayout = viewOptions.layout ?? view.project?.viewStyle ?? 'list'
  useLayoutEffect(() => setTitleScrolled(false), [activeView, layout])
  const upcomingList = activeView.type === 'upcoming' && layout === 'list'
  const isBoard = layout === 'board'
  const isCalendar = layout === 'calendar'
  const isTable = layout === 'table'
  // A view change can unmount the active section before the sensor receives
  // its last key. Cancel the sensor and release its keyboard layer together.
  useLayoutEffect(() => {
    if (!draggedSection || (layout === 'list' && view.project?.id === draggedSection.projectId)) return
    if (sectionKeyTarget.current) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }))
    }
    sectionKeyTarget.current = null
    setDraggedSection(null)
  }, [draggedSection, layout, view.project?.id])
  const changeLayout = (next: ViewLayout, options = viewOptions): void => {
    // A project keeps every layout in view_style. Clear any older override.
    if (view.project) {
      // The reset toast may call back after a new layout has been saved.
      const project = useAppStore.getState().projects.find((item) => item.id === view.project?.id)
      if (!project) return
      if (project.viewStyle !== next) void updateProject({ id: project.id, viewStyle: next })
      changeViewOptions({ ...options, layout: undefined })
    } else {
      changeViewOptions({ ...options, layout: next === 'list' ? undefined : next })
    }
  }
  // Tasks the calendar shows: the view's own (plan E45c).
  const calendarTasks = useMemo(() => {
    if (activeView.type === 'project') return tasks.filter((task) => task.projectId === activeView.id)
    if (activeView.type === 'label') return tasks.filter((task) => task.labelIds.includes(activeView.id))
    if (activeView.type === 'filter') return view.groups.flatMap((group) => flattenTree(group.tasks))
    return tasks
  }, [activeView, tasks, view.groups])
  const canSelect = !isCalendar
  const boardRef = useRef<HTMLDivElement>(null)
  const boardIds = useBoardOrder(boardRef, isBoard)
  const filteredProjectIds = useMemo(
    () => isBoard && view.project && hasViewFilter(viewOptions.filterBy)
      ? new Set(view.groups.flatMap((group) => flattenTree(group.tasks).map((task) => task.id)))
      : undefined,
    [isBoard, view.project, view.groups, viewOptions.filterBy]
  )
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set())
  useLayoutEffect(() => setFolded(new Set()), [viewKey, viewOptions.groupBy, layout])
  const setFold = useCallback((id: string, closed: boolean) => {
    setFolded((current) => {
      if (current.has(id) === closed) return current
      const next = new Set(current)
      if (closed) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  const visibleGroups = useMemo(
    () => isBoard || isCalendar ? [] : view.groups.map((group) => ({
      id: group.id, title: group.title, rows: flattenVisible(group.tasks, collapsedSet)
    })),
    [view.groups, collapsedSet, isBoard, isCalendar]
  )
  const allSelectableIds = useMemo(
    () => isBoard ? boardIds : visibleGroups.flatMap((group) =>
      !isTable && folded.has(group.id) ? [] : group.rows.map((row) => row.node.id)
    ),
    [isBoard, isTable, boardIds, visibleGroups, folded]
  )
  // One Tab stop for the whole list: the last focused row, else the first.
  const tabbableId =
    focusedTaskId && (allSelectableIds.includes(focusedTaskId) || flattenTree(view.completed).some((task) => task.id === focusedTaskId))
      ? focusedTaskId
      : (allSelectableIds[0] ?? null)
  // The last task toggled: where a Shift+click range starts (plan E41b).
  const selectionAnchorRef = useRef<string | null>(null)
  const selectionReturnRef = useRef<{ id: string; order: string[] } | null>(null)
  const activeBatchRef = useRef<string[] | null>(null)
  const selectByKey = useCallback(
    (id: string, mode: 'toggle' | 'range' = 'toggle'): void => {
      // Deselecting the last row is a user action, unlike automatic pruning.
      activeBatchRef.current = null
      setSelectionMode(true)
      if (mode === 'range') {
        // Read the anchor now: the updater runs later, after it moves to `id`.
        const anchor = selectionAnchorRef.current
        setSelectedIds((current) => selectRange(allSelectableIds, current, anchor, id))
      } else {
        setSelectedIds((current) =>
          current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
        )
      }
      selectionAnchorRef.current = id
    },
    [allSelectableIds]
  )
  /** ↑/↓, J/K, Home/End move between the rows in display order (E15a). */
  // Keys a, Shift+A and Ctrl+Alt+0 (plan E41d): the first group that adds
  // tasks takes a/Shift+A; a view without one opens quick add.
  const canComment = Boolean(view.project) || activeView.type === 'inbox'
  const listRequest = useAppStore((state) => state.listRequest)
  const addTargetIndex = view.groups.findIndex(
    (group) => isProjectView || (activeView.type === 'upcoming' && Boolean(group.dueDate))
  )
  const addRequest =
    listRequest && (listRequest.action === 'addBottom' || listRequest.action === 'addTop')
      ? { position: listRequest.action === 'addTop' ? ('top' as const) : ('bottom' as const), nonce: listRequest.nonce }
      : null
  // A remount must not replay the last shortcut.
  // The sidebar can navigate to a project and request its menu in one click.
  const seenRequest = useRef(projectMenuPoint && listRequest?.action === 'projectActions' ? undefined : listRequest?.nonce)
  useEffect(() => {
    if (!listRequest || seenRequest.current === listRequest.nonce) return
    seenRequest.current = listRequest.nonce
    if (activeView.type === 'upcoming' && layout === 'list') {
      if (listRequest.action === 'calendarToday') return moveUpcomingWeek(0)
      if (listRequest.action === 'calendarNext') return moveUpcomingWeek(1)
      if (listRequest.action === 'calendarPrev') return moveUpcomingWeek(-1)
    }
    if (listRequest.action === 'viewComments') {
      if (canComment) setCommentTarget(view.project?.id ?? null)
    } else if (listRequest.action === 'toggleAll') {
      const parents: string[] = []
      const walk = (nodes: TaskNode[]): void => {
        for (const node of nodes) {
          if (node.children.length > 0) parents.push(node.id)
          walk(node.children)
        }
      }
      for (const group of view.groups) walk(group.tasks)
      const collapsed = new Set(useAppStore.getState().collapsedTaskIds)
      // As in the original: collapse all, or expand all when all are collapsed.
      useAppStore.getState().setCollapsedMany(parents, !parents.every((id) => collapsed.has(id)))
    } else if ((listRequest.action === 'addBottom' || listRequest.action === 'addTop') && addTargetIndex < 0 && isProjectView) {
      openQuickAdd(defaults)
    } else if (view.project && isProjectView) {
      // Project keys (plan E41e): s, Shift+V, d/p/n, w.
      const sorts = { sortDate: 'dueDate', sortPriority: 'priority', sortName: 'name' } as const
      if (listRequest.action === 'addSection') setAddSectionOpen(true)
      else if (listRequest.action === 'projectActions') setMenuOpen(true)
      else if (listRequest.action in sorts && !isBoard) {
        changeViewOptions({ ...viewOptions, sortBy: sorts[listRequest.action as keyof typeof sorts] })
      }
    }
    // Only a new request runs this.
  }, [listRequest?.nonce])

  // Shift+G and "Ir para projeto" reveal the task even under a collapsed
  // parent. Respect the view's filters: never leave a pending focus behind.
  const revealTaskId = useAppStore((state) => state.revealTaskId)
  useLayoutEffect(() => {
    if (!revealTaskId) return
    const state = useAppStore.getState()
    if (layout === 'board') return
    if (layout === 'calendar') {
      const item = taskTarget(revealTaskId)
      item?.focus()
      item?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      return state.clearReveal()
    }
    // The group can reveal its own folded rows, even outside the selection.
    if (visibleGroups.some((group) => group.rows.some((row) => row.node.id === revealTaskId))) return
    const parents: string[] = []
    const find = (node: TaskNode): boolean => {
      if (node.id === revealTaskId) return true
      if (!node.children.some(find)) return false
      if (collapsedSet.has(node.id)) parents.push(node.id)
      return true
    }
    if (view.groups.some((group) => group.tasks.some(find)) && parents.length) {
      state.setCollapsedMany(parents, false)
    } else {
      state.clearReveal()
    }
  }, [revealTaskId, layout, visibleGroups, view.groups, collapsedSet])

  const onListKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    if (event.defaultPrevented || layers.blocksShortcuts()) return
    const target = event.target
    if (!(target instanceof HTMLElement) || !target.matches(TASK_FOCUS)) return
    const command = matchCommand(event, 'list')
    if (!command || command === 'pending') return
    if (!canSelect) return
    const focusedId = taskIdAt(target)
    if (command === 'extendDown' || command === 'extendUp') {
      if (!focusedId) return
      event.preventDefault()
      setSelectionMode(true)
      const result = extendSelection(allSelectableIds, selectedIds, focusedId, command === 'extendDown' ? 1 : -1)
      setSelectedIds(result.selected)
      selectionAnchorRef.current = result.focus
      const row = taskTarget(result.focus)
      if (!row) useAppStore.getState().focusTaskRow(result.focus)
      row?.focus()
      row?.scrollIntoView({ block: 'nearest' })
      return
    }
    if (command === 'selectAll') {
      event.preventDefault()
      setSelectionMode(true)
      setSelectedIds([...allSelectableIds])
      selectionAnchorRef.current = focusedId ?? null
      return
    }
    if (command === 'focusBulkBar') {
      const bar = document.querySelector<HTMLElement>('[role="toolbar"][data-bulk-bar]')
      const action = bar?.querySelector<HTMLElement>('[data-bulk-primary]') ?? bar?.querySelector('button')
      if (!action) return
      event.preventDefault()
      selectionAnchorRef.current = focusedId ?? null
      action.focus()
      return
    }
    // At a table page boundary the adjacent row has no DOM target yet.
    if (isTable && focusedId && (command === 'nextTask' || command === 'previousTask')) {
      const index = nextRowIndex(command, allSelectableIds.indexOf(focusedId), allSelectableIds.length)
      const id = allSelectableIds[index]
      if (id) {
        event.preventDefault()
        useAppStore.getState().focusTaskRow(id)
        return
      }
    }
    // Ctrl+Home/End span pages, even while the first slices are mounting.
    if (!isBoard && (event.ctrlKey || event.metaKey) && (command === 'firstTask' || command === 'lastTask')) {
      const state = useAppStore.getState()
      const id = command === 'firstTask' ? allSelectableIds[0] : allSelectableIds.at(-1)
      if (id && !(command === 'lastTask' && state.completedOpen && view.completed.length)) {
        event.preventDefault()
        state.focusTaskRow(id)
        return
      }
    }
    // A plain arrow on a root card stays in its column, even at the edge.
    if (isBoard && target.hasAttribute('data-board-card') && event.key.startsWith('Arrow')) {
      event.preventDefault()
      return
    }
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(TASK_FOCUS)]
    const next = rows[nextRowIndex(command as 'nextTask', rows.indexOf(target), rows.length)]
    if (!next) return
    event.preventDefault()
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
  }

  useLayoutEffect(() => {
    setSelectionMode(false)
    setSelectedIds([])
    selectionAnchorRef.current = null
    selectionReturnRef.current = null
  }, [activeView, layout])

  // A fold, a filter or a removal must never leave an invisible target
  // behind for the next bulk operation. Unloaded table pages still count.
  useLayoutEffect(() => {
    setSelectedIds((current) => {
      if (current.length === 0) return current
      const ids = new Set(allSelectableIds)
      const kept = current.filter((id) => ids.has(id))
      return kept.length === current.length ? current : kept
    })
  }, [allSelectableIds])
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])
  const selection = useMemo(() => ({
    active: selectionMode,
    ids: selectedSet,
    order: allSelectableIds,
    select: selectByKey
  }), [selectionMode, selectedSet, allSelectableIds, selectByKey])

  const showBulkBar = selectedIds.length > 0
  // X or the first Shift+arrow can mount a toolbar over the item the browser
  // just scrolled to. Account for the new space before the next paint.
  useLayoutEffect(() => {
    const target = document.activeElement
    if (showBulkBar && target?.matches(TASK_FOCUS)) {
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [showBulkBar])

  // React can commit the removal after the next animation frame. Wait for
  // that commit before returning focus, and respect another open dialog.
  useLayoutEffect(() => {
    if (selectionMode) {
      // A removal may prune the whole batch before its save resolves.
      if (selectedIds.length) activeBatchRef.current = selectedIds
      return
    }
    activeBatchRef.current = null
    const origin = selectionReturnRef.current
    selectionReturnRef.current = null
    if (!origin || document.activeElement !== document.body) return
    const region = document.querySelector<HTMLElement>('[data-region="view"]')
    if (!region || region.inert) return
    let row = taskTarget(origin.id, region)
    if (!row) {
      // The batch can remove the row and its descendants. Prefer the next
      // surviving row in the original order, then the previous one.
      const rows = [...region.querySelectorAll<HTMLElement>(TASK_FOCUS)]
      const remaining = new Map(rows.map(item => [taskIdAt(item), item]))
      const index = origin.order.indexOf(origin.id)
      const adjacent = origin.order.slice(index + 1).find(id => remaining.has(id))
        ?? origin.order.slice(0, index).reverse().find(id => remaining.has(id))
      row = remaining.get(adjacent) ?? rows[0] ?? null
    }
    const target = row ?? region
    target.focus()
    if (row) row.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [selectionMode, selectedIds])

  const exitSelection = (): void => {
    // A slow save may outlive its batch, even across two selections of
    // exactly the same tasks. Each explicit selection owns a fresh array.
    if (selectedIds.length && activeBatchRef.current !== selectedIds) return
    const id = selectionAnchorRef.current ?? selectedIds.at(-1)
    selectionReturnRef.current = id ? { id, order: allSelectableIds } : null
    selectionAnchorRef.current = null
    setSelectedIds([])
    setSelectionMode(false)
  }
  // Esc leaves selection mode (E32.12); a "panel" layer does not block keys.
  useLayer(selectionMode, 'panel', exitSelection)
  useEffect(() => setCompletedLimit(COMPLETED_PAGE), [activeView])

  const titleColor = titleColorFor(
    activeView,
    view.project?.color,
    view.label?.color,
    view.filter?.color
  )

  const projectPath = view.project ? projectAncestors(projects, view.project.id) : []
  const subprojectCount = view.project ? projectDescendantIds(projects, view.project.id).length : 0
  const canAddSubproject =
    view.project !== null &&
    view.project !== undefined &&
    projectLevel(projects, view.project.id) < MAX_PROJECT_LEVELS

  // As the original: the big title at the top of the list, with the count
  // of open tasks below it (the top bar keeps ‹ › and the actions).
  const titleBlock = (
    <div className={styles.viewTitle}>
      <h1 className={styles.title}>
        <span className={styles.titleIcon} style={{ color: titleColor }}>
          {titleIcon(activeView, now)}
        </span>
        <span className={styles.titleText}>{view.title}</span>
      </h1>
      {view.project ? <ProjectDescription project={view.project} /> : null}
      {view.filter ? <FilterDescription filter={view.filter} /> : null}
      {/* The original shows no count line in "Em breve" (plan E59), projects, filters or labels (E79). */}
      {view.totalOpen > 0 && !['upcoming', 'project', 'filter', 'label'].includes(activeView.type) ? (
        <span className={styles.titleCount}>
          <CheckCircle2 size={14} aria-hidden />
          {t('mainView.taskCount', { count: view.totalOpen })}
        </span>
      ) : null}
    </div>
  )

  return (
    <div
      className={styles.view}
      data-bulk-active={showBulkBar || undefined}
      data-task-dragging={activeTaskId ? true : undefined}
    >
      {commentTarget !== undefined ? (
        <ProjectCommentsDialog projectId={commentTarget} onClose={() => setCommentTarget(undefined)} />
      ) : null}
      <header className={styles.header}>
        {titleScrolled ? (
          <div className={styles.compactTitle} aria-hidden="true">
            <span className={styles.compactTitleText}>
              <span className={styles.titleIcon} style={{ color: titleColor }}>
                {titleIcon(activeView, now)}
              </span>
              <span className={styles.titleText}>{view.title}</span>
            </span>
            {activeView.type === 'upcoming' ? (
              <span className={styles.compactTitleSub} />
            ) : null}
          </div>
        ) : null}
        <div className={styles.titleWrap}>
          <ViewHistoryArrows />
          {/* As the original: "Meus projetos /" and the parents, by the arrows (E55). */}
          {view.project ? (
            <nav className={styles.breadcrumb} aria-label={t('projectView.breadcrumb')}>
              <span className={styles.breadcrumbRoot}>{t('projectView.myProjects')}</span>
              <span aria-hidden="true">/</span>
              {projectPath.map((ancestor) => (
                <span key={ancestor.id} className={styles.breadcrumbItem}>
                  <button
                    type="button"
                    className={styles.breadcrumbLink}
                    onClick={() => setActiveView({ type: 'project', id: ancestor.id })}
                  >
                    {ancestor.name}
                  </button>
                  <span aria-hidden="true">/</span>
                </span>
              ))}
            </nav>
          ) : activeView.type === 'label' || activeView.type === 'filter' ? (
            // As the original (plan E74): "Filtros e Etiquetas /" and, for a
            // filter, "Meus filtros /".
            <nav className={styles.breadcrumb} aria-label={t('projectView.breadcrumb')}>
              <button
                type="button"
                className={styles.breadcrumbLink}
                onClick={() => setActiveView({ type: 'filtersLabels' })}
              >
                {t('sidebar.filtersLabels')}
              </button>
              <span aria-hidden="true">/</span>
              {activeView.type === 'filter' ? (
                <>
                  <span className={styles.breadcrumbRoot}>{t('filtersLabels.myFilters')}</span>
                  <span aria-hidden="true">/</span>
                </>
              ) : null}
            </nav>
          ) : null}
        </div>
        <div className={styles.headerActions}>
          {titleScrolled && upcomingList ? <span className={styles.weekSlot} aria-hidden /> : null}
          {/* ReaDo's own (plan E89): shown only with the "Botões extras do ReaDo" setting. */}
          {extraControls ? (
          <div className={styles.historyButtons}>
            <button
              className={styles.historyButton}
              onClick={() => void undo()}
              disabled={!history.canUndo}
              aria-label={t('mainView.undo')}
              title={t('mainView.undoTitle')}
            >
              <Undo2 size={15} />
            </button>
            <button
              className={styles.historyButton}
              onClick={() => void redo()}
              disabled={!history.canRedo}
              aria-label={t('mainView.redo')}
              title={t('mainView.redoTitle')}
            >
              <Redo2 size={15} />
            </button>
            {canSelect ? (
              <button
                className={styles.historyButton}
                data-active={selectionMode}
                onClick={() => {
                  if (selectionMode) exitSelection()
                  else setSelectionMode(true)
                }}
                aria-label={t('mainView.select')}
                title={t('mainView.selectTitle')}
              >
                <ListChecks size={15} />
              </button>
            ) : null}
          </div>
          ) : null}
          {listType ? (
            <ViewOptionsButton
              viewType={listType}
              options={viewOptions}
              onChange={changeViewOptions}
              layout={layout}
              onLayout={changeLayout}
              openRequest={listRequest?.action === 'toggleLayout' ? listRequest.nonce : undefined}
            />
          ) : null}
          {/* As the original: the project's (or the Inbox's) comments (plan E71). */}
          {canComment ? (
            <button
              type="button"
              className={styles.historyButton}
              onClick={() => setCommentTarget(view.project?.id ?? null)}
              aria-label={t('projectComments.open')}
              title={t('projectComments.open')}
            >
              <MessageSquare size={16} aria-hidden />
            </button>
          ) : null}
          {view.project ? (
            <div className={styles.menuWrap}>
              <button
                ref={menuButtonRef}
                className={styles.menuButton}
                onClick={() => (menuOpen ? closeMenu() : setMenuOpen(true))}
                aria-label={t('menus.project.label')}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <MoreHorizontal size={18} />
              </button>
              <Menu
                open={menuOpen}
                onClose={closeMenu}
                anchorRef={menuButtonRef}
                // From the sidebar's "…", the menu opens there, as the original's.
                point={projectMenuPoint}
                label={t('menus.project.label')}
                items={[
                  // In the original's order (plans E58, E83). "Adicionar projeto
                  // acima/abaixo" only from the sidebar, as the original's.
                  ...(projectMenuPoint
                    ? [
                        {
                          id: 'addAbove',
                          label: t('menus.project.addAbove'),
                          icon: <ArrowUpToLine size={14} />,
                          onSelect: () => setAddBeside('above')
                        },
                        {
                          id: 'addBelow',
                          label: t('menus.project.addBelow'),
                          icon: <ArrowDownToLine size={14} />,
                          onSelect: () => setAddBeside('below')
                        },
                        { id: 'separatorAdd', separator: true }
                      ]
                    : []),
                  {
                    id: 'edit',
                    label: t('menus.project.edit'),
                    icon: <Pencil size={14} />,
                    onSelect: () => setEditProjectOpen(true)
                  },
                  {
                    id: 'favorite',
                    label: view.project.isFavorite
                      ? t('menus.project.unfavorite')
                      : t('menus.project.favorite'),
                    icon: <Star size={14} fill={view.project.isFavorite ? 'currentColor' : 'none'} />,
                    onSelect: () =>
                      void updateProject({
                        id: view.project!.id,
                        isFavorite: !view.project!.isFavorite
                      })
                  },
                  {
                    id: 'section',
                    label: t('menus.project.addSection'),
                    hint: 'S',
                    icon: <ListPlus size={14} />,
                    onSelect: () => setAddSectionOpen(true)
                  },
                  ...(canAddSubproject
                    ? [
                        {
                          id: 'subproject',
                          label: t('menus.project.addSubproject'),
                          icon: <FolderPlus size={14} />,
                          onSelect: () => setAddSubprojectOpen(true)
                        }
                      ]
                    : []),
                  { id: 'separatorLink', separator: true },
                  {
                    id: 'copyLink',
                    label: t('menus.project.copyLink'),
                    hint: 'Shift+Ctrl+C',
                    icon: <Link2 size={14} />,
                    onSelect: () =>
                      void copyLink(`reado://project/${view.project!.id}`, t('menus.project.linkCopied'))
                  },
                  {
                    // As the original (plan E70).
                    id: 'newWindow',
                    label: t('menus.newWindow'),
                    hint: 'Ctrl+Shift+N',
                    icon: <ExternalLink size={14} />,
                    onSelect: () => void window.rea.desktop.openWindow(`project/${view.project!.id}`)
                  },
                  {
                    // As the original: "Ações do projeto" → "Duplicar" (plan E25c).
                    id: 'projectActions',
                    label: t('menus.project.actions'),
                    icon: <FolderCog size={14} />,
                    items: [
                      {
                        id: 'duplicate',
                        label: t('menus.project.duplicate'),
                        icon: <Copy size={14} />,
                        onSelect: () => void duplicateProject(view.project!.id)
                      }
                    ]
                  },
                  { id: 'separatorTemplates', separator: true },
                  {
                    id: 'template',
                    label: t('menus.project.saveTemplate'),
                    icon: <LayoutTemplate size={14} />,
                    onSelect: () => setSaveTemplateOpen(true)
                  },
                  {
                    // The same as the empty project's "Comece com um modelo" (E55).
                    id: 'applyTemplate',
                    label: t('menus.project.applyTemplate'),
                    icon: <LayoutTemplate size={14} />,
                    items:
                      templates.length > 0
                        ? templates.map((template) => ({
                            id: `template-${template.id}`,
                            label: template.name,
                            onSelect: () =>
                              void createProjectFromTemplate({
                                templateId: template.id,
                                name: view.project!.name,
                                projectId: view.project!.id
                              })
                          }))
                        : [{ id: 'noTemplates', label: t('projectView.noTemplates'), disabled: true, onSelect: () => undefined }]
                  },
                  { id: 'separatorActivity', separator: true },
                  {
                    // As the original's "Comentários" (plan E71).
                    id: 'comments',
                    label: t('projectComments.comments'),
                    hint: 'C',
                    icon: <MessageSquare size={14} />,
                    onSelect: () => setCommentTarget(view.project?.id ?? null)
                  },
                  {
                    // As the original's "Visualizar atividade" (plan E25e).
                    id: 'activity',
                    label: t('menus.project.activity'),
                    icon: <Activity size={14} />,
                    onSelect: () => setActiveView({ type: 'activity', projectId: view.project!.id })
                  },
                  { id: 'separatorData', separator: true },
                  {
                    // As the original's "Importar e exportar" (plan E49).
                    id: 'importExport',
                    label: t('menus.project.importExport'),
                    icon: <FileSpreadsheet size={14} />,
                    items: [
                      {
                        id: 'importCsv',
                        label: t('menus.project.importCsv'),
                        icon: <Download size={14} />,
                        onSelect: () => void pickCsv()
                      },
                      {
                        id: 'exportCsv',
                        label: t('menus.project.exportCsv'),
                        icon: <Upload size={14} />,
                        onSelect: () => setExportCsvOpen(true)
                      }
                    ]
                  },
                  { id: 'separatorEnd', separator: true },
                  {
                    id: 'archive',
                    label: t('menus.project.archive'),
                    icon: <Archive size={14} />,
                    onSelect: () => void archiveProject(view.project!.id)
                  },
                  {
                    id: 'delete',
                    label: t('menus.project.delete'),
                    icon: <Trash2 size={14} />,
                    danger: true,
                    onSelect: () => setConfirmDelete(true)
                  }
                ]}
              />
            </div>
          ) : null}
          {view.label ? (
            <div className={styles.menuWrap}>
              <button
                ref={menuButtonRef}
                className={styles.menuButton}
                onClick={() => setMenuOpen((open) => !open)}
                aria-label={t('menus.label.label')}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <MoreHorizontal size={18} />
              </button>
              <Menu
                open={menuOpen}
                onClose={closeMenu}
                anchorRef={menuButtonRef}
                label={t('menus.label.label')}
                items={[
                  {
                    id: 'edit',
                    label: t('menus.label.edit'),
                    icon: <Pencil size={14} />,
                    onSelect: () => editSavedItem(view.label!)
                  },
                  {
                    id: 'favorite',
                    label: view.label.isFavorite
                      ? t('menus.label.unfavorite')
                      : t('menus.label.favorite'),
                    icon: <Star size={14} fill={view.label.isFavorite ? 'currentColor' : 'none'} />,
                    onSelect: () =>
                      void updateLabel({ id: view.label!.id, isFavorite: !view.label!.isFavorite })
                  },
                  { id: 'separator', separator: true },
                  {
                    id: 'delete',
                    label: t('menus.label.delete'),
                    icon: <Trash2 size={14} />,
                    danger: true,
                    onSelect: () => setConfirmDeleteLabel(true)
                  }
                ]}
              />
            </div>
          ) : null}
          {view.filter ? (
            <div className={styles.menuWrap}>
              <button
                ref={menuButtonRef}
                className={styles.menuButton}
                onClick={() => setMenuOpen((open) => !open)}
                aria-label={t('menus.filter.label')}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <MoreHorizontal size={18} />
              </button>
              <Menu
                open={menuOpen}
                onClose={closeMenu}
                anchorRef={menuButtonRef}
                label={t('menus.filter.label')}
                items={[
                  {
                    id: 'edit',
                    label: t('menus.filter.edit'),
                    icon: <Pencil size={14} />,
                    onSelect: () => editSavedItem(view.filter!)
                  },
                  {
                    id: 'favorite',
                    label: view.filter.isFavorite
                      ? t('menus.filter.unfavorite')
                      : t('menus.filter.favorite'),
                    icon: <Star size={14} fill={view.filter.isFavorite ? 'currentColor' : 'none'} />,
                    onSelect: () =>
                      void updateFilter({ id: view.filter!.id, isFavorite: !view.filter!.isFavorite })
                  },
                  { id: 'separator', separator: true },
                  {
                    id: 'delete',
                    label: t('menus.filter.delete'),
                    icon: <Trash2 size={14} />,
                    danger: true,
                    onSelect: () => setConfirmDeleteFilter(true)
                  }
                ]}
              />
            </div>
          ) : null}
          {extraControls ? (
            <button
              className={styles.addButton}
              onClick={() => openQuickAdd(defaults)}
              title={t('mainView.addTaskTitle')}
            >
              <Plus size={15} strokeWidth={2.4} />
              <span>{t('mainView.addTask')}</span>
            </button>
          ) : null}
        </div>
      </header>
      {view.filterWarnings && view.filterWarnings.length > 0 ? (
        <div className={styles.filterWarnings} role="status" aria-label={t('filters.warningsLabel')}>
          <AlertTriangle size={14} aria-hidden="true" />
          <ul>
            {view.filterWarnings.map((issue) => {
              const text = formatFilterIssue(issue, t)
              return <li key={text}>{text}</li>
            })}
          </ul>
        </div>
      ) : null}

      {isBoard ? (
        <div className={clsx(styles.scroll, styles.boardScroll)} ref={boardRef} onKeyDown={onListKeyDown}>
          {titleBlock}
          <TaskSelection value={selection}>
            {view.project ? (
              <BoardView key={viewKey} project={view.project} now={now} timeFormat={timeFormat} filteredIds={filteredProjectIds} />
            ) : (
              <GroupBoardView
                key={viewKey}
                groups={view.groups}
                now={now}
                timeFormat={timeFormat}
                orderByDay={canDrag && (activeView.type === 'today' || activeView.type === 'upcoming')}
              />
            )}
          </TaskSelection>
        </div>
      ) : isCalendar ? (
        <div className={styles.scroll} data-calendar-scroll="">
          {titleBlock}
          <CalendarView tasks={calendarTasks} now={now} timeFormat={timeFormat} />
        </div>
      ) : isTable ? (
        <div className={styles.scroll}>
          {titleBlock}
          <div className={styles.tableWrap} onKeyDown={onListKeyDown}>
            <TaskSelection value={selection}>
              <TableView
                key={viewKey}
                options={viewOptions}
                onChange={changeViewOptions}
                groups={visibleGroups}
                pageSize={TASK_PAGE_SIZE}
                now={now}
                timeFormat={timeFormat}
                addDefaults={view.project ? { projectId: view.project.id } : {}}
              />
            </TaskSelection>
          </div>
        </div>
      ) : (
      <DndContext
        sensors={sensors}
        collisionDetection={listCollision(sectionKeyTarget)}
        accessibility={dndA11y}
        onDragStart={handleDragStart}
        onDragMove={handleDragMove}
        onDragEnd={(event) => void handleDragEnd(event)}
        onDragCancel={() => {
          sectionKeyTarget.current = null
          setDraggedSection(null)
          setActiveTaskId(null)
          setSidebarTarget(null)
        }}
      >
        <div className={clsx(styles.scroll, upcomingList && styles.upcomingScroll)} onScroll={(event) => followScroll(event.currentTarget)}>
          <div
            className={clsx(styles.content, view.project && !hasTasks && styles.contentFill)}
            onKeyDown={onListKeyDown}
          >
            {titleBlock}
            {/* Sticky over the list as it scrolls, as the original (E59, E65). */}
            {activeView.type === 'upcoming' ? (
              <UpcomingWeekBar
                compact={titleScrolled}
                todayKey={todayKeyForWeek}
                selectedDay={visibleDay}
                weekStart={upcomingWeek}
                startOfWeek={startOfWeek ?? 'monday'}
                onWeek={moveUpcomingWeek}
                onDay={showUpcomingDay}
              />
            ) : null}
            {isEmpty ? (
              activeView.type === 'inbox' && isFirstRun ? (
                <Onboarding
                  onAdd={() => openQuickAdd(defaults)}
                  onShortcuts={openShortcutsHelp}
                />
              ) : view.project ? null : (
                // An empty project shows just "Adicionar tarefa" and the
                // "Inspire-se" footer, as the original (plan E55).
                <EmptyState
                  title={view.emptyTitle}
                  description={view.emptyDescription}
                  onAdd={() => openQuickAdd(defaults)}
                />
              )
            ) : null}

            {view.groups.map((group, groupIndex) => (
              <TaskGroup
                key={`${viewKey}:${group.id}`}
                group={group}
                position={groupIndex}
                collapsed={folded.has(group.id)}
                setCollapsed={(closed) => setFold(group.id, closed)}
                rowLimit={groupLimits[groupIndex] ?? 0}
                canDrag={canDrag}
                canNest={canNest}
                draggingId={activeTaskId}
                now={now}
                timeFormat={timeFormat}
                showProject={!isProjectView}
                defaults={{
                  ...defaults,
                  ...(isProjectView
                    ? { sectionId: group.sectionId ?? null }
                    : {}),
                  ...(group.dueDate ? { dueDate: group.dueDate } : {})
                }}
                // An empty view shows only its "Adicionar tarefa" button, as the original (E64).
                showAdd={
                  (isProjectView || (activeView.type === 'upcoming' && Boolean(group.dueDate))) &&
                  !(isEmpty && !view.project)
                }
                addRequest={groupIndex === addTargetIndex ? addRequest : null}
                selectionMode={selectionMode}
                selectedIds={selectedSet}
                onToggleSelect={selectByKey}
                tabbableId={tabbableId}
                onFocusRow={setFocusedTaskId}
                onSelectKey={selectByKey}
              />
            ))}
            {activeView.type === 'upcoming' ? <div ref={upcomingMoreRef} className={styles.upcomingMore} aria-hidden /> : null}
            {/* At the foot of an empty project, as the original (E55). */}
            {view.project && !hasTasks ? (
              <ProjectInspire project={view.project} onImportCsv={() => void pickCsv()} />
            ) : null}

            {view.completed.length > 0 || (view.completedRecurring?.length ?? 0) > 0 ? (
              <CompletedSection
                tabbableId={tabbableId}
                onFocusRow={setFocusedTaskId}
                total={view.completedTotal}
                onShowMore={() => setCompletedLimit((limit) => limit + COMPLETED_PAGE)}
                selectionMode={selectionMode}
                selectedIds={selectedSet}
                onToggleSelect={selectByKey}
                tasks={view.completed}
                recurring={view.completedRecurring ?? []}
                now={now}
                timeFormat={timeFormat}
                showProject={!isProjectView}
              />
            ) : null}

            {isProjectView && viewOptions.showCompleted && activeView.type === 'project' ? (
              <ArchivedSections projectId={activeView.id} />
            ) : null}

            {/* An empty view keeps only its own button, as the original (E64),
                unless "a" asked for a task here. */}
            {!isProjectView && (!isEmpty || addRequest) ? (
              <AddTaskFooter key={viewKey} defaults={defaults} addRequest={addTargetIndex < 0 ? addRequest : null} />
            ) : null}
          </div>
        </div>
        <div className={styles.srOnly} aria-live="assertive" data-sidebar-drop-live="">
          {sidebarAnnouncement}
        </div>
        <DragOverlay dropAnimation={null}>
          {activeTask || draggedSection ? (
            <div className={styles.dragPreview}>
              <GripVertical size={14} />
              <span>{activeTask?.content ?? draggedSection?.name}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      )}

      {view.project ? (
        <>
          <ConfirmDialog
            open={confirmDelete}
            title={t('projectView.deleteTitle')}
            description={
              subprojectCount > 0
                ? t('projectView.deleteDescriptionWithSubprojects', {
                    name: view.project.name,
                    count: subprojectCount
                  })
                : t('projectView.deleteDescription', { name: view.project.name })
            }
            confirmLabel={t('projectView.deleteConfirm')}
            danger
            onCancel={() => setConfirmDelete(false)}
            onConfirm={async () => {
              setConfirmDelete(false)
              await deleteProject(view.project!.id)
            }}
          />
          <EditProjectDialog
            open={editProjectOpen}
            project={view.project}
            onCancel={() => setEditProjectOpen(false)}
            onSubmit={async ({ id, name, color, parentId }) =>
              Boolean(
                await updateProject({
                  id: id ?? view.project!.id,
                  name,
                  color,
                  ...(parentId !== view.project!.parentId ? { parentId } : {})
                })
              )
            }
          />
          <EditProjectDialog
            open={addBeside !== null}
            project={null}
            parentId={view.project.parentId}
            onCancel={() => setAddBeside(null)}
            onSubmit={async ({ name, color, parentId }) => {
              const project = view.project!
              // Between this project and its neighbor, among the same siblings.
              const siblings = projects
                .filter((item) => item.parentId === project.parentId)
                .sort((a, b) => a.childOrder - b.childOrder)
              const index = siblings.findIndex((item) => item.id === project.id)
              const neighbor = siblings[addBeside === 'above' ? index - 1 : index + 1]
              const childOrder = neighbor
                ? (project.childOrder + neighbor.childOrder) / 2
                : project.childOrder + (addBeside === 'above' ? -1 : 1)
              const created = await createProject({
                name,
                color,
                parentId,
                ...(parentId === project.parentId ? { childOrder } : {})
              })
              return Boolean(created)
            }}
          />
          <EditProjectDialog
            open={addSubprojectOpen}
            project={null}
            parentId={view.project.id}
            onCancel={() => setAddSubprojectOpen(false)}
            onSubmit={async ({ name, color, parentId }) =>
              Boolean(await createProject({ name, color, parentId }))
            }
          />
          {view.project ? (
            <>
              <ConfirmDialog
                open={exportCsvOpen}
                title={t('projectCsv.exportTitle')}
                description={t('projectCsv.exportBody')}
                confirmLabel={t('projectCsv.exportConfirm')}
                extra={
                  <label className={styles.inlineCheck}>
                    <input type="checkbox" checked={relativeDates} onChange={(event) => setRelativeDates(event.target.checked)} />
                    {t('projectCsv.relativeDates')}
                  </label>
                }
                onCancel={() => setExportCsvOpen(false)}
                onConfirm={async () => {
                  setExportCsvOpen(false)
                  const result = await window.rea.projects.exportCsv(view.project!.id, relativeDates)
                  if (!result.ok) notify(result.error)
                  else if (result.data.path) notify(t('projectCsv.exported'), 'success')
                }}
              />
              <ConfirmDialog
                open={csvPreview !== null}
                title={t('projectCsv.importConfirmTitle')}
                description={t('projectCsv.importBody', { count: csvPreview?.tasks ?? 0, project: view.project.name })}
                confirmLabel={t('projectCsv.importConfirm')}
                onCancel={() => setCsvPreview(null)}
                onConfirm={async () => {
                  setCsvPreview(null)
                  const result = await window.rea.projects.applyCsv(view.project!.id)
                  if (!result.ok) return notify(result.error)
                  await refresh()
                  void notifyUndoable(t('projectCsv.imported'))
                }}
              />
            </>
          ) : null}
          <PromptDialog
            open={addSectionOpen}
            title={t('mainView.addSection')}
            description={t('mainView.addSectionDescription')}
            label={t('mainView.sectionName')}
            placeholder={t('mainView.sectionPlaceholder')}
            confirmLabel={t('mainView.addSection')}
            onCancel={() => setAddSectionOpen(false)}
            onSubmit={async (name) => {
              const section = await createSection({ projectId: view.project!.id, name })
              return Boolean(section)
            }}
          />
          <PromptDialog
            open={saveTemplateOpen}
            title={t('mainView.saveTemplate')}
            description={t('mainView.saveTemplateDescription')}
            label={t('mainView.templateName')}
            initialValue={view.project.name}
            confirmLabel={t('mainView.saveTemplateConfirm')}
            onCancel={() => setSaveTemplateOpen(false)}
            onSubmit={async (name) => {
              const template = await createTemplateFromProject({
                projectId: view.project!.id,
                name
              })
              if (template) {
                notify(t('mainView.templateCreated', { name: template.name }), 'success')
                return true
              }
              return false
            }}
          />
        </>
      ) : null}
      {showBulkBar ? (
        <BulkActionBar
          selectedIds={selectedIds}
          allIds={allSelectableIds}
          onSelectAll={() => setSelectedIds([...allSelectableIds])}
          onExit={exitSelection}
        />
      ) : null}

      {view.filter ? (
        <ConfirmDialog
          open={confirmDeleteFilter}
          title={t('mainView.deleteFilterTitle')}
          description={t('mainView.deleteFilterDescription', { name: view.filter.name })}
          confirmLabel={t('mainView.deleteFilter')}
          danger
          onCancel={() => setConfirmDeleteFilter(false)}
          onConfirm={async () => {
            setConfirmDeleteFilter(false)
            await deleteFilter(view.filter!.id)
          }}
        />
      ) : null}
      {view.label ? (
        <ConfirmDialog
          open={confirmDeleteLabel}
          title={t('mainView.deleteLabelTitle')}
          description={t('mainView.deleteLabelDescription', { name: view.label.name })}
          confirmLabel={t('mainView.deleteLabel')}
          danger
          onCancel={() => setConfirmDeleteLabel(false)}
          onConfirm={async () => {
            setConfirmDeleteLabel(false)
            await deleteLabel(view.label!.id)
          }}
        />
      ) : null}
    </div>
  )
}

function useAddRow(cancel: () => void) {
  const trigger = useRef<HTMLButtonElement>(null)
  const close = (): void => {
    cancel()
    // A view change or the next composer can already own the keyboard.
    requestAnimationFrame(() => {
      if (document.activeElement === document.body && !layers.blocksShortcuts()) trigger.current?.focus()
    })
  }
  return { trigger, close }
}

interface TaskGroupProps {
  /** Rows of this group mounted so far (the view mounts in slices, E36). */
  rowLimit: number
  group: ViewGroup
  position: number
  collapsed: boolean
  setCollapsed: (closed: boolean) => void
  /** Manual order with the view's own grouping (E17a); off in labels/filters. */
  canDrag: boolean
  /** Projects and the Inbox: subtasks can be dragged and nested. */
  canNest: boolean
  /** Task being dragged: its subtasks travel with it (hidden meanwhile). */
  draggingId: string | null
  tabbableId: string | null
  onFocusRow: (id: string) => void
  onSelectKey: (id: string, mode?: 'toggle' | 'range') => void
  now: Date
  timeFormat: '12' | '24'
  showProject: boolean
  defaults: QuickAddDefaults
  showAdd: boolean
  /** Keys a / Shift+A (plan E41d): open the composer at the end or the top. */
  addRequest?: { position: 'top' | 'bottom'; nonce: number } | null
  selectionMode: boolean
  selectedIds: ReadonlySet<string>
  onToggleSelect: (id: string) => void
}

function TaskGroup({
  rowLimit,
  group,
  position,
  collapsed,
  setCollapsed,
  canDrag,
  canNest,
  draggingId,
  tabbableId,
  onFocusRow,
  onSelectKey,
  now,
  timeFormat,
  showProject,
  defaults,
  showAdd,
  addRequest,
  selectionMode,
  selectedIds,
  onToggleSelect
}: TaskGroupProps): React.JSX.Element | null {
  const extraControls = useAppStore((state) => state.settings.extraControls)
  const sections = useAppStore((state) => state.sections)
  const updateSection = useAppStore((state) => state.updateSection)
  const deleteSection = useAppStore((state) => state.deleteSection)
  const collapsedTaskIds = useAppStore((state) => state.collapsedTaskIds)
  const toggleCollapsed = useAppStore((state) => state.toggleCollapsed)
  const collapsedSet = useMemo(() => new Set(collapsedTaskIds), [collapsedTaskIds])
  const allRows = useMemo(
    () => flattenVisible(group.tasks, collapsedSet),
    [group.tasks, collapsedSet]
  )
  const rows = draggingId ? withoutDescendants(allRows, draggingId) : allRows
  const [adding, setAdding] = useState<false | 'top' | 'bottom'>(false)
  const addRow = useAddRow(() => setAdding(false))
  const [guardRef, leaveComposer] = useComposerGuard()
  useEffect(() => {
    if (!addRequest) return
    setCollapsed(false)
    if (adding !== addRequest.position) leaveComposer(() => setAdding(addRequest.position))
  }, [addRequest?.nonce])
  const [sectionMenuOpen, setSectionMenuOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [movePickerOpen, setMovePickerOpen] = useState(false)
  const [moveTarget, setMoveTarget] = useState<{ projectId: string; name: string } | null>(null)
  const moveSection = useAppStore((state) => state.moveSection)
  const duplicateSection = useAppStore((state) => state.duplicateSection)
  const copySectionLink = useAppStore((state) => state.copySectionLink)
  const archiveSection = useAppStore((state) => state.archiveSection)
  // The tasks that leave with the section (plan E24a), as the original says.
  const sectionTaskCount = useAppStore((state) =>
    group.sectionId ? state.tasks.filter((task) => task.sectionId === group.sectionId && !task.isCompleted).length : 0
  )
  const [visibleCount, setVisibleCount] = useState(TASK_PAGE_SIZE)
  const previousTaskCount = useRef(rows.length)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)
  const sectionMenuRef = useRef<HTMLButtonElement | null>(null)
  const closeSectionMenu = useCallback(() => setSectionMenuOpen(false), [])
  const t = useT()
  const bulkTasks = useAppStore((state) => state.bulkTasks)
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const rescheduleRef = useRef<HTMLButtonElement | null>(null)
  const closeReschedule = useCallback(() => setRescheduleOpen(false), [])

  const section = group.sectionId
    ? sections.find((item) => item.id === group.sectionId)
    : undefined

  const sectionTarget = {
    id: `section:${group.id}`,
    disabled: !section,
    data: { type: 'section', sectionId: section?.id, projectId: group.projectId, label: group.title, position }
  }
  const sectionDrag = useDraggable(sectionTarget)
  const sectionDrop = useDroppable(sectionTarget)
  const landing = sectionDrop.isOver && !sectionDrag.isDragging && section
  const after = landing && position > sectionDrop.active?.data.current?.position

  const { setNodeRef: setDropRef } = useDroppable({
    id: `group:${group.id}`,
    data: {
      type: 'group',
      label: group.title || undefined,
      groupId: group.id,
      projectId: group.projectId,
      sectionId: group.sectionId
    }
  })

  // Wait for the group's own page and E36's slices before moving focus.
  const revealTaskId = useAppStore((state) => state.revealTaskId)
  useLayoutEffect(() => {
    if (!revealTaskId) return
    const index = rows.findIndex((row) => row.node.id === revealTaskId)
    if (index < 0) return
    if (collapsed) setCollapsed(false)
    if (index >= visibleCount) setVisibleCount(index + 1)
    if (collapsed || index >= visibleCount || index >= rowLimit) return
    const row = document.querySelector<HTMLElement>(`[data-task-id="${CSS.escape(revealTaskId)}"] [data-row-focus]`)
    row?.focus()
    row?.scrollIntoView({ block: 'nearest' })
    useAppStore.getState().clearReveal()
  }, [revealTaskId, rows, collapsed, visibleCount, rowLimit])

  const visibleRows = rows.slice(0, Math.min(visibleCount, rowLimit))
  // "Mostrar mais" once this group's slice has caught up with its page.
  const hasMore = visibleCount < rows.length && rowLimit >= visibleCount

  useEffect(() => {
    const delta = rows.length - previousTaskCount.current
    if (delta > 0) {
      setVisibleCount((current) => Math.min(rows.length, current + delta))
    }
    previousTaskCount.current = rows.length
  }, [rows.length])

  useEffect(() => {
    if (!hasMore) return
    const target = loadMoreRef.current
    if (!target) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return
        setVisibleCount((current) => Math.min(rows.length, current + TASK_PAGE_SIZE))
      },
      { rootMargin: '300px' }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [hasMore, rows.length])

  if (!group.title && group.tasks.length === 0 && !showAdd) return null

  const count = flattenTree(group.tasks).length

  return (
    <section
      ref={section ? sectionDrop.setNodeRef : undefined}
      className={clsx(styles.group, landing && (after ? styles.sectionAfter : styles.sectionBefore))}
      data-group={group.id}
      data-section-id={section?.id}
    >
      {group.title ? (
        <div ref={section ? sectionDrag.setNodeRef : undefined} className={styles.groupHeaderRow}>
          {section ? (
            <button
              ref={sectionDrag.setActivatorNodeRef}
              className={styles.sectionDragHandle}
              {...sectionDrag.attributes}
              {...sectionDrag.listeners}
              aria-label={t('mainView.reorderSection', { name: section.name })}
              title={t('mainView.dragToReorder')}
            >
              <GripVertical size={13} />
            </button>
          ) : null}
          <button
            className={styles.groupHeader}
            onClick={() => leaveComposer(() => setCollapsed(!collapsed))}
            aria-expanded={!collapsed}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            <span className={styles.groupTitle}>{group.title}</span>
            {/* No "0" on an empty day, as the original (plan E65). */}
            {count > 0 ? <span className={styles.groupCount}>{count}</span> : null}
          </button>
          {group.kind === 'overdue' ? (
            <>
              <button
                ref={rescheduleRef}
                className={styles.rescheduleButton}
                onClick={() => setRescheduleOpen((open) => !open)}
                aria-haspopup="dialog"
                aria-expanded={rescheduleOpen}
              >
                {t('reschedule.button')}
              </button>
              {/* "Adiar" (plan E40a): each overdue task to tomorrow, or its next occurrence. ReaDo's own (E89). */}
              {extraControls ? (
                <button
                  className={styles.rescheduleButton}
                  onClick={() =>
                    void bulkTasks({ action: 'postpone', ids: flattenTree(group.tasks).map((task) => task.id) })
                  }
                >
                  {t('reschedule.postpone')}
                </button>
              ) : null}
              <DueDatePicker
                open={rescheduleOpen}
                scheduleDays
                onClose={closeReschedule}
                anchorRef={rescheduleRef}
                due={{ dueDate: null, dueDatetime: null, dueString: null }}
                now={now}
                startOfWeek={startOfWeek}
                timeFormat={timeFormat}
                onApply={(change) => {
                  // Only the day: each task keeps its own time (E12a).
                  if (change.dueDate === undefined) return
                  void bulkTasks({
                    action: 'schedule',
                    ids: flattenTree(group.tasks).map((task) => task.id),
                    dueDate: change.dueDate
                  })
                }}
              />
            </>
          ) : null}
          {section ? (
            <div className={styles.groupMenuWrap}>
              <button
                ref={sectionMenuRef}
                className={styles.groupMenuButton}
                onClick={() => setSectionMenuOpen((open) => !open)}
                aria-label={t('menus.section.label')}
                aria-expanded={sectionMenuOpen}
                aria-haspopup="menu"
              >
                <MoreHorizontal size={15} />
              </button>
              <Menu
                open={sectionMenuOpen}
                onClose={closeSectionMenu}
                anchorRef={sectionMenuRef}
                label={t('menus.section.label')}
                items={[
                  {
                    id: 'rename',
                    label: t('menus.section.rename'),
                    icon: <Pencil size={14} />,
                    onSelect: () => setRenameOpen(true)
                  },
                  {
                    // As the original, after Editar (plan E25b).
                    id: 'move',
                    label: t('menus.section.move'),
                    icon: <CircleArrowRight size={14} />,
                    onSelect: () => setMovePickerOpen(true)
                  },
                  {
                    id: 'duplicate',
                    label: t('menus.section.duplicate'),
                    icon: <Copy size={14} />,
                    onSelect: () => void duplicateSection(section.id)
                  },
                  {
                    id: 'link',
                    label: t('menus.section.copyLink'),
                    icon: <Link2 size={14} />,
                    onSelect: () => void copySectionLink(section.id)
                  },
                  { id: 'separator', separator: true },
                  {
                    // As the original: Arquivar, then Excluir (plan E25a).
                    id: 'archive',
                    label: t('menus.section.archive'),
                    icon: <Archive size={14} />,
                    onSelect: () => setArchiveOpen(true)
                  },
                  {
                    id: 'delete',
                    label: t('menus.section.delete'),
                    icon: <Trash2 size={14} />,
                    danger: true,
                    onSelect: () => setDeleteOpen(true)
                  }
                ]}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {!collapsed ? (
        <div className={styles.groupBody} ref={setDropRef}>
          {adding === 'top' ? (
            // Shift+A (plan E41d): the new task goes before the first one.
            <TaskComposer
              guardRef={guardRef}
              autoFocus
              defaults={defaults}
              keepOpen
              childOrder={Math.min(0, ...group.tasks.map((task) => task.childOrder)) - 1}
              onCancel={addRow.close}
            />
          ) : null}
          <SortableContext
            items={visibleRows.map((row) => row.node.id)}
            strategy={verticalListSortingStrategy}
          >
            {visibleRows.map((row) => (
              <SortableTask
                key={row.node.id}
                node={row.node}
                depth={row.depth}
                collapsed={row.collapsed}
                hasChildren={row.hasChildren}
                sortable={canDrag && (canNest || row.depth === 0)}
                tabbable={row.node.id === tabbableId}
                onFocusRow={onFocusRow}
                onSelectKey={onSelectKey}
                onToggleCollapse={toggleCollapsed}
                groupId={group.id}
                projectId={group.projectId}
                sectionId={group.sectionId}
                now={now}
                timeFormat={timeFormat}
                showProject={showProject}
                selectionMode={selectionMode}
                selectedIds={selectedIds}
                onToggleSelect={onToggleSelect}
              />
            ))}
          </SortableContext>
          {hasMore ? (
            <div ref={loadMoreRef} className={styles.loadMoreWrap}>
              <button
                className={styles.loadMore}
                onClick={() =>
                  setVisibleCount((current) => Math.min(rows.length, current + TASK_PAGE_SIZE))
                }
              >
                {t('mainView.showMore')}
                <span>
                  {t('mainView.showMoreCount', {
                    shown: visibleCount.toLocaleString(intlLocale()),
                    total: rows.length.toLocaleString(intlLocale())
                  })}
                </span>
              </button>
            </div>
          ) : null}
          {showAdd ? (
            adding === 'bottom' ? (
              <TaskComposer
                guardRef={guardRef}
                autoFocus
                defaults={defaults}
                keepOpen
                onCancel={addRow.close}
              />
            ) : (
              <button ref={addRow.trigger} className={styles.addRow} onClick={() => leaveComposer(() => setAdding('bottom'))}>
                <Plus size={14} />
                <span>{t('mainView.addTask')}</span>
              </button>
            )
          ) : null}
        </div>
      ) : null}

      {section ? (
        <>
          <PromptDialog
            open={renameOpen}
            title={t('mainView.renameSection')}
            label={t('mainView.sectionName')}
            initialValue={section.name}
            confirmLabel={t('common.save')}
            onCancel={() => setRenameOpen(false)}
            onSubmit={async (name) => Boolean(await updateSection({ id: section.id, name }))}
          />
          <ConfirmDialog
            open={deleteOpen}
            title={t('mainView.deleteSectionTitle')}
            description={t('sections.deleteBody', {
              name: section.name,
              count: sectionTaskCount
            })}
            confirmLabel={t('mainView.deleteSection')}
            danger
            onCancel={() => setDeleteOpen(false)}
            onConfirm={async () => {
              setDeleteOpen(false)
              await deleteSection(section.id)
            }}
          />
          <MoveTaskDialog
            open={movePickerOpen}
            onClose={() => setMovePickerOpen(false)}
            current={{ projectId: section.projectId, sectionId: null }}
            projectsOnly
            onChoose={(target) => {
              if (target.projectId && target.projectId !== section.projectId) {
                setMoveTarget({ projectId: target.projectId, name: target.label })
              }
            }}
          />
          <ConfirmDialog
            open={moveTarget !== null}
            title={t('sections.moveTitle')}
            description={t('sections.moveBody', {
              name: section.name,
              project: moveTarget?.name ?? '',
              count: sectionTaskCount
            })}
            confirmLabel={t('sections.moveConfirm')}
            onCancel={() => setMoveTarget(null)}
            onConfirm={async () => {
              const target = moveTarget
              setMoveTarget(null)
              if (target) await moveSection(section.id, target.projectId)
            }}
          />
          <ConfirmDialog
            open={archiveOpen}
            title={t('sections.archiveTitle')}
            description={t('sections.archiveBody', { name: section.name, count: sectionTaskCount })}
            confirmLabel={t('sections.archiveConfirm')}
            onCancel={() => setArchiveOpen(false)}
            onConfirm={async () => {
              setArchiveOpen(false)
              await archiveSection(section.id)
            }}
          />
        </>
      ) : null}
    </section>
  )
}

/**
 * The project's archived sections at its end, with "Mostrar concluídas" on
 * (plan E25a): "+N seções arquivadas" opens them, greyed, to unarchive.
 */
function ArchivedSections({ projectId }: { projectId: string }): React.JSX.Element | null {
  const t = useT()
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const all = useAppStore((state) => state.archiveSnapshot.sections)
  const restoreArchivedSection = useAppStore((state) => state.restoreArchivedSection)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    void refreshArchive()
  }, [refreshArchive, projectId])
  const archived = all.filter((section) => section.projectId === projectId)
  if (archived.length === 0) return null
  return (
    <div className={styles.archivedSections} data-archived-sections="">
      <button
        type="button"
        className={styles.archivedSectionsToggle}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {t('sections.archivedCount', { count: archived.length })}
      </button>
      {open
        ? archived.map((section) => (
            <div key={section.id} className={styles.archivedSection}>
              <span className={styles.archivedSectionName}>{section.name}</span>
              <button
                type="button"
                className={styles.archivedSectionRestore}
                aria-label={`${t('sections.unarchive')} ${section.name}`}
                onClick={() => void restoreArchivedSection(section.id)}
              >
                {t('sections.unarchive')}
              </button>
            </div>
          ))
        : null}
    </div>
  )
}

interface CompletedSectionProps {
  tabbableId: string | null
  onFocusRow: (id: string) => void
  /** All completed tasks of the view; the list shows the first ones. */
  total?: number
  onShowMore: () => void
  selectionMode: boolean
  selectedIds: ReadonlySet<string>
  onToggleSelect: (id: string) => void
  tasks: TaskNode[]
  /** Recurring tasks completed today (read-only: they already advanced). */
  recurring: CompletionRecord[]
  now: Date
  timeFormat: '12' | '24'
  showProject: boolean
}

function CompletedSection({
  tabbableId,
  onFocusRow,
  total,
  onShowMore,
  selectionMode,
  selectedIds,
  onToggleSelect,
  tasks,
  recurring,
  now,
  timeFormat,
  showProject
}: CompletedSectionProps): React.JSX.Element {
  const completedOpen = useAppStore((state) => state.completedOpen)
  const setCompletedOpen = useAppStore((state) => state.setCompletedOpen)
  const openTask = useAppStore((state) => state.openTask)
  const t = useT()
  const shown = flattenTree(tasks).length
  const count = (total ?? shown) + recurring.length

  return (
    <section className={styles.completedSection}>
      <button
        className={styles.completedHeader}
        onClick={() => setCompletedOpen(!completedOpen)}
        aria-expanded={completedOpen}
      >
        {completedOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <CheckCircle2 size={14} />
        <span>{t('mainView.completed')}</span>
        <span className={styles.groupCount}>{count}</span>
      </button>
      {completedOpen ? (
        <div className={styles.completedBody}>
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              node={task}
              now={now}
              timeFormat={timeFormat}
              showProject={showProject}
              tabbable={task.id === tabbableId}
              onFocusRow={onFocusRow}
              selectionMode={selectionMode}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
            />
          ))}
          {total !== undefined && tasks.length < total ? (
            <button type="button" className={styles.loadMore} onClick={onShowMore}>
              {t('completed.showMore')}
              <span>{t('completed.shownOf', { shown: tasks.length, total })}</span>
            </button>
          ) : null}
          {recurring.map((record) => (
            <button
              key={record.id}
              type="button"
              className={styles.recurringDone}
              title={t('completed.recurringTitle')}
              onClick={() => openTask(record.taskId)}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span className={styles.recurringDoneText}>{record.content}</span>
              <span className={styles.recurringBadge}>{t('completed.recurringBadge')}</span>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function AddTaskFooter({
  defaults,
  addRequest
}: {
  defaults: QuickAddDefaults
  addRequest?: { position: 'top' | 'bottom'; nonce: number } | null
}): React.JSX.Element {
  const t = useT()
  const [adding, setAdding] = useState(false)
  const addRow = useAddRow(() => setAdding(false))
  useEffect(() => {
    if (addRequest) setAdding(true)
  }, [addRequest?.nonce])
  return (
    <div className={styles.footerAdd}>
      {adding ? (
        <TaskComposer
          autoFocus
          defaults={defaults}
          keepOpen
          onCancel={addRow.close}
        />
      ) : (
        <button ref={addRow.trigger} className={styles.addRow} onClick={() => setAdding(true)}>
          <Plus size={14} />
          <span>{t('mainView.addTask')}</span>
        </button>
      )}
    </div>
  )
}

function Onboarding({
  onAdd,
  onShortcuts
}: {
  onAdd: () => void
  onShortcuts: () => void
}): React.JSX.Element {
  const t = useT()
  return (
    <div className={styles.onboarding}>
      <span className={styles.onboardingIcon}>
        <CheckCircle2 size={26} strokeWidth={2} />
      </span>
      <h2 className={styles.onboardingTitle}>{t('mainView.welcome')}</h2>
      <p className={styles.onboardingText}>
        {t('onboarding.text')}
      </p>
      <div className={styles.onboardingTips}>
        <span><kbd>Q</kbd> {t('mainView.addTask')}</span>
        <span><kbd>Ctrl</kbd> <kbd>K</kbd> {t('mainView.search')}</span>
        <span><kbd>?</kbd> {t('mainView.allShortcuts')}</span>
      </div>
      <div className={styles.onboardingActions}>
        <button className={styles.onboardingPrimary} onClick={onAdd}>
          <Plus size={14} />
          {t('mainView.firstTask')}
        </button>
        <button className={styles.onboardingSecondary} onClick={onShortcuts}>
          <Keyboard size={14} />
          {t('mainView.seeShortcuts')}
        </button>
      </div>
      <p className={styles.onboardingHint}>
        {t('mainView.backupHint')}
      </p>
    </div>
  )
}

function EmptyListIllustration(): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      width="220"
      height="200"
      viewBox="0 0 220 200"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={styles.emptyIcon}
    >
      <ellipse cx="110" cy="161" rx="75" ry="7" fill="currentColor" opacity=".09" stroke="none" />
      <path d="M27 132h8m149 10h9M42 65h10m-5-5v10m124-28v14m-7-7h14" stroke="var(--accent)" />
      <path d="M55 91q2-6 9-6h92q7 0 9 6l16 34H39z" fill="var(--accent-soft)" />
      <g transform="rotate(-10 106 86)">
        <rect x="70" y="38" width="79" height="106" rx="9" fill="var(--list-surface)" />
        <circle cx="93" cy="65" r="13" fill="var(--accent-solid)" stroke="none" />
        <path d="m87 65 4 4 8-9" stroke="var(--accent-contrast)" strokeWidth="2.5" />
        <path d="M115 62h20m-20 7h12M85 91h49m-49 11h35" opacity=".65" />
      </g>
      <path
        d="M39 125q0-6 6-6h37q5 0 7 5l2 5q2 5 7 5h24q5 0 7-5l2-5q2-5 7-5h37q6 0 6 6v24q0 11-11 11H50q-11 0-11-11z"
        fill="var(--list-surface)"
      />
      <path d="M49 127h30m62 0h30M52 150h18" stroke="var(--accent)" />
      <path d="m149 30 5-10m-15 7-1-7m21 18 8-3" />
    </svg>
  )
}

function EmptyState({
  title,
  description,
  onAdd
}: {
  title: string
  description: string
  onAdd: () => void
}): React.JSX.Element {
  const t = useT()
  return (
    <div className={styles.empty}>
      <EmptyListIllustration />
      <h2 className={styles.emptyTitle}>{title}</h2>
      <p className={styles.emptyText}>{description}</p>
      <button className={styles.emptyButton} onClick={onAdd}>
        <Plus size={16} aria-hidden />
        {t('mainView.addTask')}
      </button>
    </div>
  )
}

function titleColorFor(
  view: ActiveView,
  projectColor?: string,
  labelColor?: string,
  filterColor?: string
): string {
  // As in the original's default theme: built-in views use the accent (E39e).
  if (view.type === 'inbox' || view.type === 'today' || view.type === 'upcoming') {
    return 'var(--view-icon)'
  }
  if (view.type === 'project') return colorVar(projectColor)
  if (view.type === 'label') return colorVar(labelColor)
  if (view.type === 'filter') return colorVar(filterColor)
  return 'var(--text-muted)'
}

function titleIcon(view: ActiveView, now: Date): React.ReactNode {
  if (view.type === 'inbox') return <Inbox {...inboxIcon} />
  if (view.type === 'today') return <TodayIcon now={now} />
  if (view.type === 'upcoming') return <CalendarRange {...calendarIcon} />
  if (view.type === 'project') return <Hash size={20} />
  if (view.type === 'label') return <Tag size={20} />
  return <Filter size={20} />
}
