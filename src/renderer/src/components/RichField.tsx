import {
  useId, useImperativeHandle, useLayoutEffect, useRef, useState,
  type AriaAttributes, type ClipboardEvent, type KeyboardEvent, type Ref
} from 'react'
import { baseKeymap, splitBlock } from 'prosemirror-commands'
import { closeHistory, history, redo, undo } from 'prosemirror-history'
import { Slice } from 'prosemirror-model'
import { EditorState, TextSelection, type Transaction } from 'prosemirror-state'
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view'
import { applyLink, editFormat, formatKey, markdownSource, richDocument, typedFormat, type FormatAction } from '../lib/richEditing'
import { useAppStore } from '../store/appStore'
import { useT } from '../lib/useT'
import { FormattingTools } from './FormattingTools'
import styles from './RichField.module.css'

export interface TextRange {
  start: number
  end: number
  atStart: boolean
  atEnd: boolean
}

interface RichFieldProps extends AriaAttributes {
  ref?: Ref<HTMLDivElement>
  className?: string
  maxLength?: number
  value: string
  placeholder?: string
  autoFocus?: boolean
  /** Descriptions and comments allow block formatting. */
  blocks?: boolean
  /** Quick-add titles handle Enter and pasted lines outside the editor. */
  singleLine?: boolean
  /** A paste into the title may append its overflow to this field. */
  recordReplacements?: 'fromEmpty' | 'fromInitial'
  highlights?: [number, number][]
  onChange: (value: string) => void
  onCaret?: (offset: number) => void
  onFocus?: () => void
  onBlur?: (target: EventTarget | null) => void
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>, selection: TextRange) => void
  onPaste?: (event: ClipboardEvent<HTMLDivElement>, selection: TextRange) => void
}

const editors = new WeakMap<HTMLDivElement, EditorView>()

/** Quick add and its pickers speak offsets in the stored text. */
export function placeCaret(field: HTMLDivElement | null, offset: number): void {
  const view = field && editors.get(field)
  if (!view) return
  const { doc, tr } = view.state
  view.dispatch(tr.setSelection(TextSelection.create(doc, markdownSource(doc).toEditor(offset))).scrollIntoView())
}

function range(state: EditorState, source = markdownSource(state.doc)): TextRange {
  const { from, to, empty } = state.selection
  const atStart = empty && from === 1
  const atEnd = empty && to === state.doc.content.size - 1
  const start = atStart || from <= 1 ? 0 : atEnd ? source.text.length : source.toMarkdown(from)
  const end = empty ? start : to >= state.doc.content.size - 1 ? source.text.length : source.toMarkdown(to, -1)
  return { start, end, atStart, atEnd }
}

function initial(value: string, blocks: boolean): EditorState {
  const doc = richDocument(value, blocks)
  return EditorState.create({ doc, plugins: [history()], selection: TextSelection.atEnd(doc) })
}

// A second key may arrive before Chromium's queued selectionchange
// (e.g. Home then ArrowUp). Capture handlers run before the view's listener.
function syncSelection(view: EditorView): void {
  const selected = window.getSelection()
  if (!selected?.anchorNode || !selected.focusNode || !view.dom.contains(selected.anchorNode) ||
      !view.dom.contains(selected.focusNode)) return
  const { doc, selection, tr } = view.state
  const anchor = view.posAtDOM(selected.anchorNode, selected.anchorOffset)
  const head = view.posAtDOM(selected.focusNode, selected.focusOffset)
  if (anchor === selection.anchor && head === selection.head) return
  if (anchor < 0 || head < 0 || anchor > doc.content.size || head > doc.content.size) return
  const range = TextSelection.between(doc.resolve(anchor), doc.resolve(head))
  if (!range.eq(selection)) view.dispatch(tr.setSelection(range))
}

function selectionBox(view: EditorView) {
  const selection = window.getSelection()
  if (selection?.rangeCount && selection.anchorNode && view.dom.contains(selection.anchorNode)) {
    const rect = selection.getRangeAt(0).getBoundingClientRect()
    if (rect.height) return rect
  }
  return view.coordsAtPos(view.state.selection.from)
}

