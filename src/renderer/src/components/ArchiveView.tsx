import { ViewHistoryArrows } from './ViewHistoryArrows'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { normalizeText } from '@shared/text'
import { Archive, RotateCcw, Search, Trash2 } from 'lucide-react'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Menu } from './Menu'
import { isMenuKey } from './TaskMenuArea'
import styles from './ArchiveView.module.css'
import { intlLocale } from '../lib/locale'

export function ArchiveView(): React.JSX.Element {
  const snapshot = useAppStore(state => state.archiveSnapshot)
  const tasks = useAppStore(state => state.tasks)
  const error = useAppStore(state => state.archiveError)
  const loaded = useAppStore(state => state.archiveLoaded)
  const [query, setQuery] = useState('')
  const search = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<string | null>(null)
  const busy = useRef(false)
  const projects = useAppStore((state) => state.projects)
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const restoreArchivedTasks = useAppStore((state) => state.restoreArchivedTasks)
  const deleteTask = useAppStore((state) => state.deleteTask)
  const run = async (id: string, operation: () => Promise<boolean>) => {
    if (busy.current) return
    busy.current = true
    setPending(id)
    try {
      const done = await operation()
      if (!done) await refreshArchive()
      if (done && document.activeElement === document.body) search.current?.focus({ preventScroll: true })
    } finally {
      busy.current = false
      setPending(null)
    }
  }
  const restoreArchivedProject = useAppStore((state) => state.restoreArchivedProject)
  const restoreArchivedSection = useAppStore((state) => state.restoreArchivedSection)
  const t = useT()

  useEffect(() => {
    void refreshArchive()
  }, [refreshArchive, tasks])

  const projectById = new Map(projects.map((project) => [project.id, project]))
  for (const project of snapshot.projects) {
    projectById.set(project.id, project)
  }

  const needle = normalizeText(query)
  const matches = (name: string, projectId?: string | null) =>
    !needle || normalizeText(name + ' ' + (projectId ? projectById.get(projectId)?.name ?? '' : '')).includes(needle)
  const archiveSnapshot = {
    projects: snapshot.projects.filter(item => matches(item.name)),
    sections: snapshot.sections.filter(item => matches(item.name, item.projectId)),
    tasks: snapshot.tasks.filter(item => matches(item.content, item.projectId))
  }
  const empty = Object.values(archiveSnapshot).every(items => items.length === 0)

  return (
    <div className={styles.view}>
      <header className={styles.header}><ViewHistoryArrows /></header>
      <div className={styles.scroll}>
        <div className={styles.content}>
          <h1 className={styles.title}>{t('sidebar.archive')}</h1>
          <span className={styles.subtitle}>{t('archiveView.subtitle')}</span>
          <div className={styles.filter}>
            <div className={styles.search}>
              <Search size={24} aria-hidden />
              <input ref={search} type="search" aria-label={t('archiveView.search')} placeholder={t('archiveView.search')}
                value={query} onChange={event => setQuery(event.target.value)} />
            </div>
          </div>
          {error ? (
            <div role="status" className={styles.empty}>
              <p>{error}</p><button type="button" className={styles.restoreButton}
                onClick={() => void refreshArchive()}>{t('app.retry')}</button>
            </div>
          ) : !loaded ? <p role="status">{t('completedView.waiting')}</p> : empty ? (
            <div className={styles.empty} role="status">
              <Archive size={34} strokeWidth={1.6} aria-hidden />
              <h2>{needle ? t('completedView.noMatch') : t('archiveView.empty')}</h2>
              {!needle && <p>{t('archiveView.emptyDescription')}</p>}
            </div>
          ) : <>
          {archiveSnapshot.projects.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('archiveView.projects')}</h2>
              {archiveSnapshot.projects.map((project) => (
                <div key={JSON.stringify([project.id, project.archivedAt])} className={styles.projectRow}>
                  <span
                    className={styles.projectDot}
                    style={{ background: colorVar(project.color) }}
                  />
                  <span className={styles.projectName}>{project.name}</span>
                  <span className={styles.date}>{formatDate(project.archivedAt)}</span>
                  <button
                    className={styles.restoreButton}
                    disabled={pending !== null}
                    onClick={() => void run(project.id, () => restoreArchivedProject(project.id, project.archivedAt))}
                  >
                    <RotateCcw size={13} />
                    {t('archiveView.restore')}
                  </button>
                </div>
              ))}
            </section>
          ) : null}

          {archiveSnapshot.sections.length > 0 ? (
            // Sections archived with their tasks (plan E25a).
            <section className={styles.section} aria-label={t('archive.sections')}>
              <h2 className={styles.sectionTitle}>{t('archive.sections')}</h2>
              {archiveSnapshot.sections.map((section) => {
                const project = projectById.get(section.projectId)
                return (
                  <div key={JSON.stringify([section.id, section.archivedAt])} className={styles.projectRow} data-archived-section={section.id}>
                    <span className={styles.projectDot} style={{ background: colorVar(project?.color ?? 'charcoal') }} />
                    <span className={styles.projectName}>
                      {section.name}
                      <span className={styles.date}>
                        {' · '}
                        {project?.name ?? ''} · {t('archive.sectionTasks', { count: section.taskCount })}
                      </span>
                    </span>
                    <span className={styles.date}>{formatDate(section.archivedAt)}</span>
                    <button
                      className={styles.restoreButton}
                      aria-label={`${t('sections.unarchive')} ${section.name}`}
                      disabled={pending !== null}
                      onClick={() => void run(section.id, () => restoreArchivedSection(section.id, section.archivedAt))}
                    >
                      <RotateCcw size={13} />
                      {t('sections.unarchive')}
                    </button>
                  </div>
                )
              })}
            </section>
          ) : null}

          {archiveSnapshot.tasks.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('archiveView.tasks')}</h2>
              {archiveSnapshot.tasks.map((task) => {
                const project = task.projectId
                  ? projectById.get(task.projectId)
                  : undefined
                return (
                  <ArchivedTaskRow
                    key={JSON.stringify([task.id, task.archivedAt])}
                    content={task.content}
                    disabled={pending !== null}
                    onRestore={() => void run(task.id, () => restoreArchivedTasks([task.id], task.archivedAt))}
                    onDelete={() => void run(task.id, async () => {
                      const ok = await deleteTask(task.id, task.archivedAt)
                      if (ok) await refreshArchive()
                      return ok
                    })}
                  >
                    <span className={styles.taskContent}>{task.content}</span>
                    <span className={styles.taskProject}>
                      {project ? project.name : t('sidebar.inbox')}
                    </span>
                    <span className={styles.date}>{formatDate(task.archivedAt)}</span>
                  </ArchivedTaskRow>
                )
              })}
            </section>
          ) : null}
          </>}
        </div>
      </div>
    </div>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(intlLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}

