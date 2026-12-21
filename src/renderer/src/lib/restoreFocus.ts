/**
 * Restore keyboard focus after a dialog closes and the layers settle.
 * A new menu or editor that already has focus takes priority.
 */
export function restoreFocus(previous: HTMLElement | null): void {
  if (!previous?.isConnected || document.activeElement !== document.body) return
  // A resize can leave the trigger mounted inside the hidden sidebar.
  // Return to its opener without changing the person's sidebar preference.
  const target = previous.closest('[data-region="sidebar"][hidden]')
    ? document.querySelector<HTMLButtonElement>('[data-sidebar-opener]')
    : previous
  if (target && !target.closest('[inert]')) target.focus()
}
