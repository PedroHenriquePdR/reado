import { flushSync } from 'react-dom'
import { layers } from './layers'
import type { RefObject } from 'react'

let dismissing: (() => void) | undefined

/** Native commands can arrive without a pointer or keyboard event. */
export function settleOverlay(): void {
  dismissing?.()
}

/** Only a plain dismissal uses the exit effect. Commands, navigation and
 * commits run synchronously. Chromium retains the pixels of this layer
 * for 200 ms, without a second live editor, duplicate IDs or focus trap. */
export function dismissOverlay(field: RefObject<HTMLElement | null>, close: () => void): void {
  const layer = field.current?.closest<HTMLElement>('[data-motion="zoom"]')
  if (!layer || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    close()
    return
  }
  if (layer.dataset.leaving) return
  settleOverlay()
  finishEntry(layer)
  const active = document.activeElement
  if (active instanceof HTMLElement && layer.contains(active)) active.blur()
  layer.dataset.leaving = 'true'
  layer.inert = true
  // Release the stack before hit testing. A pointerdown during capture
  // must target the exposed row, even before the snapshot callback.
  const id = Number(layer.dataset.modalId)
  if (id === layers.topModal()) layers.remove(id)

  const controller = new AbortController()
  let transition: ViewTransition | undefined
  let closed = false
  const commit = (): void => {
    if (closed) return
    closed = true
    if (layer.isConnected && field.current && layer.contains(field.current)) flushSync(close)
  }
  // If the next key arrives before the capture frame, let the new action
  // run against the current screen. Never defer input for the animation.
  const clear = (): void => {
    controller.abort()
    if (dismissing === interrupt) dismissing = undefined
  }
  const interrupt = (): void => {
    transition?.skipTransition()
    commit()
    clear()
  }
  dismissing = interrupt
  const options = { capture: true, signal: controller.signal }
  window.addEventListener('keydown', interrupt, options)
  window.addEventListener('pointerdown', interrupt, options)
  window.addEventListener('resize', interrupt, options)
  try {
    transition = document.startViewTransition(commit)
    void transition.ready.catch(() => { /* skipped on immediate interaction */ })
    void transition.finished.then(clear, clear)
  } catch {
    interrupt()
  }
}

/** A menu opened in the first frame measures its final anchor bounds. */
export function finishEntry(layer: HTMLElement): void {
  for (const animation of layer.getAnimations()) {
    if (animation.playState === 'running') animation.finish()
  }
}
