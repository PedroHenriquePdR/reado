import { index, integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  color: text('color').notNull().default('charcoal'),
  parentId: text('parent_id'),
  childOrder: real('child_order').notNull().default(0),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  viewStyle: text('view_style').notNull().default('list'),
  description: text('description').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  archivedAt: text('archived_at')
})

export const sections = sqliteTable(
  'sections',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').notNull(),
    name: text('name').notNull(),
    sectionOrder: real('section_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    archivedAt: text('archived_at')
  },
  (table) => [index('sections_project_idx').on(table.projectId)]
)

export const tasks = sqliteTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    content: text('content').notNull(),
    description: text('description').notNull().default(''),
    projectId: text('project_id'),
    sectionId: text('section_id'),
    parentId: text('parent_id'),
    // 4 = no priority. Migration 1's DDL still says DEFAULT 1, but every
    // INSERT passes the priority explicitly.
    priority: integer('priority').notNull().default(4),
    dueDate: text('due_date'),
    /** A day, AAAA-MM-DD (plan E42). */
    deadline: text('deadline'),
    /** Plan E43: minutes (1–1,439), or days from an import. */
    durationAmount: integer('duration_amount'),
    durationUnit: text('duration_unit'),
    dueDatetime: text('due_datetime'),
    dueLocalTime: text('due_local_time'),
    dueTimezone: text('due_timezone'),
    dueString: text('due_string'),
    isRecurring: integer('is_recurring', { mode: 'boolean' }).notNull().default(false),
    recurrence: text('recurrence'),
    recurrenceMode: text('recurrence_mode').notNull().default('due'),
    dayOrder: real('day_order'),
    childOrder: real('child_order').notNull().default(0),
    subtasksCollapsed: integer('subtasks_collapsed', { mode: 'boolean' }).notNull().default(false),
    isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(false),
    completedAt: text('completed_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    archivedAt: text('archived_at')
  },
  (table) => [
    index('tasks_project_idx').on(table.projectId),
    index('tasks_section_idx').on(table.sectionId),
    index('tasks_parent_idx').on(table.parentId),
    index('tasks_due_idx').on(table.dueDate),
    index('tasks_completed_idx').on(table.isCompleted)
  ]
)

export const labels = sqliteTable('labels', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  color: text('color').notNull().default('charcoal'),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  labelOrder: real('label_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at')
})

export const taskLabels = sqliteTable(
  'task_labels',
  {
    taskId: text('task_id').notNull(),
    labelId: text('label_id').notNull()
  },
  (table) => [primaryKey({ columns: [table.taskId, table.labelId] })]
)

export const filters = sqliteTable('filters', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  query: text('query').notNull(),
  description: text('description').notNull().default(''),
  color: text('color').notNull().default('charcoal'),
  filterOrder: real('filter_order').notNull().default(0),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at')
})

export const comments = sqliteTable(
  'comments',
  {
    id: text('id').primaryKey(),
    /** The task, or null for a project comment (plan E71). */
    taskId: text('task_id'),
    /** A project comment's project; null with no task = the Inbox's. */
    projectId: text('project_id'),
    content: text('content').notNull(),
    postedAt: text('posted_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    deletedAt: text('deleted_at'),
    searchText: text('search_text').notNull().default('')
  },
  (table) => [index('comments_task_idx').on(table.taskId), index('comments_project_idx').on(table.projectId)]
)

export const attachments = sqliteTable(
  'attachments',
  {
    id: text('id').primaryKey(),
    commentId: text('comment_id').notNull(),
    fileName: text('file_name').notNull(),
    filePath: text('file_path').notNull(),
    mimeType: text('mime_type').notNull(),
    size: integer('size').notNull(),
    createdAt: text('created_at').notNull()
  },
  (table) => [index('attachments_comment_idx').on(table.commentId)]
)

export const attachmentRetention = sqliteTable('attachment_retention', {
  filePath: text('file_path').primaryKey(),
  attachmentId: text('attachment_id').notNull(),
  removedAt: text('removed_at').notNull()
})

export const templates = sqliteTable('templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  color: text('color').notNull().default('charcoal'),
  data: text('data').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull()
})

export const reminders = sqliteTable(
  'reminders',
  {
    id: text('id').primaryKey(),
    taskId: text('task_id').notNull(),
    remindAt: text('remind_at').notNull(),
    createdAt: text('created_at').notNull(),
    firedAt: text('fired_at'),
    relativeMinutes: integer('relative_minutes'),
    source: text('source').notNull().default('manual'),
    deletedAt: text('deleted_at')
  },
  (table) => [index('reminders_task_idx').on(table.taskId)]
)

export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
})

export const changeLog = sqliteTable('change_log', {
  id: text('id').primaryKey(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  operation: text('operation').notNull(),
  payload: text('payload').notNull(),
  createdAt: text('created_at').notNull(),
  undoneAt: text('undone_at'),
  // v8: indexed undo journal (written with raw SQL by helpers.logChange).
  undoable: integer('undoable', { mode: 'boolean' }).notNull().default(false),
  action: text('action').notNull().default('legacy'),
  actionArgs: text('action_args'),
  seq: integer('seq')
})
