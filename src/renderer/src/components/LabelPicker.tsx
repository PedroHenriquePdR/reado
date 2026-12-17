import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { CheckSquare2, Plus, Square, Tag } from 'lucide-react'
import { LIMITS } from '@shared/limits'
import { normalizeText } from '@shared/text'
import { colorVar } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Popover } from './Popover'
import styles from './MoveTaskDialog.module.css'

interface Props {
  open: boolean
  anchorRef: RefObject<HTMLElement | null>
  inputRef?: RefObject<HTMLInputElement | null>
  onClose: () => void
  ids: readonly string[]
  names?: readonly string[]
  missing?: { id: string; name: string }[]
  onToggle: (id: string | null, name: string, selected: boolean) => void
}

export function LabelPicker({ open, anchorRef, inputRef, onClose, ids, names = [], missing = [], onToggle }: Props): React.JSX.Element | null {
  const t = useT()
  const labels = useAppStore(state => state.labels)
  const [search, setSearch] = useState('')
  const [cursor, setCursor] = useState<string>()
  const list = useRef<HTMLUListElement>(null)
  const id = useId()
  const term = normalizeText(search.trim())
  const full = ids.length + names.length >= LIMITS.labelsPerTask

  useLayoutEffect(() => {
    if (!open) {
      setSearch('')
      setCursor(undefined)
    } else {
      list.current?.querySelector('[data-active]')?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, cursor, term, labels, names])

  const options = [
    ...missing.map(({ id, name }) => ({
      key: 'missing-' + id, id, name, color: undefined, selected: true
    })),
    ...labels.map(({ id, name, color }) => ({
      key: 'id-' + id, id, name, color: colorVar(color), selected: ids.includes(id)
    })),
    ...names.map(name => ({ key: 'name-' + name, id: null, name, color: undefined, selected: true }))
  ].filter(item => normalizeText(item.name).includes(term))
  const exact = options.findIndex(item => normalizeText(item.name) === term)
  const create = term && exact === -1
  if (create) options.push({ key: 'create', id: null, name: search.trim(), color: undefined, selected: false })
  const index = cursor ? options.findIndex(item => item.key === cursor)
    : exact >= 0 ? exact : create ? options.length - 1 : 0
  const selected = options[index]
  // A refresh must not silently switch Enter to another label or Create.
  useLayoutEffect(() => {
    if (open && cursor === undefined && selected) setCursor(selected.key)
  }, [open, cursor, selected])
  if (!open) return null
  const toggle = (item: typeof options[number]) => {
    if (!item.selected && full) return
    onToggle(item.id, item.name, !item.selected)
    setSearch('')
    setCursor(item.key === 'create' ? undefined : item.key)
  }

  return (
    <Popover open={open} onClose={onClose} anchorRef={anchorRef}
      label={t('taskPanel.labels')} placement="picker" className={styles.dialog}>
      <div className={styles.search}>
        <input ref={inputRef} role="combobox" aria-autocomplete="list" aria-expanded="true"
          aria-label={t('taskPanel.addLabel')} aria-controls={id}
          aria-activedescendant={selected ? id + '-' + index : undefined}
          placeholder={t('taskPanel.labelSearch')} autoComplete="off" maxLength={LIMITS.name}
          value={search} onChange={event => {
            setSearch(event.target.value)
            setCursor(undefined)
          }}
          onKeyDown={event => {
            const key = event.key
            if (event.nativeEvent.isComposing) return
            if (key === 'Enter') {
              event.preventDefault()
              if (selected && !event.repeat) toggle(selected)
            } else if (key === 'ArrowUp' || key === 'ArrowDown' || (!search && (key === 'Home' || key === 'End'))) {
              event.preventDefault()
              const last = options.length - 1
              const next = key === 'Home' ? 0 : key === 'End' ? last
                : key === 'ArrowDown' ? Math.min(index + 1, last) : Math.max(index - 1, 0)
              if (options[next]) setCursor(options[next].key)
            }
          }} />
      </div>
      <ul ref={list} id={id} className={styles.list} role="listbox" aria-multiselectable="true"
        aria-label={t('taskPanel.labels')}>
        {options.map((item, i) => {
          const Icon = item.key === 'create' ? Plus : Tag
          const Mark = item.selected ? CheckSquare2 : Square
          return (
            <li key={item.key} id={id + '-' + i} role="option" className={styles.tag}
              aria-selected={item.selected} aria-disabled={!item.selected && full}
              data-active={index === i || undefined}
              onMouseMove={() => setCursor(item.key)}
              onMouseDown={event => event.preventDefault()} onClick={() => toggle(item)}>
              <Icon size={24} aria-hidden style={{ color: item.color }} />
              <span className={styles.label} title={item.name}>
                {item.key === 'create' ? t('taskPanel.createLabel', { name: item.name })
                  : item.key.startsWith('missing-') ? t('taskPanel.missingLabel', { name: item.name || t('taskPanel.labels') })
                    : item.name}
              </span>
              {item.key !== 'create' && <Mark size={24} aria-hidden />}
            </li>
          )
        })}
        {!options.length && <li role="presentation" className={styles.empty}>{t('filtersLabels.noLabels')}</li>}
      </ul>
    </Popover>
  )
}
