import { z } from 'zod'

const id = z.string().min(1)
const priority = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const nullableId = z.string().min(1).nullable().optional()

export const taskCreateSchema = z
  .object({
    content: z.string().trim().min(1),
    description: z.string().optional(),
    projectId: nullableId,
    sectionId: nullableId,
    parentId: nullableId,
    priority: priority.optional(),
    dueDate: dateKey.nullable().optional(),
    dueDatetime: z.string().nullable().optional(),
    dueString: z.string().nullable().optional(),
    recurrence: z.string().nullable().optional(),
    labelNames: z.array(z.string().min(1)).optional(),
    labelIds: z.array(id).optional()
  })
  .strict()

export const taskUpdateSchema = z
  .object({
    id,
    content: z.string().trim().min(1).optional(),
    description: z.string().optional(),
    projectId: nullableId,
    sectionId: nullableId,
    parentId: nullableId,
    priority: priority.optional(),
    dueDate: dateKey.nullable().optional(),
    dueDatetime: z.string().nullable().optional(),
    dueString: z.string().nullable().optional(),
    recurrence: z.string().nullable().optional(),
    labelNames: z.array(z.string().min(1)).optional(),
    labelIds: z.array(id).optional(),
    childOrder: z.number().optional()
  })
  .strict()

export const taskToggleSchema = z
  .object({
    id,
    completed: z.boolean()
  })
  .strict()

export const taskReorderSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id,
            childOrder: z.number(),
            projectId: nullableId,
            sectionId: nullableId
          })
          .strict()
      )
      .min(1)
  })
  .strict()

const pickedFileSchema = z
  .object({
    name: z.string().min(1),
    path: z.string().min(1),
    size: z.number().int().nonnegative(),
    mimeType: z.string().min(1)
  })
  .strict()

export const bulkTaskSchema = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('complete'),
      ids: z.array(id).min(1),
      completed: z.boolean()
    })
    .strict(),
  z
    .object({
      action: z.literal('delete'),
      ids: z.array(id).min(1)
    })
    .strict(),
  z
    .object({
      action: z.literal('move'),
      ids: z.array(id).min(1),
      projectId: id.nullable(),
      sectionId: id.nullable()
    })
    .strict(),
  z
    .object({
      action: z.literal('priority'),
      ids: z.array(id).min(1),
      priority
    })
    .strict(),
  z
    .object({
      action: z.literal('labels'),
      ids: z.array(id).min(1),
      addLabelIds: z.array(id),
      removeLabelIds: z.array(id)
    })
    .strict(),
  z
    .object({
      action: z.literal('archive'),
      ids: z.array(id).min(1)
    })
    .strict()
])

export const archiveTasksSchema = z
  .object({
    ids: z.array(id).min(1)
  })
  .strict()

export const commentCreateSchema = z
  .object({
    taskId: id,
    content: z.string().trim().max(10_000),
    attachments: z.array(pickedFileSchema).max(5).optional()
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
            childOrder: z.number()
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
            sectionOrder: z.number()
          })
          .strict()
      )
      .min(1)
  })
  .strict()

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(1),
    color: z.string().optional(),
    parentId: nullableId,
    viewStyle: z.enum(['list', 'board']).optional()
  })
  .strict()

export const projectUpdateSchema = z
  .object({
    id,
    name: z.string().trim().min(1).optional(),
    color: z.string().optional(),
    isFavorite: z.boolean().optional(),
    viewStyle: z.enum(['list', 'board']).optional(),
    childOrder: z.number().optional()
  })
  .strict()

export const sectionCreateSchema = z
  .object({
    projectId: id,
    name: z.string().trim().min(1)
  })
  .strict()

export const sectionUpdateSchema = z
  .object({
    id,
    name: z.string().trim().min(1).optional(),
    sectionOrder: z.number().optional()
  })
  .strict()

export const labelCreateSchema = z
  .object({
    name: z.string().trim().min(1),
    color: z.string().optional()
  })
  .strict()

export const labelUpdateSchema = z
  .object({
    id,
    name: z.string().trim().min(1).optional(),
    color: z.string().optional(),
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
            labelOrder: z.number()
          })
          .strict()
      )
      .min(1)
  })
  .strict()

export const filterCreateSchema = z
  .object({
    name: z.string().trim().min(1),
    query: z.string().trim().min(1),
    color: z.string().optional()
  })
  .strict()

export const filterUpdateSchema = z
  .object({
    id,
    name: z.string().trim().min(1).optional(),
    query: z.string().trim().min(1).optional(),
    color: z.string().optional(),
    isFavorite: z.boolean().optional()
  })
  .strict()

export const reminderCreateSchema = z
  .object({
    taskId: id,
    remindAt: z.string().min(1)
  })
  .strict()

export const templateCreateFromProjectSchema = z
  .object({
    projectId: id,
    name: z.string().trim().min(1),
    description: z.string().optional()
  })
  .strict()

export const templateCreateProjectSchema = z
  .object({
    templateId: id,
    name: z.string().trim().min(1)
  })
  .strict()

export const settingsUpdateSchema = z
  .object({
    patch: z
      .object({
        theme: z.enum(['light', 'dark', 'system']).optional(),
        timeFormat: z.enum(['12', '24']).optional(),
        startOfWeek: z.enum(['monday', 'sunday']).optional(),
        stayInTray: z.boolean().optional(),
        openAtLogin: z.boolean().optional(),
        notifications: z.boolean().optional(),
        autoBackup: z.boolean().optional(),
        backupFolder: z.string().max(2048).optional(),
        checkUpdatesOnStartup: z.boolean().optional(),
        autoDownloadUpdates: z.boolean().optional()
      })
      .strict()
  })
  .strict()
