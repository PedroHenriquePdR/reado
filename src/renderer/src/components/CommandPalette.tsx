import { useEffect, useMemo, useState } from 'react'
import clsx from 'clsx'
import {
  CalendarDays,
  CalendarRange,
  Command,
  Inbox,
  Keyboard,
  Moon,
  Plus,
  Redo2,
  Search,
  Settings,
  Sun,
  Undo2
} from 'lucide-react'
import { useAutoFocus, useResolvedTheme } from '../lib/hooks'
import { quickAddDefaults } from '../lib/viewDefaults'
import { useAppStore } from '../store/appStore'
import searchStyles from './SearchDialog.module.css'
import styles from './CommandPalette.module.css'

interface PaletteCommand {
  id: string
  label: string
  hint?: string
  keywords: string[]
  icon: React.ReactNode
  run: () => void
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function CommandPalette(): React.JSX.Element | null {
  const commandOpen = useAppStore((state) => state.commandOpen)
  const closeCommandPalette = useAppStore((state) => state.closeCommandPalette)
  const openQuickAdd = useAppStore((state) => state.openQuickAdd)
  const openSearch = useAppStore((state) => state.openSearch)
  const openPreferences = useAppStore((state) => state.openPreferences)
  const openShortcutsHelp = useAppStore((state) => state.openShortcutsHelp)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const updateSettings = useAppStore((state) => state.updateSettings)
  const activeView = useAppStore((state) => state.activeView)
  const theme = useAppStore((state) => state.settings.theme)
  const history = useAppStore((state) => state.history)
  const undo = useAppStore((state) => state.undo)
  const redo = useAppStore((state) => state.redo)
  const resolvedTheme = useResolvedTheme(theme)
  const inputRef = useAutoFocus<HTMLInputElement>(commandOpen)

  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const commands = useMemo<PaletteCommand[]>(
    () => [
      {
        id: 'quick-add',
        label: 'Nova tarefa',
        hint: 'Q',
        keywords: ['criar', 'adicionar', 'tarefa', 'quick add'],
        icon: <Plus size={16} />,
        run: () => openQuickAdd(quickAddDefaults(activeView))
      },
      {
        id: 'undo',
        label: 'Desfazer',
        hint: 'Ctrl+Z',
        keywords: ['desfazer', 'undo', 'voltar'],
        icon: <Undo2 size={16} />,
        run: () => {
          void undo()
        }
      },
      {
        id: 'redo',
        label: 'Refazer',
        hint: 'Ctrl+Shift+Z',
        keywords: ['refazer', 'redo', 'repetir'],
        icon: <Redo2 size={16} />,
        run: () => {
          void redo()
        }
      },
      {
        id: 'search',
        label: 'Buscar tarefas, projetos e etiquetas',
        hint: '/',
        keywords: ['buscar', 'pesquisar', 'procurar', 'search'],
        icon: <Search size={16} />,
        run: () => openSearch()
      },
      {
        id: 'inbox',
        label: 'Ir para Caixa de entrada',
        hint: 'I',
        keywords: ['inbox', 'caixa', 'entrada'],
        icon: <Inbox size={16} />,
        run: () => setActiveView({ type: 'inbox' })
      },
      {
        id: 'today',
        label: 'Ir para Hoje',
        hint: 'T',
        keywords: ['hoje', 'today'],
        icon: <CalendarDays size={16} />,
        run: () => setActiveView({ type: 'today' })
      },
      {
        id: 'upcoming',
        label: 'Ir para Em breve',
        hint: 'U',
        keywords: ['em breve', 'upcoming', 'próximos'],
        icon: <CalendarRange size={16} />,
        run: () => setActiveView({ type: 'upcoming' })
      },
      {
        id: 'theme',
        label: resolvedTheme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro',
        keywords: ['tema', 'escuro', 'claro', ' aparência', 'theme'],
        icon: resolvedTheme === 'dark' ? <Sun size={16} /> : <Moon size={16} />,
        run: () => {
          void updateSettings({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
        }
      },
      {
        id: 'preferences',
        label: 'Preferências',
        hint: 'Ctrl+,',
        keywords: ['configurações', 'ajustes', 'preferências', 'settings'],
        icon: <Settings size={16} />,
        run: () => openPreferences()
      },
      {
        id: 'shortcuts',
        label: 'Atalhos de teclado',
        hint: '?',
        keywords: ['atalhos', 'teclado', 'ajuda', 'shortcuts', 'help'],
        icon: <Keyboard size={16} />,
        run: () => openShortcutsHelp()
      }
    ],
    [
      activeView,
      history.canRedo,
      history.canUndo,
      openPreferences,
      openQuickAdd,
      openSearch,
      openShortcutsHelp,
      redo,
      resolvedTheme,
      setActiveView,
      undo,
      updateSettings
    ]
  )

  const filtered = useMemo(() => {
    const term = normalize(query)
    if (!term) return commands
    return commands.filter((command) => {
      const haystack = normalize([command.label, ...command.keywords].join(' '))
      return haystack.includes(term)
    })
  }, [commands, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  if (!commandOpen) return null

  const run = (command: PaletteCommand): void => {
    closeCommandPalette()
    command.run()
  }

  return (
    <div className={searchStyles.overlay} onMouseDown={closeCommandPalette} role="presentation">
      <div
        className={searchStyles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={searchStyles.inputRow}>
          <Command size={18} className={searchStyles.searchIcon} />
          <input
            ref={inputRef}
            className={searchStyles.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') {
                event.preventDefault()
                setActiveIndex((index) =>
                  filtered.length === 0 ? 0 : Math.min(index + 1, filtered.length - 1)
                )
              } else if (event.key === 'ArrowUp') {
                event.preventDefault()
                setActiveIndex((index) => Math.max(index - 1, 0))
              } else if (event.key === 'Enter') {
                event.preventDefault()
                const command = filtered[activeIndex]
                if (command) run(command)
              } else if (event.key === 'Escape') {
                event.preventDefault()
                closeCommandPalette()
              }
            }}
            placeholder="Digite um comando…"
            aria-label="Comando"
          />
          <kbd className={searchStyles.esc}>Esc</kbd>
        </div>

        <div className={searchStyles.results}>
          {filtered.length === 0 ? (
            <div className={searchStyles.empty}>Nenhum comando encontrado.</div>
          ) : (
            <>
              <div className={searchStyles.groupLabel}>Ações rápidas</div>
              {filtered.map((command, index) => {
                const active = index === activeIndex
                return (
                  <button
                    key={command.id}
                    className={clsx(searchStyles.result, active && searchStyles.resultActive)}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => run(command)}
                  >
                    <span className={searchStyles.resultIcon}>{command.icon}</span>
                    <span className={searchStyles.resultText}>
                      <span className={searchStyles.resultTitle}>{command.label}</span>
                    </span>
                    {command.hint ? <kbd className={styles.hint}>{command.hint}</kbd> : null}
                  </button>
                )
              })}
            </>
          )}
        </div>

        <footer className={searchStyles.footer}>
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navegar
          </span>
          <span>
            <kbd>Enter</kbd> executar
          </span>
          <span className={searchStyles.footerHint}>
            <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>
          </span>
        </footer>
      </div>
    </div>
  )
}
