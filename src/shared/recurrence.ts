import { RRule } from 'rrule'

/**
 * Recurrence rules (RRULE strings). Plan E8 builds the recurrence engine on
 * this module; E30b needs the validation first.
 */

const ALLOWED_FREQUENCIES = new Set([RRule.DAILY, RRule.WEEKLY, RRule.MONTHLY, RRule.YEARLY])
const FORBIDDEN_PARTS = ['DTSTART', 'BYHOUR', 'BYMINUTE', 'BYSECOND', 'TZID']

/**
 * Null when `rule` is a recurrence the app can advance: parseable, with a
 * daily/weekly/monthly/yearly FREQ, INTERVAL 1–999 and no time-of-day or
 * start parts (the task's due date/time is the anchor). Otherwise the reason.
 */
export function rruleProblem(rule: string): string | null {
  const text = rule.trim()
  if (!text) return 'A regra de recorrência está vazia'
  if (text.length > 500) return 'A regra de recorrência é longa demais'
  const upper = text.toUpperCase()
  for (const part of FORBIDDEN_PARTS) {
    if (upper.includes(`${part}=`) || upper.includes(`${part}:`)) {
      return `A regra de recorrência não pode conter ${part}`
    }
  }
  let options: ReturnType<typeof RRule.parseString>
  try {
    options = RRule.parseString(text)
  } catch {
    return 'Regra de recorrência inválida'
  }
  if (options.freq === undefined || !ALLOWED_FREQUENCIES.has(options.freq)) {
    return 'A recorrência precisa ser diária, semanal, mensal ou anual'
  }
  const interval = options.interval ?? 1
  if (!Number.isInteger(interval) || interval < 1 || interval > 999) {
    return 'O intervalo da recorrência deve ficar entre 1 e 999'
  }
  return null
}

export function isValidRRule(rule: string): boolean {
  return rruleProblem(rule) === null
}
