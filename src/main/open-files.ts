import { statSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * Files the system asked the ReaDo to open (plan E19b): the arguments after
 * the executable (and, in development, after the app path) that are
 * existing files. Options (`--x`) and deep links are not files.
 */
export function filesFromArgv(argv: string[], cwd: string, skip: number): string[] {
  const files: string[] = []
  for (const argument of argv.slice(skip)) {
    if (argument.startsWith('-') || /^[a-z][a-z0-9+.-]*:\/\//i.test(argument)) continue
    const path = resolve(cwd, argument)
    try {
      if (statSync(path).isFile() && !files.includes(path)) files.push(path)
    } catch {
      // Not a file: ignored.
    }
  }
  return files
}
