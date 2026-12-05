import { describe, expect, it } from 'vitest'
import { formatDateKey } from '@shared/date'
import { localDate, localIso, TEST_NOW } from '@shared/testing/clock'
import {
  completedDateKey,
  dueTone,
  formatClock,
  formatDateLabel,
  formatDue,
  formatGroupTitle,
  taskDueDateKey
} from './format'

const TODAY = formatDateKey(TEST_NOW) // 2026-12-04, sexta

describe('chaves de data', () => {
  it('usa dueDate e cai para o dia local de dueDatetime', () => {
    expect(taskDueDateKey({ dueDate: '2026-12-10', dueDatetime: null })).toBe('2026-12-10')
    expect(taskDueDateKey({ dueDate: null, dueDatetime: localIso(2026, 12, 9, 23, 30) })).toBe(
      '2026-12-09'
    )
    expect(taskDueDateKey({ dueDate: null, dueDatetime: 'inválida' })).toBeNull()
    expect(taskDueDateKey({ dueDate: null, dueDatetime: null })).toBeNull()
  })

  it('agrupa conclusões pelo dia local', () => {
    expect(completedDateKey({ completedAt: localIso(2026, 12, 4, 0, 5) })).toBe('2026-12-04')
    expect(completedDateKey({ completedAt: localIso(2026, 12, 4, 23, 55) })).toBe('2026-12-04')
    expect(completedDateKey({ completedAt: null })).toBeNull()
  })
})

describe('rótulos de data', () => {
  it('usa Hoje, Amanhã e Ontem', () => {
    expect(formatDateLabel(TODAY, TODAY)).toBe('Hoje')
    expect(formatDateLabel('2026-12-05', TODAY)).toBe('Amanhã')
    expect(formatDateLabel('2026-12-03', TODAY)).toBe('Ontem')
  })

  it('mostra dia da semana no mesmo ano e o ano quando muda', () => {
    expect(formatDateLabel('2026-12-07', TODAY)).toMatch(/7/)
    expect(formatDateLabel('2026-12-07', TODAY)).not.toMatch(/2026/)
    expect(formatDateLabel('2027-01-15', TODAY)).toMatch(/2027/)
  })

  it('título de grupo vem por extenso e com inicial maiúscula', () => {
    const title = formatGroupTitle('2026-12-07', TODAY)
    expect(title).toMatch(/^[A-ZÀ-Ú]/)
    expect(title).toMatch(/7 de dezembro/)
  })

  // Known bug (plan E23g, v0.6.0): `verbose` returns before `withYear`.
  it.fails('título de grupo mostra o ano quando ele é outro', () => {
    expect(formatGroupTitle('2027-01-15', TODAY)).toMatch(/2027/)
  })
})

describe('hora e vencimento', () => {
  it('formata a hora em 24 e 12 horas', () => {
    const date = localDate(2026, 12, 4, 14, 5)
    expect(formatClock(date, '24')).toBe('14:05')
    expect(formatClock(date, '12')).toMatch(/02:05/)
    expect(formatClock(date, '12')).toMatch(/p\.?\s?m\.?/i)
  })

  it('junta dia e hora no vencimento', () => {
    const task = { dueDate: TODAY, dueDatetime: localIso(2026, 12, 4, 14, 5), isCompleted: false }
    expect(formatDue(task, TEST_NOW, '24')).toBe('Hoje 14:05')
    expect(formatDue({ dueDate: null, dueDatetime: null, isCompleted: false }, TEST_NOW, '24')).toBeNull()
  })

  it('classifica o tom do vencimento', () => {
    const base = { dueDatetime: null, isCompleted: false }
    expect(dueTone({ ...base, dueDate: '2026-12-03' }, TEST_NOW)).toBe('overdue')
    expect(dueTone({ ...base, dueDate: TODAY }, TEST_NOW)).toBe('today')
    expect(dueTone({ ...base, dueDate: '2026-12-05' }, TEST_NOW)).toBe('tomorrow')
    expect(dueTone({ ...base, dueDate: '2026-12-06' }, TEST_NOW)).toBe('nextWeek')
    expect(dueTone({ ...base, dueDate: '2026-12-11' }, TEST_NOW)).toBe('nextWeek')
    expect(dueTone({ ...base, dueDate: '2026-12-12' }, TEST_NOW)).toBe('future')
    expect(dueTone({ ...base, dueDate: '2027-01-04' }, TEST_NOW)).toBe('future')
    expect(dueTone({ ...base, dueDate: null }, TEST_NOW)).toBe('muted')
    expect(dueTone({ ...base, dueDate: '2026-12-03', isCompleted: true }, TEST_NOW)).toBe('muted')
  })

  it('hora que já passou hoje fica com o tom de atrasada (E6d)', () => {
    const at = (hour: number) => ({
      dueDate: TODAY,
      dueDatetime: localIso(2026, 12, 4, hour, 0),
      isCompleted: false
    })
    expect(dueTone(at(9), TEST_NOW)).toBe('overdue')
    expect(dueTone(at(11), TEST_NOW)).toBe('today')
  })

  it('amanhã com hora continua com o tom de amanhã (E39f)', () => {
    const task = { dueDate: '2026-12-05', dueDatetime: localIso(2026, 12, 5, 8, 0), isCompleted: false }
    expect(dueTone(task, TEST_NOW)).toBe('tomorrow')
  })
})
