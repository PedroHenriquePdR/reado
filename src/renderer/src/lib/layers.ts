import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'

/**
 * Stack of open layers — dialogs, popovers, the task panel (plan E31).
 * One keydown listener gives Esc to the top layer only, so Esc on a
 * confirmation closes the confirmation, not the dialog under it (E31d), and
 * single-key shortcuts wait while a modal or popover is open (E31c).
 */

export type LayerKind = 'modal' | 'popover' | 'panel' | 'drawer' | 'drag'

interface Layer {
  id: number
  kind: LayerKind
  onEscape?: () => void
}

export class LayerStack {
  private layers: Layer[] = []
  private nextId = 1
  private version = 0
  private readonly listeners = new Set<() => void>()

  push(kind: LayerKind, onEscape?: () => void): number {
    const id = this.nextId
    this.nextId += 1
    this.layers.push({ id, kind, onEscape })
    this.changed()
    return id
  }

  remove(id: number): void {
    const before = this.layers.length
    this.layers = this.layers.filter((layer) => layer.id !== id)
    if (this.layers.length !== before) this.changed()
  }

  /** False passes Escape on to the document (including dnd-kit's active sensor). */
  escape(): boolean {
    const top = this.layers.at(-1)
    // The compact sidebar passes Escape to its own inputs. Keep the
    // selection or draft underneath in its original stack position.
    if (!top || top.kind === 'drag' || top.kind === 'drawer') return false
    top.onEscape?.()
    return true
  }

  /** Single-key shortcuts and Ctrl+Z/Y are off while a modal or popover is open. */
  blocksShortcuts(inActiveModal = false): boolean {
    // A task inside the top modal still owns its local keys until another
    // layer covers it. Global commands never opt into this exception.
    for (let index = this.layers.length - 1; index >= 0; index -= 1) {
      const { kind } = this.layers[index]
      if (kind !== 'panel' && kind !== 'drawer') return !(inActiveModal && kind === 'modal')
    }
    return false
  }

  /** Id of the highest modal (lower modals become inert). */
  topModal(): number | null {
    for (let index = this.layers.length - 1; index >= 0; index -= 1) {
      if (this.layers[index].kind === 'modal') return this.layers[index].id
    }
    return null
  }

  hasModal(): boolean {
    return this.topModal() !== null
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getVersion = (): number => this.version

  private changed(): void {
    this.version += 1
    for (const listener of this.listeners) listener()
  }
}

export const layers = new LayerStack()

let installed = false

/**
 * Installs the single Esc listener. Called at startup, before any dialog
 * registers its own listener, so it runs first (capture, on window).
 */
export function installLayerKeys(target: Window = window): void {
  if (installed) return
  installed = true
  target.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return
      if (layers.escape()) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    },
    true
  )
  // The rest of the app is inert while a modal is open (E31e).
  layers.subscribe(() => {
    const root = target.document.getElementById('root')
    if (root) root.inert = layers.hasModal()
  })
}

/** Registers a layer while `active`; `onEscape` may change between renders. */
export function useLayer(active: boolean, kind: LayerKind, onEscape?: () => void): number | null {
  const escapeRef = useRef(onEscape)
  const idRef = useRef<number | null>(null)
  // Before the paint (useLayoutEffect): a layer on screen already takes its
  // Escape. With useEffect, an Escape right after it appeared was lost and
  // the dialog stayed open, swallowing the next keys (seen in E41e, E35b).
  useLayoutEffect(() => {
    escapeRef.current = onEscape
  })
  useLayoutEffect(() => {
    if (!active) return
    const id = layers.push(kind, () => escapeRef.current?.())
    idRef.current = id
    return () => {
      layers.remove(id)
      idRef.current = null
    }
  }, [active, kind])
  useSyncExternalStore(layers.subscribe, layers.getVersion)
  return idRef.current
}

/** Whether `id` is under another modal (and so should be inert). */
export function isCovered(id: number | null): boolean {
  if (id === null) return false
  const top = layers.topModal()
  return top !== null && top !== id
}
