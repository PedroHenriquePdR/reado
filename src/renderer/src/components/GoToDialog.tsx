import { useDeferredValue, useMemo, useState } from 'react'
import clsx from 'clsx'
import { Hash, LayoutList, Tag } from 'lucide-react'
import { normalizeText } from '@shared/text'
import { useAutoFocus } from '../lib/hooks'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './SearchDialog.module.css'

interface Entry {
  id: string
  title: string
  subtitle?: string
  open: () => void
}

/**
 * "Open a project / label / section…" (g p, g l, g /; plan E41c): a list
 * with a search field, as in the original.
 */
export function GoToDialog(): React.JSX.Element | null {
  const picker = useAppStore((state) => state.goPicker)
  const setGoPicker = useAppStore((state) => state.setGoPicker)
  const projects = useAppStore((state) => state.projects)
  const labels = useAppStore((state) => state.labels)
  const sections = useAppStore((state) => state.sections)
  const setActiveView = useAppStore((state) => state.setActiveView)
  const t = useT()
  const inputRef = useAutoFocus<HTMLInputElement>(Boolean(picker))
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const [activeIndex, setActiveIndex] = useState(0)

  const entries = useMemo<Entry[]>(() => {
    const visible = projects.filter((project) => !project.archivedAt)
    if (picker === 'project') {
      return visible.map((project) => ({
        id: project.id,
        title: project.name,
        open: () => setActiveView({ type: 'project', id: project.id })
      }))
    }
    if (picker === 'label') {
      return labels.map((label) => ({
        id: label.id,
        title: label.name,
        open: () => setActiveView({ type: 'label', id: label.id })
      }))
    }
    const names = new Map(projects.map((project) => [project.id, project.name]))
    return sections
      .filter((section) => names.has(section.projectId))
      .map((section) => ({
        id: section.id,
        title: section.name,
        subtitle: names.get(section.projectId),
        open: () => setActiveView({ type: 'project', id: section.projectId })
      }))
  }, [picker, projects, labels, sections, setActiveView])

  const results = useMemo(() => {
    const needle = normalizeText(deferred.trim())
    return needle ? entries.filter((entry) => normalizeText(entry.title).includes(needle)) : entries
  }, [entries, deferred])

  if (!picker) return null

  const close = (): void => {
    setGoPicker(null)
    setQuery('')
    setActiveIndex(0)
  }
  const choose = (entry: Entry | undefined): void => {
    if (!entry) return
    entry.open()
    close()
  }
  const title = t(picker === 'project' ? 'commands.goProjectPicker' : picker === 'label' ? 'commands.goLabelPicker' : 'commands.goSectionPicker')
  const Icon = picker === 'project' ? Hash : picker === 'label' ? Tag : LayoutList

  return (
    <Dialog open onClose={close} label={title} overlayClassName={styles.overlay} className={styles.dialog}>
      <div className={styles.inputRow}>
        <Icon size={18} className={styles.searchIcon} />
        <input
          ref={inputRef}
          className={styles.input}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              event.preventDefault()
              setActiveIndex((index) => Math.min(index + 1, Math.max(results.length - 1, 0)))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              setActiveIndex((index) => Math.max(index - 1, 0))
            } else if (event.key === 'Enter') {
              event.preventDefault()
              choose(results[activeIndex])
            }
          }}
          placeholder={title}
          aria-label={title}
        />
        <kbd className={styles.esc}>{t('commands.keyEsc')}</kbd>
      </div>
      <div className={styles.results} role="listbox" aria-label={title}>
        {results.length === 0 ? (
          <div className={styles.empty}>{t('commands.goEmpty')}</div>
        ) : (
          results.map((entry, index) => (
            <button
              key={entry.id}
              role="option"
              aria-selected={index === activeIndex}
              className={clsx(styles.result, index === activeIndex && styles.resultActive)}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(entry)}
            >
              <span className={styles.resultIcon}>
                <Icon size={16} />
              </span>
              <span className={styles.resultText}>
                <span className={styles.resultTitle}>{entry.title}</span>
                {entry.subtitle ? <span className={styles.resultSubtitle}>{entry.subtitle}</span> : null}
              </span>
            </button>
          ))
        )}
      </div>
    </Dialog>
  )
}
