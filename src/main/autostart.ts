/**
 * Start with the system on Linux (plan E51f). Electron's login item works
 * only on macOS and Windows, so ReaDo writes a .desktop file to
 * ~/.config/autostart, as the freedesktop autostart specification says.
 * Pure text here; the main process writes or removes the file.
 */

/** One Exec argument, quoted and escaped as the Desktop Entry specification asks. */
export function quoteDesktopExec(argument: string): string {
  // Inside quotes, " ` $ and \ take a backslash; the file's string value
  // then escapes every backslash again.
  const quoted = argument.replace(/(["`$\\])/g, '\\$1')
  return `"${quoted.replace(/\\/g, '\\\\')}"`
}

export function autostartDesktopEntry({ exec, hidden }: { exec: string; hidden: boolean }): string {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=ReaDo',
    `Exec=${quoteDesktopExec(exec)}${hidden ? ' --hidden' : ''}`,
    'Terminal=false',
    'X-GNOME-Autostart-enabled=true',
    ''
  ].join('\n')
}

export const AUTOSTART_FILE_NAME = 'reado.desktop'
