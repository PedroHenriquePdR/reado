/**
 * Filter keywords. Portuguese and English are always recognized, whatever
 * the interface language (plan E27c1), so a saved filter keeps working when
 * the language changes. Phrases are compared word by word after
 * normalizeText (no accents, lower case): "Próximos 7 dias" = "proximos 7 dias".
 */
export const FILTER_KEYWORDS = {
  all: ['all', '*'],
  today: ['today', 'hoje'],
  tomorrow: ['tomorrow', 'amanha'],
  yesterday: ['yesterday', 'ontem'],
  overdue: [
    'overdue',
    'atrasada',
    'atrasadas',
    'atrasado',
    'atrasados',
    'vencida',
    'vencidas',
    'vencido',
    'vencidos'
  ],
  noDate: ['no date', 'no-date', 'nodate', 'sem data', 'sem-data'],
  /** Today and the next six days. */
  next7Days: ['next 7 days', 'proximos 7 dias'],
  /** Calendar week (the "start of week" preference). */
  thisWeek: ['this week', 'esta semana', 'essa semana'],
  nextWeek: ['next week', 'proxima semana', 'semana que vem'],
  completed: ['completed', 'concluida', 'concluidas', 'concluido', 'concluidos'],
  recurring: ['recurring', 'recorrente', 'recorrentes'],
  subtask: ['subtask', 'subtasks', 'subtarefa', 'subtarefas']
} as const satisfies Record<string, readonly string[]>

export type FilterKeyword = keyof typeof FILTER_KEYWORDS