function plainPaste(state: EditorState, value: string, blocks: boolean): Transaction {
  const { tr, doc, selection } = state
  const { $from, from, to } = selection
  let pasted = richDocument(value, blocks)
  const first = pasted.firstChild!
  const full = from === 1 && to === doc.content.size - 1
  if (blocks && !full && first.attrs.prefix) {
    // An open slice inherits the destination block. Keep a pasted "- ",
    // "> " etc. literally unless it really begins a new line.
    if ($from.parentOffset || $from.parent.attrs.kind !== 'text') {
      const raw = value.split(/[\r\n]/, 1)[0]
      pasted = pasted.copy(pasted.content.replaceChild(0, richDocument(raw, false).firstChild!))
    } else {
      tr.setNodeMarkup($from.before(), undefined, { ...first.attrs, separator: $from.parent.attrs.separator })
    }
  }
  if (full && blocks) {
    tr.replaceWith(0, doc.content.size, pasted.content)
    tr.setSelection(TextSelection.atEnd(tr.doc))
  } else if (pasted.childCount === 1 && pasted.textContent === value) {
    tr.insertText(value)
  } else {
    tr.replaceSelection(new Slice(pasted.content, 1, 1))
  }
  return tr.scrollIntoView()
}

function insertPlain(view: EditorView, value: string, blocks: boolean): void {
  if (value) view.dispatch(plainPaste(view.state, value, blocks))
}

function replaceText(state: EditorState, value: string, blocks: boolean, caret?: number): Transaction {
  const tr = state.tr.replaceWith(0, state.doc.content.size, richDocument(value, blocks).content)
  const end = TextSelection.atEnd(tr.doc)
  return tr.setSelection(caret === undefined || caret >= end.head ? end : TextSelection.create(tr.doc, caret))
}

function insertStep(view: EditorView, tr: Transaction): void {
  if (view.state.doc.eq(tr.doc)) {
    // Replacing an identical document would map earlier undo steps away.
    const { anchor, head } = tr.selection
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, anchor, head)))
    return
  }
  view.dispatch(closeHistory(tr))
  view.dispatch(closeHistory(view.state.tr))
}

/** Record an overflow in the other field without recording later
 * external changes or a cancellation in that field's undo history. */
export function appendOverflow(field: HTMLDivElement, text: string): void {
  const view = editors.get(field)
  if (view) insertStep(view, replaceText(view.state, text, true))
}

/** Prepare the replacement before a confirmation moves focus out of the
 * title. Include Markdown markers in the limit and retain the local undo
 * stack, including edits made immediately on either side of the paste. */
export function prepareTitlePaste(field: HTMLDivElement, value: string) {
  const view = editors.get(field)
  if (!view) return null
  const before = view.state
  const paste = plainPaste(before, value, false)
  const current = (): boolean => !view.isDestroyed && view.state.doc === before.doc
  const restore = (target: EditorState): void => {
    requestAnimationFrame(() => {
      if (view.isDestroyed || target.doc !== view.state.doc || field.closest('[inert]')) return
      if (document.activeElement !== field && document.activeElement !== document.body) return
      view.focus()
      view.dispatch(view.state.tr.setSelection(target.selection).setStoredMarks(target.storedMarks).scrollIntoView())
    })
  }
  return {
    text: markdownSource(paste.doc).text,
    current,
    cancel: () => restore(before),
    insert: (restoreFocus: boolean, title?: string) => {
      if (!current()) return
      insertStep(view, title === undefined ? paste : replaceText(before, title, false, paste.selection.head))
      if (restoreFocus) restore(view.state)
    }
  }
}

interface Tools {
  state: EditorState
  points: ReturnType<typeof selectionBox>
  link: boolean
}

/** A controlled Markdown field. Only our schema owns the editable DOM,
 * never the HTML flavor of the system clipboard or a drag source. */
