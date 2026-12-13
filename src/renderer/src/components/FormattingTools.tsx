import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  Bold, Code, Heading1, Heading2, Italic, Link2, List, ListOrdered,
  Quote, Strikethrough, Unlink, type LucideIcon
} from 'lucide-react'
import type { EditorState } from 'prosemirror-state'
import { useLayer } from '../lib/layers'
import { formatActive, linkAtSelection, validLink, type FormatAction } from '../lib/richEditing'
import { useT } from '../lib/useT'
import styles from './RichField.module.css'

const commands: Record<FormatAction, [LucideIcon, string]> = {
  bold: [Bold, 'Ctrl+B'],
  italic: [Italic, 'Ctrl+I'],
  strike: [Strikethrough, 'Ctrl+Shift+X'],
  h1: [Heading1, 'Ctrl+Alt+1'],
  h2: [Heading2, 'Ctrl+Alt+2'],
  quote: [Quote, 'Ctrl+Shift+B'],
  code: [Code, 'Ctrl+E'],
  bullet: [List, 'Ctrl+Shift+8'],
  ordered: [ListOrdered, 'Ctrl+Shift+7'],
  link: [Link2, 'Ctrl+K']
}
const inline: FormatAction[] = ['bold', 'italic', 'strike', 'code', 'link']
const all = Object.keys(commands) as FormatAction[]

interface ToolsProps {
  owner: string
  state: EditorState
  points: { left: number; right: number; top: number; bottom: number }
  blocks: boolean
  link: boolean
  choose: (action: FormatAction) => void
  apply: (text: string, address: string) => void
  restore: () => void
  leave: (target: EventTarget | null) => void
}

function position(box: ToolsProps['points'], width: number, height: number, above: boolean) {
  const margin = 8
  const left = Math.min(window.innerWidth - width - margin, (box.left + box.right - width) / 2)
  const before = box.top - height - 3
  const after = box.bottom + 3
  const maxTop = window.innerHeight - height - margin
  const top = (above && before >= margin) || after > maxTop ? before : after
  return { left: Math.max(margin, left), top: Math.max(margin, Math.min(top, maxTop)) }
}

function LinkDialog({ owner, state, points, apply, restore }: ToolsProps): React.JSX.Element {
  const t = useT()
  const target = linkAtSelection(state)
  const [text, setText] = useState(target.text)
  const [url, setUrl] = useState(target.href)
  const valid = validLink(text, url)
  const address = useRef<HTMLInputElement>(null)
  useLayer(true, 'popover', restore)
  useLayoutEffect(() => {
    address.current?.focus()
    address.current?.select()
  }, [])
  const accept = (): void => {
    if (valid) apply(text, url)
  }
  return (
    <div
      className={styles.backdrop}
      data-format-owner={owner}
      onMouseDown={event => {
        event.stopPropagation()
        if (event.target === event.currentTarget) {
          event.preventDefault()
          restore()
        }
      }}
    >
      <div
        className={styles.linkBox} style={position(points, 300, 227, false)}
        role="dialog" aria-modal="true" aria-label={t('format.link')}
        onKeyDown={event => {
          event.stopPropagation()
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
            event.preventDefault()
            accept()
          } else if (event.key === 'Tab') {
            const fields = [...event.currentTarget.querySelectorAll<HTMLElement>('input, button:enabled')]
            const index = fields.indexOf(document.activeElement as HTMLElement)
            event.preventDefault()
            fields[(index + (event.shiftKey ? -1 : 1) + fields.length) % fields.length]?.focus()
          }
        }}
      >
        <label>
          {t('format.text')}
          <input value={text} onChange={event => setText(event.target.value)} />
        </label>
        <label>
          {t('format.address')}
          <input
            ref={address} value={url} type="text" inputMode="url" spellCheck={false}
            aria-invalid={url.length > 0 && !valid}
            onChange={event => setUrl(event.target.value)}
          />
        </label>
        <div className={styles.linkActions}>
          {target.href ? (
            <button
              type="button" className={styles.unlink} aria-label={t('format.unlink')} title={t('format.unlink')}
              onClick={() => apply(target.text, '')}
            >
              <Unlink size={16} aria-hidden />
            </button>
          ) : null}
          <button type="button" className={styles.accept} disabled={!valid} onClick={accept}>
            {t('format.apply')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Floating commands retain the editor's selection even when using Tab and arrows. */
export function FormattingTools(props: ToolsProps): React.JSX.Element {
  const { owner, state, points, blocks, link, choose, restore, leave } = props
  const t = useT()
  const [usingKeys, setUsingKeys] = useState(false)
  useLayer(usingKeys && !link, 'popover', restore)
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End', 'Tab'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Tab') return restore()
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  return createPortal(link ? <LinkDialog {...props} /> : (
    <div
      role="toolbar" data-format-owner={owner} aria-label={t('format.bar')}
      className={styles.bar}
      style={position(points, blocks ? 336 : 196, 36, true)}
      onMouseDown={event => {
        event.preventDefault()
        event.stopPropagation()
      }}
      onFocus={() => setUsingKeys(true)}
      onBlur={event => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        setUsingKeys(false)
        leave(event.relatedTarget)
      }}
      onKeyDown={move}
    >
      {(blocks ? all : inline).map(action => {
        const label = t(`format.${action}`)
        const [Icon, shortcut] = commands[action]
        const addLink = action === 'link'
        return (
          <button
            key={action} type="button" tabIndex={-1} aria-label={label}
            className={addLink ? styles.link : undefined}
            title={label + ' (' + shortcut + ')'}
            aria-pressed={formatActive(state, action)}
            aria-keyshortcuts={shortcut.replace('Ctrl', 'Control')}
            aria-haspopup={addLink ? 'dialog' : undefined}
            onClick={() => {
              setUsingKeys(false)
              choose(action)
            }}
          >
            <Icon size={16} aria-hidden strokeWidth={action === 'bold' ? 2.5 : 1.75} />
            {addLink ? <span>{t('format.address')}</span> : null}
          </button>
        )
      })}
    </div>
  ), document.body)
}
