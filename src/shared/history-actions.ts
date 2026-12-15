import { createTranslator, type Translator } from './i18n'

/**
 * Codes of history (undo/redo) actions. The change_log stores the code; the
 * text shown to the user comes from the i18n catalog
 * (`history.actions.<code>`), so wording changes never rewrite history.
 */
export const HISTORY_ACTION_CODES = [
  'task.create',
  'task.update',
  'task.complete',
  'task.reopen',
  'task.advanceRecurrence',
  'task.delete',
  'task.duplicate',
  'task.move',
  'task.reorder',
  'task.archive',
  'task.restore',
  'task.priority',
  'task.schedule',
  'task.deadline',
  'task.postpone',
  'comment.update',
  'comment.delete',
  'section.create',
  'section.update',
  'section.reorder',
  'section.delete',
  'section.archive',
  'section.restore',
  'section.move',
  'section.duplicate',
  'filter.create',
  'filter.duplicate',
  'filter.update',
  'filter.reorder',
  'filter.delete',
  'reminder.create',
  'reminder.delete',
  'template.create',
  'template.delete',
  'task.completeForever',
  'task.priorityReview',
  'task.labels',
  'project.create',
  'project.update',
  'project.reorder',
  'project.move',
  'project.delete',
  'project.duplicate',
  'project.archive',
  'project.restore',
  'label.create',
  'label.update',
  'label.reorder',
  'label.delete',
  'template.apply',
  'todoist.import',
  'legacy'
] as const

export type HistoryActionCode = (typeof HISTORY_ACTION_CODES)[number]

const CODES: ReadonlySet<string> = new Set(HISTORY_ACTION_CODES)

/** change_log entity types whose entries can be undone. */
export const UNDOABLE_ENTITY_TYPES: ReadonlySet<string> = new Set([
  'task',
  'project',
  'label',
  'comment',
  // Rows written back whole (plan E24).
  'section',
  'filter',
  'reminder',
  'template',
  'batch'
])

export function isHistoryActionCode(value: string): value is HistoryActionCode {
  return CODES.has(value)
}

const defaultTranslator = createTranslator('pt-BR')

/** Text of an action ("Concluir tarefas"); `count` picks singular/plural. */
export function describeHistoryAction(
  action: string,
  args?: { count?: number } | null,
  fallback?: string,
  t: Translator = defaultTranslator
): string {
  if (!isHistoryActionCode(action) || action === 'legacy') {
    return fallback && fallback.trim() ? fallback : t('history.actions.legacy')
  }
  return t.dynamic(`history.actions.${action}`, { count: args?.count ?? 1 }, fallback)
}

const LEGACY_LABELS: Record<string, HistoryActionCode> = {
  'Criar tarefa': 'task.create',
  'Editar tarefa': 'task.update',
  'Concluir tarefa': 'task.complete',
  'Concluir para sempre': 'task.completeForever',
  'Editar comentário': 'comment.update',
  'Excluir comentário': 'comment.delete',
  'Reabrir tarefa': 'task.reopen',
  'Avançar recorrência': 'task.advanceRecurrence',
  'Excluir tarefa': 'task.delete',
  'Duplicar tarefa': 'task.duplicate',
  'Mover tarefa': 'task.move',
  'Reordenar tarefa': 'task.reorder',
  'Reordenar tarefas': 'task.reorder',
  'Arquivar tarefa': 'task.archive',
  'Arquivar tarefas': 'task.archive',
  'Restaurar tarefa': 'task.restore',
  'Restaurar tarefas': 'task.restore',
  'Criar projeto': 'project.create',
  'Editar projeto': 'project.update',
  'Reordenar projetos': 'project.reorder',
  'Mover projeto': 'project.move',
  'Excluir projeto': 'project.delete',
  'Arquivar projeto': 'project.archive',
  'Restaurar projeto': 'project.restore',
  'Criar etiqueta': 'label.create',
  'Editar etiqueta': 'label.update',
  'Reordenar etiquetas': 'label.reorder',
  'Excluir etiqueta': 'label.delete'
}

/** Code for a label written by v0.1–v0.3 (or by call sites still passing labels). */
export function actionFromLegacyLabel(label: unknown): HistoryActionCode {
  if (typeof label !== 'string') return 'legacy'
  // Newer steps carry the code itself (plan E24).
  if (isHistoryActionCode(label)) return label
  return LEGACY_LABELS[label] ?? 'legacy'
}
