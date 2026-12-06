/**
 * Filter keywords. Portuguese and English are always recognized, whatever
 * the interface language (plan E27c1), so a saved filter keeps working when
 * the language changes. Phrases are compared word by word after
 * normalizeText (no accents, lower case): "Próximos 7 dias" = "proximos 7 dias".
 * The longest phrase wins ("sem data de vencimento" before "sem data").
 * English forms follow the original app (plan E22, docs/ESTUDO-TODOIST.md).
 */
export const FILTER_KEYWORDS = {
  all: ['all', '*', 'view all', 'ver todas', 'ver todos', 'ver tudo'],
  today: ['today', 'hoje'],
  tomorrow: ['tomorrow', 'amanha'],
  yesterday: ['yesterday', 'ontem'],
  overdue: [
    'overdue',
    'over due',
    'od',
    'atrasada',
    'atrasadas',
    'atrasado',
    'atrasados',
    'vencida',
    'vencidas',
    'vencido',
    'vencidos'
  ],
  noDate: [
    'no date',
    'no-date',
    'nodate',
    'sem data',
    'sem-data',
    // Same as "no date" until deadlines exist (plan E42).
    'no due date',
    'sem data de vencimento'
  ],
  /** Without a deadline (plan E42d). */
  noDeadline: ['no deadline', 'sem prazo', 'sem deadline'],
  /** Has a date but no time. */
  noTime: ['no time', 'sem hora', 'sem horario'],
  noLabels: ['no labels', 'no label', 'sem etiqueta', 'sem etiquetas'],
  /** p4. */
  noPriority: ['no priority', 'sem prioridade', 'nenhuma prioridade'],
  /** Today and the next six days. */
  next7Days: ['next 7 days', 'proximos 7 dias'],
  /** Calendar week (the "start of week" preference). */
  thisWeek: ['this week', 'esta semana', 'essa semana'],
  nextWeek: ['next week', 'proxima semana', 'semana que vem'],
  lastWeek: ['last week', 'semana passada', 'semana anterior'],
  thisMonth: ['this month', 'este mes', 'esse mes'],
  nextMonth: ['next month', 'proximo mes', 'mes que vem'],
  lastMonth: ['last month', 'mes passado', 'mes anterior'],
  thisQuarter: ['this quarter', 'este trimestre', 'esse trimestre'],
  nextQuarter: ['next quarter', 'proximo trimestre', 'trimestre que vem'],
  lastQuarter: ['last quarter', 'trimestre passado', 'trimestre anterior'],
  thisYear: ['this year', 'este ano', 'esse ano'],
  nextYear: ['next year', 'proximo ano', 'ano que vem'],
  lastYear: ['last year', 'ano passado', 'ano anterior'],
  completed: ['completed', 'concluida', 'concluidas', 'concluido', 'concluidos'],
  recurring: ['recurring', 'recorrente', 'recorrentes'],
  subtask: ['subtask', 'subtasks', 'subtarefa', 'subtarefas'],
  /** "* Título" (plan E40c). */
  uncompletable: ['uncompletable', 'incompletable', 'nao completavel', 'incompletavel']
} as const satisfies Record<string, readonly string[]>

export type FilterKeyword = keyof typeof FILTER_KEYWORDS

/**
 * Prefixes written as words and a colon ("date before:", "projeto:"),
 * normalized (no accents, lower case, single spaces), with what they mean.
 */
export const FILTER_COLON_PREFIXES = {
  search: ['search', 'q', 'pesquisar', 'buscar'],
  project: ['project', 'projeto'],
  projectTree: ['p'],
  label: ['label', 'etiqueta'],
  priority: ['priority', 'prioridade'],
  dueOn: ['due', 'date', 'vencimento', 'com vencimento em', 'para fazer'],
  dueBefore: [
    'due before',
    'date before',
    'vencimento antes de',
    'com vencimento antes de',
    'para fazer antes de'
  ],
  dueAfter: [
    'due after',
    'date after',
    'vencimento depois de',
    'com vencimento depois de',
    'para fazer depois de'
  ],
  // The deadline (plan E42d), as in the original.
  deadlineOn: ['deadline', 'prazo'],
  deadlineBefore: ['deadline before', 'prazo antes de'],
  deadlineAfter: ['deadline after', 'prazo depois de'],
  createdOn: ['created', 'added', 'criada em', 'criado em', 'adicionada em', 'adicionado em'],
  createdBefore: ['created before', 'added before', 'criada antes de', 'criado antes de'],
  createdAfter: ['created after', 'added after', 'criada depois de', 'criado depois de']
} as const satisfies Record<string, readonly string[]>

export type FilterColonPrefix = keyof typeof FILTER_COLON_PREFIXES
