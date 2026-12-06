import type { Translator } from '@shared/i18n'
import { intlLocale } from './locale'

/** "30 min antes", "2 horas antes", "1 dia antes"… for a relative reminder (plan E21a). */
export function formatRelativeReminder(minutes: number, t: Translator): string {
  if (minutes === 0) return t('reminders.relative.atTime')
  if (minutes % 10_080 === 0) return t('reminders.relative.weeks', { count: minutes / 10_080 })
  if (minutes % 1_440 === 0) return t('reminders.relative.days', { count: minutes / 1_440 })
  if (minutes % 60 === 0) return t('reminders.relative.hours', { count: minutes / 60 })
  return t('reminders.relative.minutes', { count: minutes })
}

/** Day and time of a reminder ("5 de dez., 09:30"). */
export function formatReminder(value: string, timeFormat: '12' | '24'): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat(intlLocale(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: timeFormat === '12'
  }).format(date)
}
