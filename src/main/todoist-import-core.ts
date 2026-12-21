import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { normalizeText } from '@shared/text'
import { MAX_PROJECT_LEVELS } from '@shared/project-tree'
import { AppError } from '@shared/errors'
import {
  isTodoistInboxFile,
  mergeTodoistCsvFiles,
  todoistBackupProjectName,
  parseTodoistCsv,
  parseTodoistJson,
  TODOIST_INBOX,
  type TodoistImportData,
  type TodoistImportProject,
  type TodoistImportSummary,
  type TodoistImportTask
} from '@shared/todoist-import'
import { MAX_TASK_LEVELS } from '@shared/tree'
import { canCommentOnProject, createComment } from './db/comments'
import { createFilter, updateFilter } from './db/filters'
import { insertCompletionRows } from './db/completions'
import { completionRow } from './db/completions-backfill'
import { getSqlite } from './db/database'
import { readZip, ZipError } from './zip-read'
import { logChange, mutation, newId } from './db/helpers'
import { importRefs } from './db/external-refs'
import { createReminder } from './db/reminders'
import { archiveSections } from './db/archive'
import { createLabel, findLabelByName, updateLabel } from './db/labels'
import { createProject, updateProject } from './db/projects'
import { createSection } from './db/sections'
import { createTask } from './db/tasks'

/**
 * Depth of each task (0 = top level) through the parents being imported.
 * Iterative, so a long or cyclic chain in a bad file cannot overflow the
 * stack; a cycle restarts at the top level, and so does a missing parent.
 */
export function taskDepths(tasks: TodoistImportTask[]): Map<string, number> {
  const byKey = new Map(tasks.map((task) => [task.key, task]))
  const depths = new Map<string, number>()
  for (const start of tasks) {
    const path: TodoistImportTask[] = []
    const onPath = new Set<string>()
    let current: TodoistImportTask | undefined = start
    while (current && !depths.has(current.key) && !onPath.has(current.key)) {
      path.push(current)
      onPath.add(current.key)
      current = current.parentKey ? byKey.get(current.parentKey) : undefined
    }
    let depth = current && depths.has(current.key) ? (depths.get(current.key) as number) : -1
    for (let index = path.length - 1; index >= 0; index -= 1) {
      depth += 1
      depths.set(path[index].key, depth)
    }
  }
  return depths
}

/**
 * Creates the import in one transaction and one undo step (plan E35a): it
 * all goes in, or nothing does. Parents come before children; a subtask
 * deeper than ReaDo's 5 levels goes under its ancestor at level 4, with a
 * warning, instead of failing the whole import.
 */
/**
 * `targetProjectId`: a CSV goes into this project instead of a new one
 * (plan E49b, "Importar de CSV" in the project menu).
 */
