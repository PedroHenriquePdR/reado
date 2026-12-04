import { useEffect } from 'react'
import { Archive, RotateCcw } from 'lucide-react'
import { colorHex } from '../lib/colors'
import { useAppStore } from '../store/appStore'
import styles from './ArchiveView.module.css'

export function ArchiveView(): React.JSX.Element {
  const archiveSnapshot = useAppStore((state) => state.archiveSnapshot)
  const projects = useAppStore((state) => state.projects)
  const refreshArchive = useAppStore((state) => state.refreshArchive)
  const restoreArchivedTasks = useAppStore((state) => state.restoreArchivedTasks)
  const restoreArchivedProject = useAppStore((state) => state.restoreArchivedProject)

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
          <span className={styles.titleIcon}>
            <Archive size={20} />
          </span>
          <h1 className={styles.title}>Arquivados</h1>
        </div>
        <span className={styles.subtitle}>
          Itens fora das visualizações ativas; restaure quando precisar.
        </span>
      </header>

      <div className={styles.scroll}>
        <div className={styles.content}>
          {archiveSnapshot.projects.length === 0 && archiveSnapshot.tasks.length === 0 ? (
            <div className={styles.empty}>
              <Archive size={34} strokeWidth={1.6} />
              <h2>Nada arquivado</h2>
              <p>Projetos e tarefas arquivados aparecem aqui.</p>
            </div>
          ) : null}

          {archiveSnapshot.projects.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Projetos</h2>
              {archiveSnapshot.projects.map((project) => (
                <div key={project.id} className={styles.projectRow}>
                  <span
                    className={styles.projectDot}
                    style={{ background: colorHex(project.color) }}
                  />
                  <span className={styles.projectName}>{project.name}</span>
                  <span className={styles.date}>{formatDate(project.archivedAt)}</span>
                  <button
                    className={styles.restoreButton}
                    onClick={() => void restoreArchivedProject(project.id)}
                  >
                    <RotateCcw size={13} />
                    Restaurar
                  </button>
                </div>
              ))}
            </section>
          ) : null}

          {archiveSnapshot.tasks.length > 0 ? (
            <section className={styles.section}>
              <h2 className={styles.sectionTitle}>Tarefas</h2>
              {archiveSnapshot.tasks.map((task) => {
                const project = task.projectId
                  ? projectById.get(task.projectId)
                  : undefined
                return (
                  <div key={task.id} className={styles.taskRow}>
                    <span className={styles.taskContent}>{task.content}</span>
                    <span className={styles.taskProject}>
                      {project ? project.name : 'Caixa de entrada'}
                    </span>
                    <span className={styles.date}>{formatDate(task.archivedAt)}</span>
                    <button
                      className={styles.restoreButton}
                      onClick={() => void restoreArchivedTasks([task.id])}
                    >
                      <RotateCcw size={13} />
                      Restaurar
                    </button>
                  </div>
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
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(date)
}
