import { useState } from 'react'
import type { PickedFile } from '@shared/api'
import { LIMITS } from '@shared/limits'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { ConfirmDialog } from './ConfirmDialog'
import { Dialog } from './Dialog'
import styles from './TaskDetailPanel.module.css'

// An unfinished creation can still exceed the save and clipboard
// limits. Make every part copyable without truncating the draft.
function copyParts(text: string): string[] {
  if (text.length <= LIMITS.copyText) return [text]
  const parts: string[] = []
  const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)
  let start = 0
  while (text.length - start > LIMITS.copyText) {
    const limit = start + LIMITS.copyText
    const boundary = segments.containing(limit)?.index ?? limit
    // A single pathological grapheme could itself exceed the limit.
    const end = boundary > start ? boundary : limit - Number(/[\uD800-\uDBFF]/.test(text[limit - 1]))
    parts.push(text.slice(start, end))
    start = end
  }
  parts.push(text.slice(start))
  return parts
}

export function RecoverText({ drafts, files, busy, discard, comment }: {
  drafts: { label: string; value: string | null }[]
  files: PickedFile[]
  busy: boolean
  comment?: boolean
  discard: () => void
}): React.JSX.Element {
  const t = useT()
  const [confirm, setConfirm] = useState(false)
  const notify = useAppStore(state => state.notify)
  const copy = async (value: string): Promise<void> => {
    const result = await window.rea.desktop.copyText(value)
    if (result.ok) notify(t('comments.textCopied'), 'success')
    else notify(result.error)
  }
  const ask = (): void => {
    if (!busy) setConfirm(true)
  }
  return (
    <>
      <Dialog open onClose={ask} label={t('taskEdit.recover')}>
        <div className={styles.recovery}>
          <h2>{t('taskEdit.recover')}</h2>
          <p>{comment ? t('comments.recoverHint') : t('taskEdit.recoverHint')}</p>
          {drafts.map(({ label, value }) => value === null ? null : copyParts(value).map((part, index, parts) => (
            <div key={label + index} role="group" aria-label={label}>
              {parts.length > 1 ? <p>{t('taskEdit.part', { part: index + 1, total: parts.length })}</p> : null}
              <textarea readOnly rows={6} value={part} aria-label={label} />
              <div className={styles.commentFooter}>
                <span className={styles.commentSpacer} />
                <button type="button" className={styles.commentSubmit} onClick={() => void copy(part)}>
                  {t('comments.copyText')}
                </button>
              </div>
            </div>
          )))}
          {files.length ? (
            <ul>{files.map(file => <li key={file.token}>{file.name}</li>)}</ul>
          ) : null}
          <button type="button" disabled={busy} className={styles.commentCancel} onClick={ask}>
            {t('quickAddText.discard')}
          </button>
        </div>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        title={t('taskEdit.discard')}
        description={t('quickAddText.discardDescription')}
        confirmLabel={t('quickAddText.discard')}
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={discard}
      />
    </>
  )
}
