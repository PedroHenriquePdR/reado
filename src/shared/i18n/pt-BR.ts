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
    save: 'Salvar',
    close: 'Fechar',
    delete: 'Excluir',
    undo: 'Desfazer',
    redo: 'Refazer'
  },
  completed: {
    recurringBadge: 'recorrente',
    recurringTitle: 'Concluída hoje; a próxima ocorrência continua na lista'
  },
  productivity: {
    title: 'Produtividade',
    subtitle: 'Seu progresso local, sem enviar dados para a nuvem',
    karma: 'Karma',
    points: 'pontos',
    completed: 'Concluídas',
    inTotal: 'no total',
    thisWeek: 'Esta semana',
    last7Days: 'últimos 7 dias',
    streak: 'Sequência',
    streakDays: { one: 'dia seguido', other: 'dias seguidos' },
    chartTitle: 'Últimos 7 dias',
    completions: { one: '{count} conclusão', other: '{count} conclusões' },
    history: 'Histórico',
    last30Days: 'últimos 30 dias',
    emptyTitle: 'Nenhuma tarefa concluída ainda.',
    emptyHint: 'Conclua tarefas para acompanhar seu histórico e karma.',
    inbox: 'Caixa de entrada',
    priority: 'Prioridade {priority}'
  },
  history: {
    undone: 'Desfeito: {action}',
    redone: 'Refeito: {action}',
    nothingToUndo: 'Nada para desfazer',
    nothingToRedo: 'Nada para refazer',
    droppedUndo: 'Esta alteração não pôde ser desfeita e foi removida do histórico.',
    droppedRedo: 'Esta alteração não pôde ser refeita e foi removida do histórico.',
    actions: {
      task: {
        create: { one: 'Criar tarefa', other: 'Criar tarefas' },
        update: { one: 'Editar tarefa', other: 'Editar tarefas' },
        complete: { one: 'Concluir tarefa', other: 'Concluir tarefas' },
        reopen: { one: 'Reabrir tarefa', other: 'Reabrir tarefas' },
        advanceRecurrence: { one: 'Avançar recorrência', other: 'Avançar recorrências' },
        delete: { one: 'Excluir tarefa', other: 'Excluir tarefas' },
        move: { one: 'Mover tarefa', other: 'Mover tarefas' },
        reorder: { one: 'Reordenar tarefa', other: 'Reordenar tarefas' },
        archive: { one: 'Arquivar tarefa', other: 'Arquivar tarefas' },
        restore: { one: 'Restaurar tarefa', other: 'Restaurar tarefas' },
        priority: { one: 'Alterar prioridade', other: 'Alterar prioridades' },
        labels: { one: 'Alterar etiquetas', other: 'Alterar etiquetas' }
      },
      project: {
        create: { one: 'Criar projeto', other: 'Criar projetos' },
        update: { one: 'Editar projeto', other: 'Editar projetos' },
        reorder: { one: 'Reordenar projetos', other: 'Reordenar projetos' },
        delete: { one: 'Excluir projeto', other: 'Excluir projetos' },
        archive: { one: 'Arquivar projeto', other: 'Arquivar projetos' },
        restore: { one: 'Restaurar projeto', other: 'Restaurar projetos' }
      },
      label: {
        create: { one: 'Criar etiqueta', other: 'Criar etiquetas' },
        update: { one: 'Editar etiqueta', other: 'Editar etiquetas' },
        reorder: { one: 'Reordenar etiquetas', other: 'Reordenar etiquetas' },
        delete: { one: 'Excluir etiqueta', other: 'Excluir etiquetas' }
      },
      template: {
        apply: {
          one: 'Criar projeto a partir de template',
          other: 'Criar projetos a partir de template'
        }
      },
      legacy: { one: 'Alteração', other: 'Alterações' }
    }
  },
  errors: {
    generic: 'Não foi possível concluir a operação',
    validation: { invalid: 'Dados inválidos.' },
    task: { notFound: 'Tarefa não encontrada' },
    project: { notFound: 'Projeto não encontrado' },
    section: { notFound: 'Seção não encontrada' },
    label: { notFound: 'Etiqueta não encontrada' },
    filter: { notFound: 'Filtro não encontrado' },
    template: { notFound: 'Template não encontrado' },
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
