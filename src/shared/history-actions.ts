/**
 * Codes of history (undo/redo) actions. The change_log stores the code; the
 * text shown to the user comes from it (pt-BR here until the i18n catalog of
 * E27c1 takes over), so changing a label never rewrites stored history.
 */

export const HISTORY_ACTIONS = {
  'task.create': { one: 'Criar tarefa', many: 'Criar tarefas' },
  'task.update': { one: 'Editar tarefa', many: 'Editar tarefas' },
  'task.complete': { one: 'Concluir tarefa', many: 'Concluir tarefas' },
  'task.reopen': { one: 'Reabrir tarefa', many: 'Reabrir tarefas' },
  'task.advanceRecurrence': { one: 'Avançar recorrência', many: 'Avançar recorrências' },
  'task.delete': { one: 'Excluir tarefa', many: 'Excluir tarefas' },
  'task.move': { one: 'Mover tarefa', many: 'Mover tarefas' },
  'task.reorder': { one: 'Reordenar tarefa', many: 'Reordenar tarefas' },
  'task.archive': { one: 'Arquivar tarefa', many: 'Arquivar tarefas' },
  'task.restore': { one: 'Restaurar tarefa', many: 'Restaurar tarefas' },
  'task.priority': { one: 'Alterar prioridade', many: 'Alterar prioridades' },
  'task.labels': { one: 'Alterar etiquetas', many: 'Alterar etiquetas' },
  'project.create': { one: 'Criar projeto', many: 'Criar projetos' },
  'project.update': { one: 'Editar projeto', many: 'Editar projetos' },
  'project.reorder': { one: 'Reordenar projetos', many: 'Reordenar projetos' },
  'project.delete': { one: 'Excluir projeto', many: 'Excluir projetos' },
  'project.archive': { one: 'Arquivar projeto', many: 'Arquivar projetos' },
  'project.restore': { one: 'Restaurar projeto', many: 'Restaurar projetos' },
  'label.create': { one: 'Criar etiqueta', many: 'Criar etiquetas' },
  'label.update': { one: 'Editar etiqueta', many: 'Editar etiquetas' },
  'label.reorder': { one: 'Reordenar etiquetas', many: 'Reordenar etiquetas' },
  'label.delete': { one: 'Excluir etiqueta', many: 'Excluir etiquetas' },
  'template.apply': {
    one: 'Criar projeto a partir de template',
    many: 'Criar projetos a partir de template'
  },
  legacy: { one: 'Alteração', many: 'Alterações' }
} as const

export type HistoryActionCode = keyof typeof HISTORY_ACTIONS

/** change_log entity types whose entries can be undone. */
export const UNDOABLE_ENTITY_TYPES: ReadonlySet<string> = new Set([
  'task',
  'project',
  'label',
  'batch'
])

export function isHistoryActionCode(value: string): value is HistoryActionCode {
  return Object.prototype.hasOwnProperty.call(HISTORY_ACTIONS, value)
}

/** Text of an action ("Concluir tarefas"); `count` picks singular/plural. */
export function describeHistoryAction(
  action: string,
  args?: { count?: number } | null,
  fallback?: string
): string {
  if (!isHistoryActionCode(action) || action === 'legacy') {
    return fallback && fallback.trim() ? fallback : HISTORY_ACTIONS.legacy.one
  }
  const texts = HISTORY_ACTIONS[action]
  return (args?.count ?? 1) > 1 ? texts.many : texts.one
}

const LEGACY_LABELS: Record<string, HistoryActionCode> = {
  'Criar tarefa': 'task.create',
  'Editar tarefa': 'task.update',
  'Concluir tarefa': 'task.complete',
  'Reabrir tarefa': 'task.reopen',
  'Avançar recorrência': 'task.advanceRecurrence',
  'Excluir tarefa': 'task.delete',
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
  return typeof label === 'string' ? (LEGACY_LABELS[label] ?? 'legacy') : 'legacy'
}
