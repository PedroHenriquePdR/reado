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

/** The keys of a KeyboardEvent the recorder reads (plan E27a). */
export interface RecordedKey {
  key: string
  code: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}

const NAMED_CODES: Record<string, string> = {
  Space: 'Space',
  Enter: 'Enter',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Minus: '-',
  Equal: '=',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Backquote: '`'
}

/**
 * The Electron accelerator of a key press in the recorder (plan E27a), by the
 * physical key (code), so the keyboard layout does not change it. A shortcut
 * needs Ctrl, Alt or Super, except the function keys; null while only
 * modifiers are held or for a key Electron cannot register.
 */
export function acceleratorFromKey(event: RecordedKey): string | null {
  let key: string | null = null
  const code = event.code
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
  else if (/^Digit\d$/.test(code)) key = code.slice(5)
  else if (/^F([1-9]|1\d|2[0-4])$/.test(code)) key = code
  else if (/^Numpad\d$/.test(code)) key = `num${code.slice(6)}`
  else key = NAMED_CODES[code] ?? null
  if (!key) return null
  const modifiers = [
    event.ctrlKey ? 'Control' : null,
    event.altKey ? 'Alt' : null,
    event.shiftKey ? 'Shift' : null,
    event.metaKey ? 'Super' : null
  ].filter((part): part is string => part !== null)
  const strong = event.ctrlKey || event.altKey || event.metaKey
  if (!strong && !/^F\d+$/.test(key)) return null
  return [...modifiers, key].join('+')
}
