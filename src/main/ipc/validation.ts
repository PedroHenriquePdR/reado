import { completionKey } from '../completion-cursor'
import { ACCELERATOR_PATTERN } from '../shortcuts'
import { SIDEBAR_VIEWS, THEME_PALETTES } from '@shared/types'
import { QUICK_ADD_ACTIONS } from '@shared/quick-add-actions'
import { LIMITS } from '@shared/limits'
import type { Weekday } from '@shared/goals'
import type { ActivityKind } from '@shared/types'
import { z } from 'zod'
import { COLOR_NAMES, canonicalColor } from '@shared/palette'
import { rruleProblem } from '@shared/recurrence'
import { CREATED_PRESETS, DATE_PRESETS, GROUP_BYS, LAYOUTS, normalizeViewOptions, SORTS } from '@shared/view-options'

const id = z.string().min(1).max(100)
const nameText = z.string().trim().min(1).max(LIMITS.name)
const contentText = z.string().trim().min(1).max(LIMITS.taskContent)
const longText = z.string().max(LIMITS.taskDescription)
// Old names are still accepted (older backups, E39); new writes use the official one.
const color = z.enum(COLOR_NAMES).transform((value) => canonicalColor(value))
const order = z.number().finite()
/** UTC ISO timestamp as produced by Date#toISOString (offsets accepted). */
const isoDatetime = z.iso.datetime({ offset: true })
const recurrenceRule = z
  .string()
  .refine((value) => rruleProblem(value) === null, { message: 'Regra de recorrência inválida' })
const idList = z.array(id).min(1).max(LIMITS.bulkIds)
const priority = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const nullableId = z.string().min(1).max(100).nullable().optional()

const relativeMinutes = z.number().int().min(0).max(10_080)
const newReminders = z.array(z.union([
  z.object({ remindAt: isoDatetime }).strict(),
  z.object({ relativeMinutes }).strict()
])).max(LIMITS.bulkIds)

export const taskCreateSchema = z
  .object({
    content: contentText,
    newProjectName: nameText.optional(),
    newSectionName: nameText.optional(),
    reminders: newReminders.optional(),
    description: longText.optional(),
    projectId: nullableId,
    sectionId: nullableId,
    parentId: nullableId,
    priority: priority.optional(),
    dueDate: dateKey.nullable().optional(),
    deadline: dateKey.nullable().optional(),
    durationAmount: z.number().int().min(1).max(1_439).nullable().optional(),
    durationUnit: z.enum(['minute', 'day']).nullable().optional(),
    dueDatetime: isoDatetime.nullable().optional(),
    dueString: z.string().max(500).nullable().optional(),
    recurrence: recurrenceRule.nullable().optional(),
    recurrenceMode: z.enum(['due', 'completion']).optional(),
    labelNames: z.array(nameText).max(LIMITS.labelsPerTask).optional(),
    labelIds: z.array(id).max(LIMITS.labelsPerTask).optional(),
    childOrder: order.optional()
  })
  .strict()
  .refine(input => !(
    (input.newProjectName && (input.projectId || input.sectionId || input.parentId)) ||
    (input.newSectionName && (input.sectionId || input.parentId || (!input.newProjectName && !input.projectId)))
  ))

export const copyTextSchema = z.object({ text: z.string().max(LIMITS.copyText) }).strict()

// Expectations describe the saved task, which may include legacy text and
// even an invalid recurrence. Validation and trimming apply to new values.
const taskEditBase = z.object({
  isCompleted: z.boolean().optional(),
  content: z.string().optional(),
  description: z.string().optional(),
  priority: priority.optional(),
  projectId: nullableId,
  sectionId: nullableId,
  parentId: nullableId,
  dueDate: z.string().nullable().optional(),
  dueDatetime: z.string().nullable().optional(),
  dueString: z.string().nullable().optional(),
  recurrence: z.string().nullable().optional(),
  recurrenceMode: z.enum(['due', 'completion']).optional(),
  durationAmount: z.number().int().nullable().optional(),
  durationUnit: z.enum(['minute', 'day']).nullable().optional(),
  deadline: z.string().nullable().optional(),
  labelIds: z.array(id).max(LIMITS.labelsPerTask).optional()
}).strict()

const reminderEdits = z.object({
  add: newReminders,
  remove: z.array(id).max(LIMITS.bulkIds)
}).strict()