/**
 * An archived task with its own menu (plan E11g): right click or Shift+F10
 * offers "Restaurar" and "Excluir".
 */
function ArchivedTaskRow({
  content,
  disabled,
  onRestore,
  onDelete,
  children
}: {
  content: string
  disabled: boolean
  onRestore: () => void
  onDelete: () => void
  children: ReactNode
}): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <div
      className={styles.taskRow}
      onContextMenu={(event) => {
        event.preventDefault()
        if (disabled) return
        setPoint({ x: event.clientX, y: event.clientY })
        setOpen(true)
      }}
      onKeyDown={(event) => {
        if (disabled || !isMenuKey(event)) return
        event.preventDefault()
        setPoint(null)
        setOpen(true)
      }}
    >
      {children}
      <button ref={anchorRef} type="button" className={styles.restoreButton} disabled={disabled} onClick={onRestore}>
        <RotateCcw size={13} />
        {t('archiveView.restore')}
      </button>
      <Menu
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        point={point}
        label={t('archiveMenu.label')}
        items={[
          {
            id: 'restore',
            label: t('archiveMenu.restore'),
            icon: <RotateCcw size={14} />,
            onSelect: onRestore
          },
          {
            id: 'delete',
            label: t('archiveMenu.delete'),
            icon: <Trash2 size={14} />,
            danger: true,
            onSelect: () => setConfirmDelete(true)
          }
        ]}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t('taskMenu.deleteTitle')}
        description={t('taskMenu.deleteDescription', { content })}
        confirmLabel={t('taskMenu.deleteConfirm')}
        danger
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          onDelete()
        }}
      />
    </div>
  )
}