export function applyTodoistImport(data: TodoistImportData, options: { targetProjectId?: string } = {}): TodoistImportSummary {
  return mutation(
    'todoist.import',
    () => {
      const warnings = [...data.warnings]
      // Only the JSON has ids stable across exports (plan E35b, v19).
      const refs = data.source === 'json' ? importRefs(getSqlite(), 'todoist') : null
      let alreadyImported = 0
      const reuse = (entity: 'project' | 'section' | 'task' | 'filter' | 'completion', key: string | undefined): string | null => {
        const found = refs && key ? refs.existing(entity, key) : null
        if (found) alreadyImported += 1
        return found
      }

      // Labels first, with color and favorite (plan E35b); an existing one stays as it is.
      for (const label of data.labels ?? []) {
        if (findLabelByName(label.name)) continue
        const created = createLabel({ name: label.name, color: label.color })
        if (label.isFavorite) updateLabel({ id: created.id, isFavorite: true })
      }

      // Saved filters, in their order, with the favorite (plan E35b).
      for (const filter of data.filters ?? []) {
        if (reuse('filter', filter.key)) continue
        const created = createFilter({ name: filter.name, query: filter.query, color: filter.color })
        if (filter.isFavorite) updateFilter({ id: created.id, isFavorite: true })
        if (filter.key) refs?.remember('filter', filter.key, created.id)
      }

      // Projects with their parents first; deeper than root + 3 (decision 19)
      // goes under the deepest ancestor that still takes children, with a warning.
      const projectByKey = new Map(data.projects.map((project) => [project.key, project]))
      const projectDepth = (project: TodoistImportProject): number => {
        let depth = 0
        const seen = new Set<string>()
        let current = project.parentKey ? projectByKey.get(project.parentKey) : undefined
        while (current && !seen.has(current.key)) {
          seen.add(current.key)
          depth += 1
          current = current.parentKey ? projectByKey.get(current.parentKey) : undefined
        }
        return depth
      }
      const projectIdByKey = new Map<string, string>()
      let projectsCreated = 0
      for (const project of [...data.projects].sort((a, b) => projectDepth(a) - projectDepth(b) || a.order - b.order)) {
        const existing = reuse('project', project.key)
        if (existing) {
          projectIdByKey.set(project.key, existing)
          continue
        }
        if (options.targetProjectId && data.source === 'csv') {
          projectIdByKey.set(project.key, options.targetProjectId)
          continue
        }
        let parent = project.parentKey ? projectByKey.get(project.parentKey) : undefined
        // Levels count from 1 at the top (root + 3, decision 19).
        if (projectDepth(project) + 1 > MAX_PROJECT_LEVELS) {
          while (parent && projectDepth(parent) + 1 > MAX_PROJECT_LEVELS - 1) {
            parent = parent.parentKey ? projectByKey.get(parent.parentKey) : undefined
          }
          warnings.push({ code: 'projectTooDeep', project: project.name })
        }
        const created = createProject({
          name: project.name,
          color: project.color,
          parentId: parent ? (projectIdByKey.get(parent.key) ?? null) : null,
          viewStyle: project.viewStyle ?? 'list',
          description: project.description ?? ''
        })
        if (project.isFavorite) updateProject({ id: created.id, isFavorite: true })
        projectIdByKey.set(project.key, created.id)
        refs?.remember('project', project.key, created.id)
        projectsCreated += 1
      }

      let projectComments = 0
      const occurrences = new Map<string, number>()
      for (const note of data.projectComments ?? []) {
        const projectId = note.projectKey === TODOIST_INBOX ? null : projectIdByKey.get(note.projectKey)
        if (projectId === undefined || (projectId !== null && !canCommentOnProject(projectId))) {
          warnings.push({ code: 'projectNotes', count: 1 })
          continue
        }
        let key: string
        if (note.id) {
          key = 'json-project-note-' + note.id
        } else {
          // Older files may omit ids. Preserve multiple identical notes
          // without keeping a second copy of their text in external_refs.
          const hash = createHash('sha256').update(JSON.stringify([note.projectKey, note.postedAt, note.content])).digest('hex')
          const occurrence = (occurrences.get(hash) ?? 0) + 1
          occurrences.set(hash, occurrence)
          key = 'json-anonymous-note-' + hash + '-' + occurrence
        }
        if (refs?.existing('comment', key, projectId)) {
          alreadyImported += 1
          continue
        }
        const created = createComment({ projectId, content: note.content }, { postedAt: note.postedAt })
        refs?.remember('comment', key, created.id)
        projectComments += 1
      }

      const sectionIdByKey = new Map<string, string>()
      const newSections = new Set<string>()
      for (const section of data.sections) {
        const existing = reuse('section', section.key)
        if (existing) {
          sectionIdByKey.set(section.key, existing)
          continue
        }
        const projectId = projectIdByKey.get(section.projectKey)
        if (!projectId) continue
        const created = createSection({ projectId, name: section.name })
        sectionIdByKey.set(section.key, created.id)
        refs?.remember('section', section.key, created.id)
        newSections.add(section.key)
      }

      const byKey = new Map(data.tasks.map((task) => [task.key, task]))
      const depths = taskDepths(data.tasks)
      const depthOf = (task: TodoistImportTask): number => depths.get(task.key) ?? 0
      const ordered = [...data.tasks].sort((a, b) => depthOf(a) - depthOf(b) || a.order - b.order)
      const fallbackProjectId = data.projects[0] ? projectIdByKey.get(data.projects[0].key) : undefined
      const taskIdByKey = new Map<string, string>()
      let tasksCreated = 0
      let remindersWithoutTime = 0
      const labelNames = new Set<string>()

      for (const task of ordered) {
        const existing = reuse('task', task.key)
        if (existing) {
          taskIdByKey.set(task.key, existing)
          continue
        }
        // The Todoist Inbox's tasks go to ReaDo's Inbox (plan E35b).
        const inbox = task.projectKey === TODOIST_INBOX
        const projectId = inbox ? null : (projectIdByKey.get(task.projectKey) ?? fallbackProjectId)
        if (!inbox && !projectId) continue

        let parent = task.parentKey ? byKey.get(task.parentKey) : undefined
        if (depthOf(task) >= MAX_TASK_LEVELS) {
          while (parent && depthOf(parent) > MAX_TASK_LEVELS - 2) {
            parent = parent.parentKey ? byKey.get(parent.parentKey) : undefined
          }
          warnings.push({ code: 'tooDeep', task: task.content })
        }

        for (const label of task.labels) labelNames.add(normalizeText(label))
        const created = createTask({
          content: task.content,
          description: task.description,
          projectId,
          sectionId: task.sectionKey ? (sectionIdByKey.get(task.sectionKey) ?? null) : null,
          parentId: parent ? (taskIdByKey.get(parent.key) ?? null) : null,
          priority: task.priority,
          dueDate: task.dueDate,
          deadline: task.deadline,
          durationAmount: task.durationAmount,
          durationUnit: task.durationUnit,
          dueDatetime: task.dueDatetime,
          dueString: task.dueString,
          recurrence: task.recurrence,
          labelNames: task.labels,
          dayOrder: task.dayOrder ?? null,
          dueTimezone: task.dueTimezone ?? null
        })
        taskIdByKey.set(task.key, created.id)
        refs?.remember('task', task.key, created.id)
        tasksCreated += 1

        // Notes are comments (decision 11); reminders as they were (plan E35b).
        for (const comment of task.comments ?? []) createComment({ taskId: created.id, content: comment })
        for (const reminder of task.reminders ?? []) {
          if ('relativeMinutes' in reminder && !created.dueDatetime) {
            remindersWithoutTime += 1
            continue
          }
          createReminder({ taskId: created.id, ...reminder })
        }
      }
      if (remindersWithoutTime > 0) warnings.push({ code: 'reminderNeedsTime', count: remindersWithoutTime })

      // Completed tasks go to the completions history only, as one undo item.
      const freshCompletions = (data.completions ?? []).filter((item) => !reuse('completion', item.key))
      const completionRows = freshCompletions
        .map((item, index) =>
          completionRow(
            newId(),
            {
              id: `todoist-completed-${index}`,
              projectId: item.projectKey === TODOIST_INBOX ? null : (projectIdByKey.get(item.projectKey) ?? null),
              content: item.content,
              priority: item.priority,
              dueDate: null,
              isRecurring: false
            },
            item.completedAt
          )
        )
        .filter((row): row is NonNullable<typeof row> => row !== null)
      if (completionRows.length > 0) {
        insertCompletionRows(completionRows)
        completionRows.forEach((row, index) => {
          const key = freshCompletions[index]?.key
          if (key) refs?.remember('completion', key, row.id)
        })
        logChange(getSqlite(), 'task', completionRows[0].id, 'update', {
          undoable: true,
          action: 'update',
          label: 'Importar do Todoist',
          before: [],
          after: [],
          completions: { added: completionRows, removed: [] }
        })
      }

      // Archived sections go archived with their tasks (plan E25a, E35b).
      const toArchive: string[] = []
      for (const section of data.sections) {
        // Only the ones created now: a reused section keeps its state here.
        const sectionId = section.archived && newSections.has(section.key) ? sectionIdByKey.get(section.key) : undefined
        if (sectionId) toArchive.push(sectionId)
      }
      archiveSections(toArchive)

      return {
        projects: projectsCreated,
        projectComments,
        sections: newSections.size,
        tasks: tasksCreated,
        labels: labelNames.size,
        completions: completionRows.length,
        alreadyImported,
        skipped: data.skipped,
        warnings
      }
    },
    { count: data.tasks.length }
  )
}