export const taskUpdateSchema = z
  .object({
    id,
    expected: taskEditBase.optional(),
    reminderEdits: reminderEdits.optional(),
    content: contentText.optional(),
    description: longText.optional(),
    projectId: nullableId,
    sectionId: nullableId,
    parentId: nullableId,
    priority: priority.optional(),
    dueDate: dateKey.nullable().optional(),
    deadline: dateKey.nullable().optional(),
    durationAmount: z.number().int().min(1).max(1_439).nullable().optional(),
    durationUnit: z.enum(['minute', 'day']).nullable().optional(),
    dueDatetime: isoDatetime.nullable().optional(),
    dueString: z.string().max(500).nullable().optional(),
    recurrence: recurrenceRule.nullable().optional(),
    recurrenceMode: z.enum(['due', 'completion']).optional(),
    labelNames: z.array(nameText).max(LIMITS.labelsPerTask).optional(),
    labelIds: z.array(id).max(LIMITS.labelsPerTask).optional(),
    childOrder: order.optional()
  })
  .strict()

/** Lines pasted into "Adicionar tarefa" (plan E40f): up to 200 tasks in one step. */
export const taskCreateManySchema = z.object({ inputs: z.array(taskCreateSchema).min(1).max(200) }).strict()

export const collapsedIdsSchema = z.array(id).max(100_000)
export const taskCollapseSchema = z.object({ ids: collapsedIdsSchema, collapsed: z.boolean() }).strict()

export const focusPeriodSchema = z.object({
  since: z.iso.date().nullable(), until: z.iso.date().nullable()
}).strict().refine(({ since, until }) => !since || !until || since <= until)

export const focusCommandSchema = z.union([
  z.object({
    action: z.literal('start'), taskId: id, revision: z.number().int().nonnegative(),
    expected: z.object({
      updatedAt: z.string(), dueDate: dateKey.nullable(), dueDatetime: isoDatetime.nullable(),
      durationAmount: z.number().int().positive().nullable(), durationUnit: z.enum(['minute', 'day']).nullable()
    }).strict()
  }).strict(),
  z.object({ action: z.enum(['pause', 'resume', 'finish']), id, revision: z.number().int().positive() }).strict()
])

export const taskToggleSchema = z
  .object({
    id,
    completed: z.boolean(),
    forever: z.boolean().optional()
  })
  .strict()

export const taskReorderSchema = z
  .object({
    expectedDay: z.array(z.object({
      id,
      projectId: id.nullable(),
      sectionId: id.nullable(),
      parentId: id.nullable(),
      isCompleted: z.boolean(),
      dueDate: z.string().nullable(),
      dueDatetime: z.string().nullable(),
      childOrder: order,
      dayOrder: order.nullable()
    }).strict()).min(1).optional(),
    items: z
      .array(
        z
          .object({
            id,
            childOrder: order.optional(),
            dayOrder: order.optional(),
            projectId: nullableId,
            sectionId: nullableId
          })
          .strict()
          .refine((item) => item.childOrder !== undefined || item.dayOrder !== undefined, {
            message: 'childOrder ou dayOrder'
          })
      )
      .min(1)
  })
  .strict()

const pickedFileSchema = z
  .object({
    token: z.string().min(1).max(100),
    selectionId: z.string().regex(/^[0-9a-f]{64}$/).optional(),
    name: z.string().min(1).max(255),
    size: z.number().int().nonnegative(),
    mimeType: z.string().min(1).max(255)
  })
  .strict()

export const resetPrioritiesSchema = z.object({ ids: idList }).strict()

const moveOrigins = z.array(z.object({
  id, parentId: id.nullable(), projectId: id.nullable(), sectionId: id.nullable()
}).strict()).min(1).max(LIMITS.bulkIds)

export const moveTasksSchema = z
  .object({
    ids: idList,
    expected: moveOrigins.optional(),
    parentId: id.nullable().optional(),
    projectId: id.nullable().optional(),
    sectionId: id.nullable().optional(),
    childOrder: order.optional()
  })
  .strict()

export const historyUndoSchema = z
  .object({ expectedSeq: z.number().int().nonnegative().optional() })
  .strict()

