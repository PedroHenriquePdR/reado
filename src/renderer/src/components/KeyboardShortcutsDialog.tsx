import { Fragment, useId } from 'react'
import { Keyboard, X } from 'lucide-react'
import type { MessageKey } from '@shared/i18n'
import { bindingKeys, COMMANDS, type CommandSpec, type KeyBinding } from '../lib/commands'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import styles from './KeyboardShortcutsDialog.module.css'

const GROUPS: Array<CommandSpec['group']> = ['global', 'navigation', 'history', 'list', 'task']

/** Tips that are not commands of the registry (keys of text fields). */
const EDITING: Array<{ label: MessageKey; bindings: KeyBinding[] }> = [
  { label: 'commands.editing.submit', bindings: [{ key: 'enter' }] },
  { label: 'commands.editing.cancel', bindings: [{ key: 'escape' }] },
  { label: 'commands.editing.tab', bindings: [{ key: 'tab' }] }
]

/** The help lists the command registry (plan E15c), so it never goes stale. */
export function KeyboardShortcutsDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.shortcutsHelpOpen)
  const close = useAppStore((state) => state.closeShortcutsHelp)
  const t = useT()
  const titleId = useId()

  if (!open) return null

  const keysOf = (bindings: readonly KeyBinding[]): React.JSX.Element => (
    <span className={styles.keys}>
      {bindings.map((binding, index) => (
        <Fragment key={index}>
          {index > 0 ? <span className={styles.or}>{t('commands.or')}</span> : null}
          {bindingKeys(binding, t('commands.space')).map((key) => (
            <kbd key={key}>{key === 'ESCAPE' ? 'Esc' : key === 'TAB' ? 'Tab' : key}</kbd>
          ))}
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
    >
      <header className={styles.header}>
        <span className={styles.headerIcon}>
          <Keyboard size={18} />
        </span>
        <h2 id={titleId} className={styles.title}>
          {t('commands.help')}
        </h2>
        <button className={styles.close} onClick={close} aria-label={t('commands.helpClose')}>
          <X size={16} />
        </button>
      </header>

      <div className={styles.groups}>
        {GROUPS.map((group) => (
          <section key={group} className={styles.group}>
            <h3 className={styles.groupTitle}>{t(`commands.groups.${group}` as const)}</h3>
            {COMMANDS.filter((command) => command.group === group && command.bindings.length > 0).map(
              (command) => (
                <div key={command.id} className={styles.row}>
                  <span className={styles.description}>{t(command.label)}</span>
                  {keysOf(command.bindings)}
                </div>
              )
            )}
          </section>
        ))}
        <section className={styles.group}>
          <h3 className={styles.groupTitle}>{t('commands.groups.editing')}</h3>
          {EDITING.map((item) => (
            <div key={item.label} className={styles.row}>
              <span className={styles.description}>{t(item.label)}</span>
              {keysOf(item.bindings)}
            </div>
          ))}
        </section>
      </div>

      <footer className={styles.footer}>
        <span>{t('commands.helpFooter')}</span>
        <kbd>?</kbd>
      </footer>
    </Dialog>
  )
}
