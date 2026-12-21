import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Activity,
  Archive,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  Command,
  Filter as FilterIcon,
  GripVertical,
  Hash,
  Inbox,
  Keyboard,
  RefreshCw,
  ExternalLink,
  CircleHelp,
  LayoutGrid,
  LayoutTemplate,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Tag,
  Gift,
  Printer,
  TrendingUp,
} from 'lucide-react'
import {
  MAX_PROJECT_LEVELS,
  buildProjectRows,
  projectHeight,
  type ProjectRow
} from '@shared/project-tree'
import type { ActiveView, Filter, Label, Project, Template } from '@shared/types'
import { colorVar } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { useClock } from '../lib/clock'
import { dndAccessibility } from '../lib/dndAccessibility'
import { useT } from '../lib/useT'
import { useResolvedTheme } from '../lib/hooks'
import { computeCounts } from '../lib/selectors'
import { projectDrop, withoutDescendants } from '../lib/taskTree'
import { quickAddDefaults } from '../lib/viewDefaults'
import { useFocusTrap } from '../lib/useFocusTrap'
import { useAppStore } from '../store/appStore'
import { useSavedItemEditor } from './SavedItemEditor'
import { InlineNameForm } from './InlineNameForm'
import { TemplateLibrary } from './TemplateLibrary'
import { FocusShortcut } from './FocusControls'
import { TemplateDialog } from './TemplateDialog'
import { Menu } from './Menu'
import { hint } from './CommandHint'
import { TodayIcon } from './TodayIcon'
import { calendarIcon, inboxIcon } from './iconGeometry'
import { formatDateKey } from '@shared/date'
import styles from './Sidebar.module.css'

function isView(view: ActiveView, type: ActiveView['type'], id?: string): boolean {
  if (view.type !== type) return false
  if (type === 'project' && view.type === 'project') return view.id === id
  if (type === 'label' && view.type === 'label') return view.id === id
  if (type === 'filter' && view.type === 'filter') return view.id === id
  return true
}

interface NavItemProps {
  command: 'search' | 'goInbox' | 'goToday' | 'goUpcoming' | 'goFiltersLabels' | 'goActivity'
  icon: React.ReactNode
  label: string
  count?: number
  active: boolean
  onClick: () => void
  /** Takes a dropped task (plan E41f): 'inbox' or 'today'. */
  dropTarget?: string
}

function NavItem({ icon, label, count, active, onClick, dropTarget, command }: NavItemProps): React.JSX.Element {
  const t = useT()
  return (
    <button
      className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
      onClick={onClick}
      {...hint(t(`commands.${command}`), command, 'right')}
      data-drop-target={dropTarget}
      aria-current={active ? 'page' : undefined}
    >
      <span className={styles.navIcon}>{icon}</span>
      <span className={styles.navLabel}>{label}</span>
      {count && count > 0 ? <span className={styles.count}>{count}</span> : null}
    </button>
  )
}

/** Pixels of horizontal drag per tree level (matches the CSS indent). */
const PROJECT_INDENT = 16
const COLLAPSED_PROJECTS_KEY = 'reado.collapsedProjects'

function readCollapsedProjects(): string[] {
  try {
    const value = JSON.parse(
      globalThis.localStorage?.getItem(COLLAPSED_PROJECTS_KEY) ?? '[]'
    ) as unknown
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
  } catch {
    return []
  }
}

/**
 * Projects whose subprojects are hidden in the sidebar, kept between
 * sessions and pruned to the projects that still exist (plan E16a).
 */
function useCollapsedProjects(projects: Project[]): [ReadonlySet<string>, (id: string) => void] {
  const [ids, setIds] = useState<string[]>(readCollapsedProjects)
  const existing = useMemo(() => new Set(projects.map((project) => project.id)), [projects])
  const collapsed = useMemo(() => new Set(ids.filter((id) => existing.has(id))), [ids, existing])
  const toggle = useCallback(
    (id: string) => {
      setIds((current) => {
        const kept = current.filter((item) => existing.has(item) && item !== id)
        const next = current.includes(id) ? kept : [...kept, id]
        try {
          globalThis.localStorage?.setItem(COLLAPSED_PROJECTS_KEY, JSON.stringify(next))
        } catch {
          // Not critical: the tree just opens expanded next time.
        }
        return next
      })
    },
    [existing]
  )
  return [collapsed, toggle]
}

