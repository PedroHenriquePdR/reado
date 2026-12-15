import { useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Search, X } from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import { normalizeText } from '@shared/text'
import { useT } from '../lib/useT'
import styles from './PreferencesDialog.module.css'

export type PreferencesSection =
  'general' | 'desktop' | 'theme' | 'sidebar' | 'quickAdd' | 'productivity' | 'reminders' | 'notifications' | 'backups' | 'updates'

export interface SearchSection {
  id: PreferencesSection
  icon: ReactNode
  keywords: MessageKey[]
}

interface Match {
  section: PreferencesSection
  icon: ReactNode
  title: string
  subtitle: string
}

interface Props {
  sections: SearchSection[]
  field: RefObject<HTMLInputElement | null>
  query: string
  allowMinimized: boolean
  onChange: (value: string) => void
  onSelect: (id: PreferencesSection, title: string) => void
}

// Former search keywords that describe a feature instead of its visible label.
const targetLabels: Partial<Record<MessageKey, MessageKey>> = {
  'preferences.globalShortcut': 'preferences.shortcuts.showApp',
  'quickAdd.action.customize': 'preferences.quickAdd.bar'
}

/** Only translated names of local settings. No current values or account data. */
export function PreferenceSearch({ sections, field, query, allowMinimized, onChange, onSelect }: Props) {
  const t = useT()
  const list = useId()
  const activeOption = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(false)
  const [index, setIndex] = useState(0)
  const needle = normalizeText(query)
  const expanded = focused && !!needle
  const matches: Match[] = []
  if (expanded) {
    for (const { id, icon, keywords } of sections) {
      const name = t(`preferences.sectionNames.${id}`)
      const normalized = normalizeText(name)
      if (normalized.includes(needle)) {
        const hit = { section: id, icon, title: name, subtitle: t('preferencesDialog.title') }
        if (normalized === needle) {
          matches.splice(0, matches.length, hit)
          break
        }
        matches.push(hit)
      }
      const used = new Set([normalized])
      for (const key of keywords) {
        // This switch exists only after startup at login is enabled.
        if (key === 'preferences.startMinimized' && !allowMinimized) continue
        if (!normalizeText(t(key)).includes(needle)) continue
        const title = t(targetLabels[key] ?? key)
        const value = normalizeText(title)
        if (!used.has(value)) {
          matches.push({ section: id, icon, title, subtitle: name })
          used.add(value)
        }
      }
    }
  }
  const selected = Math.min(index, matches.length - 1)
  const active = matches[selected]

  useLayoutEffect(() => {
    activeOption.current?.scrollIntoView({ block: 'nearest' })
  }, [selected, query, expanded])

  function change(value: string) {
    setIndex(0)
    onChange(value)
  }

  return (
    <div className={styles.searchBox}>
      <Search size={16} aria-hidden />
      <input
        ref={field}
        type="text"
        className={styles.search}
        role="combobox"
        aria-autocomplete="list"
        autoComplete="off"
        value={query}
        onChange={event => change(event.target.value)}
        onFocus={() => { setFocused(true); setIndex(0) }}
        onBlur={() => setFocused(false)}
        onKeyDown={event => {
          if (!expanded || event.nativeEvent.isComposing) return
          if (event.key === 'Tab' && !event.shiftKey) {
            // Close the suggestions first. The next Tab follows normal focus order.
            if (active) event.preventDefault()
            change('')
            return
          }
          if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && matches.length) {
            event.preventDefault()
            const next = selected + (event.key === 'ArrowDown' ? 1 : -1)
            setIndex(next < -1 ? matches.length - 1 : next === matches.length ? -1 : next)
          } else if (event.key === 'Enter') {
            event.preventDefault()
            if (active) onSelect(active.section, active.title)
          }
        }}
        placeholder={t('preferences.search')}
        aria-label={t('preferences.search')}
        aria-expanded={expanded && !!matches.length}
        aria-controls={expanded && matches.length ? list : undefined}
        aria-activedescendant={active ? `${list}-${selected}` : undefined}
      />
      {query && (
        <button
          type="button" tabIndex={-1}
          className={styles.clearSearch}
          aria-label={t('quickFind.clear')}
          onMouseDown={event => event.preventDefault()}
          onClick={() => { change(''); field.current?.focus() }}
        >
          <X size={16} aria-hidden />
        </button>
      )}
      {expanded && (matches.length ? (
        <div
          id={list}
          className={styles.searchResults}
          role="listbox"
          aria-label={t('preferences.search')}
          onMouseDown={event => event.preventDefault()}
        >
          {matches.map((hit, i) => (
            <div
              key={hit.section + ':' + hit.title}
              id={`${list}-${i}`}
              ref={i === selected ? activeOption : undefined}
              role="option"
              aria-selected={i === selected}
              onMouseMove={() => setIndex(i)}
              onClick={() => onSelect(hit.section, hit.title)}
              className={styles.searchOption}
            >
              {hit.icon}
              <div>
                <div>{hit.title}</div>
                <div>{hit.subtitle}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <span className={styles.noResults} role="status">{t('preferences.noMatch')}</span>
      ))}
    </div>
  )
}
