const KEY_NAMES: Record<string, string> = {
  control: 'Ctrl',
  ctrl: 'Ctrl',
  commandorcontrol: 'Ctrl',
  cmdorctrl: 'Ctrl',
  command: '⌘',
  cmd: '⌘',
  alt: 'Alt',
  option: 'Alt',
  altgr: 'AltGr',
  shift: 'Shift',
  super: 'Super',
  meta: 'Meta'
}

/**
 * The keys of an Electron accelerator, as shown to people:
 * "Control+Shift+Space" → ["Ctrl", "Shift", "Espaço"].
 */
export function acceleratorKeys(accelerator: string, spaceLabel: string): string[] {
  return accelerator
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((key) => {
      if (key.toLowerCase() === 'space') return spaceLabel
      return KEY_NAMES[key.toLowerCase()] ?? (key.length === 1 ? key.toUpperCase() : key)
    })
}
