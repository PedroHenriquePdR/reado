import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { LIMITS } from '@shared/limits'
import { canonicalColor } from '@shared/palette'
import type { Filter, Label } from '@shared/types'
import { colorVar, PROJECT_COLORS } from '../lib/colors'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import { LimitCounter } from './LimitCounter'
import styles from './FilterDialog.module.css'

interface Fields {
  name: string
  color: string
  isFavorite: boolean
}

interface SavedItemFormProps {
  kind: 'filter' | 'label'
  item: Label | Filter | null
  onCancel: () => void
  onSave: (fields: Fields) => Promise<Label | Filter | null>
  valid?: boolean
  positionLost?: boolean
  children?: ReactNode
  preview?: ReactNode
}

// Compare editable fields only. A refresh from a second window replaces
// even unchanged objects; it must neither erase the draft nor block a save.
function changed(initial: Label | Filter | null, item: Label | Filter | null): boolean {
  if (!initial || !item) return initial !== item
  return initial.id !== item.id || initial.name !== item.name || initial.color !== item.color ||
    initial.isFavorite !== item.isFavorite ||
    ('query' in initial && 'query' in item && initial.query !== item.query)
}

export function SavedItemForm({
  kind, item, onCancel, onSave, valid = true, positionLost = false, children, preview
}: SavedItemFormProps): React.JSX.Element {
  const t = useT()
  const nameId = useId()
  const colorId = useId()
  const titleId = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const [busy, setBusy] = useState(false)
  const restore = useRef(false)
  useLayoutEffect(() => {
    if (busy || !restore.current) return
    restore.current = false
    nameRef.current?.focus()
  }, [busy])
  const [initial] = useState(item)
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(canonicalColor(initial?.color))
  const [isFavorite, setIsFavorite] = useState(initial?.isFavorite ?? false)
  const label = kind === 'label'
  const current = useAppStore((state) => {
    if (!initial) return null
    const items = label ? state.labels : state.filters
    return items.find((entry) => entry.id === initial.id) ?? null
  })
  const conflict = positionLost || changed(initial, current)
  const title = label ? t('labelDialog.title')
    : initial ? t('filters.dialog.editTitle') : t('filters.dialog.newTitle')
  const action = label ? t('common.save')
    : initial ? t('filters.dialog.save') : t('filters.dialog.create')
  const enabled = valid && !conflict && Boolean(name.trim()) && name.trim().length <= LIMITS.name

  const cancel = (): void => {
    if (!pending.current) onCancel()
  }

  const submit = async (): Promise<void> => {
    if (!enabled || pending.current) return
    pending.current = true
    setBusy(true)
    try {
      if (await onSave({ name: name.trim(), color, isFavorite })) onCancel()
      else restore.current = true
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  return (
    <Dialog
      open
      onClose={cancel}
      labelledBy={titleId}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      motion="zoom"
      initialFocusRef={nameRef}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <header className={styles.header}>
        <h2 id={titleId}>{title}</h2>
        <button type="button" aria-label={t('common.close')} onClick={cancel} disabled={busy}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.body} data-kind={kind}>
        <fieldset className={styles.fields} disabled={busy}>
          <div>
            <label htmlFor={nameId}>{label ? t('labelDialog.name') : t('filters.dialog.name')}</label>
            <input
              ref={nameRef}
              id={nameId}
              className={styles.input}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={label ? undefined : t('filters.dialog.namePlaceholder')}
            />
            <LimitCounter length={name.length} limit={LIMITS.name} />
          </div>

          {children}

          <div>
            <label htmlFor={colorId}>{label ? t('labelDialog.color') : t('filters.dialog.color')}</label>
            <div className={styles.color}>
              <span aria-hidden style={{ background: colorVar(color) }} />
              <select
                id={colorId}
                value={color}
                onChange={(event) => setColor(canonicalColor(event.target.value))}
              >
                {PROJECT_COLORS.map((option) => (
                  <option key={option} value={option}>
                    {t.dynamic(`colors.names.${option}`, undefined, option)}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden />
            </div>
          </div>

          <label className={styles.favorite}>
            <input
              type="checkbox"
              role="switch"
              checked={isFavorite}
              onChange={(event) => setIsFavorite(event.target.checked)}
            />
            {label ? t('menus.label.favorite') : t('menus.filter.favorite')}
          </label>
          {preview}
        </fieldset>
      </div>
      {conflict && !busy ? <div className={styles.conflict} role="alert">{t('errors.savedItem.editConflict')}</div> : null}
      <footer className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={cancel} disabled={busy}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={styles.confirm} disabled={busy || !enabled}>
          {busy ? (label ? t('labelDialog.saving') : t('filters.dialog.saving')) : action}
        </button>
      </footer>
    </Dialog>
  )
}