export const bulkTaskSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('duplicate'), ids: idList }).strict(),
  z
    .object({
      action: z.literal('schedule'),
      ids: idList,
      dueDate: dateKey.nullable(),
      expected: z.array(taskEditBase.extend({ id })).max(LIMITS.bulkIds).optional()
    })
    .strict(),
  z.object({ action: z.literal('deadline'), ids: idList, deadline: z.iso.date().nullable() }).strict(),
  z.object({
    action: z.literal('postpone'), ids: idList,
    expected: z.array(taskEditBase.extend({ id })).max(LIMITS.bulkIds).optional()
  }).strict(),
  z
    .object({
      action: z.literal('complete'),
      ids: idList,
      completed: z.boolean()
    })
    .strict(),
  z
    .object({
      action: z.literal('delete'),
      ids: idList
    })
    .strict(),
  z
    .object({
      action: z.literal('move'),
      ids: idList,
      expected: moveOrigins.optional(),
      projectId: id.nullable(),
      sectionId: id.nullable()
    })
    .strict(),
  z
    .object({
      action: z.literal('priority'),
      ids: idList,
      priority
    })
    .strict(),
  z
    .object({
      action: z.literal('labels'),
      ids: idList,
      addLabelIds: z.array(id).max(LIMITS.labelsPerTask),
      removeLabelIds: z.array(id).max(LIMITS.labelsPerTask)
    })
    .strict(),
  z
    .object({
      action: z.literal('archive'),
      ids: idList
    })
    .strict()
])

export const archiveTasksSchema = z
  .object({
    ids: idList
  })
  .strict()

export const searchCommentsSchema = z.object({ query: z.string().max(LIMITS.commentSearch) }).strict()

/** Files dropped or pasted (plan E19b): paths from the preload, at most 20 looked at. */
export const stagePathsSchema = z.object({ paths: z.array(z.string().min(1).max(4_096)).max(20) }).strict()

/** A pasted image (plan E19b). */
export const stageImageSchema = z
  .object({
    bytes: z.instanceof(Uint8Array),
    mimeType: z.string().regex(/^image\/[a-z0-9.+-]+$/i)
  })
  .strict()

export const taskCreateWithAttachmentsSchema = z
  .object({ input: taskCreateSchema, attachments: z.array(pickedFileSchema).min(1).max(LIMITS.attachments) })
  .strict()

/** The "Concluídas" view (plan E44f). */
const reportDay = z.iso.date().refine(value => value >= '1000-01-01')

export const completionsListSchema = z
  .object({
    projectId: id.nullable().optional(),
    since: reportDay.optional(),
    until: reportDay.optional(),
    before: z.union([
      completionKey,
      z.object({
        legacyRow: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
        fingerprint: z.string().regex(/^[0-9a-f]{64}$/)
      }).strict()
    ]).optional(),
    limit: z.number().int().min(1).max(2_000).optional()
  })
  .strict()
  .refine(({ since, until }) => !since || !until || since <= until)

const expectedArchivedAt = z.string().min(1).max(128).optional()
export const archiveItemSchema = z.object({ id, expectedArchivedAt }).strict()
export const archiveRestoreTasksSchema = archiveTasksSchema.extend({ expectedArchivedAt })

const commentVersion = z.string().regex(/^[0-9a-f]{64}$/)
export const commentDeleteSchema = z.object({ id, expected: commentVersion.optional() }).strict()
export const commentUpdateSchema = commentDeleteSchema.extend({
  content: z.string().trim().max(LIMITS.comment),
  removeAttachmentIds: z.array(id).max(100).optional()
}).strict()

export const commentCreateSchema = z
  .object({
    // A task's comment, or a project's (null = the Inbox's), plan E71.
    taskId: id.optional(),
    projectId: nullableId,
    // 15 000 characters, as in the original (plan E19e, decision 23).
    content: z.string().trim().max(LIMITS.comment),
    attachments: z.array(pickedFileSchema).max(LIMITS.attachments).optional()
  })
  .strict()
  .refine((value) => value.content.length > 0 || (value.attachments?.length ?? 0) > 0, {
    message: 'O comentário precisa de texto ou de um anexo'
  })

export const projectReorderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            childOrder: order,
            parentId: nullableId
          })
          .strict()
      )
      .min(1)
  })
  .strict()

export const sectionReorderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            sectionOrder: order
          })
          .strict()
      )
      .min(1)
  })
  .strict()

export const projectCreateSchema = z
  .object({
    name: nameText,
    color: color.optional(),
    parentId: nullableId,
    viewStyle: z.enum(LAYOUTS).optional(),
    description: z.string().max(LIMITS.projectDescription).optional(),
    childOrder: order.optional()
  })
  .strict()

export const projectUpdateSchema = z
  .object({
    id,
    name: nameText.optional(),
    color: color.optional(),
    parentId: nullableId,
    isFavorite: z.boolean().optional(),
    viewStyle: z.enum(LAYOUTS).optional(),
    description: z.string().max(LIMITS.projectDescription).optional(),
    childOrder: order.optional()
  })
  .strict()

