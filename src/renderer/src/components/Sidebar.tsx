import { useMemo, useState } from 'react'
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  Archive,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  Command,
  Filter as FilterIcon,
  GripVertical,
  Hash,
  Inbox,
  Keyboard,
  LayoutTemplate,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Tag,
  TrendingUp
} from 'lucide-react'
import type { ActiveView, Label, Project, Template } from '@shared/types'
import { colorHex } from '../lib/colors'
import { runFilter } from '../lib/filter'
import { useClock } from '../lib/clock'
import { dndAccessibility } from '../lib/dndAccessibility'
import { useT } from '../lib/useT'
import { useResolvedTheme } from '../lib/hooks'
import {
  countInbox,
  countLabel,
  countProject,
  countToday,
  countUpcoming
} from '../lib/selectors'
import { quickAddDefaults } from '../lib/viewDefaults'
import { useAppStore } from '../store/appStore'
import { FilterDialog } from './FilterDialog'
import { InlineNameForm } from './InlineNameForm'
import { TemplateDialog } from './TemplateDialog'
import styles from './Sidebar.module.css'

function isView(view: ActiveView, type: ActiveView['type'], id?: string): boolean {
  if (view.type !== type) return false
  if (type === 'project' && view.type === 'project') return view.id === id
  if (type === 'label' && view.type === 'label') return view.id === id
  if (type === 'filter' && view.type === 'filter') return view.id === id
  return true
}

interface NavItemProps {
  icon: React.ReactNode
  label: string
  count?: number
  active: boolean
  onClick: () => void
}

function NavItem({ icon, label, count, active, onClick }: NavItemProps): React.JSX.Element {
  return (
    <button
      className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <span className={styles.navIcon}>{icon}</span>
      <span className={styles.navLabel}>{label}</span>
      {count && count > 0 ? <span className={styles.count}>{count}</span> : null}
    </button>
  )
}

interface SortableProjectRowProps {
  project: Project
  active: boolean
  count: number
  onSelect: () => void
}