interface SortableProjectRowProps {
  row: ProjectRow<Project>
  /** Depth shown while the row is dragged (the projected level). */
  depth: number
  active: boolean
  count: number
  onSelect: () => void
  onToggle: () => void
}

function SortableProjectRow({
  row,
  depth,
  active,
  count,
  onSelect,
  onToggle
}: SortableProjectRowProps): React.JSX.Element {
  const t = useT()
  const project = row.node
  const openProjectMenu = (x: number, y: number): void => {
    const state = useAppStore.getState()
    // A draft may delay or cancel the switch. Never target the old project.
    state.setActiveView({ type: 'project', id: project.id }, () => {
      state.setProjectMenuPoint({ x, y })
      state.requestList('projectActions')
    })
  }
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: project.id,
    data: { label: project.name }
  })

  return (
    <div
      ref={setNodeRef}
      className={`${styles.projectRow} ${styles.treeRow}`}
      data-depth={depth}
      style={
        {
          '--depth': depth,
          transform: CSS.Transform.toString(transform),
          transition,
          opacity: isDragging ? 0.45 : 1
        } as React.CSSProperties
      }
    >
      {row.hasChildren ? (
        <button
          type="button"
          className={styles.treeToggle}
          onClick={onToggle}
          aria-expanded={!row.collapsed}
          aria-label={
            row.collapsed
              ? t('sidebar.showSubprojects', { name: project.name })
              : t('sidebar.hideSubprojects', { name: project.name })
          }
        >
          {row.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </button>
      ) : null}
      <button
        className={`${styles.projectItem} ${active ? styles.projectItemActive : ''}`}
        onClick={onSelect}
        onContextMenu={(event) => {
          // As the original (plan E83): a right click opens the project's menu where it was clicked.
          event.preventDefault()
          openProjectMenu(event.clientX, event.clientY)
        }}
        aria-current={active ? 'page' : undefined}
        data-drop-target={`project:${project.id}`}
      >
        <Hash size={14} style={{ color: colorVar(project.color) }} />
        <span className={styles.navLabel}>{project.name}</span>
        {count > 0 ? <span className={styles.count}>{count}</span> : null}
      </button>
      <button
        type="button"
        className={styles.projectMore}
        aria-label={t('sidebar.projectActions', { name: project.name })}
        aria-haspopup="menu"
        onClick={(event) => {
          // As the original: the project's menu, next to its row (plan E25c gap).
          const rect = event.currentTarget.getBoundingClientRect()
          openProjectMenu(rect.left, rect.bottom)
        }}
      >
        <MoreHorizontal size={14} />
      </button>
      <button
        className={styles.projectDragHandle}
        {...attributes}
        {...listeners}
        aria-label={t('sidebar.reorderProject')}
        title={t('sidebar.dragProjectHint')}
      >
        <GripVertical size={13} />
      </button>
    </div>
  )
}

interface SortableFilterRowProps {
  filter: Filter
  active: boolean
  count: number
  onSelect: () => void
}

/** A saved filter in the sidebar, reordered by dragging (plan E18b). */
function SortableFilterRow({
  filter,
  active,
  count,
  onSelect
}: SortableFilterRowProps): React.JSX.Element {
  const t = useT()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: filter.id,
    data: { label: filter.name }
  })

  return (
    <div
      ref={setNodeRef}
      className={styles.projectRow}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1
      }}
    >
      <button
        className={`${styles.projectItem} ${active ? styles.projectItemActive : ''}`}
        onClick={onSelect}
        aria-current={active ? 'page' : undefined}
      >
        <FilterIcon size={14} style={{ color: colorVar(filter.color) }} />
        <span className={styles.navLabel}>{filter.name}</span>
        {count > 0 ? <span className={styles.count}>{count}</span> : null}
      </button>
      <button
        className={styles.projectDragHandle}
        {...attributes}
        {...listeners}
        aria-label={t('sidebar.reorderFilter')}
        title={t('sidebar.dragToReorder')}
      >
        <GripVertical size={13} />
      </button>
    </div>
  )
}

