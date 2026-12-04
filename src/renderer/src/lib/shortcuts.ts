export interface ShortcutItem {
  keys: string[]
  description: string
}

export interface ShortcutGroup {
  title: string
  items: ShortcutItem[]
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Global',
    items: [
      { keys: ['Q'], description: 'Adicionar tarefa (quick add)' },
      { keys: ['Ctrl', 'K'], description: 'Buscar tarefas, projetos e etiquetas' },
      { keys: ['/'], description: 'Abrir busca' },
      { keys: ['Ctrl', 'Shift', 'P'], description: 'Paleta de comandos' },
      { keys: ['Ctrl', ','], description: 'Preferências' },
      { keys: ['?'], description: 'Abrir esta ajuda' },
      { keys: ['Esc'], description: 'Fechar modal, busca ou detalhe' }
    ]
  },
  {
    title: 'Navegação',
    items: [
      { keys: ['I'], description: 'Ir para Caixa de entrada' },
      { keys: ['T'], description: 'Ir para Hoje' },
      { keys: ['U'], description: 'Ir para Em breve' }
    ]
  },
  {
    title: 'Histórico',
    items: [
      { keys: ['Ctrl', 'Z'], description: 'Desfazer última ação de tarefa' },
      { keys: ['Ctrl', 'Shift', 'Z'], description: 'Refazer' },
      { keys: ['Ctrl', 'Y'], description: 'Refazer (alternativo)' }
    ]
  },
  {
    title: 'Edição',
    items: [
      { keys: ['Enter'], description: 'Adicionar tarefa/comentário' },
      { keys: ['Esc'], description: 'Cancelar edição ou fechar' },
      { keys: ['Tab'], description: 'Navegar entre controles' },
      { keys: ['Shift', 'Tab'], description: 'Navegar para trás' }
    ]
  }
]
