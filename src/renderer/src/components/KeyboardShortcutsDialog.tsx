import { Fragment, useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { acceleratorKeys } from '../lib/accelerator'
import { bindingKeys, COMMANDS, HELP_GROUPS, type KeyBinding } from '../lib/commands'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './KeyboardShortcutsDialog.module.css'

/**
 * Keyboard shortcuts help, laid out as in the original (plan E41g): a panel
 * on the right, the Desktop group first, then the groups of the registry; a
 * name on the left and the keys on the right, "then" inside a sequence and
 * "or" between alternatives. It lists the registry, so it never goes stale.
 */
export function KeyboardShortcutsDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.shortcutsHelpOpen)
  const close = useAppStore((state) => state.closeShortcutsHelp)
  const t = useT()
  const titleId = useId()
  const [globalKeys, setGlobalKeys] = useState<string[]>([])
  // As in the original, the list gets the focus (arrows scroll it), not the X.
  const bodyRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    let current = true
    const display = (key: string | null) => setGlobalKeys(key ? acceleratorKeys(key, t('commands.space')) : [])
    const off = window.rea.desktop.onShortcutsChanged(status => {
      current = false
      display(status.quickAdd)
    })
    void window.rea.desktop.quickAddShortcut().then(result => {
      if (current) display(result.ok ? result.data.accelerator : null)
    })
    return () => {
      current = false
      off()
    }
  }, [open, t])

  if (!open) return null

  const keyName = (key: string): string => {
    if (key === 'Shift') return '⇧'
    if (key === 'Delete') return t('commands.keyDelete')
    return key === '=' ? '+' : key
  }
  const chips = (keys: string[], then: boolean): React.JSX.Element[] =>
    keys.map((key, index) => (
      <Fragment key={index}>
        {then && index === 1 ? <span className={styles.joiner}>{t('commands.then')}</span> : null}
        <kbd>{keyName(key)}</kbd>
      </Fragment>
    ))
  const keysOf = (bindings: readonly KeyBinding[]): React.JSX.Element => (
    <span className={styles.keys}>
      {bindings.map((binding, index) => (
        <Fragment key={index}>
          {index > 0 ? <span className={styles.joiner}>{t('commands.or')}</span> : null}
          {chips(bindingKeys(binding, t('commands.space')), Boolean(binding.after))}
        </Fragment>
      ))}
    </span>
  )

  return (
    <Dialog
      open={open}
      onClose={close}
      labelledBy={titleId}
      overlayClassName={styles.overlay}
      className={styles.dialog}
      initialFocusRef={bodyRef}
    >
      <header className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          {t('commands.help')}
        </h2>
        <button className={styles.close} onClick={close} aria-label={t('commands.helpClose')}>
          <X size={18} />
        </button>
      </header>

      <div className={styles.groups} ref={bodyRef} tabIndex={0}>
        {globalKeys.length > 0 ? (
          <section className={styles.group} aria-labelledby={`${titleId}-desktop`}>
            <h3 id={`${titleId}-desktop`} className={styles.groupTitle}>
              {t('commands.groups.desktop')}
            </h3>
            <div className={styles.row}>
              <span className={styles.description}>{t('commands.globalQuickAdd')}</span>
              <span className={styles.keys}>{chips(globalKeys, false)}</span>
            </div>
          </section>
        ) : null}
        {HELP_GROUPS.map((group) => (
          <section key={group} className={styles.group} aria-labelledby={`${titleId}-${group}`}>
            <h3 id={`${titleId}-${group}`} className={styles.groupTitle}>
              {t(`commands.groups.${group}` as const)}
            </h3>
            {COMMANDS.filter((command) => command.group === group && command.bindings.length > 0).map((command) => (
              <div key={command.id} className={styles.row}>
                <span className={styles.description}>{t(command.label)}</span>
                {keysOf(command.bindings)}
              </div>
            ))}
          </section>
        ))}
        <p className={styles.footer}>{t('commands.helpFooter')}</p>
      </div>
    </Dialog>
  )
}
