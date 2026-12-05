import { appendFileSync, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { inspect } from 'node:util'

/** main.log grows up to this size, then becomes main.1.log (plan E2d). */
export const LOG_MAX_BYTES = 1024 * 1024
/** main.log plus this many older files are kept. */
export const LOG_KEEP = 2

export function rotatedName(file: string, index: number): string {
  return file.replace(/\.log$/, `.${index}.log`)
}

/**
 * When the log has grown past `maxBytes`: main.1.log → main.2.log, main.log
 * → main.1.log. The oldest file is replaced, so at most `keep + 1` files.
 */
export function rotateIfNeeded(file: string, maxBytes = LOG_MAX_BYTES, keep = LOG_KEEP): boolean {
  let size: number
  try {
    size = statSync(file).size
  } catch {
    return false
  }
  if (size < maxBytes) return false
  for (let index = keep; index >= 1; index -= 1) {
    const from = index === 1 ? file : rotatedName(file, index - 1)
    if (existsSync(from)) renameSync(from, rotatedName(file, index))
  }
  return true
}

/** One log line: errors with their stack, objects inspected (cycles are fine). */
export function formatLogLine(level: string, args: unknown[], at = new Date()): string {
  const text = args
    .map((arg) =>
      typeof arg === 'string' ? arg : arg instanceof Error ? (arg.stack ?? arg.message) : inspect(arg, { depth: 4 })
    )
    .join(' ')
  return `${at.toISOString()} [${level}] ${text}\n`
}

/**
 * Copies the main process console and its uncaught errors to
 * `<logsDir>/main.log` (plan E2d): what people send when something goes
 * wrong on a machine nobody else can see. Logging never breaks the app.
 */
export function installFileLogger(logsDir: string): string {
  const file = join(logsDir, 'main.log')
  try {
    mkdirSync(logsDir, { recursive: true })
  } catch {
    return file
  }
  const write = (level: string, args: unknown[]): void => {
    try {
      rotateIfNeeded(file)
      appendFileSync(file, formatLogLine(level, args), 'utf8')
    } catch {
      // A full disk or a locked file must not take the app down with it.
    }
  }
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const original = console[level].bind(console)
    console[level] = (...args: unknown[]): void => {
      original(...args)
      write(level, args)
    }
  }
  // The monitor only observes: Electron keeps its own handling of the error.
  process.on('uncaughtExceptionMonitor', (error) => write('fatal', [error]))
  process.on('unhandledRejection', (reason) => write('error', ['unhandled rejection:', reason]))
  write('info', [`--- ${new Date().toISOString()} start (pid ${process.pid})`])
  return file
}
