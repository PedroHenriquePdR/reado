/**
 * pt-BR catalog: the source of truth for every user-facing text. Other
 * catalogs (en.ts) mirror its shape; a missing key falls back to pt-BR.
 *
 * Plural entries are `{ one, other }`. Placeholders use `{name}`.
 * New UI text is added here, never hardcoded (plan E27c1).
 */
export const ptBR = {
  common: {
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    save: 'Salvar',
    close: 'Fechar',
    delete: 'Excluir',
    undo: 'Desfazer',
    redo: 'Refazer'
  },
  toast: {
    close: 'Fechar aviso'
  },
  commands: {
    quickAdd: 'Adicionar tarefa',
    search: 'Buscar tarefas, projetos e etiquetas',
    palette: 'Paleta de comandos',
    preferences: 'Preferências',
    help: 'Atalhos de teclado',
    goInbox: 'Ir para Caixa de entrada',
    goToday: 'Ir para Hoje',
    goUpcoming: 'Ir para Em breve',
    goProductivity: 'Ir para Produtividade',
    goArchive: 'Ir para Arquivados',
    undo: 'Desfazer',
    redo: 'Refazer',
    nextTask: 'Próxima tarefa',
    previousTask: 'Tarefa anterior',
    firstTask: 'Primeira tarefa da lista',
    lastTask: 'Última tarefa da lista',
    openTask: 'Abrir tarefa',
    editTask: 'Editar o título',
    completeTask: 'Concluir a tarefa',
    priority1: 'Prioridade 1',
    priority2: 'Prioridade 2',
    priority3: 'Prioridade 3',
    priority4: 'Prioridade 4',
    scheduleTask: 'Escolher a data',
    moveTask: 'Mover para…',
    deleteTask: 'Excluir a tarefa',
    selectTask: 'Selecionar',
    indentTask: 'Recuar',
    outdentTask: 'Promover',
    copyTaskLink: 'Copiar link da tarefa',
    taskMenu: 'Menu da tarefa',
    dismiss: 'Fechar ou cancelar',
    toggleSidebar: 'Mostrar ou ocultar a barra lateral',
    focusSidebar: 'Alternar o foco entre a barra lateral e a visão',
    toggleAll: 'Recolher ou expandir tudo na visão',
    quickAddProject: 'Escolher o projeto',
    quickAddSection: 'Escolher a seção',
    quickAddLabel: 'Adicionar etiqueta',
    quickAddPriority: 'Definir a prioridade',
    quickAddReminder: 'Adicionar lembrete',
    quickAddDescription: 'Ir para a descrição',
    goBack: 'Voltar à visão anterior',
    goForward: 'Avançar para a próxima visão',
    goHome: 'Ir para a visão inicial',
    goProjectPicker: 'Abrir um projeto…',
    goSectionPicker: 'Abrir uma seção…',
    goLabelPicker: 'Abrir uma etiqueta…',
    openInProject: 'Abrir a tarefa no projeto dela',
    commentTask: 'Comentar a tarefa',
    removeDate: 'Remover a data',
    changePriority: 'Escolher a prioridade…',
    changeLabels: 'Mudar as etiquetas',
    reminders: 'Lembretes',
    editBelow: 'Editar a tarefa de baixo',
    editAbove: 'Editar a tarefa de cima',
    addTaskBottom: 'Nova tarefa no fim da lista',
    addTaskTop: 'Nova tarefa no topo da lista',
    toggleSubtasks: 'Expandir ou recolher as subtarefas',
    addProject: 'Adicionar projeto',
    keyDelete: 'Excluir',
    globalQuickAdd: 'Adicionar tarefa de qualquer lugar',
    goEmpty: 'Nada com esse nome.',
    keyEsc: 'Esc',
    saveNext: 'Salvar e criar outra',
    saveBelow: 'Salvar e criar outra abaixo',
    saveAbove: 'Salvar e criar outra acima',
    extendDown: 'Selecionar também a tarefa de baixo',
    extendUp: 'Selecionar também a tarefa de cima',
    selectAll: 'Selecionar todas as tarefas',
    focusBulkBar: 'Ir para a barra de seleção',
    addSection: 'Adicionar seção',
    toggleLayout: 'Trocar o layout',
    sortDate: 'Ordenar por data',
    sortPriority: 'Ordenar por prioridade',
    sortName: 'Ordenar por nome',
    projectActions: 'Ações do projeto',
    calendarToday: 'Voltar para hoje',
    calendarNext: 'Próxima semana ou mês',
    calendarPrev: 'Semana ou mês anterior',
    pickUp: 'Pegar a tarefa para mover',
    dragMove: 'Mover para outro lugar',
    dragDrop: 'Soltar',
    dragCancel: 'Devolver ao lugar onde estava',
    dragToSidebar: 'Levar à barra lateral e voltar',
    setDeadline: 'Escolher o prazo…',
    removeDeadline: 'Remover o prazo',
    quickAddDeadline: 'Definir o prazo',
    goCompleted: 'Ir para Concluídas',
    goActivity: 'Ir para Atividade',
    importTemplateCsv: 'Importar CSV como modelo',
    then: 'depois',
    groups: {
      desktop: 'Desktop',
      general: 'Geral',
      quickAdd: 'Adicionar tarefa (rápido)',
      navigate: 'Navegar',
      editTask: 'Editar tarefa',
      addTask: 'Adicionar tarefa na lista',
      subtask: 'Subtarefas',
      projects: 'Projetos',
      moveByKeyboard: 'Mover pelo teclado',
      calendar: 'Calendário e Em breve'
    },
    helpFooter: 'Os atalhos são ignorados enquanto você digita em um campo.',
    helpClose: 'Fechar ajuda',
    taskSection: 'Tarefa: {content}',
    goProject: 'Ir para o projeto {name}',
    goLabel: 'Ir para a etiqueta @{name}',
    goFilter: 'Ir para o filtro {name}',
    space: 'Espaço',
    or: 'ou'
  },
  palette: {
    placeholder: 'Digite um comando…',
    input: 'Comando',
    empty: 'Nenhum comando encontrado.',
    actions: 'Ações',
    navigation: 'Navegação',
    navigate: 'navegar',
    run: 'executar',
    themeLight: 'Usar tema claro',
    themeDark: 'Usar tema escuro'
  },
  dnd: {
    item: 'item',
    instructions:
      'Para pegar um item, pressione Espaço ou Enter. Use as setas para mover e Espaço ou Enter de novo para soltar. Esc cancela.',
    start: 'Pegou {item}.',
    over: '{item} está sobre {target}.',
    outside: '{item} não está sobre um lugar para soltar.',
    end: '{item} solto sobre {target}.',
    dropped: '{item} solto.',
    sidebarOver: 'Na barra lateral: {target}. Espaço solta aqui; F6 volta para a lista.',
    sidebarBack: 'De volta à lista.',
    sidebarDropped: 'Solto em {target}.',
    cancel: 'Arrasto cancelado. {item} voltou ao lugar.'
  },
  taskMenu: {
    postpone: 'Adiar',
    completeForever: 'Concluir para sempre',
    label: 'Ações da tarefa',
    more: 'Mais ações da tarefa',
    schedule: 'Agendar',
    schedulePick: 'Escolher data…',
    priority: 'Prioridade',
    priorityItem: 'Prioridade {priority}',
    move: 'Mover para…',
    indent: 'Recuar',
    outdent: 'Promover',
    duplicate: 'Duplicar',
    copyLink: 'Copiar link',
    copyText: 'Copiar como texto',
    textCopied: 'Texto da tarefa copiado',
    linkCopied: 'Link da tarefa copiado',
    addAbove: 'Adicionar tarefa acima',
    addBelow: 'Adicionar tarefa abaixo',
    archive: 'Arquivar tarefa',
    delete: 'Excluir tarefa',
    deleteTitle: 'Excluir tarefa?',
    deleteDescription: '“{content}” será removida junto com suas subtarefas.',
    deleteConfirm: 'Excluir',
    duplicated: 'Tarefa duplicada'
  },
  recurrence: {
    describe: {
      hourly: { one: 'A cada hora', other: 'A cada {count} horas' },
      daily: { one: 'Todo dia', other: 'A cada {count} dias' },
      weekly: { one: 'Toda semana', other: 'A cada {count} semanas' },
      workdays: 'Dias úteis',
      monthly: { one: 'Todo mês', other: 'A cada {count} meses' },
      monthDay: 'dia {day}',
      lastDay: 'último dia',
      nthWeekday: { f: 'na {ordinal} {weekday}', m: 'no {ordinal} {weekday}' },
      yearly: { one: 'Todo ano', other: 'A cada {count} anos' },
      times: { one: '{count} vez', other: '{count} vezes' },
      until: 'até {date}'
    },
    ordinal: {
      f1: 'primeira',
      f2: 'segunda',
      f3: 'terceira',
      f4: 'quarta',
      fLast: 'última',
      m1: 'primeiro',
      m2: 'segundo',
      m3: 'terceiro',
      m4: 'quarto',
      mLast: 'último'
    }
  },
  recurrenceEditor: {
    title: 'Repetir',
    field: 'Repetir',
    trigger: 'Repetir: {value}',
    none: 'Não repete',
    invalid: 'Recorrência inválida',
    custom: 'Recorrência personalizada',
    fromCompletionShort: 'a partir da conclusão',
    replacesCustom: 'A regra atual ({rule}) não cabe no editor; ao aplicar, ela será substituída.',
    frequency: 'Frequência',
    frequencies: { hourly: 'Por hora', daily: 'Diária', weekly: 'Semanal', monthly: 'Mensal', yearly: 'Anual' },
    every: 'A cada',
    units: {
      hourly: { one: 'hora', other: 'horas' },
      daily: { one: 'dia', other: 'dias' },
      weekly: { one: 'semana', other: 'semanas' },
      monthly: { one: 'mês', other: 'meses' },
      yearly: { one: 'ano', other: 'anos' }
    },
    weekdays: 'Dias da semana',
    monthDay: 'Dia do mês',
    sameDay: 'No mesmo dia do vencimento (dia {day})',
    onDay: 'No dia',
    dayOfMonth: 'Dia do mês',
    lastDay: 'No último dia',
    nthWeekday: 'Na',
    which: 'Qual',
    weekday: 'Dia da semana',
    end: 'Termina',
    never: 'Nunca',
    after: 'Depois de',
    times: 'vezes',
    until: 'Em',
    fromCompletion: 'Repetir a partir da conclusão',
    next: 'Próximas: {dates}',
    remove: 'Não repetir',
    apply: 'Aplicar'
  },
  reschedule: {
    postpone: 'Adiar',
    button: 'Reagendar',
    bulk: 'Data'
  },
  archiveMenu: {
    label: 'Ações da tarefa arquivada',
    restore: 'Restaurar',
    delete: 'Excluir'
  },
  moveDialog: {
    sectionTitle: 'Mover seção',
    searchProject: 'Digite o nome de um projeto',
    emptyProject: 'Nenhum projeto com esse nome',
    title: 'Mover tarefa',
    search: 'Buscar projeto ou seção',
    inbox: 'Caixa de entrada',
    current: 'Lugar atual',
    empty: 'Nenhum projeto ou seção com esse nome'
  },
  panel: {
    editDescription: 'Editar descrição'
  },
  comments: {
    edit: 'Editar comentário',
    editLabel: 'Texto do comentário',
    edited: '(editado)',
    deleted: 'Comentário excluído',
    confirmTitle: 'Excluir comentário com anexo?',
    confirmDescription: { one: 'O anexo some junto (dá para desfazer por 30 dias).', other: 'Os {count} anexos somem junto (dá para desfazer por 30 dias).' },
    confirmDelete: 'Excluir'
  },
  calendar: {
    resizeDuration: 'Mudar a duração de {content}',
    mode: 'Modo do calendário',
    month: 'Mês',
    week: 'Semana',
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    previousWeek: 'Semana anterior',
    nextWeek: 'Próxima semana',
    today: 'Hoje',
    add: 'Adicionar tarefa neste dia',
    addOn: 'Adicionar tarefa em {date}',
    allDay: 'Dia inteiro',
    more: { one: '+{count} mais', other: '+{count} mais' },
    future: 'Ocorrências futuras',
    futureOf: 'Próxima ocorrência de “{content}”',
    noDate: 'Sem data',
    noDateHint: 'Solte uma tarefa aqui para tirar a data.',
    dateRemoved: '“{content}” ficou sem data',
    taskCount: { one: '{count} tarefa', other: '{count} tarefas' },
    less: 'Mostrar menos'
  },
  board: {
    moveColumn: 'Mover a coluna {name}',
    collapseColumn: 'Recolher a coluna {name}',
    expandColumn: 'Expandir a coluna {name}',
    showMore: 'Mostrar mais {count}',
    tasks: 'Tarefas',
    unsectioned: 'Sem seção',
    complete: 'Concluir tarefa',
    priority: 'Prioridade {priority}',
    subtasks: { one: '{count} subtarefa aberta', other: '{count} subtarefas abertas' },
    add: 'Adicionar tarefa',
    addPlaceholder: 'Adicionar tarefa…'
  },
  subtasks: {
    collapse: 'Recolher subtarefas',
    expand: 'Expandir subtarefas',
    cannotIndent: 'Não há tarefa acima, no mesmo nível, para virar a tarefa-mãe'
  },
  toasts: {
    templateDeleted: 'Template excluído',
    created: { one: '{count} tarefa criada', other: '{count} tarefas criadas' },
    postponed: { one: '{count} tarefa adiada', other: '{count} tarefas adiadas' },
    completed: 'Tarefa concluída',
    deleted: 'Tarefa excluída',
    archived: { one: '{count} tarefa arquivada', other: '{count} tarefas arquivadas' },
    updated: { one: '{count} tarefa atualizada', other: '{count} tarefas atualizadas' }
  },
  quickAdd: {
    attachments: 'Anexos da nova tarefa',
    description: 'Descrição',
    descriptionPlaceholder: 'Descrição',
    paste: {
      overflow: 'O texto passou do limite do nome; o restante foi para a descrição.',
      title: { one: 'Adicionar {count} tarefa?', other: 'Adicionar {count} tarefas?' },
      description: 'O texto colado tem várias linhas. Data, prioridade, etiquetas e projeto já escritos valem para todas.',
      oneTask: 'Uma tarefa só',
      perLine: 'Uma por linha'
    },
    picker: { label: 'Sugestões', create: 'Criar “{name}”' },
    preview: {
      section: '/{name}',
      newSection: '/{name} (nova)',
      keepDate: 'Manter “{value}” no título',
      recurring: 'recorrente',
      priority: 'P{priority}',
      priorityLabel: 'Prioridade {priority}',
      newProject: '{name} (novo)',
      reminderNeedsTime: 'lembrete antes só com hora',
      recurrenceUnsupported: 'recorrência não aceita: sem “exceto”, um horário só e um padrão só'
    }
  },
  completedView: {
    title: 'Concluídas',
    allProjects: 'Todos os projetos',
    inbox: 'Caixa de entrada',
    anyDate: 'Qualquer data',
    today: 'Hoje',
    last7: 'Últimos 7 dias',
    last30: 'Últimos 30 dias',
    youCompleted: 'Você concluiu',
    empty: 'Nenhuma tarefa concluída por aqui.',
    projectFilter: 'Projeto',
    dateFilter: 'Data'
  },
  quickFind: {
    title: 'Buscar',
    input: 'Buscar tarefas, projetos e etiquetas',
    placeholder: 'Buscar ou digitar um comando…',
    recent: 'Recentes',
    projects: 'Projetos',
    sections: 'Seções',
    labels: 'Etiquetas',
    filters: 'Filtros',
    tasks: 'Tarefas',
    completed: 'Concluídas',
    commands: 'Comandos',
    actions: 'Ações',
    searchCompleted: 'Buscar nas concluídas',
    saveAsFilter: 'Salvar como filtro',
    empty: 'Nenhum resultado para “{query}”.'
  },
  deadline: {
    field: 'Prazo',
    none: 'Sem prazo',
    trigger: 'Prazo: {value}',
    clear: 'Remover prazo',
    badge: 'Prazo: {value}'
  },
  archive: {
    sections: 'Seções',
    sectionTasks: { one: '{count} tarefa', other: '{count} tarefas' }
  },
  activity: {
    titleWith: 'Atividade: {report}',
    reports: 'Relatórios',
    presets: {
      all: 'Todas as atividades',
      myCompleted: 'Minhas tarefas concluídas',
      recentlyAdded: 'Tarefas adicionadas recentemente',
      recentlyCompleted: 'Tarefas concluídas recentemente'
    },
    title: 'Atividade',
    export: 'Exportar',
    exported: 'Atividade exportada',
    empty: 'Nenhuma atividade por aqui.',
    loadMore: 'Carregar mais',
    allActions: 'Todas as ações',
    someActions: { one: '{count} ação', other: '{count} ações' },
    actionFilter: 'Filtrar por ação',
    clearActions: 'Limpar o filtro de ação',
    clearAll: 'Limpar tudo',
    taskHistory: 'Atividade',
    groups: { task: 'Tarefas', comment: 'Comentários', project: 'Projetos', section: 'Seções' },
    kinds: {
      task: {
        added: 'Tarefas adicionadas',
        updated: 'Tarefas atualizadas',
        completed: 'Tarefas concluídas',
        uncompleted: 'Tarefas com a conclusão desfeita',
        deleted: 'Tarefas excluídas',
        moved: 'Tarefas movidas',
        archived: 'Tarefas arquivadas',
        unarchived: 'Tarefas desarquivadas'
      },
      comment: { added: 'Comentários adicionados', deleted: 'Comentários excluídos' },
      project: {
        added: 'Projetos adicionados',
        updated: 'Projetos atualizados',
        archived: 'Projetos arquivados',
        unarchived: 'Projetos desarquivados',
        deleted: 'Projetos excluídos',
        moved: 'Projetos movidos'
      },
      section: {
        added: 'Seções adicionadas',
        updated: 'Seções atualizadas',
        archived: 'Seções arquivadas',
        unarchived: 'Seções desarquivadas',
        deleted: 'Seções excluídas',
        moved: 'Seções movidas'
      }
    },
    phrases: {
      task: {
        added: 'Você adicionou {item}',
        updated: 'Você atualizou {item}',
        completed: 'Você concluiu {item}',
        uncompleted: 'Você marcou {item} como não concluída',
        deleted: 'Você excluiu {item}',
        moved: 'Você moveu {item}',
        archived: 'Você arquivou {item}',
        unarchived: 'Você desarquivou {item}'
      },
      comment: { added: 'Você comentou em {item}', deleted: 'Você excluiu um comentário em {item}' },
      project: {
        added: 'Você adicionou o projeto {item}',
        updated: 'Você atualizou o projeto {item}',
        archived: 'Você arquivou o projeto {item}',
        unarchived: 'Você desarquivou o projeto {item}',
        deleted: 'Você excluiu o projeto {item}',
        moved: 'Você moveu o projeto {item}'
      },
      section: {
        added: 'Você adicionou a seção {item}',
        updated: 'Você atualizou a seção {item}',
        archived: 'Você arquivou a seção {item}',
        unarchived: 'Você desarquivou a seção {item}',
        deleted: 'Você excluiu a seção {item}',
        moved: 'Você moveu a seção {item}'
      }
    }
  },
  projectCsv: {
    exportTitle: 'Exportar como CSV',
    exportBody: 'Por padrão, o CSV usa datas relativas: "amanhã" vira "+1 dia".',
    relativeDates: 'Usar datas relativas',
    exportConfirm: 'Exportar',
    exported: 'Projeto exportado',
    importTitle: 'Importar de CSV',
    importConfirmTitle: 'Importar no projeto?',
    importBody: { one: '{count} tarefa e as seções do arquivo entram em “{project}”.', other: '{count} tarefas e as seções do arquivo entram em “{project}”.' },
    importConfirm: 'Importar',
    imported: 'CSV importado',
    templateTitle: 'Importar CSV como modelo',
    templateCreated: 'Modelo “{name}” criado',
  },
  projects: {
    duplicated: 'Projeto duplicado'
  },
  sections: {
    deleted: 'Seção excluída',
    archived: 'Seção arquivada',
    moved: 'Seção movida',
    duplicated: 'Seção duplicada',
    linkCopied: 'Link da seção copiado',
    moveTitle: 'Mover seção?',
    moveBody: {
      one: 'A seção “{name}” e a {count} tarefa dela vão para “{project}”.',
      other: 'A seção “{name}” e as {count} tarefas dela vão para “{project}”.'
    },
    moveConfirm: 'Mover',
    restored: 'Seção desarquivada',
    archiveTitle: 'Arquivar seção?',
    // One sentence, as the original's dialog; ReaDo archives the tasks along (decision 22).
    archiveBody: {
      one: 'A seção “{name}” será arquivada com a sua {count} tarefa.',
      other: 'A seção “{name}” será arquivada com as suas {count} tarefas.'
    },
    archiveConfirm: 'Arquivar',
    unarchive: 'Desarquivar',
    archivedCount: { one: '+{count} seção arquivada', other: '+{count} seções arquivadas' },
    deleteBody: {
      one: 'A seção “{name}” e a {count} tarefa dela serão excluídas. Dá para desfazer logo depois.',
      other: 'A seção “{name}” e as {count} tarefas dela serão excluídas. Dá para desfazer logo depois.'
    }
  },
  dueDatePicker: {
    durationBadge: 'Duração: {value}',
    duration: 'Duração',
    noDuration: 'Sem duração',
    deadlineLabel: 'Escolher o prazo',
    noDeadline: 'Sem prazo',
    trigger: 'Vencimento: {value}',
    noDate: 'Sem data',
    label: 'Escolher data',
    inputLabel: 'Digite a data',
    placeholder: 'amanhã 15h, toda segunda, dia 10…',
    notUnderstood: 'Não entendi essa data',
    clears: 'Remove a data',
    repeats: 'repete',
    quick: {
      today: 'Hoje',
      tomorrow: 'Amanhã',
      weekend: 'Fim de semana',
      nextWeek: 'Próxima semana',
      none: 'Sem data'
    },
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    time: 'Hora',
    removeTime: 'Sem hora',
    clear: 'Remover vencimento'
  },
  menus: {
    project: {
      label: 'Ações do projeto',
      edit: 'Editar projeto',
      favorite: 'Adicionar aos favoritos',
      unfavorite: 'Remover dos favoritos',
      addSection: 'Adicionar seção',
      addSubproject: 'Adicionar subprojeto',
      saveTemplate: 'Salvar como template',
      actions: 'Ações do projeto',
      duplicate: 'Duplicar',
      activity: 'Visualizar atividade',
      importExport: 'Importar e exportar',
      importCsv: 'Importar de CSV',
      exportCsv: 'Exportar para CSV',
      archive: 'Arquivar projeto',
      delete: 'Excluir projeto'
    },
    label: {
      label: 'Ações da etiqueta',
      edit: 'Editar etiqueta',
      favorite: 'Adicionar aos favoritos',
      unfavorite: 'Remover dos favoritos',
      delete: 'Excluir etiqueta'
    },
    filter: {
      label: 'Ações do filtro',
      edit: 'Editar filtro',
      favorite: 'Adicionar aos favoritos',
      unfavorite: 'Remover dos favoritos',
      delete: 'Excluir filtro'
    },
    section: { label: 'Ações da seção', rename: 'Renomear seção', move: 'Mover para…', duplicate: 'Duplicar', copyLink: 'Copiar link para a seção', archive: 'Arquivar', delete: 'Excluir seção' }
  },
  completed: {
    recurringBadge: 'recorrente',
    recurringTitle: 'Concluída hoje; a próxima ocorrência continua na lista',
    showMore: 'Mostrar mais',
    shownOf: '{shown} de {total}'
  },
  productivity: {
    title: 'Produtividade',
    emptyTitle: 'Nenhuma tarefa concluída ainda.',
    since: { one: '{count} tarefa concluída desde {date}', other: '{count} tarefas concluídas desde {date}' },
    seeCompleted: 'Ver todas as tarefas concluídas',
    tabs: { daily: 'Diário', weekly: 'Semanal', karma: 'Karma' },
    dailyGoal: 'Objetivo diário: {done}/{goal} tarefas',
    weeklyGoal: 'Objetivo semanal: {done}/{goal} tarefas',
    dailyGoalOff: 'Objetivo diário desligado',
    weeklyGoalOff: 'Objetivo semanal desligado',
    editGoal: 'Editar objetivo',
    streakDaily: { one: 'Você bateu o objetivo {count} dia seguido.', other: 'Você bateu o objetivo {count} dias seguidos.' },
    streakWeekly: { one: 'Você bateu o objetivo {count} semana seguida.', other: 'Você bateu o objetivo {count} semanas seguidas.' },
    noStreakDaily: 'Você não está numa sequência.',
    noStreakWeekly: 'Você não está numa sequência de semanas.',
    longestDaily: { one: 'Sequência mais longa: {count} dia', other: 'Sequência mais longa: {count} dias' },
    longestWeekly: { one: 'Sequência mais longa: {count} semana', other: 'Sequência mais longa: {count} semanas' },
    last7Title: 'Concluídas nos últimos 7 dias',
    last4WeeksTitle: 'Concluídas nas últimas 4 semanas',
    karmaLevel: 'Você é {level}! ({points})',
    toNextLevel: { one: 'Falta {count} ponto para o próximo nível', other: 'Faltam {count} pontos para o próximo nível' },
    topLevel: 'Você está no nível mais alto.',
    aboutLevels: 'Sobre os níveis de karma',
    karmaTrend: 'Tendência do karma',
    levels: {
      beginner: 'Iniciante',
      novice: 'Novato',
      intermediate: 'Intermediário',
      professional: 'Profissional',
      expert: 'Especialista',
      master: 'Mestre',
      grandmaster: 'Grão-mestre',
      enlightened: 'Iluminado'
    },
    goalsAndKarma: 'Objetivos e configurações de karma',
    goalsSettings: 'Configurações de objetivos',
    celebrateDaily: 'Objetivo diário alcançado!',
    celebrateWeekly: 'Objetivo semanal alcançado!'
  },
  filters: {
    deleted: 'Filtro excluído',
    issues: {
      empty: 'A consulta está vazia',
      unclosedQuote: 'Aspas não fechadas na consulta',
      unclosedParen: 'Parêntese não fechado',
      unexpectedToken: 'Trecho inesperado “{token}” na posição {position}',
      incomplete: 'Consulta incompleta',
      unknownLabel: 'A etiqueta @{name} não existe',
      unknownProject: 'O projeto #{name} não existe',
      unknownSection: 'Nenhuma seção se chama /{name}',
      unknownPrefix: '“{prefix}” não é um filtro conhecido; a consulta procura esse texto',
      invalidDue: '“{value}” não é uma data válida (ex.: hoje, segunda, 3 maio, AAAA-MM-DD, none)',
      invalidCreated: '“{value}” não é uma data de criação válida (ex.: hoje, -30 dias, AAAA-MM-DD)',
      invalidDate: '“{value}” não é uma data válida (ex.: hoje, segunda, 3 maio, hoje às 14h)',
      invalidPriority: '“{value}” não é uma prioridade (use 1 a 4)'
    },
    dialog: {
      newTitle: 'Novo filtro',
      editTitle: 'Editar filtro',
      description:
        'Combine condições com & (e), | (ou), ! (não) e parênteses; a vírgula separa em listas. Nomes com espaço vão entre aspas (#"Meu projeto") e \\ escapa um caractere. ##Projeto inclui os subprojetos, /Seção procura a seção e * é curinga (#Trab*).',
      name: 'Nome',
      namePlaceholder: 'Ex.: Trabalho urgente',
      query: 'Consulta',
      queryPlaceholder: 'hoje & @trabalho & !concluídas',
      examples: 'Exemplos:',
      matches: {
        one: '{count} tarefa em aberto corresponde',
        other: '{count} tarefas em aberto correspondem'
      },
      color: 'Cor',
      colorOption: 'Cor {color}',
      save: 'Salvar filtro',
      create: 'Criar filtro',
      saving: 'Salvando…'
    },
    warningsLabel: 'Avisos da consulta',
    createdOutside: 'Tarefa criada, mas fora deste filtro',
    syntaxNotice: {
      one: 'A sintaxe de filtros mudou (vírgula, /, *, ## e \\). Confira o filtro {names}.',
      other: 'A sintaxe de filtros mudou (vírgula, /, *, ## e \\). Confira os filtros {names}.'
    },
    openTask: 'Abrir'
  },
  sidebar: {
    projectActions: 'Mais ações de {name}',
    open: 'Abrir a barra lateral',
    close: 'Fechar a barra lateral',
    toggleTitle: 'Abrir ou fechar a barra lateral (M)',
    search: 'Buscar',
    searchTitle: 'Buscar (Ctrl+K)',
    palette: 'Paleta de comandos',
    paletteTitle: 'Paleta de comandos (Ctrl+Shift+P)',
    darkTheme: 'Usar tema escuro',
    lightTheme: 'Usar tema claro',
    preferences: 'Preferências',
    preferencesTitle: 'Preferências (Ctrl+,)',
    addTask: 'Adicionar tarefa',
    addTaskTitle: 'Adicionar tarefa (Q)',
    mainNav: 'Navegação principal',
    inbox: 'Caixa de entrada',
    today: 'Hoje',
    upcoming: 'Em breve',
    productivity: 'Produtividade',
    archive: 'Arquivados',
    favorites: 'Favoritos',
    filtersAndLabels: 'Filtros e etiquetas',
    addFilter: 'Adicionar filtro',
    labelName: 'Nome da etiqueta',
    addLabel: 'Adicionar etiqueta',
    reorderLabel: 'Reordenar etiqueta',
    reorderFilter: 'Reordenar filtro',
    projects: 'Projetos',
    projectName: 'Nome do projeto',
    addProject: 'Adicionar projeto',
    reorderProject: 'Reordenar projeto',
    dragToReorder: 'Arrastar para reordenar',
    dragProjectHint: 'Arraste para reordenar; para a direita vira subprojeto, para a esquerda sobe um nível',
    showSubprojects: 'Mostrar subprojetos de {name}',
    hideSubprojects: 'Esconder subprojetos de {name}',
    templates: 'Templates',
    shortcutsHelp: 'Abrir ajuda de atalhos',
    shortcutsHelpTitle: 'Ajuda de atalhos (?)',
    shortcuts: 'Atalhos',
    localBadge: 'Local',
    localBadgeTitle:
      'Seus dados ficam só neste computador. A internet só é usada para buscar atualizações, quando você pede.'
  },
  viewOptions: {
    layout: 'Layout',
    layouts: { list: 'Lista', board: 'Painel', calendar: 'Calendário' },
    show: 'Mostrar',
    showCount: 'Mostrar: {count}',
    completed: 'Tarefas concluídas',
    sortSection: 'Classificar',
    filterSection: 'Filtro',
    all: 'Todos',
    resetAll: 'Redefinir tudo',
    resetDone: 'Opções de visão redefinidas',
    labelSearch: 'Digite uma etiqueta',
    filters: {
      due: 'Data',
      deadline: 'Prazo',
      created: 'Criado',
      priority: 'Prioridade',
      label: 'Etiqueta'
    },
    presets: {
      today: 'Hoje',
      thisWeek: 'Esta semana',
      next7: 'Próximos 7 dias',
      thisMonth: 'Este mês',
      next30: 'Próximos 30 dias',
      noDue: 'Sem vencimento',
      noDeadline: 'Sem prazo',
      created: { today: 'Hoje', last7: 'Últimos 7 dias', last30: 'Últimos 30 dias' }
    },
    button: 'Opções de visão',
    title: 'Opções de visão',
    groupBy: 'Agrupar por',
    sortBy: 'Ordenar por',
    direction: 'Direção',
    asc: 'Crescente',
    desc: 'Decrescente',
    reset: 'Restaurar padrão',
    dragHint: 'Arrastar para reordenar só funciona com ordem manual e o agrupamento padrão.',
    defaultGroup: {
      inbox: 'Nenhum',
      today: 'Atrasadas e Hoje',
      upcoming: 'Dias',
      project: 'Seções',
      label: 'Nenhum',
      filter: 'Nenhum'
    },
    groups: {
      none: 'Nenhum',
      dueDate: 'Data',
      deadline: 'Prazo',
      priority: 'Prioridade',
      project: 'Projeto',
      createdAt: 'Data de criação',
      label: 'Etiqueta'
    },
    sorts: {
      project: 'Projeto',
      manual: 'Manual',
      dueDate: 'Data',
      deadline: 'Prazo',
      priority: 'Prioridade',
      name: 'Nome',
      createdAt: 'Data de criação'
    }
  },
  projectDialog: {
    editTitle: 'Editar projeto',
    newTitle: 'Novo projeto',
    newSubprojectTitle: 'Novo subprojeto',
    name: 'Nome',
    color: 'Cor',
    parent: 'Projeto pai',
    noParent: 'Nenhum (projeto principal)',
    save: 'Salvar',
    create: 'Criar projeto',
    saving: 'Salvando…'
  },
  projectView: {
    breadcrumb: 'Caminho do projeto',
    deleteTitle: 'Excluir projeto?',
    deleteConfirm: 'Excluir projeto',
    deleteDescription: 'O projeto “{name}” e todas as suas tarefas e seções serão removidos.',
    deleteDescriptionWithSubprojects: {
      one: 'O projeto “{name}”, o subprojeto dele e todas as tarefas e seções serão removidos.',
      other:
        'O projeto “{name}”, os {count} subprojetos dele e todas as tarefas e seções serão removidos.'
    }
  },
  onboarding: {
    text: 'Suas tarefas ficam no seu computador: sem conta e sem nuvem.'
  },
  search: {
    hint: 'Encontra tarefas pelo texto ou pela descrição, e também projetos, seções e etiquetas'
  },
  colors: {
    label: 'Cor {color}',
    names: {
      berry_red: 'vermelho-framboesa',
      red: 'vermelho',
      orange: 'laranja',
      yellow: 'amarelo',
      olive_green: 'verde-oliva',
      lime_green: 'verde-limão',
      green: 'verde',
      mint_green: 'verde-menta',
      teal: 'azul-petróleo',
      sky_blue: 'azul-celeste',
      light_blue: 'azul-claro',
      blue: 'azul',
      grape: 'uva',
      violet: 'violeta',
      lavender: 'lavanda',
      magenta: 'magenta',
      salmon: 'salmão',
      charcoal: 'grafite',
      grey: 'cinza',
      taupe: 'taupe'
    }
  },
  /** Each language in its own name, in every catalog (plan E27c2). */
  languages: {
    ptBR: 'Português (Brasil)',
    en: 'English'
  },
  dates: {
    today: 'Hoje',
    tomorrow: 'Amanhã',
    yesterday: 'Ontem'
  },
  print: {
    boardNote: 'O quadro não é impresso. Mude o layout para Lista para imprimir.'
  },
  menu: {
    app: { preferences: 'Preferências…' },
    file: { title: 'Arquivo', print: 'Imprimir…', close: 'Fechar janela', quit: 'Sair' },
    edit: {
      title: 'Editar',
      cut: 'Recortar',
      copy: 'Copiar',
      paste: 'Colar',
      pasteAndMatchStyle: 'Colar sem formatação',
      selectAll: 'Selecionar tudo'
    },
    view: {
      title: 'Exibir',
      back: 'Voltar',
      forward: 'Avançar',
      reload: 'Recarregar',
      resetZoom: 'Tamanho original',
      zoomIn: 'Aumentar zoom',
      zoomOut: 'Diminuir zoom',
      fullScreen: 'Tela cheia'
    },
    window: { title: 'Janela', minimize: 'Minimizar', onTop: 'Manter no topo' },
    help: { title: 'Ajuda', shortcuts: 'Atalhos de teclado', logs: 'Registros do app', about: 'Sobre o {name}' }
  },
  tray: {
    open: 'Abrir o ReaDo',
    quickAdd: 'Adicionar tarefa',
    overdue: 'Atrasadas',
    today: 'Hoje',
    seeAll: { one: 'Ver todas ({count})', other: 'Ver todas ({count})' },
    completed: 'Concluídas',
    favorites: 'Favoritos',
    noFavorites: 'Nenhum favorito',
    preferences: 'Preferências',
    stayInTray: 'Manter na bandeja',
    quit: 'Sair'
  },
  badge: {
    tooltip: { one: 'ReaDo — 1 tarefa para hoje', other: 'ReaDo — {count} tarefas para hoje' },
    overlay: { one: '1 tarefa para hoje', other: '{count} tarefas para hoje' }
  },
  deepLink: {
    notFound: 'Esse item não existe mais no ReaDo.',
    invalid: 'Link do ReaDo não reconhecido.'
  },
  preferences: {
    startMinimized: 'Iniciar minimizado',
    startMinimizedHint: 'Ao iniciar com o sistema, o ReaDo fica só na bandeja.',
    shortcuts: {
      showApp: 'Mostrar / ocultar o ReaDo',
      quickAdd: 'Adicionar tarefa de qualquer lugar',
      quickAddHint: 'Abre o Adicionar tarefa mesmo com o ReaDo em segundo plano.',
      record: 'Gravar atalho',
      recording: 'Pressione o atalho…',
      clear: 'Limpar o atalho de {name}',
      fallback: 'Ctrl+Espaço está em uso por outro aplicativo; valendo {keys}.',
      errors: {
        taken: 'Esse atalho já está em uso por outro aplicativo.',
        invalid: 'Esse atalho não pode ser usado.',
        conflict: 'Esse atalho já é o de Adicionar tarefa.'
      }
    },
    backups: {
      intro: 'O ReaDo guarda cópias automáticas dos seus projetos, tarefas e comentários na pasta escolhida, só quando algo mudou. Para voltar a uma delas, use Importar.',
      now: 'Fazer backup agora',
      done: 'Backup feito.',
      needFolder: 'Escolha a pasta do backup primeiro.',
      interval: 'Frequência',
      every6: 'A cada 6 horas',
      every12: 'A cada 12 horas',
      daily: 'Uma vez por dia',
      keep: 'Cópias guardadas',
      keepHint: 'As mais antigas são apagadas. Backups manuais na mesma pasta ficam.',
      list: 'Backups automáticos',
      empty: 'Nenhum backup automático ainda.',
      show: 'Mostrar na pasta',
      manual: 'Backup manual'
    },
    sections: 'Seções das preferências',
    search: 'Buscar',
    sectionNames: {
      general: 'Geral',
      desktop: 'Desktop',
      theme: 'Tema',
      sidebar: 'Barra lateral',
      productivity: 'Produtividade',
      reminders: 'Lembretes',
      notifications: 'Notificações',
      backups: 'Backups',
      updates: 'Atualizações'
    },
    general: {
      language: 'Idioma',
      languageSystem: 'Seguir o sistema',
      startPage: 'Página inicial',
      dateTime: 'Data e hora',
      dateFormat: 'Formato da data',
      nextWeek: 'Próxima semana',
      nextWeekHint: 'Dia para onde vão as tarefas ao usar "Próxima semana".',
      weekend: 'Fim de semana',
      weekendHint: 'Dia para onde vão as tarefas ao usar "Fim de semana".',
      sound: 'Efeitos sonoros',
      soundHint: 'Tocar um som ao concluir uma tarefa.',
      advanced: 'Avançado',
      weekdays: { '1': 'Segunda-feira', '2': 'Terça-feira', '3': 'Quarta-feira', '4': 'Quinta-feira', '5': 'Sexta-feira', '6': 'Sábado', '7': 'Domingo' }
    },
    sidebar: {
      viewHint: 'Mostrar na barra lateral.',
      counts: 'Mostrar a contagem de tarefas',
      countsHint: 'O número de tarefas ao lado de cada visão.'
    },
    productivity: {
      title: 'Produtividade',
      karma: 'Karma',
      karmaHint: 'Ganhe pontos ao concluir tarefas. Desligado, os pontos e o nível somem da tela.',
      dailyGoal: 'Tarefas diárias',
      weeklyGoal: 'Tarefas semanais',
      celebrations: 'Comemorar os objetivos',
      celebrationsHint: 'Um aviso quando você bate o objetivo do dia ou da semana.',
      daysOff: 'Dias de folga',
      daysOffHint: 'Nos dias de folga, a sequência não conta nem quebra.',
      weekdays: { '1': 'Seg', '2': 'Ter', '3': 'Qua', '4': 'Qui', '5': 'Sex', '6': 'Sáb', '7': 'Dom' },
      vacation: 'Modo férias',
      vacationHint: 'Enquanto estiver ligado, a sequência e o karma ficam como estão, mesmo sem bater os objetivos.'
    },
    testReminder: 'Enviar lembrete de teste',
    testReminderUnsupported: 'Este sistema não mostra notificações',
    smartDates: 'Reconhecer datas ao digitar',
    smartDatesHint: 'Lê “amanhã”, “sexta 15h” e “toda segunda” no Adicionar tarefa. Desligado, a data fica no título.',
    resetRecurringSubtasks: 'Reabrir subtarefas ao concluir uma recorrente',
    resetRecurringSubtasksHint: 'A próxima ocorrência começa com as subtarefas abertas de novo.',
    autoReminder: 'Lembrete automático',
    autoReminderOff: 'Desligado',
    globalShortcut: 'Atalho global',
    globalShortcutHint: 'abre o Adicionar tarefa',
    globalShortcutUnavailable:
      'Nenhum atalho global disponível: Ctrl+Espaço e Ctrl+Shift+Espaço estão em uso por outro programa',
    logs: 'Registros do app',
    openLogs: 'Abrir pasta',
    logsHint:
      'Os registros ajudam a entender um problema: envie a pasta junto quando relatar um. Eles podem conter nomes de tarefas.',
    updatesNote:
      'Atualizações são opcionais. O app só acessa o GitHub quando você verifica ou liga a verificação ao iniciar. No macOS, a instalação automática exige um app assinado: por enquanto, baixe a versão nova na página de lançamentos.'
  },
  reminders: {
    deleted: 'Lembrete excluído',
    label: 'Lembretes',
    dateLabel: 'Data do lembrete',
    add: 'Adicionar lembrete',
    remove: 'Remover lembrete',
    loading: 'Carregando…',
    empty: 'Nenhum lembrete',
    fired: 'já passou',
    actions: {
      complete: 'Concluir',
      snooze30: 'Adiar 30 min',
      snooze3h: 'Adiar 3 h',
      tomorrow9: 'Amanhã às 9h',
      tomorrow9Am: 'Amanhã às 9 AM'
    },
    testTitle: 'Lembrete de teste do ReaDo',
    testBody: 'Se você está vendo isto, os lembretes vão aparecer aqui.',
    modeGroup: 'Tipo de lembrete',
    modeAt: 'Data e hora',
    modeBefore: 'Antes da tarefa',
    before: 'Antecedência',
    needsTime: 'Dê uma hora à tarefa para lembrar antes dela',
    suspended: 'suspenso: a tarefa está sem hora',
    relative: {
      atTime: 'Na hora da tarefa',
      minutes: { one: '{count} min antes', other: '{count} min antes' },
      hours: { one: '{count} hora antes', other: '{count} horas antes' },
      days: { one: '{count} dia antes', other: '{count} dias antes' },
      weeks: { one: '{count} semana antes', other: '{count} semanas antes' }
    },
    body: 'Lembrete · {project}',
    bodyNoProject: 'Lembrete de tarefa',
    lateBody: 'Lembrete atrasado · {project}',
    lateBodyNoProject: 'Lembrete atrasado',
    summaryTitle: { one: '{count} lembrete', other: '{count} lembretes' },
    summaryMore: { one: 'e mais 1', other: 'e mais {count}' }
  },
  todoistImport: {
    rowLabel: 'Importar do Todoist',
    button: 'CSV ou JSON',
    importing: 'Importando…',
    dialogTitle: 'Importar do Todoist',
    fileType: 'Exportação do Todoist',
    summary: {
      projects: { one: '{count} projeto', other: '{count} projetos' },
      sections: { one: '{count} seção', other: '{count} seções' },
      tasks: { one: '{count} tarefa', other: '{count} tarefas' },
      labels: { one: '{count} etiqueta', other: '{count} etiquetas' },
      completions: { one: '{count} tarefa concluída no histórico', other: '{count} tarefas concluídas no histórico' },
      alreadyImported: { one: '{count} item já importado antes', other: '{count} itens já importados antes' }
    },
    skipped: {
      completed: {
        one: '{count} tarefa concluída não importada',
        other: '{count} tarefas concluídas não importadas'
      },
      deleted: { one: '{count} item excluído ignorado', other: '{count} itens excluídos ignorados' },
      archived: { one: '{count} item arquivado ignorado', other: '{count} itens arquivados ignorados' }
    },
    done: 'Todoist: {summary}',
    reportTitle: 'Importação do Todoist',
    reportWarnings: { one: '{count} aviso', other: '{count} avisos' },
    close: 'Fechar',
    warnings: {
      noteWithoutTask: 'Linha {line}: nota sem tarefa antes dela, ignorada',
      unknownType: 'Linha {line}: tipo “{type}” desconhecido, ignorado',
      dateNotRecognized: '“{task}”: data “{text}” não reconhecida; a tarefa entrou sem data',
      recurrenceNotRecognized: '“{task}”: repetição “{text}” não reconhecida; a tarefa entrou sem repetir',
      emptyContent: 'Tarefa sem texto ignorada ({id})',
      tooDeep: '“{task}”: subtarefa além de 5 níveis, colocada no 5º nível',
      noTasks: 'Nenhuma tarefa encontrada no arquivo',
      inboxSections: {
        one: '{count} seção da Caixa de entrada não importada: a Caixa de entrada do ReaDo não tem seções, e as tarefas ficaram nela',
        other: '{count} seções da Caixa de entrada não importadas: a Caixa de entrada do ReaDo não tem seções, e as tarefas ficaram nela'
      },
      projectTooDeep: '“{project}”: subprojeto além de 3 níveis, colocado no 3º nível',
      viewStyleChanged: '“{project}”: o layout “{style}” não existe no ReaDo; o projeto entrou como lista',
      projectNotes: {
        one: '{count} comentário de projeto não importado: o ReaDo não tem comentários de projeto',
        other: '{count} comentários de projeto não importados: o ReaDo não tem comentários de projeto'
      },
      locationReminders: {
        one: '{count} lembrete por local não importado',
        other: '{count} lembretes por local não importados'
      },
      reminderNeedsTime: {
        one: '{count} lembrete antes da tarefa não importado: a tarefa não tem hora',
        other: '{count} lembretes antes da tarefa não importados: as tarefas não têm hora'
      },
      filterUnsupported: 'Filtro “{filter}”: “{token}” é de equipes, fora do ReaDo; o filtro entrou, mas essa parte não encontra nada',
      projectIcon: '“{project}”: o ícone do projeto não foi importado'
    }
  },
  priorityReview: {
    rowLabel: 'Prioridades P1 antigas',
    open: 'Revisar…',
    title: 'Revisar prioridades P1',
    intro:
      'Até a versão 0.3.0, uma tarefa criada sem prioridade era gravada como P1. Estas tarefas P1 são de antes da correção e ninguém trocou a prioridade delas para P1 depois. Desmarque as que você marcou como P1 de propósito; as marcadas passam para P4.',
    noHistory:
      'O histórico de desfazer está vazio (por exemplo, depois de importar um backup), então todas as tarefas P1 antigas aparecem aqui.',
    backupHint: 'Recomendado: exporte um backup antes de mudar.',
    exportBackup: 'Exportar backup',
    loading: 'Carregando…',
    empty: 'Nenhuma tarefa P1 antiga para revisar.',
    selectAll: 'Selecionar todas',
    selectNone: 'Limpar seleção',
    selected: { one: '{count} de {total} selecionada', other: '{count} de {total} selecionadas' },
    inbox: 'Caixa de entrada',
    convert: { one: 'Mudar {count} tarefa para P4', other: 'Mudar {count} tarefas para P4' },
    converted: { one: '{count} tarefa passou para P4', other: '{count} tarefas passaram para P4' }
  },
  history: {
    undone: 'Desfeito: {action}',
    redone: 'Refeito: {action}',
    nothingToUndo: 'Nada para desfazer',
    nothingToRedo: 'Nada para refazer',
    droppedUndo: 'Esta alteração não pôde ser desfeita e foi removida do histórico.',
    droppedRedo: 'Esta alteração não pôde ser refeita e foi removida do histórico.',
    stale: 'Outra alteração veio depois; use Desfazer no topo para voltar passo a passo.',
    actions: {
      section: {
        create: { one: 'Criar seção', other: 'Criar seções' },
        update: { one: 'Renomear seção', other: 'Renomear seções' },
        reorder: { one: 'Reordenar seções', other: 'Reordenar seções' },
        delete: { one: 'Excluir seção', other: 'Excluir seções' },
        archive: { one: 'Arquivar seção', other: 'Arquivar seções' },
        restore: { one: 'Desarquivar seção', other: 'Desarquivar seções' },
        move: { one: 'Mover seção', other: 'Mover seções' },
        duplicate: { one: 'Duplicar seção', other: 'Duplicar seções' }
      },
      filter: {
        create: { one: 'Criar filtro', other: 'Criar filtros' },
        update: { one: 'Editar filtro', other: 'Editar filtros' },
        reorder: { one: 'Reordenar filtros', other: 'Reordenar filtros' },
        delete: { one: 'Excluir filtro', other: 'Excluir filtros' }
      },
      reminder: {
        create: { one: 'Adicionar lembrete', other: 'Adicionar lembretes' },
        delete: { one: 'Excluir lembrete', other: 'Excluir lembretes' }
      },
      comment: {
        update: { one: 'Editar comentário', other: 'Editar comentários' },
        delete: { one: 'Excluir comentário', other: 'Excluir comentários' }
      },
      task: {
        create: { one: 'Criar tarefa', other: 'Criar tarefas' },
        update: { one: 'Editar tarefa', other: 'Editar tarefas' },
        complete: { one: 'Concluir tarefa', other: 'Concluir tarefas' },
        reopen: { one: 'Reabrir tarefa', other: 'Reabrir tarefas' },
        advanceRecurrence: { one: 'Avançar recorrência', other: 'Avançar recorrências' },
        delete: { one: 'Excluir tarefa', other: 'Excluir tarefas' },
        duplicate: { one: 'Duplicar tarefa', other: 'Duplicar tarefas' },
        move: { one: 'Mover tarefa', other: 'Mover tarefas' },
        reorder: { one: 'Reordenar tarefa', other: 'Reordenar tarefas' },
        archive: { one: 'Arquivar tarefa', other: 'Arquivar tarefas' },
        restore: { one: 'Restaurar tarefa', other: 'Restaurar tarefas' },
        priority: { one: 'Alterar prioridade', other: 'Alterar prioridades' },
        schedule: { one: 'Reagendar tarefa', other: 'Reagendar tarefas' },
        postpone: { one: 'Adiar tarefa', other: 'Adiar tarefas' },
        completeForever: { one: 'Concluir para sempre', other: 'Concluir para sempre' },
        priorityReview: { one: 'Revisar prioridade P1', other: 'Revisar prioridades P1' },
        labels: { one: 'Alterar etiquetas', other: 'Alterar etiquetas' }
      },
      project: {
        create: { one: 'Criar projeto', other: 'Criar projetos' },
        update: { one: 'Editar projeto', other: 'Editar projetos' },
        reorder: { one: 'Reordenar projetos', other: 'Reordenar projetos' },
        move: { one: 'Mover projeto', other: 'Mover projetos' },
        delete: { one: 'Excluir projeto', other: 'Excluir projetos' },
        archive: { one: 'Arquivar projeto', other: 'Arquivar projetos' },
        restore: { one: 'Restaurar projeto', other: 'Restaurar projetos' },
        duplicate: { one: 'Duplicar projeto', other: 'Duplicar projetos' }
      },
      label: {
        create: { one: 'Criar etiqueta', other: 'Criar etiquetas' },
        update: { one: 'Editar etiqueta', other: 'Editar etiquetas' },
        reorder: { one: 'Reordenar etiquetas', other: 'Reordenar etiquetas' },
        delete: { one: 'Excluir etiqueta', other: 'Excluir etiquetas' }
      },
      template: {
        create: { one: 'Salvar template', other: 'Salvar templates' },
        delete: { one: 'Excluir template', other: 'Excluir templates' },
        apply: {
          one: 'Criar projeto a partir de template',
          other: 'Criar projetos a partir de template'
        }
      },
      todoist: { import: { one: 'Importar do Todoist', other: 'Importar do Todoist' } },
      legacy: { one: 'Alteração', other: 'Alterações' }
    }
  },
  errors: {
    generic: 'Não foi possível concluir a operação',
    validation: { invalid: 'Dados inválidos.' },
    task: {
      uncompletable: 'Esta tarefa não pode ser concluída (começa com “* ”)',
      notFound: 'Tarefa não encontrada',
      durationRange: 'A duração vai de 1 minuto a 23 h 59',
      deadlineDay: 'O prazo é um dia, sem hora',
      cycle: 'Uma tarefa não pode ser subtarefa de uma das suas subtarefas',
      tooDeep: 'As subtarefas vão até 5 níveis',
      parentNotFound: 'A tarefa-mãe não foi encontrada',
      parentInactive: 'A tarefa-mãe está arquivada'
    },
    project: {
      notFound: 'Projeto não encontrado',
      parentNotFound: 'O projeto pai não foi encontrado',
      cycle: 'Um projeto não pode ficar dentro de um dos seus subprojetos',
      tooDeep: 'Os subprojetos vão até 3 níveis abaixo do projeto'
    },
    projectCsv: { nothingPicked: 'Nenhum arquivo escolhido' },
    section: { notFound: 'Seção não encontrada', sameProject: 'A seção já está neste projeto' },
    label: { notFound: 'Etiqueta não encontrada' },
    filter: { notFound: 'Filtro não encontrado' },
    template: { notFound: 'Template não encontrado' },
    todoist: {
      empty: 'O arquivo está vazio',
      noContentColumn: 'O CSV não tem a coluna CONTENT',
      invalidJson: 'O arquivo não é um JSON válido',
      noTasks: 'O JSON não tem tarefas (items ou tasks)'
    },
    reminder: { needsTime: 'Lembrete antes da tarefa só em tarefa com hora' },
    attachment: {
      notFound: 'Anexo não encontrado',
      expired: 'O anexo expirou; selecione o arquivo de novo',
      missing: 'O arquivo do anexo não foi encontrado'
    },
    history: {
      invalid: 'Esta alteração não pôde ser aplicada e foi removida do histórico.',
      applyFailed: 'Esta alteração não pôde ser aplicada e foi removida do histórico.'
    }
  }
} as const