export const sectionCreateSchema = z
  .object({
    projectId: id,
    name: nameText
  })
  .strict()

/** Plan E25b: a section to another project. */
export const sectionMoveSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  expectedProjectId: z.string().min(1)
}).strict()

export const sectionUpdateSchema = z
  .object({
    id,
    name: nameText.optional(),
    sectionOrder: order.optional()
  })
  .strict()

export const labelCreateSchema = z
  .object({
    name: nameText,
    color: color.optional(),
    labelOrder: z.number().finite().optional()
  })
  .strict()

// Compare original values exactly, including older color aliases. A baseline
// is never written. Only the new field values undergo normalization.
const savedItemBase = z.object({
  name: z.string(),
  color: z.string(),
  isFavorite: z.boolean()
}).strict()

export const labelUpdateSchema = z
  .object({
    id,
    expected: savedItemBase.optional(),
    name: nameText.optional(),
    color: color.optional(),
    isFavorite: z.boolean().optional()
  })
  .strict()

export const labelReorderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            labelOrder: order
          })
          .strict()
      )
      .min(1)
  })
  .strict()

export const filterDuplicateSchema = z.object({ id }).strict()

export const filterCreateSchema = z
  .object({
    placement: z.object({ id, position: z.enum(['above', 'below']), expectedOrder: order }).strict().optional(),
    name: nameText,
    query: z.string().trim().min(1).max(LIMITS.filterQuery),
    color: color.optional(),
    isFavorite: z.boolean().optional()
  })
  .strict()

export const filterReorderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            filterOrder: order
          })
          .strict()
      )
      .min(1)
      .max(1_000)
  })
  .strict()

export const filterUpdateSchema = z
  .object({
    id,
    expected: savedItemBase.extend({ query: z.string() }).optional(),
    name: nameText.optional(),
    query: z.string().trim().min(1).max(LIMITS.filterQuery).optional(),
    color: color.optional(),
    isFavorite: z.boolean().optional(),
    description: z.string().max(LIMITS.projectDescription).optional()
  })
  .strict()

export const reminderCreateSchema = z.union([
  z
    .object({
      taskId: id,
      remindAt: isoDatetime
    })
    .strict(),
  z
    .object({
      taskId: id,
      relativeMinutes
    })
    .strict()
])

export const templateCreateFromProjectSchema = z
  .object({
    projectId: id,
    name: nameText,
    description: z.string().max(2_000).optional()
  })
  .strict()

export const templateCreateProjectSchema = z
  .object({
    templateId: id,
    name: nameText,
    projectId: id.optional()
  })
  .strict()

const viewOptionsSchema = z
  .object({
    // The same lists as the view options (a new value is never refused here).
    sortBy: z.enum(SORTS),
    sortDirection: z.enum(['asc', 'desc']),
    groupBy: z.enum(GROUP_BYS),
    // Plan E44: optional, so settings written by v0.6 still pass.
    showCompleted: z.boolean().optional(),
    filterBy: z
      .object({
        due: z.enum(DATE_PRESETS).optional(),
        deadline: z.enum(DATE_PRESETS).optional(),
        created: z.enum(CREATED_PRESETS).optional(),
        priorities: z.array(z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])).max(4).optional(),
        labelIds: z.array(z.string().min(1).max(100)).max(100).optional()
      })
      .strict()
      .optional(),
    layout: z.enum(LAYOUTS).optional()
  })
  .strict()
  .transform((value) => normalizeViewOptions(value))

const viewEditSchema = z.object({
  key: z.string().regex(/^(inbox|today|upcoming|(project|label|filter):[^\s]{1,100})$/),
  before: viewOptionsSchema,
  replace: z.boolean().optional(),
  project: z.object({ from: z.enum(LAYOUTS), to: z.enum(LAYOUTS) }).strict().optional()
}).strict()