export function RichField(props: RichFieldProps): React.JSX.Element {
  const {
    ref, className, value, placeholder, autoFocus, maxLength, blocks = false, singleLine, recordReplacements,
    highlights, onChange, onCaret, onFocus, onBlur, onKeyDown, onPaste, ...aria
  } = props
  const owner = useId()
  const t = useT()
  const translator = useRef(t)
  const notify = useAppStore(state => state.notify)
  const root = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const current = useRef(props)
  const [tools, setTools] = useState<Tools | null>(null)
  const updating = useRef(false)
  const linking = useRef(false)
  const stored = useRef(recordReplacements === 'fromEmpty' ? '' : value)
  const frame = useRef(0)
  const active = useRef(false)
  useImperativeHandle(ref, () => root.current!, [])
  useLayoutEffect(() => {
    current.current = props
    translator.current = t
  })

  const owns = (target: EventTarget | null): boolean =>
    target instanceof Element && (target === root.current || Boolean(target.closest(`[data-format-owner="${owner}"]`)))

  const sync = (): void => {
    cancelAnimationFrame(frame.current)
    if (linking.current) return
    const view = editor.current
    if (!view || view.state.selection.empty || !active.current) {
      setTools(null)
      return
    }
    frame.current = requestAnimationFrame(() => {
      if (view.isDestroyed || linking.current || !active.current || view.state.selection.empty) return
      const points = selectionBox(view)
      const box = view.dom.getBoundingClientRect()
      const hidden = points.bottom < Math.max(box.top, 0) || points.top > Math.min(box.bottom, window.innerHeight)
      setTools(hidden ? null : { points, state: view.state, link: false })
    })
  }

  useLayoutEffect(() => {
    const host = root.current!
    const view = new EditorView({ mount: host }, {
      state: initial(stored.current, blocks),
      handleTextInput(target, from, to, text) {
        if (target.composing) return false
        const tr = typedFormat(target.state, from, to, text, blocks)
        if (!tr) return false
        target.dispatch(tr.scrollIntoView())
        return true
      },
      clipboardTextSerializer(_slice, target) {
        const { doc, selection } = target.state
        const part = doc.cut(selection.from, selection.to)
        const source = markdownSource(part).text
        // Don't export a heading or a list marker when copying only its tail.
        return selection.$from.parentOffset ? source.slice(part.firstChild?.attrs.prefix.length ?? 0) : source
      },
      // A file paste/drop can still bubble to the comment's attachment handler.
      handleDOMEvents: {
        paste: (_view, event) => {
          event.preventDefault()
          return true
        },
        drop: (target, event) => {
          // Internal moves already have a validated Slice and must also
          // remove the source selection in the very same transaction.
          if (target.dragging) return false
          event.preventDefault()
          const items = event.dataTransfer
          if (items && !items.files.length) {
            const text = items.getData('text/plain')
            const at = target.posAtCoords({ left: event.clientX, top: event.clientY })
            if (text && at) {
              target.focus()
              target.dispatch(target.state.tr.setSelection(TextSelection.near(target.state.doc.resolve(at.pos))))
              insertPlain(target, singleLine ? text.replace(/[\r\n]+/g, ' ') : text, blocks)
            }
          }
          return true
        }
      },
      // Keep Markdown syntax and highlighted quick-add tokens independent.
      decorations(state) {
        const ranges = current.current.highlights
        if (!ranges?.length) return null
        const source = markdownSource(state.doc)
        if (source.text !== current.current.value) return null
        return DecorationSet.create(state.doc, ranges.flatMap(([start, end]) => {
          const left = source.toEditor(start)
          const right = source.toEditor(end)
          return left < right ? [Decoration.inline(left, right, { nodeName: 'mark' })] : []
        }))
      },
      dispatchTransaction(transaction) {
        // Moving out of a selection to the end of a line leaves its
        // formatting behind. A newly typed command is outside that mark.
        const { empty, $from } = transaction.selection
        if (!transaction.docChanged && transaction.selectionSet && !transaction.storedMarksSet &&
            empty && !$from.nodeAfter && $from.nodeBefore?.marks.length) transaction.setStoredMarks([])
        const next = view.state.apply(transaction)
        const source = transaction.docChanged ? markdownSource(next.doc) : undefined
        if (source && maxLength && source.text.length > maxLength && source.text.length > stored.current.length) {
          view.updateState(view.state)
          notify(translator.current('format.limit', { count: maxLength }))
          return
        }
        view.updateState(next)
        if (updating.current) return
        if (source) {
          stored.current = source.text
          current.current.onChange(stored.current)
        }
        if (transaction.docChanged || transaction.selectionSet) {
          current.current.onCaret?.(range(next, source).start)
          sync()
        }
      }
    })
    editor.current = view
    editors.set(host, view)
    if (autoFocus) view.focus()
    // Wrapping a long title can move the caret outside its own scrollport.
    // Do not scroll the whole dialog, or change a selection being inspected.
    const resize = singleLine ? new ResizeObserver(() => {
      if (!view.hasFocus() || !view.state.selection.empty || host.scrollHeight <= host.clientHeight) return
      const rect = host.getBoundingClientRect()
      const caret = view.coordsAtPos(view.state.selection.head)
      if (caret.top < rect.top) host.scrollTop -= Math.ceil(rect.top - caret.top)
      else if (caret.bottom > rect.bottom) host.scrollTop += Math.ceil(caret.bottom - rect.bottom)
    }) : null
    resize?.observe(host)
    return () => {
      resize?.disconnect()
      cancelAnimationFrame(frame.current)
      editors.delete(host)
      editor.current = null
      view.destroy()
    }
  }, [blocks, singleLine, maxLength, notify])

  useLayoutEffect(() => {
    const view = editor.current
    if (!view) return
    if (value !== stored.current) {
      stored.current = value
      updating.current = true
      if (recordReplacements) insertStep(view, replaceText(view.state, value, blocks))
      else view.updateState(initial(value, blocks))
      updating.current = false
      linking.current = false
      setTools(null)
    } else if (highlights) view.updateState(view.state)
  }, [value, blocks, highlights, recordReplacements])

  const selecting = Boolean(tools && !tools.link)
  useLayoutEffect(() => {
    if (!selecting) return
    window.addEventListener('resize', sync)
    document.addEventListener('scroll', sync, true)
    return () => {
      window.removeEventListener('resize', sync)
      document.removeEventListener('scroll', sync, true)
    }
  }, [selecting])

  const leave = (target: EventTarget | null): void => {
    if (owns(target) || linking.current || !active.current) return
    active.current = false
    setTools(null)
    current.current.onBlur?.(target)
  }
  const restore = (): void => {
    const view = editor.current
    if (!view) return
    // Drop the link dialog's Escape layer immediately. The geometry
    // of the selection toolbar can wait until the next animation frame.
    if (linking.current) setTools(null)
    linking.current = false
    view.focus()
    sync()
  }
  const choose = (action: FormatAction): void => {
    const view = editor.current
    if (!view) return
    if (action === 'link') {
      linking.current = true
      setTools({ points: tools?.points ?? selectionBox(view), state: view.state, link: true })
      return
    }
    const transaction = editFormat(view.state, action, blocks)
    if (transaction) view.dispatch(transaction)
    restore()
  }
  const apply = (label: string, address: string): void => {
    const view = editor.current
    if (!view) return
    const transaction = applyLink(view.state, label, address)
    if (!transaction) return
    view.dispatch(transaction)
    restore()
  }

  const keyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const view = editor.current
    if (!view || event.defaultPrevented || event.nativeEvent.isComposing || view.composing) return
    syncSelection(view)
    const command = event.ctrlKey || event.metaKey
    const code = event.code
    const format = formatKey(event.nativeEvent, blocks)
    if (format) {
      event.preventDefault()
      choose(format)
      return
    }
    if (command && !event.altKey && (code === 'KeyZ' || code === 'KeyY')) {
      event.preventDefault()
      const move = event.shiftKey || code === 'KeyY' ? redo : undo
      move(view.state, view.dispatch)
      return
    }
    if (command && !event.altKey && !event.shiftKey && code === 'KeyA') {
      event.preventDefault()
      const { doc, tr } = view.state
      view.dispatch(tr.setSelection(TextSelection.create(doc, 1, doc.content.size - 1)))
      return
    }
    if (event.key === 'F10' && tools && event.altKey && !command && !event.shiftKey) {
      event.preventDefault()
      document.querySelector<HTMLButtonElement>(`[data-format-owner="${owner}"] button:enabled`)?.focus()
      return
    }
    onKeyDown?.(event, range(view.state))
    if (event.defaultPrevented) return
    if (event.key === 'Enter') {
      event.preventDefault()
      if (!singleLine) splitBlock(view.state, view.dispatch)
    } else if (!command && !event.altKey && (event.key === 'Backspace' || event.key === 'Delete')) {
      if (baseKeymap[event.key]?.(view.state, view.dispatch, view)) event.preventDefault()
    }
  }

  return (
    <>
      <div
        ref={root}
        className={styles.field + (className ? ' ' + className : '')}
        contentEditable suppressContentEditableWarning tabIndex={0} role="textbox"
        aria-multiline={!singleLine} aria-placeholder={placeholder} {...aria}
        data-empty={!value || undefined} data-blocks={blocks || undefined}
        aria-keyshortcuts="Alt+F10"
        onFocus={() => {
          active.current = true
          onFocus?.()
          sync()
        }}
        onBlur={event => leave(event.relatedTarget)}
        onKeyDownCapture={keyDown}
        onPasteCapture={event => {
          const view = editor.current
          if (!view) return
          syncSelection(view)
          onPaste?.(event, range(view.state))
          if (event.defaultPrevented) return
          event.preventDefault()
          if (event.clipboardData.files.length) return
          const plain = event.clipboardData.getData('text/plain')
          insertPlain(view, singleLine ? plain.replace(/[\r\n]+/g, ' ') : plain, blocks)
        }}
      />
      {tools ? (
        <FormattingTools {...tools} owner={owner} blocks={blocks} choose={choose} apply={apply} restore={restore} leave={leave} />
      ) : null}
    </>
  )
}
