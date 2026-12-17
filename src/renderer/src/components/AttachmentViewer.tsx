import { useLayoutEffect, useRef, useState } from 'react'
import { Download, ExternalLink, File, FileImage, FileText, MoreHorizontal, X } from 'lucide-react'
import type { AttachmentPreview } from '@shared/api'
import type { Attachment } from '@shared/types'
import { useT } from '../lib/useT'
import { useAppStore } from '../store/appStore'
import { Dialog } from './Dialog'
import { Menu } from './Menu'
import styles from './AttachmentViewer.module.css'

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AttachmentIcon({ mimeType, size = 13 }: { mimeType: string; size?: number }): React.JSX.Element {
  if (mimeType.startsWith('image/')) return <FileImage size={size} />
  if (mimeType === 'application/pdf' || mimeType.startsWith('text/')) return <FileText size={size} />
  return <File size={size} />
}

interface Loaded {
  preview: AttachmentPreview
  /** A blob: URL for images (the CSP allows blob: in img-src). */
  url: string | null
  text: string | null
}

/** Reads an attachment for the viewer; the blob URL goes when it unmounts. */
function useAttachmentPreview(id: string | null, attempt = 0): Loaded | null | 'error' {
  const [loaded, setLoaded] = useState<Loaded | null | 'error'>(null)
  useLayoutEffect(() => {
    setLoaded(null)
    if (!id) return
    let cancelled = false
    let url: string | null = null
    void window.rea.attachments.preview(id).then((result) => {
      if (cancelled) return
      if (!result.ok) {
        setLoaded('error')
        return
      }
      const preview = result.data
      if (preview.kind === 'image' && preview.bytes) {
        url = URL.createObjectURL(new Blob([new Uint8Array(preview.bytes)], { type: preview.mimeType }))
      }
      const text = preview.kind === 'text' && preview.bytes ? new TextDecoder().decode(preview.bytes) : null
      setLoaded({ preview, url, text })
    }).catch(() => {
      if (!cancelled) setLoaded('error')
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [id, attempt])
  return loaded
}

/** An image attachment's picture in the comment, as the original's (plan E60). */
export function AttachmentThumbnail({
  attachment,
  onOpen,
  fallback
}: {
  attachment: Attachment
  onOpen: () => void
  /** Shown when the picture cannot be read (a file chip). */
  fallback: React.ReactNode
}): React.JSX.Element | null {
  const t = useT()
  const loaded = useAttachmentPreview(attachment.id)
  if (loaded === null) return null
  if (loaded === 'error' || !loaded.url) return <>{fallback}</>
  return (
    <button type="button" className={styles.thumbnail} onClick={onOpen} aria-label={t('attachments.open', { name: attachment.fileName })}>
      <img src={loaded.url} alt="" />
    </button>
  )
}

/**
 * The attachment opened inside the app, as the original (plan E60): the
 * name on top with "···" (download, open in the system) and ×; an image or
 * a text shown whole; any other file with a button to open it.
 */
export function AttachmentViewer({ attachment, onClose }: { attachment: Attachment | null; onClose: () => void }): React.JSX.Element | null {
  const t = useT()
  const notify = useAppStore((state) => state.notify)
  const [attempt, retry] = useState(0)
  const loaded = useAttachmentPreview(attachment?.id ?? null, attempt)
  const [menuOpen, setMenuOpen] = useState(false)
  useLayoutEffect(() => setMenuOpen(false), [attachment?.id])
  const menuRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  if (!attachment) return null
  const isImage = attachment.mimeType.startsWith('image/')

  const openInSystem = async (): Promise<void> => {
    const result = await window.rea.attachments.open(attachment.id)
    if (!result.ok) notify(result.error)
  }
  const download = async (): Promise<void> => {
    const result = await window.rea.attachments.saveAs(attachment.id)
    if (!result.ok) notify(result.error)
    else if (result.data.saved) notify(t('attachments.saved'), 'success')
  }

  return (
    <Dialog open onClose={onClose} label={attachment.fileName} className={styles.viewer} overlayClassName={styles.backdrop} initialFocusRef={closeRef}>
      <header className={styles.header}>
        <span className={styles.icon}>
          <AttachmentIcon mimeType={attachment.mimeType} size={20} />
        </span>
        <h2 className={styles.name}>{attachment.fileName}</h2>
        <button
          ref={menuRef}
          type="button"
          className={styles.headerButton}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={t('attachments.more')}
          title={t('attachments.more')}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <MoreHorizontal size={18} aria-hidden />
        </button>
        <Menu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          anchorRef={menuRef}
          label={t('attachments.more')}
          items={[
            {
              id: 'download',
              label: isImage ? t('attachments.downloadImage') : t('attachments.download'),
              icon: <Download size={14} />,
              onSelect: () => void download()
            },
            {
              id: 'system',
              label: t('attachments.openInSystem'),
              icon: <ExternalLink size={14} />,
              onSelect: () => void openInSystem()
            }
          ]}
        />
        <button ref={closeRef} type="button" className={styles.headerButton} aria-label={t('attachments.close')} onClick={onClose}>
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className={styles.body}>
        {loaded === null ? <p role="status">{t('completedView.waiting')}</p> : loaded === 'error' ? (
          <div className={styles.other}>
            <p role="status">{t('attachments.previewError')}</p>
            <button type="button" className={styles.openButton}
              onClick={() => { closeRef.current?.focus(); retry(current => current + 1) }}>
              {t('app.retry')}
            </button>
          </div>
        ) : loaded.preview.kind === 'none' ? (
          <div className={styles.other}>
            <AttachmentIcon mimeType={attachment.mimeType} size={40} />
            <p className={styles.otherName}>{attachment.fileName}</p>
            <p className={styles.otherSize}>{formatFileSize(attachment.size)}</p>
            <button type="button" className={styles.openButton} onClick={() => void openInSystem()}>
              <ExternalLink size={15} aria-hidden />
              {t('attachments.openInSystem')}
            </button>
          </div>
        ) : loaded.url ? (
          <img className={styles.image} src={loaded.url} alt={attachment.fileName} />
        ) : (
          <pre className={styles.text}>{loaded.text}</pre>
        )}
      </div>
    </Dialog>
  )
}
