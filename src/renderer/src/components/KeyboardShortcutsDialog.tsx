import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Keyboard, X } from 'lucide-react'
import { SHORTCUT_GROUPS } from '../lib/shortcuts'
import { useFocusTrap } from '../lib/useFocusTrap'
import { useAppStore } from '../store/appStore'
import styles from './KeyboardShortcutsDialog.module.css'

export function KeyboardShortcutsDialog(): React.JSX.Element | null {
  const open = useAppStore((state) => state.shortcutsHelpOpen)
  const close = useAppStore((state) => state.closeShortcutsHelp)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  useFocusTrap(open, dialogRef)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, close])

  if (!open) return null

  return createPortal(
    <div className={styles.overlay} onMouseDown={close}>
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <span className={styles.headerIcon}>
            <Keyboard size={18} />
          </span>
          <h2 id="shortcuts-title" className={styles.title}>
            Atalhos de teclado
          </h2>
          <button className={styles.close} onClick={close} aria-label="Fechar ajuda">
            <X size={16} />
          </button>
        </header>

        <div className={styles.groups}>
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className={styles.group}>
              <h3 className={styles.groupTitle}>{group.title}</h3>
              {group.items.map((item) => (
                <div key={`${group.title}-${item.keys.join('+')}`} className={styles.row}>
                  <span className={styles.description}>{item.description}</span>
                  <span className={styles.keys}>
                    {item.keys.map((key) => (
                      <kbd key={key}>{key}</kbd>
                    ))}
                  </span>
                </div>
              ))}
            </section>
          ))}
        </div>

        <footer className={styles.footer}>
          <span>Os atalhos são ignorados enquanto você digita em um campo.</span>
          <kbd>?</kbd>
        </footer>
      </div>
    </div>,
    document.body
  )
}