/** Reads a Todoist CSV, JSON or backup .zip (by extension, else by content). */
export function readTodoistFile(filePath: string, projectName?: string, now = new Date()): TodoistImportData {
  const buffer = readFileSync(filePath)
  const extension = extname(filePath).toLowerCase()
  if (extension === '.zip' || buffer.subarray(0, 4).equals(ZIP_MAGIC)) return readTodoistBackup(buffer, now)
  const text = buffer.toString('utf8')
  const start = text.replace(/^\uFEFF/, '').trimStart()
  const json = extension === '.json' || (extension !== '.csv' && (start.startsWith('{') || start.startsWith('[')))
  return json
    ? parseTodoistJson(text, now)
    : parseTodoistCsv(text, projectName ?? todoistBackupProjectName(basename(filePath)), now)
}

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04])

/**
 * The Todoist backup: a .zip with one CSV per project, all imported at once
 * (plan E57). Files that are not CSV are left out.
 */
export function readTodoistBackup(buffer: Buffer, now = new Date()): TodoistImportData {
  let entries
  try {
    entries = readZip(buffer)
  } catch (error) {
    if (error instanceof ZipError && error.message === 'too-large') {
      throw new AppError('todoist.zipTooLarge', 'O .zip é grande demais para importar')
    }
    throw new AppError('todoist.invalidZip', 'O arquivo não é um .zip que o ReaDo consiga ler')
  }
  const csvs = entries
    .filter((entry) => /\.csv$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name))
  if (csvs.length === 0) throw new AppError('todoist.zipWithoutCsv', 'O .zip não tem nenhum arquivo CSV do Todoist')
  // The Inbox first, then the projects in name order.
  csvs.sort((a, b) => Number(isTodoistInboxFile(b.name)) - Number(isTodoistInboxFile(a.name)))
  return mergeTodoistCsvFiles(
    csvs.map((entry) => ({
      name: entry.name,
      data: parseTodoistCsv(entry.data.toString('utf8'), todoistBackupProjectName(entry.name), now)
    }))
  )
}

export function importTodoistFile(filePath: string, projectName?: string): TodoistImportSummary {
  return applyTodoistImport(readTodoistFile(filePath, projectName))
}
