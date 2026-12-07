import { ViewHistoryArrows } from './ViewHistoryArrows'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Archive, RotateCcw, Trash2 } from 'lucide-react'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Menu } from './Menu'
import { isMenuKey } from './TaskMenuArea'
import styles from './ArchiveView.module.css'
import { intlLocale } from '../lib/locale'

export function ArchiveView(): React.JSX.Element {
  const archiveSnapshot = useAppStore((state) => state.archiveSnapshot)
  const projects = useAppStore((state) => state.projects)
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const restoreArchivedTasks = useAppStore((state) => state.restoreArchivedTasks)
  const deleteTask = useAppStore((state) => state.deleteTask)
  const deleteArchivedTask = async (id: string): Promise<void> => {
    if (await deleteTask(id)) await refreshArchive()
  }
  const restoreArchivedProject = useAppStore((state) => state.restoreArchivedProject)
  const restoreArchivedSection = useAppStore((state) => state.restoreArchivedSection)
  const t = useT()

  useEffect(() => {
    void refreshArchive()
  }, [refreshArchive])

  const projectById = new Map(projects.map((project) => [project.id, project]))
  for (const project of archiveSnapshot.projects) {
    projectById.set(project.id, project)
  }

  return (
    <div className={styles.view}>
      <header className={styles.header}>
        <div className={styles.titleWrap}>
          <ViewHistoryArrows />
          <span className={styles.titleIcon}>
            <Archive size={20} />
          </span>
          <h1 className={styles.title}>{t('sidebar.archive')}</h1>
        </div>
        <span className={styles.subtitle}>{t('archiveView.subtitle')}</span>
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          {archiveSnapshot.projects.length === 0 && archiveSnapshot.tasks.length === 0 && archiveSnapshot.sections.length === 0 ? (
            <div className={styles.empty}>
              <Archive size={34} strokeWidth={1.6} />
              <h2>{t('archiveView.empty')}</h2>
              <p>{t('archiveView.emptyDescription')}</p>
            </div>
          ) : null}

          {archiveSnapshot.projects.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>{t('archiveView.projects')}</h2>
              {archiveSnapshot.projects.map((project) => (
                <div key={project.id} className={styles.projectRow}>
                  <span
                    className={styles.projectDot}
                    style={{ background: colorVar(project.color) }}
                  />
                  <span className={styles.projectName}>{project.name}</span>
                  <span className={styles.date}>{formatDate(project.archivedAt)}</span>
                  <button
                    className={styles.restoreButton}
                    onClick={() => void restoreArchivedProject(project.id)}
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
                  <div key={section.id} className={styles.projectRow} data-archived-section={section.id}>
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
                      onClick={() => void restoreArchivedSection(section.id)}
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
                    key={task.id}
                    content={task.content}
                    onRestore={() => void restoreArchivedTasks([task.id])}
                    onDelete={() => void deleteArchivedTask(task.id)}
                  >
                    <span className={styles.taskContent}>{task.content}</span>
                    <span className={styles.taskProject}>
                      {project ? project.name : t('sidebar.inbox')}
                    </span>
                    <span className={styles.date}>{formatDate(task.archivedAt)}</span>
                    <button
                      className={styles.restoreButton}
                      onClick={() => void restoreArchivedTasks([task.id])}
                    >
                      <RotateCcw size={13} />
                      {t('archiveView.restore')}
                    </button>
                  </ArchivedTaskRow>
                )
              })}
            </section>
          ) : null}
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
  onRestore,
  onDelete,
  children
}: {
  content: string
  onRestore: () => void
  onDelete: () => void
  children: ReactNode
}): React.JSX.Element {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [point, setPoint] = useState<{ x: number; y: number } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const close = useCallback(() => setOpen(false), [])
  return (
    <div
      ref={anchorRef}
      className={styles.taskRow}
      onContextMenu={(event) => {
        event.preventDefault()
        setPoint({ x: event.clientX, y: event.clientY })
        setOpen(true)
      }}
      onKeyDown={(event) => {
        if (!isMenuKey(event)) return
        event.preventDefault()
        setPoint(null)
        setOpen(true)
      }}
    >
      {children}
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
