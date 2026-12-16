import { useState, type RefObject } from 'react'
import { useT } from '../lib/useT'
import { ConfirmDialog } from './ConfirmDialog'

type Field = RefObject<HTMLElement | null>
interface Request {
  proceed: () => void
  fields: Field[]
}

/** A new message and the edit of a posted message can coexist. Ask
 * only for drafts the requested action would actually discard. */
export function useCommentDiscard() {
  const t = useT()
  const [request, setRequest] = useState<Request | null>(null)
  const protect = (proceed: () => void, ...affected: (Field | null)[]): void => {
    const fields = affected.filter(field => field !== null)
    if (fields.length) setRequest({ proceed, fields })
    else proceed()
  }
  const confirmation = request ? (
    <ConfirmDialog
      open
      title={t('comments.discard', { count: request.fields.length })}
      description={t('comments.discardHint')}
      confirmLabel={t('quickAddText.discard')}
      danger
      onCancel={() => {
        setRequest(null)
        requestAnimationFrame(() => {
          request.fields.find(field => field.current)?.current?.focus()
        })
      }}
      onConfirm={() => {
        setRequest(null)
        request.proceed()
      }}
    />
  ) : null
  return { protect, confirmation }
}
