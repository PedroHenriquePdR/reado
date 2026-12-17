import { useLayoutEffect, useRef, useState } from 'react'
import { FileSpreadsheet, LayoutTemplate, Search, X } from 'lucide-react'
import { normalizeText } from '@shared/text'
import type { Template } from '@shared/types'
import { colorVar } from '../lib/colors'
import { useSubmission } from '../lib/useSubmission'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import pane from './PreferencesDialog.module.css'
import styles from './TemplateLibrary.module.css'

/** Local templates only. Import always starts with an explicit file choice. */
export function TemplateLibrary({ onClose, onUse }: {
  onClose: () => void
  onUse: (template: Template) => void
}): React.JSX.Element {
  const t = useT()
  const templates = useAppStore(state => state.templates)
  const importCsv = useAppStore(state => state.importTemplateCsv)
  const search = useRef<HTMLInputElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const { busy, locked, run } = useSubmission('templates', search)
  const needle = normalizeText(query.trim())
  const shown = needle ? templates.filter(item => normalizeText(item.name).includes(needle)) : templates
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0
  }, [query])

  const close = () => { if (!locked()) onClose() }
  const load = (
    <button type="button" disabled={busy} className={styles.importButton}
      onClick={() => void run(importCsv, () => search.current?.focus())}>
      {t('commands.importTemplateCsv')}
    </button>
  )
  return (
    <Dialog open label={t('sidebar.templates')} onClose={close} initialFocusRef={search}
      overlayClassName={styles.overlay} className={pane.dialog}>
      <div className={styles.layout}>
        <div className={styles.side}>
          <h2 className={pane.title}>{t('sidebar.templates')}</h2>
          <div className={pane.searchBox}>
            <Search size={16} aria-hidden />
            <input ref={search} className={pane.search} type="search" value={query}
              aria-label={t('templateLibrary.search')} placeholder={t('preferences.search')}
              onChange={event => setQuery(event.target.value)} />
          </div>
          <div className={styles.active}>
            <LayoutTemplate size={24} aria-hidden />
            {t('templateLibrary.mine')}
          </div>
        </div>
        <div className={pane.pane}>
          <div className={pane.header}>
            <h3 className={pane.paneTitle}>{t('templateLibrary.mine')}</h3>
            <button type="button" className={pane.close} aria-label={t('common.close')} onClick={close} disabled={busy}>
              <X size={20} aria-hidden />
            </button>
          </div>
          <div className={pane.paneBody} ref={scroller}>
            {!templates.length ? (
              <div className={styles.empty}>
                <div aria-hidden><LayoutTemplate size={104} strokeWidth={1} /></div>
                <strong>{t('templateLibrary.empty')}</strong>
                <p>{t('templateLibrary.hint')}</p>
                {load}
              </div>
            ) : (
              <>
                <div className={styles.summary}>
                  <FileSpreadsheet size={40} strokeWidth={1.5} aria-hidden />
                  <div>
                    <strong>{t('templateLibrary.local')}</strong>
                    <p>{t('templateLibrary.reuse')}</p>
                  </div>
                  {load}
                </div>
                <h4 className={styles.title}>{t('sidebar.templates')}</h4>
                {!shown.length && <p role="status">{t('templateLibrary.noMatch')}</p>}
                <div className={styles.grid}>
                  {shown.map(item => (
                    <button key={item.id} type="button" className={styles.card} aria-haspopup="dialog"
                      disabled={busy} onClick={() => onUse(item)}>
                      <span aria-hidden style={{ color: colorVar(item.color) }}>
                        <LayoutTemplate size={48} strokeWidth={1.25} />
                      </span>
                      <span>
                        <strong title={item.name}>{item.name}</strong>
                        <span>{t('templateDialog.tasks', { count: item.taskCount })}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