function SortableProjectRow({
  project,
  active,
  count,
  onSelect
}: SortableProjectRowProps): React.JSX.Element {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: project.id,
    data: { label: project.name }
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
        <Hash size={14} style={{ color: colorHex(project.color) }} />
        <span className={styles.navLabel}>{project.name}</span>
        {count > 0 ? <span className={styles.count}>{count}</span> : null}
      </button>
      <button
        className={styles.projectDragHandle}
        {...attributes}
        {...listeners}
        aria-label="Reordenar projeto"
        title="Arrastar para reordenar"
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
        <Tag size={14} style={{ color: colorHex(label.color) }} />
        <span className={styles.navLabel}>{label.name}</span>
        {count > 0 ? <span className={styles.count}>{count}</span> : null}
      </button>
      <button
        className={styles.projectDragHandle}
        {...attributes}
        {...listeners}
        aria-label="Reordenar etiqueta"
        title="Arrastar para reordenar"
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
  const filters = useAppStore((state) => state.filters)
  const templates = useAppStore((state) => state.templates)
  const activeView = useAppStore((state) => state.activeView)
  const theme = useAppStore((state) => state.settings.theme)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const openSearch = useAppStore((state) => state.openSearch)
  const openCommandPalette = useAppStore((state) => state.openCommandPalette)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const openShortcutsHelp = useAppStore((state) => state.openShortcutsHelp)
  const createProject = useAppStore((state) => state.createProject)
  const createLabel = useAppStore((state) => state.createLabel)
  const reorderProjects = useAppStore((state) => state.reorderProjects)
  const reorderLabels = useAppStore((state) => state.reorderLabels)
  const updateSettings = useAppStore((state) => state.updateSettings)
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
          runFilter(filter.query, { tasks, projects, labels, now, startOfWeek }).tasks.filter(
            (task) => !task.isCompleted
          ).length
        ])
      ),
    [filters, tasks, projects, labels, now, startOfWeek]
  )
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const [projectsOpen, setProjectsOpen] = useState(true)
  const [labelsOpen, setLabelsOpen] = useState(true)
  const [addingProject, setAddingProject] = useState(false)
  const [addingLabel, setAddingLabel] = useState(false)
  const [addingFilter, setAddingFilter] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null)

  const counts = useMemo(
    () => ({
      inbox: countInbox(tasks),
      today: countToday(tasks, now),
      upcoming: countUpcoming(tasks, now)
    }),
    [tasks, now]
  )

  const resolvedTheme = useResolvedTheme(theme)
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
  const favoriteProjects = projects.filter((project) => project.isFavorite)
  const regularProjects = projects.filter((project) => !project.isFavorite)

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

  const handleProjectDragEnd = async (event: DragEndEvent): Promise<void> => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const ids = regularProjects.map((project) => project.id)
    const oldIndex = ids.indexOf(String(active.id))
    const newIndex = ids.indexOf(String(over.id))
    if (oldIndex < 0 || newIndex < 0) return

    const [moved] = ids.splice(oldIndex, 1)
    ids.splice(newIndex, 0, moved)
    await reorderProjects({
      items: ids.map((id, index) => ({ id, childOrder: index }))
    })
  }

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <div className={styles.logo} aria-hidden="true">
          <span>✓</span>
        </div>
        <div className={styles.brandName}>ReaDo</div>
        <button
          className={styles.iconButton}
          title="Buscar (Ctrl+K)"
          aria-label="Buscar"
          aria-keyshortcuts="Control+K"
          onClick={openSearch}
        >
          <Search size={15} />
        </button>
        <button
          className={styles.iconButton}
          title="Paleta de comandos (Ctrl+Shift+P)"
          aria-label="Paleta de comandos"
          aria-keyshortcuts="Control+Shift+P"
          onClick={openCommandPalette}
        >
          <Command size={15} />
        </button>
        <button
          className={styles.iconButton}
          title={nextTheme === 'dark' ? 'Usar tema escuro' : 'Usar tema claro'}
          aria-label={nextTheme === 'dark' ? 'Usar tema escuro' : 'Usar tema claro'}
          onClick={() => void updateSettings({ theme: nextTheme })}
        >
          {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button
          className={styles.iconButton}
          title="Preferências (Ctrl+,)"
          aria-label="Preferências"
          aria-keyshortcuts="Control+,"
          onClick={openPreferences}
        >
          <Settings size={15} />
        </button>
      </div>

      <button
        className={styles.addTaskButton}
        onClick={() => openQuickAdd(quickAddDefaults(activeView, { filters, labels, projects }))}
        title="Adicionar tarefa (Q)"
        aria-keyshortcuts="Q"
      >
        <Plus size={16} strokeWidth={2.4} />
        <span>Adicionar tarefa</span>
        <kbd>Q</kbd>
      </button>

      <nav className={styles.nav} aria-label="Navegação principal">
        <NavItem
          icon={<Inbox size={16} />}
          label="Caixa de entrada"
          count={counts.inbox}
          active={isView(activeView, 'inbox')}
          onClick={() => setActiveView({ type: 'inbox' })}
        />
        <NavItem
          icon={<CalendarDays size={16} />}
          label="Hoje"
          count={counts.today}
          active={isView(activeView, 'today')}
          onClick={() => setActiveView({ type: 'today' })}
        />
        <NavItem
          icon={<CalendarRange size={16} />}
          label="Em breve"
          count={counts.upcoming}
          active={isView(activeView, 'upcoming')}
          onClick={() => setActiveView({ type: 'upcoming' })}
        />
        <NavItem
          icon={<TrendingUp size={16} />}
          label="Produtividade"
          active={isView(activeView, 'productivity')}
          onClick={() => setActiveView({ type: 'productivity' })}
        />
        <NavItem
          icon={<Archive size={16} />}
          label="Arquivados"
          active={isView(activeView, 'archive')}
          onClick={() => setActiveView({ type: 'archive' })}
        />
      </nav>

      {favoriteProjects.length > 0 ? (
        <div className={styles.section}>
          <div className={styles.sectionHeaderStatic}>
            <Star size={13} fill="currentColor" />
            <span>Favoritos</span>
          </div>
          <div className={styles.sectionList}>
            {favoriteProjects.map((project) => (
              <button
                key={project.id}
                className={`${styles.projectItem} ${
                  isView(activeView, 'project', project.id) ? styles.projectItemActive : ''
                }`}
                onClick={() => setActiveView({ type: 'project', id: project.id })}
              >
                <Star size={13} fill="currentColor" style={{ color: colorHex(project.color) }} />
                <span className={styles.navLabel}>{project.name}</span>
                {countProject(tasks, project.id) > 0 ? (
                  <span className={styles.count}>{countProject(tasks, project.id)}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.section}>
        <button
          className={styles.sectionHeader}
          onClick={() => setLabelsOpen((open) => !open)}
          aria-expanded={labelsOpen}
        >
          {labelsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>Filtros e etiquetas</span>
        </button>
        {labelsOpen ? (
          <div className={styles.sectionList}>
            {filters.map((filter) => {
              const count = filterCounts.get(filter.id) ?? 0
              return (
                <button
                  key={filter.id}
                  className={`${styles.projectItem} ${
                    isView(activeView, 'filter', filter.id) ? styles.projectItemActive : ''
                  }`}
                  onClick={() => setActiveView({ type: 'filter', id: filter.id })}
                >
                  <FilterIcon size={14} style={{ color: colorHex(filter.color) }} />
                  <span className={styles.navLabel}>{filter.name}</span>
                  {count > 0 ? <span className={styles.count}>{count}</span> : null}
                </button>
              )
            })}
            <button className={styles.addRow} onClick={() => setAddingFilter(true)}>
              <Plus size={14} />
              <span>Adicionar filtro</span>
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
                    count={countLabel(tasks, label.id)}
                    onSelect={() => setActiveView({ type: 'label', id: label.id })}
                  />
                ))}
              </SortableContext>
            </DndContext>
            {addingLabel ? (
              <InlineNameForm
                placeholder="Nome da etiqueta"
                onSubmit={async (name) => {
                  const label = await createLabel(name)
                  return Boolean(label)
                }}
                onCancel={() => setAddingLabel(false)}
              />
            ) : (
              <button className={styles.addRow} onClick={() => setAddingLabel(true)}>
                <Plus size={14} />
                <span>Adicionar etiqueta</span>
              </button>
            )}
          </div>
        ) : null}
      </div>

      <div className={styles.section}>
        <button
          className={styles.sectionHeader}
          onClick={() => setProjectsOpen((open) => !open)}
          aria-expanded={projectsOpen}
        >
          {projectsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span>Projetos</span>
        </button>
        {projectsOpen ? (
          <div className={styles.sectionList}>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              accessibility={dndA11y}
              onDragEnd={(event) => void handleProjectDragEnd(event)}
            >
              <SortableContext
                items={regularProjects.map((project) => project.id)}
                strategy={verticalListSortingStrategy}
              >
                {regularProjects.map((project) => (
                  <SortableProjectRow
                    key={project.id}
                    project={project}
                    active={isView(activeView, 'project', project.id)}
                    count={countProject(tasks, project.id)}
                    onSelect={() => setActiveView({ type: 'project', id: project.id })}
                  />
                ))}
              </SortableContext>
            </DndContext>
            {addingProject ? (
              <InlineNameForm
                placeholder="Nome do projeto"
                onSubmit={async (name) => {
                  const project = await createProject({ name })
                  return Boolean(project)
                }}
                onCancel={() => setAddingProject(false)}
              />
            ) : (
              <button className={styles.addRow} onClick={() => setAddingProject(true)}>
                <Plus size={14} />
                <span>Adicionar projeto</span>
              </button>
            )}
          </div>
        ) : null}
      </div>

      {templates.length > 0 ? (
        <div className={styles.section}>
          <div className={styles.sectionHeaderStatic}>
            <LayoutTemplate size={13} />
            <span>Templates</span>
          </div>
          <div className={styles.sectionList}>
            {templates.map((template) => (
              <button
                key={template.id}
                className={styles.projectItem}
                onClick={() => setSelectedTemplate(template)}
              >
                <LayoutTemplate size={14} style={{ color: colorHex(template.color) }} />
                <span className={styles.navLabel}>{template.name}</span>
                <span className={styles.count}>{template.taskCount}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.footer}>
        <span
          className={styles.localBadge}
          title="100% offline — seus dados ficam somente neste computador"
        >
          Offline
        </span>
        <button
          className={styles.helpButton}
          onClick={openShortcutsHelp}
          aria-label="Abrir ajuda de atalhos"
          aria-keyshortcuts="?"
          title="Ajuda de atalhos (?)"
        >
          <Keyboard size={12} />
          <kbd>?</kbd>
          Atalhos
        </button>
      </div>

      <FilterDialog
        open={addingFilter}
        onCancel={() => setAddingFilter(false)}
      />
      <TemplateDialog
        open={Boolean(selectedTemplate)}
        template={selectedTemplate}
        onCancel={() => setSelectedTemplate(null)}
      />
    </aside>
  )
}
