import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { Check, Flag, ListTree, Plus, Tag } from 'lucide-react'
import type { Project, Task } from '@shared/types'
import { PRIORITY_COLORS } from '../lib/colors'
import { dueTone, formatDue } from '../lib/format'
import { useAppStore } from '../store/appStore'
import { TaskComposer } from './TaskComposer'
import { TaskMenuArea } from './TaskMenuArea'
import styles from './BoardView.module.css'

interface BoardViewProps {
  project: Project
  now: Date
  timeFormat: '12' | '24'
}

interface BoardColumn {
  id: string
  title: string
  sectionId: string | null
  tasks: Task[]
}

export function BoardView({ project, now, timeFormat }: BoardViewProps): React.JSX.Element {
  const tasks = useAppStore((state) => state.tasks)
  const sections = useAppStore((state) => state.sections)
  const labels = useAppStore((state) => state.labels)
  const reorderTasks = useAppStore((state) => state.reorderTasks)
  const openTask = useAppStore((state) => state.openTask)
  const toggleTask = useAppStore((state) => state.toggleTask)
  const [dragOver, setDragOver] = useState<string | null>(null)
  const [addingIn, setAddingIn] = useState<string | null>(null)

  const projectSections = useMemo(
    () =>
      sections
        .filter((section) => section.projectId === project.id)
        .sort((a, b) => a.sectionOrder - b.sectionOrder),
    [sections, project.id]
  )

  const columns = useMemo<BoardColumn[]>(() => {
    const projectTasks = tasks.filter(
      (task) => task.projectId === project.id && !task.isCompleted && !task.parentId
    )

    if (projectSections.length === 0) {
      return [{ id: 'all', title: 'Tarefas', sectionId: null, tasks: projectTasks }]
    }

    const result: BoardColumn[] = []
    const unsectioned = projectTasks.filter((task) => !task.sectionId)
    if (unsectioned.length > 0) {
      result.push({
        id: 'unsectioned',
        title: 'Sem seção',
        sectionId: null,
        tasks: unsectioned
      })
    }
    for (const section of projectSections) {
      result.push({
        id: section.id,
        title: section.name,
        sectionId: section.id,
        tasks: projectTasks.filter((task) => task.sectionId === section.id)
      })
    }
    return result
  }, [tasks, project.id, projectSections])

  const handleDrop = async (
    event: React.DragEvent<HTMLDivElement>,
    column: BoardColumn
  ): Promise<void> => {
    event.preventDefault()
    setDragOver(null)
    const taskId = event.dataTransfer.getData('application/x-reado-task')
    if (!taskId) return
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return
    if (task.projectId === project.id && task.sectionId === column.sectionId) return

    await reorderTasks({
      items: [
        {
          id: taskId,
          projectId: project.id,
          sectionId: column.sectionId,
          childOrder: column.tasks.length + 1
        }
      ]
    })
  }

  const labelsFor = (task: Task) =>
    task.labelIds
      .map((id) => labels.find((label) => label.id === id))
      .filter((label): label is NonNullable<typeof label> => Boolean(label))

  return (
    <div className={styles.board}>
      {columns.map((column) => (
        <div
          key={column.id}
          className={clsx(styles.column, dragOver === column.id && styles.columnDragOver)}
          onDragOver={(event) => {
            if (!Array.from(event.dataTransfer.types).includes('application/x-reado-task')) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDragOver(column.id)
          }}
          onDragLeave={(event) => {
            if (event.relatedTarget && event.currentTarget.contains(event.relatedTarget as Node)) {
              return
            }
            setDragOver(null)
          }}
          onDrop={(event) => void handleDrop(event, column)}
        >
          <div className={styles.columnHeader}>
            <span className={styles.columnTitle}>{column.title}</span>
            <span className={styles.columnCount}>{column.tasks.length}</span>
          </div>

          <div className={styles.cards}>
            {column.tasks.map((task) => {
              const due = formatDue(task, now, timeFormat)
              const tone = dueTone(task, now)
              const subtaskCount = tasks.filter((item) => item.parentId === task.id).length
              return (
                <TaskMenuArea key={task.id} task={task}>
                <article
                  className={styles.card}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData('application/x-reado-task', task.id)
                    event.dataTransfer.effectAllowed = 'move'
                  }}
                >
                  <div className={styles.cardTop}>
                    <button
                      className={styles.checkbox}
                      onClick={() => void toggleTask(task.id, !task.isCompleted)}
                      aria-label="Concluir tarefa"
                    >
                      <Check size={11} strokeWidth={3} />
                    </button>
                    <button className={styles.cardContent} onClick={() => openTask(task.id)}>
                      {task.content}
                    </button>
                    {task.priority < 4 ? (
                      <span
                        className={styles.priority}
                        style={{ color: PRIORITY_COLORS[task.priority] }}
                        title={`Prioridade ${task.priority}`}
                      >
                        <Flag size={12} fill="currentColor" />
                      </span>
                    ) : null}
                  </div>
                  <div className={styles.cardMeta}>
                    {due ? <span className={clsx(styles.due, styles[tone])}>{due}</span> : null}
                    {labelsFor(task).length > 0 ? (
                      <span className={styles.labels}>
                        <Tag size={11} />
                        {labelsFor(task)
                          .map((label) => label.name)
                          .join(', ')}
                      </span>
                    ) : null}
                    {subtaskCount > 0 ? (
                      <span className={styles.subtasks}>
                        <ListTree size={11} />
                        {subtaskCount}
                      </span>
                    ) : null}
                  </div>
                </article>
                </TaskMenuArea>
              )
            })}
          </div>

          {addingIn === column.id ? (
            <TaskComposer
              autoFocus
              defaults={{ projectId: project.id, sectionId: column.sectionId }}
              placeholder="Adicionar tarefa…"
              keepOpen={false}
              onCancel={() => setAddingIn(null)}
            />
          ) : (
            <button className={styles.addCard} onClick={() => setAddingIn(column.id)}>
              <Plus size={14} />
              Adicionar tarefa
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
