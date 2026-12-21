import { useId, useRef } from 'react'
import { describeRecoveryWarnings, type BackupPreview } from '@shared/backup'
import { useT } from '../lib/useT'
import { Dialog } from './Dialog'
import actions from './ConfirmDialog.module.css'
import styles from './BackupPreviewDialog.module.css'

interface Props {
  preview: BackupPreview
  onCancel: () => void
  onConfirm: () => void
}

const effects = ['added', 'kept', 'replaced', 'removed', 'reused', 'skipped'] as const

export function BackupPreviewDialog({ preview, onCancel, onConfirm }: Props): React.JSX.Element {
  const t = useT()
  const cancel = useRef<HTMLButtonElement>(null)
  const title = useId()
  const description = useId()
  const restore = preview.mode === 'restore'
  const unknown = t('preferences.backups.preview.unknown')
  const warnings = describeRecoveryWarnings(preview.warnings, t)
  const numbers = new Intl.NumberFormat(t.language)
  const rows = preview.differences
    .filter(row => row.area === 'tasks' || row.source > 0 || effects.some(key => row[key] > 0))
    .sort((a, b) => Number(b.area === 'tasks') - Number(a.area === 'tasks'))

  return (
    <Dialog open onClose={onCancel} role="alertdialog" initialFocusRef={cancel}
      labelledBy={title} describedBy={description} className={styles.dialog}>
      <header className={styles.header}>
        <h2 className={actions.title} id={title}>{t(restore ? 'preferencesDialog.importTitle' : 'preferencesDialog.mergeTitle')}</h2>
        <p className={styles.metadata}>{t('preferences.backups.preview.metadata', {
          date: preview.exportedAt ? new Date(preview.exportedAt).toLocaleString(t.language) : unknown,
          version: preview.appVersion ?? unknown, format: preview.formatVersion, schema: preview.schemaVersion
        })}</p>
      </header>
      <div className={styles.details} role="region" tabIndex={0} aria-label={t('preferences.backups.preview.region')}>
        <p id={description}>{t(restore ? 'preferencesDialog.importDescription' : 'preferencesDialog.mergeDescription')}</p>
        {preview.runningFocus && <p className={styles.warning}>{t('preferences.backups.preview.runningFocus')}</p>}
        {warnings || preview.localOmissions ? (
          <div className={styles.warning}>
            {warnings && <p>{warnings}</p>}
            {preview.safetyUnavailable ? <p>{t('preferences.backups.preview.noSafety')}</p>
              : preview.localOmissions > 0 && <p>{t('preferences.backups.preview.localMissing', { count: preview.localOmissions })}</p>}
          </div>
        ) : null}
        <table className={styles.table}>
          <caption>{t('preferences.backups.preview.changes')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('preferences.backups.preview.group')}</th>
              <th scope="col">{t('preferences.backups.preview.source')}</th>
              <th scope="col">{t('preferences.backups.preview.effect')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.area}>
                <th scope="row">{t(`preferences.backups.preview.areas.${row.area}`)}</th>
                <td>{numbers.format(row.source)}</td>
                <td>
                  {effects.some(key => row[key] > 0)
                    ? effects.map(key => row[key] > 0 && (
                        <span key={key} className={styles.count} data-effect={key}>
                          {t(`preferences.backups.preview.${key}`)} <strong>{numbers.format(row[key])}</strong>
                        </span>
                      ))
                    : t('preferences.backups.preview.none')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {preview.summary && <p>{t('preferences.backups.preview.mergeSkipped', { count: preview.summary.skipped })}</p>}
        {preview.formatVersion === 1 && <p>{t('preferences.backups.preview.legacy')}</p>}
        <p>{t('preferences.backups.preview.files', {
          verified: preview.files.verified, empty: preview.files.empty, bytes: numbers.format(preview.files.bytes)
        })}</p>
        <p className={styles.metadata}>{t('preferences.backups.preview.origin')}</p>
      </div>
      <footer className={styles.footer}>
        <button ref={cancel} className={actions.cancel} onClick={onCancel}>{t('common.cancel')}</button>
        <button className={restore ? actions.confirmDanger : actions.confirm} onClick={onConfirm}>
          {t(restore ? 'preferencesDialog.importConfirm' : 'preferencesDialog.mergeConfirm')}
        </button>
      </footer>
    </Dialog>
  )
}
