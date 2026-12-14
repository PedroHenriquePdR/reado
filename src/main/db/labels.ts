import { and, asc, eq, isNull } from 'drizzle-orm'
import type { CreateLabelInput, ReorderLabelsInput, UpdateLabelInput } from '@shared/api'
import type { Label } from '@shared/types'
import { getDatabase, getSqlite } from './database'
import { logChange, newId, nextOrder, nowIso, pickLabelColor } from './helpers'
import { labels } from './schema'
import { AppError } from '@shared/errors'
import { normalizeText } from '@shared/text'

export interface LabelSnapshot extends Label {
  deletedAt: string | null
}

export interface LabelBundle {
  label: LabelSnapshot
  taskIds: string[]
}

function toLabel(row: typeof labels.$inferSelect): Label {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isFavorite: row.isFavorite,
    labelOrder: row.labelOrder,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export function listLabels(): Label[] {
  return getDatabase()
    .select()
    .from(labels)
    .where(isNull(labels.deletedAt))
    .orderBy(asc(labels.labelOrder), asc(labels.name))
    .all()
    .map(toLabel)
}

export function getLabel(id: string): Label | null {
  const row = getDatabase()
    .select()
    .from(labels)
    .where(and(eq(labels.id, id), isNull(labels.deletedAt)))
    .get()
  return row ? toLabel(row) : null
}

export function getLabelSnapshot(id: string): LabelSnapshot | null {
  const row = getDatabase().select().from(labels).where(eq(labels.id, id)).get()
  if (!row) return null
  return { ...toLabel(row), deletedAt: row.deletedAt }
}

export function getLabelBundle(id: string): LabelBundle | null {
  const label = getLabelSnapshot(id)
  if (!label) return null
  const taskIds = (
    getSqlite()
      .prepare('SELECT task_id FROM task_labels WHERE label_id = ?')
      .all(id) as Array<{ task_id: string }>
  ).map((row) => row.task_id)
  return { label, taskIds }
}

/**
 * Restores label rows from history snapshots. Task links are rewritten only
 * when `restoreLinks` is true (label create/delete payloads, which capture the
 * real links). Update/reorder payloads carry `taskIds: []` as "not captured",
 * and rewriting links from them would detach the label from every task.
 */
export function restoreLabelBundles(
  bundles: LabelBundle[],
  options: { restoreLinks: boolean } = { restoreLinks: true }
): void {
  if (bundles.length === 0) return
  const connection = getSqlite()

  const run = connection.transaction(() => {
    for (const bundle of bundles) {
      const label = bundle.label
      connection
        .prepare(
          `INSERT INTO labels (
             id, name, color, is_favorite, label_order, created_at, updated_at, deleted_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             name = excluded.name,
             color = excluded.color,
             is_favorite = excluded.is_favorite,
             label_order = excluded.label_order,
             created_at = excluded.created_at,
             updated_at = excluded.updated_at,
             deleted_at = excluded.deleted_at`
        )
        .run(
          label.id,
          label.name,
          label.color,
          label.isFavorite ? 1 : 0,
          label.labelOrder,
          label.createdAt,
          label.updatedAt,
          label.deletedAt
        )

      if (!options.restoreLinks) continue

      connection.prepare('DELETE FROM task_labels WHERE label_id = ?').run(label.id)
      const insertLink = connection.prepare(
        'INSERT OR IGNORE INTO task_labels (task_id, label_id) VALUES (?, ?)'
      )
      for (const taskId of bundle.taskIds) {
        const exists = connection
          .prepare('SELECT 1 AS found FROM tasks WHERE id = ?')
          .get(taskId) as { found: number } | undefined
        if (exists) insertLink.run(taskId, label.id)
      }
    }
  })

  run()
}

export function deleteLabelBundles(ids: string[]): void {
  if (ids.length === 0) return
  const connection = getSqlite()
  const run = connection.transaction(() => {
    const removeLinks = connection.prepare('DELETE FROM task_labels WHERE label_id = ?')
    const removeLabel = connection.prepare('DELETE FROM labels WHERE id = ?')
    for (const id of ids) {
      removeLinks.run(id)
      removeLabel.run(id)
    }
  })
  run()
}

/**
 * The same name up to case and accents (plan E33): "@cafe" finds "Café", and
 * "CAFÉ" is no new label. SQLite's lower() only folds ASCII letters.
 */
export function findLabelByName(name: string): Label | null {
  const wanted = normalizeText(name)
  const row = getDatabase()
    .select()
    .from(labels)
    .where(isNull(labels.deletedAt))
    .all()
    .find((label) => normalizeText(label.name) === wanted)
  return row ? toLabel(row) : null
}

export function ensureLabel(name: string): Label {
  const normalized = name.trim()
  if (!normalized) throw new Error('O nome da etiqueta é obrigatório')

  const existing = findLabelByName(normalized)
  if (existing) return existing

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = nextOrder(connection, 'labels', 'label_order')
  const color = pickLabelColor(listLabels().length)

  getDatabase()
    .insert(labels)
    .values({
      id,
      name: normalized,
      color,
      isFavorite: false,
      labelOrder: order,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  logChange(connection, 'label', id, 'create', { name: normalized })
  const created = getLabel(id)
  if (!created) throw new Error('Falha ao criar a etiqueta')
  return created
}

export function createLabel(input: CreateLabelInput): Label {
  const name = input.name.trim()
  if (!name) throw new Error('O nome da etiqueta é obrigatório')
  if (findLabelByName(name)) throw new Error('Já existe uma etiqueta com esse nome')

  const connection = getSqlite()
  const id = newId()
  const timestamp = nowIso()
  const order = input.labelOrder ?? nextOrder(connection, 'labels', 'label_order')

  getDatabase()
    .insert(labels)
    .values({
      id,
      name,
      color: input.color ?? pickLabelColor(listLabels().length),
      isFavorite: false,
      labelOrder: order,
      createdAt: timestamp,
      updatedAt: timestamp
    })
    .run()

  const created = getLabel(id)
  if (!created) throw new Error('Falha ao criar a etiqueta')
  const snapshot = getLabelSnapshot(id)
  logChange(connection, 'label', id, 'create', {
    undoable: true,
    entity: 'label',
    action: 'create',
    label: 'Criar etiqueta',
    before: null,
    after: snapshot ? [{ label: snapshot, taskIds: [] }] : []
  })
  return created
}

export function updateLabel(input: UpdateLabelInput): Label {
  const current = getLabel(input.id)
  if (!current) throw new AppError('label.notFound', 'Etiqueta não encontrada')
  const { expected } = input
  if (expected && (expected.name !== current.name || expected.color !== current.color ||
      expected.isFavorite !== current.isFavorite)) {
    throw new AppError('savedItem.editConflict', 'O item mudou durante a edição')
  }
  const beforeSnapshot = getLabelSnapshot(input.id)
  const before = beforeSnapshot
    ? { label: beforeSnapshot, taskIds: [] }
    : null

  const patch: Partial<typeof labels.$inferInsert> = { updatedAt: nowIso() }
  if (input.name !== undefined) {
    const name = input.name.trim()
    if (!name) throw new Error('O nome da etiqueta é obrigatório')
    const duplicate = findLabelByName(name)
    if (duplicate && duplicate.id !== input.id) {
      throw new Error('Já existe uma etiqueta com esse nome')
    }
    patch.name = name
  }
  if (input.color !== undefined) patch.color = input.color
  if (input.isFavorite !== undefined) patch.isFavorite = input.isFavorite

  getDatabase().update(labels).set(patch).where(eq(labels.id, input.id)).run()

  const updated = getLabel(input.id)
  if (!updated) throw new AppError('label.notFound', 'Etiqueta não encontrada')
  const afterSnapshot = getLabelSnapshot(input.id)
  logChange(getSqlite(), 'label', input.id, 'update', {
    undoable: true,
    entity: 'label',
    action: 'update',
    label: 'Editar etiqueta',
    before: before ? [before] : null,
    after: afterSnapshot ? [{ label: afterSnapshot, taskIds: [] }] : null
  })
  return updated
}

export function reorderLabels(input: ReorderLabelsInput): Label[] {
  const connection = getSqlite()
  const db = getDatabase()
  const timestamp = nowIso()
  const beforeById = new Map(
    input.items
      .map((item) => getLabelSnapshot(item.id))
      .filter((snapshot): snapshot is NonNullable<typeof snapshot> => snapshot !== null)
      .map((snapshot) => [snapshot.id, snapshot])
  )

  const run = connection.transaction(() => {
    for (const item of input.items) {
      db.update(labels)
        .set({ labelOrder: item.labelOrder, updatedAt: timestamp })
        .where(eq(labels.id, item.id))
        .run()
    }
  })
  run()

  const before = []
  const after = []
  for (const snapshot of beforeById.values()) {
    const current = getLabelSnapshot(snapshot.id)
    if (!current || current.labelOrder === snapshot.labelOrder) continue
    before.push(snapshot)
    after.push(current)
  }
  if (before.length > 0) {
    logChange(connection, 'label', before[0].id, 'update', {
      undoable: true,
      entity: 'label',
      action: 'reorder',
      label: 'Reordenar etiquetas',
      before: before.map((label) => ({ label, taskIds: [] })),
      after: after.map((label) => ({ label, taskIds: [] }))
    })
  }

  return listLabels()
}

export function deleteLabel(id: string): void {
  const connection = getSqlite()
  const before = getLabelBundle(id)
  connection.prepare('DELETE FROM task_labels WHERE label_id = ?').run(id)
  connection.prepare('DELETE FROM labels WHERE id = ?').run(id)
  logChange(connection, 'label', id, 'delete', {
    undoable: true,
    entity: 'label',
    action: 'delete',
    label: 'Excluir etiqueta',
    before: before ? [before] : null,
    after: null
  })
}