interface SortableLabelRowProps {
  label: Label
  active: boolean
  count: number
  onSelect: () => void
}

function SortableLabelRow({
  label,
  active,
  count,
  onSelect
}: SortableLabelRowProps): React.JSX.Element {
  const t = useT()
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: label.id,
    data: { label: `@${label.name}` }
  })

  return (
    <div
      ref={setNodeRef}
      className={styles.projectRow}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1
      }}
    >
      <button
        className={`${styles.projectItem} ${active ? styles.projectItemActive : ''}`}
        onClick={onSelect}
      >
        <Tag size={14} style={{ color: colorVar(label.color) }} />
        <span className={styles.navLabel}>{label.name}</span>
        {count > 0 ? <span className={styles.count}>{count}</span> : null}
      </button>
      <button
        className={styles.projectDragHandle}
        {...attributes}
        {...listeners}
        aria-label={t('sidebar.reorderLabel')}
        title={t('sidebar.dragToReorder')}
      >
        <GripVertical size={13} />
      </button>
    </div>
  )
}

export function Sidebar(): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const sections = useAppStore((state) => state.sections)
  const filters = useAppStore((state) => state.filters)
  const templates = useAppStore((state) => state.templates)
  const activeView = useAppStore((state) => state.activeView)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const openSearch = useAppStore((state) => state.openSearch)
  const openShortcutsHelp = useAppStore((state) => state.openShortcutsHelp)
  const createProject = useAppStore((state) => state.createProject)
  const createLabel = useAppStore((state) => state.createLabel)
  const reorderProjects = useAppStore((state) => state.reorderProjects)
  const reorderLabels = useAppStore((state) => state.reorderLabels)
  const reorderFilters = useAppStore((state) => state.reorderFilters)
  const now = useClock()
  const startOfWeek = useAppStore((state) => state.settings.startOfWeek)
  const t = useT()
  const dndA11y = useMemo(() => dndAccessibility(t), [t])
  // Open tasks per saved filter, recomputed only when the data, the minute
  // or the filters change (each query is compiled once, plan E6g).
  const filterCounts = useMemo(
    () =>
      new Map(
        filters.map((filter) => [
          filter.id,
          runFilter(filter.query, { tasks, projects, labels, sections, now, startOfWeek }).tasks.filter(
            (task) => !task.isCompleted
          ).length
        ])
      ),
    [filters, tasks, projects, labels, sections, now, startOfWeek]
  )
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const [projectsOpen, setProjectsOpen] = useState(true)
  const [labelsOpen, setLabelsOpen] = useState(true)
  const [addingProject, setAddingProject] = useState(false)
  const sidebarOpen = useAppStore((state) => state.sidebarOpen)
  const compact = useAppStore((state) => state.sidebarCompact)
  const dropOpen = useAppStore((state) => state.sidebarDropOpen)
  const container = useRef<HTMLElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useFocusTrap(compact && sidebarOpen, container, closeButton)
  // The sidebar preferences (plan E50d): fixed views hidden, counts off.
  const sidebarHidden = useAppStore((state) => state.settings.sidebarHidden)
  const sidebarCounts = useAppStore((state) => state.settings.sidebarCounts)
  const showFiltersLabels = useAppStore((state) => state.settings.sidebarFiltersLabels)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const helpRef = useRef<HTMLButtonElement>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const toggleSidebar = useAppStore((state) => state.toggleSidebar)
  // Alt+P (plan E41d): the projects open with the name field.
  const listRequest = useAppStore((state) => state.listRequest)
  useEffect(() => {
    if (listRequest?.action === 'openResources') {
      setHelpOpen(true)
      useAppStore.setState({ listRequest: null })
    }
    if (listRequest?.action !== 'addProject') return
    setProjectsOpen(true)
    setAddingProject(true)
  }, [listRequest])
  const [addingLabel, setAddingLabel] = useState(false)
  const editSavedItem = useSavedItemEditor()
  const [library, setLibrary] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)
  const [collapsedProjects, toggleProjectCollapsed] = useCollapsedProjects(projects)
  const [projectDrag, setProjectDrag] = useState<{
    activeId: string
    overId: string
    offsetX: number
  } | null>(null)

  const counts = useMemo(() => computeCounts(tasks, now), [tasks, now])

  // Favorites mix projects, filters and labels, each type in its own order
  // (plan E18a).
  const favorites = useMemo(
    () => [
      ...buildProjectRows(projects)
        .filter((row) => row.node.isFavorite)
        .map((row) => ({
          key: `project:${row.node.id}`,
          view: { type: 'project', id: row.node.id } as ActiveView,
          name: row.node.name,
          icon: <Hash size={14} style={{ color: colorVar(row.node.color) }} />,
          count: counts.byProject.get(row.node.id) ?? 0
        })),
      ...filters
        .filter((filter) => filter.isFavorite)
        .map((filter) => ({
          key: `filter:${filter.id}`,
          view: { type: 'filter', id: filter.id } as ActiveView,
          name: filter.name,
          icon: <FilterIcon size={14} style={{ color: colorVar(filter.color) }} />,
          count: filterCounts.get(filter.id) ?? 0
        })),
      ...labels
        .filter((label) => label.isFavorite)
        .map((label) => ({
          key: `label:${label.id}`,
          view: { type: 'label', id: label.id } as ActiveView,
          name: label.name,
          icon: <Tag size={14} style={{ color: colorVar(label.color) }} />,
          count: counts.byLabel.get(label.id) ?? 0
        }))
    ],
    [projects, filters, labels, counts, filterCounts]
  )
  // Favorites stay in the tree too, and reordering uses the whole tree, so
  // orders never collide (plan E16d).
  const projectRows = useMemo(
    () => buildProjectRows(projects, collapsedProjects),
    [projects, collapsedProjects]
  )
  const visibleProjectRows = useMemo(
    () => (projectDrag ? withoutDescendants(projectRows, projectDrag.activeId) : projectRows),
    [projectRows, projectDrag]
  )
  const projectDropFor = useCallback(
    (activeId: string, overId: string, offsetX: number) =>
      projectDrop(
        withoutDescendants(projectRows, activeId),
        activeId,
        overId,
        offsetX,
        PROJECT_INDENT,
        MAX_PROJECT_LEVELS - projectHeight(projects, activeId)
      ),
    [projectRows, projects]
  )
  const draggedDepth = projectDrag
    ? (projectDropFor(projectDrag.activeId, projectDrag.overId, projectDrag.offsetX)?.depth ?? null)
    : null

  const handleLabelDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const ids = labels.map((label) => label.id)
    const oldIndex = ids.indexOf(String(active.id))
    const newIndex = ids.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return

    const [moved] = ids.splice(oldIndex, 1)
    ids.splice(newIndex, 0, moved)
    await reorderLabels({
      items: ids.map((id, index) => ({ id, labelOrder: index }))
    })
  }

  const handleFilterDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const ids = filters.map((filter) => filter.id)
    const oldIndex = ids.indexOf(String(active.id))
    const newIndex = ids.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return

    const [moved] = ids.splice(oldIndex, 1)
    ids.splice(newIndex, 0, moved)
    await reorderFilters({
      items: ids.map((id, index) => ({ id, filterOrder: index }))
    })
  }

  const handleProjectDragStart = (event: DragStartEvent): void => {
    const id = String(event.active.id)
    setProjectDrag({ activeId: id, overId: id, offsetX: 0 })
  }

  const handleProjectDragMove = (event: DragMoveEvent): void => {
    const activeId = String(event.active.id)
    const overId = event.over ? String(event.over.id) : activeId
    setProjectDrag((current) =>
      current &&
      current.overId === overId &&
      Math.round(current.offsetX / PROJECT_INDENT) === Math.round(event.delta.x / PROJECT_INDENT)
        ? current
        : { activeId, overId, offsetX: event.delta.x }
    )
  }

  /**
   * A drop takes the place of the row under it, and the horizontal offset
   * picks the level (the subtask pattern of E14): the new siblings are
   * renumbered and the parent goes along only when it changed (E16b).
   */
  const handleProjectDragEnd = async (event: DragEndEvent): Promise<void> => {
    setProjectDrag(null)
    const { active, over, delta } = event
    if (!over) return
    const activeId = String(active.id)
    const projection = projectDropFor(activeId, String(over.id), delta.x)
    if (!projection) return

    const parentId = projection.parentId
    const tree = buildProjectRows(projects)
    const current = tree.find((row) => row.node.id === activeId)
    const before = tree.filter((row) => row.parentId === parentId).map((row) => row.node.id)
    const siblings = before.filter((id) => id !== activeId)
    let index = 0
    if (projection.previousSiblingId && siblings.includes(projection.previousSiblingId)) {
      index = siblings.indexOf(projection.previousSiblingId) + 1
    } else if (projection.nextSiblingId && siblings.includes(projection.nextSiblingId)) {
      index = siblings.indexOf(projection.nextSiblingId)
    } else if (parentId && collapsedProjects.has(parentId)) {
      index = siblings.length
    }
    siblings.splice(index, 0, activeId)

    const parentChanged = (current?.parentId ?? null) !== parentId
    if (!parentChanged && before.join('|') === siblings.join('|')) return
    await reorderProjects({
      items: siblings.map((id, order) => ({
        id,
        childOrder: order,
        ...(id === activeId && parentChanged ? { parentId } : {})
      }))
    })
  }

  return (
    <aside
      ref={container}
      className={styles.sidebar}
      data-region="sidebar"
      data-compact={compact || dropOpen || undefined}
      hidden={!sidebarOpen && !dropOpen}
      inert={!sidebarOpen && !dropOpen}
      data-dropping={dropOpen || undefined}
    >
      {/* As the original's profile button (plan E66): the name the user chose
          and a menu; only "recolher" stays beside it. */}
      <div className={styles.brand}>
        <SidebarProfileMenu />
        <button
          ref={closeButton}
          className={styles.iconButton}
          {...hint(t('commands.toggleSidebar'), 'toggleSidebar', 'bottom')}
          aria-label={t('sidebar.close')}
          aria-keyshortcuts="M"
          onClick={toggleSidebar}
        >
          <PanelLeft size={24} preserveAspectRatio="none" />
        </button>
      </div>

      <button
        className={styles.addTaskButton}
        onClick={() => openQuickAdd(quickAddDefaults(activeView, { filters, labels, projects, sections }))}
        {...hint(t('sidebar.addTask'), 'quickAdd', 'right')}
        aria-keyshortcuts="Q"
      >
        <Plus size={16} strokeWidth={2.4} />
        <span>{t('sidebar.addTask')}</span>
        <kbd>Q</kbd>
      </button>

      <div className={styles.scroll}>
        <FocusShortcut fallback={closeButton} />
        <nav className={styles.nav} aria-label={t('sidebar.mainNav')}>
          {/* As the original: Buscar opens the search (plan E52). */}
          <NavItem command="search" icon={<Search size={24} viewBox="-2 -2 28 28" strokeWidth={1.6} />} label={t('sidebar.search')} active={false} onClick={() => openSearch()} />
          {!sidebarHidden.includes('inbox') ? (
            <NavItem
              icon={<Inbox {...inboxIcon} />}
              command="goInbox"
              label={t('sidebar.inbox')}
              dropTarget="inbox"
              count={sidebarCounts ? counts.inbox : undefined}
              active={isView(activeView, 'inbox')}
              onClick={() => setActiveView({ type: 'inbox' })}
            />
          ) : null}
          {!sidebarHidden.includes('today') ? (
            <NavItem
              icon={<TodayIcon now={now} />}
              command="goToday"
              label={t('sidebar.today')}
              dropTarget="today"
              count={sidebarCounts ? counts.today : undefined}
              active={isView(activeView, 'today')}
              onClick={() => setActiveView({ type: 'today' })}
            />
          ) : null}
          {!sidebarHidden.includes('upcoming') ? (
            <NavItem
              icon={<CalendarRange {...calendarIcon} />}
              command="goUpcoming"
              label={t('sidebar.upcoming')}
              count={sidebarCounts ? counts.upcoming : undefined}
              active={isView(activeView, 'upcoming')}
              onClick={() => setActiveView({ type: 'upcoming' })}
            />
          ) : null}
          {!sidebarHidden.includes('filtersLabels') ? (
            <NavItem
              icon={<LayoutGrid size={24} viewBox="-3.5 -3.5 31 31" strokeWidth={1.5} />}
              command="goFiltersLabels"
              label={t('sidebar.filtersLabels')}
              active={isView(activeView, 'filtersLabels')}
              onClick={() => setActiveView({ type: 'filtersLabels' })}
            />
          ) : null}
          {!sidebarHidden.includes('reports') ? (
            <NavItem
              icon={<Activity size={24} viewBox="-4 -4 32 32" strokeWidth={1.65} />}
              command="goActivity"
              label={t('sidebar.reports')}
              active={activeView.type === 'activity' && !activeView.projectId}
              onClick={() => setActiveView({ type: 'activity' })}
            />
          ) : null}
        </nav>

        {favorites.length > 0 ? (
          <div className={styles.section}>
            <div className={styles.sectionHeaderStatic}>
              <Star size={13} fill="currentColor" />
              <span>{t('sidebar.favorites')}</span>
            </div>
            <div className={styles.sectionList}>
              {favorites.map((item) => (
                <button
                  key={item.key}
                  className={`${styles.projectItem} ${
                    item.view.type === activeView.type &&
                    'id' in item.view &&
                    'id' in activeView &&
                    item.view.id === activeView.id
                      ? styles.projectItemActive
                      : ''
                  }`}
                  onClick={() => setActiveView(item.view)}
                >
                  {item.icon}
                  <span className={styles.navLabel}>{item.name}</span>
                  {item.count > 0 ? <span className={styles.count}>{item.count}</span> : null}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Off by default, as the original (plan E79): filters and labels live in their view and in Favoritos. */}
        {showFiltersLabels ? (
          <div className={styles.section}>
            <button
              className={styles.sectionHeader}
              onClick={() => setLabelsOpen((open) => !open)}
              aria-expanded={labelsOpen}
            >
              {labelsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <span>{t('sidebar.filtersAndLabels')}</span>
            </button>
            {labelsOpen ? (
              <div className={styles.sectionList}>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  accessibility={dndA11y}
                  onDragEnd={(event) => void handleFilterDragEnd(event)}
                >
                  <SortableContext
                    items={filters.map((filter) => filter.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {filters.map((filter) => (
                      <SortableFilterRow
                        key={filter.id}
                        filter={filter}
                        active={isView(activeView, 'filter', filter.id)}
                        count={filterCounts.get(filter.id) ?? 0}
                        onSelect={() => setActiveView({ type: 'filter', id: filter.id })}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
                <button className={styles.addRow} onClick={() => editSavedItem('new-filter')}>
                  <Plus size={14} />
                  <span>{t('sidebar.addFilter')}</span>
                </button>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  accessibility={dndA11y}
                  onDragEnd={(event) => void handleLabelDragEnd(event)}
                >
                  <SortableContext
                    items={labels.map((label) => label.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    {labels.map((label) => (
                      <SortableLabelRow
                        key={label.id}
                        label={label}
                        active={isView(activeView, 'label', label.id)}
                        count={counts.byLabel.get(label.id) ?? 0}
                        onSelect={() => setActiveView({ type: 'label', id: label.id })}
                      />
                    ))}
                  </SortableContext>
                </DndContext>
                {addingLabel ? (
                  <InlineNameForm
                    placeholder={t('sidebar.labelName')}
                    onSubmit={async (name) => {
                      const label = await createLabel(name)
                      return Boolean(label)
                    }}
                    onCancel={() => setAddingLabel(false)}
                  />
                ) : (
                  <button className={styles.addRow} onClick={() => setAddingLabel(true)}>
                    <Plus size={14} />
                    <span>{t('sidebar.addLabel')}</span>
                  </button>
                )}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className={styles.section}>
          <button
            className={styles.sectionHeader}
            onClick={() => setProjectsOpen((open) => !open)}
            aria-expanded={projectsOpen}
          >
            {projectsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            <span>{t('sidebar.projects')}</span>
          </button>
          {/* Archived projects, out of the fixed views since plan E52. */}
          <button
            type="button"
            className={styles.sectionAction}
            onClick={() => setActiveView({ type: 'archive' })}
            aria-label={t('sidebar.archivedProjects')}
            title={t('sidebar.archivedProjects')}
          >
            <Archive size={14} aria-hidden />
          </button>
          {projectsOpen ? (
            <div className={styles.sectionList}>
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                accessibility={dndA11y}
                onDragStart={handleProjectDragStart}
                onDragMove={handleProjectDragMove}
                onDragCancel={() => setProjectDrag(null)}
                onDragEnd={(event) => void handleProjectDragEnd(event)}
              >
                <SortableContext
                  items={visibleProjectRows.map((row) => row.node.id)}
                  strategy={verticalListSortingStrategy}
                >
                  {visibleProjectRows.map((row) => (
                    <SortableProjectRow
                      key={row.node.id}
                      row={row}
                      depth={
                        projectDrag?.activeId === row.node.id && draggedDepth !== null
                          ? draggedDepth
                          : row.depth
                      }
                      active={isView(activeView, 'project', row.node.id)}
                      count={counts.byProject.get(row.node.id) ?? 0}
                      onSelect={() => setActiveView({ type: 'project', id: row.node.id })}
                      onToggle={() => toggleProjectCollapsed(row.node.id)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
              {addingProject ? (
                <InlineNameForm
                  placeholder={t('sidebar.projectName')}
                  onSubmit={async (name) => {
                    const project = await createProject({ name })
                    return Boolean(project)
                  }}
                  onCancel={() => setAddingProject(false)}
                />
              ) : (
                <button className={styles.addRow} onClick={() => setAddingProject(true)}>
                  <Plus size={14} />
                  <span>{t('sidebar.addProject')}</span>
                </button>
              )}
            </div>
          ) : null}
        </div>

        <div className={styles.section}>
          <button type="button" className={styles.sectionHeaderStatic} aria-haspopup="dialog" onClick={() => setLibrary(true)}>
            <LayoutTemplate size={16} aria-hidden />
            <span>{t('sidebar.templates')}</span>
          </button>
          {templates.length > 0 && (
            <div className={styles.sectionList}>
              {templates.map((template) => (
                <button
                  key={template.id}
                  className={styles.projectItem}
                  onClick={() => setSelectedTemplate(template)}
                >
                  <LayoutTemplate size={14} style={{ color: colorVar(template.color) }} />
                  <span className={styles.navLabel}>{template.name}</span>
                  <span className={styles.count}>{template.taskCount}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className={styles.footer}>
        <span className={styles.localBadge} title={t('sidebar.localBadgeTitle')}>
          {t('sidebar.localBadge')}
        </span>
        {/* As the original's footer (plan E79); its online links stay out (offline app). */}
        <button
          ref={helpRef}
          className={styles.helpButton}
          onClick={() => setHelpOpen((open) => !open)}
          aria-haspopup="menu"
          aria-expanded={helpOpen}
        >
          <CircleHelp size={14} aria-hidden />
          {t('sidebar.helpResources')}
        </button>
        <Menu
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
          anchorRef={helpRef}
          label={t('sidebar.helpResources')}
          items={[
            {
              id: 'shortcuts',
              label: t('sidebar.keyboardShortcuts'),
              hint: '?',
              icon: <Keyboard size={14} />,
              onSelect: openShortcutsHelp
            },
            {
              id: 'releases',
              label: t('sidebar.releaseNotes'),
              icon: <ExternalLink size={14} />,
              onSelect: () => void window.rea.updates.openRelease()
            },
            {
              id: 'updates',
              label: t('sidebar.checkUpdates'),
              icon: <RefreshCw size={14} />,
              onSelect: () => openPreferences('updates')
            }
          ]}
        />
      </div>

      {library && <TemplateLibrary onClose={() => setLibrary(false)} onUse={setSelectedTemplate} />}
      <TemplateDialog
        key={selectedTemplate?.id}
        onCreated={() => { setSelectedTemplate(null); setLibrary(false) }}
        open={Boolean(selectedTemplate)}
        template={selectedTemplate}
        onCancel={() => setSelectedTemplate(null)}
      />
    </aside>
  )
}

/** The top button and its menu, as the original's profile menu (plan E66). */
function SidebarProfileMenu(): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const request = useAppStore((state) => state.listRequest)
  useEffect(() => {
    if (request?.action === 'openProfile') {
      setOpen(true)
      useAppStore.setState({ listRequest: null })
    }
  }, [request])
  const [version, setVersion] = useState<string | null>(null)
  const ref = useRef<HTMLButtonElement>(null)
  const name = useAppStore((state) => state.settings.sidebarName) || 'ReaDo'
  const dailyGoal = useAppStore((state) => state.settings.dailyGoal)
  const productivity = useAppStore((state) => state.productivity)
  const loadProductivity = useAppStore((state) => state.loadProductivity)
  const theme = useAppStore((state) => state.settings.theme)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const openCommandPalette = useAppStore((state) => state.openCommandPalette)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const resolvedDark = useResolvedTheme(theme) === 'dark'
  const today = formatDateKey(new Date())
  const done = productivity?.dayCounts.find((item) => item.day === today)?.count ?? 0

  useEffect(() => {
    if (!open) return
    void loadProductivity()
    void window.rea.updates.status().then((result) => {
      if (result.ok) setVersion(result.data.currentVersion)
    })
  }, [open, loadProductivity])

  return (
    <>
      <button
        ref={ref}
        type="button"
        className={styles.profileButton}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.logo} aria-hidden="true">
          <span>✓</span>
        </span>
        <span className={styles.brandName}>{name}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      <Menu
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={ref}
        className={styles.profileMenu}
        placement="bottom-start"
        label={name}
        items={[
          {
            id: 'progress',
            label: t('profileMenu.progress', { name, done, goal: dailyGoal }),
            hint: `O ${t('commands.then')} P`,
            icon: <TrendingUp size={14} />,
            onSelect: () => setActiveView({ type: 'productivity' })
          },
          { id: 'separator-1', separator: true },
          {
            id: 'settings',
            label: t('profileMenu.settings'),
            icon: <Settings size={14} />,
            hint: `O ${t('commands.then')} S`,
            onSelect: () => openPreferences()
          },
          {
            id: 'theme',
            label: resolvedDark ? t('sidebar.lightTheme') : t('sidebar.darkTheme'),
            icon: resolvedDark ? <Sun size={14} /> : <Moon size={14} />,
            onSelect: () => void updateSettings({ theme: resolvedDark ? 'light' : 'dark' })
          },
          {
            id: 'palette',
            label: t('sidebar.palette'),
            icon: <Command size={14} />,
            hint: 'Ctrl+Shift+P',
            onSelect: openCommandPalette
          },
          { id: 'separator-2', separator: true },
          {
            id: 'reports',
            label: t('sidebar.reports'),
            icon: <Activity size={14} />,
            hint: `G ${t('commands.then')} A`,
            onSelect: () => setActiveView({ type: 'activity' })
          },
          {
            id: 'print',
            label: t('profileMenu.print'),
            icon: <Printer size={14} />,
            hint: 'Ctrl+P',
            onSelect: () => window.print()
          },
          {
            id: 'whatsNew',
            label: t('profileMenu.whatsNew'),
            icon: <Gift size={14} />,
            onSelect: () => void window.rea.updates.openRelease()
          },
          { id: 'separator-3', separator: true },
          { id: 'version', label: t('profileMenu.version', { version: version ?? '…' }), disabled: true }
        ]}
      />
    </>
  )
}