export const settingsUpdateSchema = z
  .object({
    viewEdit: viewEditSchema.optional(),
    patch: z
      .object({
        language: z.enum(['system', 'pt-BR', 'en']).optional(),
        theme: z.enum(['light', 'dark', 'system']).optional(),
        themePalette: z.enum(THEME_PALETTES).optional(),
        timeFormat: z.enum(['12', '24']).optional(),
        startOfWeek: z.enum(['monday', 'sunday']).optional(),
        stayInTray: z.boolean().optional(),
        openAtLogin: z.boolean().optional(),
        notifications: z.boolean().optional(),
        autoBackup: z.boolean().optional(),
        backupFolder: z.string().max(2048).optional(),
        checkUpdatesOnStartup: z.boolean().optional(),
        autoDownloadUpdates: z.boolean().optional(),
        viewOptions: z
          .record(
            z.string().max(120),
            viewOptionsSchema
          )
          .refine((value) => Object.keys(value).length <= 1_000, { message: 'Opções demais' })
          .optional(),
        autoReminderMinutes: z.number().int().min(0).max(10_080).nullable().optional(),
        smartDateRecognition: z.boolean().optional(),
        resetRecurringSubtasks: z.boolean().optional(),
        dailyGoal: z.number().int().min(0).max(10_000).optional(),
        weeklyGoal: z.number().int().min(0).max(10_000).optional(),
        daysOff: z
          .array(z.number().int().min(1).max(7))
          .max(7)
          .transform((days) => days as Weekday[])
          .optional(),
        vacationMode: z.boolean().optional(),
        karmaEnabled: z.boolean().optional(),
        celebrations: z.boolean().optional(),
        dateFormat: z.enum(['dmy', 'mdy']).optional(),
        nextWeekDay: z.number().int().min(1).max(7).transform((day) => day as Weekday).optional(),
        weekendStartDay: z.number().int().min(1).max(7).transform((day) => day as Weekday).optional(),
        startPage: z.string().regex(/^(inbox|today|upcoming|(project|label|filter):[\w-]{1,100})$/).optional(),
        sidebarHidden: z.array(z.enum(SIDEBAR_VIEWS)).max(SIDEBAR_VIEWS.length).optional(),
        sidebarCounts: z.boolean().optional(),
        sidebarFiltersLabels: z.boolean().optional(),
        extraControls: z.boolean().optional(),
        quickAddBar: z.array(z.enum([...QUICK_ADD_ACTIONS])).max(7).optional(),
        completedSound: z.boolean().optional(),
        sidebarName: z.string().max(40).optional(),
        backupIntervalHours: z.union([z.literal(6), z.literal(12), z.literal(24)]).optional(),
        backupKeep: z.number().int().min(1).max(365).optional(),
        startMinimized: z.boolean().optional()
      })
      .strict()
  })
  .strict()
  .refine(({ viewEdit, patch }) => {
    if (!viewEdit) return true
    const options = patch.viewOptions
    return Object.keys(patch).length === 1 && !!options && Object.keys(options).length === 1 &&
      Object.hasOwn(options, viewEdit.key) &&
      (!viewEdit.project || (viewEdit.key.startsWith('project:') && !options[viewEdit.key].layout))
  })

/** Plan E25e: a page of the activity. */
export const activityQuerySchema = z
  .object({
    projectId: z.string().min(1).optional(),
    taskId: z.string().min(1).optional(),
    eventTypes: z.array(z.enum(['added', 'updated', 'completed', 'uncompleted', 'deleted', 'archived', 'unarchived', 'moved'])).optional(),
    objectTypes: z.array(z.enum(['task', 'project', 'section', 'comment'])).optional(),
    // The regex guarantees the "object:event" shape the type spells out.
    kinds: z
      .array(z.string().regex(/^(task|project|section|comment):(added|updated|completed|uncompleted|deleted|archived|unarchived|moved)$/))
      .transform((values) => values as ActivityKind[])
      .optional(),
    from: reportDay.optional(),
    to: reportDay.optional(),
    before: z.number().int().positive().optional(),
    limit: z.number().int().min(1).max(500).optional()
  })
  .strict()
  .refine(({ from, to }) => !from || !to || from <= to)

/** Plan E25e: the activity as Markdown (up to 20 MB). */
export const activityExportSchema = z.object({ markdown: z.string().max(20_000_000) }).strict()

/** Plan E49a: a project to CSV. */
export const projectCsvExportSchema = z.object({ id: z.string().min(1), relativeDates: z.boolean() }).strict()

/** A global shortcut to set (plan E27a): an accelerator as the recorder makes it, or none. */
export const setShortcutSchema = z.object({
  kind: z.enum(['quickAdd', 'showApp']),
  accelerator: z.string().regex(ACCELERATOR_PATTERN).nullable()
})

/** An automatic backup of the list, by file name (plan E27b). */
export const backupFileSchema = z.object({ name: z.string().max(200), expectedFolder: z.string().max(2048) })

export const pauseShortcutsSchema = z.object({ paused: z.boolean() })
