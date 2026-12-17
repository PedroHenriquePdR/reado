import { Fragment, useEffect, useId, useState } from 'react'
import { X } from 'lucide-react'
import { acceleratorFromKey, acceleratorKeys } from '../lib/accelerator'
import { useLayer } from '../lib/layers'
import { useT } from '../lib/useT'
import styles from './PreferencesDialog.module.css'

interface ShortcutRecorderProps {
  label: string
  /** The accelerator in effect; null: none. */
  value: string | null
  /** Even a preference refused by the OS can be cleared. */
  saved: boolean
  error?: string | null
  hint?: string
  onChange: (accelerator: string | null) => void
}

/**
 * A global shortcut field (plan E27a), as the original's "Gravar atalho":
 * click, press the keys, Esc cancels; the X clears it. While recording, the
 * global shortcuts are paused, or the system would take the keys first.
 */
export function ShortcutRecorder({ label, value, saved, error, hint, onChange }: ShortcutRecorderProps): React.JSX.Element {
  const t = useT()
  const id = useId()
  const [recording, setRecording] = useState(false)
  // While recording, Esc cancels the recording, not the Preferences under it.
  useLayer(recording, 'popover', () => setRecording(false))

  useEffect(() => {
    if (!recording) return
    let active = true
    const cancel = () => {
      if (active) setRecording(false)
    }
    const unsubscribe = window.rea.desktop.onCancelShortcutRecording(cancel)
    void window.rea.desktop.pauseShortcuts(true).then(result => {
      if (!result.ok || !result.data.paused) cancel()
    })
    return () => {
      active = false
      unsubscribe()
      void window.rea.desktop.pauseShortcuts(false)
    }
  }, [recording])

  const keys = value ? acceleratorKeys(value, t('commands.space')) : []
  return (
    <div className={styles.row}>
      <span className={styles.rowLabel} id={`${id}-label`}>
        {label}
      </span>
      <div className={styles.recorder} data-recording={recording || undefined}>
        <button
          type="button"
          className={styles.recorderField}
          // The visible content is part of the name (WCAG 2.5.3, found by axe).
          aria-labelledby={`${id}-label ${id}-value`}
          aria-describedby={`${id}-help`}
          aria-pressed={recording}
          onClick={() => setRecording(true)}
          onBlur={() => setRecording(false)}
          onKeyDown={(event) => {
            if (!recording) return
            if (event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              setRecording(false)
              return
            }
            if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) return
            event.preventDefault()
            event.stopPropagation()
            const accelerator = acceleratorFromKey(event)
            if (!accelerator) return
            setRecording(false)
            onChange(accelerator)
          }}
        >
          <span id={`${id}-value`} className={styles.recorderValue}>
          {recording ? (
            <span className={styles.recorderPlaceholder}>{t('preferences.shortcuts.recording')}</span>
          ) : keys.length > 0 ? (
            keys.map((key, index) => (
              <Fragment key={`${key}-${index}`}>
                {index > 0 ? <span className={styles.plus}>+</span> : null}
                <kbd className={styles.kbd}>{key}</kbd>
              </Fragment>
            ))
          ) : (
            <span className={styles.recorderPlaceholder}>{t('preferences.shortcuts.record')}</span>
          )}
          </span>
        </button>
        {value || saved ? (
          <button
            type="button"
            className={styles.recorderClear}
            aria-label={t('preferences.shortcuts.clear', { name: label })}
            onClick={() => onChange(null)}
          >
            <X size={15} aria-hidden />
          </button>
        ) : null}
      </div>
      <p id={`${id}-help`} className={styles.dataHint} role={error ? 'alert' : undefined}>
        {error ?? hint ?? ''}
      </p>
    </div>
  )
}
