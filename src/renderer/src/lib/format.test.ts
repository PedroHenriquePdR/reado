import { describe, expect, it } from 'vitest'
import { formatDateKey } from '@shared/date'
import { localDate, localIso, TEST_NOW } from '@shared/testing/clock'
import {
  completedDateKey,
  dueTone,
  formatClock,
  formatDateLabel,
  formatDue,
  formatRowDate,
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

  // As the installed original (checked after v0.9.0): "dez 12 · Sábado", and
  // "dez 6 · Hoje · Domingo" for today; the year only when it is another one.
  it.each([
    ['2026-12-04', 'dez 4 · Hoje · Sexta-feira'],
    ['2026-12-05', 'dez 5 · Amanhã · Sábado'],
    ['2026-12-03', 'dez 3 · Ontem · Quinta-feira'],
    ['2026-12-07', 'dez 7 · Segunda-feira'],
    ['2027-01-15', 'jan 15 2027 · Sexta-feira'],
    ['2025-12-31', 'dez 31 2025 · Quarta-feira']
  ])('título de grupo de %s', (dateKey, title) => {
    expect(formatGroupTitle(dateKey, TODAY)).toBe(title)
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

describe('data nas linhas como no original (E62)', () => {
  it('hoje, amanhã e ontem; o dia da semana nos próximos 7 dias; depois o mês primeiro', () => {
    const today = '2026-12-07'
    expect(formatRowDate('2026-12-07', today)).toBe('Hoje')
    expect(formatRowDate('2026-12-08', today)).toBe('Amanhã')
    expect(formatRowDate('2026-12-06', today)).toBe('Ontem')
    expect(formatRowDate('2026-12-09', today)).toBe('Quarta-feira')
    expect(formatRowDate('2026-12-14', today)).toBe('Segunda-feira')
    expect(formatRowDate('2026-12-20', today)).toBe('dez 20')
    expect(formatRowDate('2026-03-06', today)).toBe('mar 6')
    expect(formatRowDate('2024-02-23', today)).toBe('fev 23 2024')
    expect(formatRowDate('2027-01-07', today)).toBe('jan 7 2027')
  })
})

describe('E151: datas inválidas de um backup antigo', () => {
  it.each(['2027-02-31', '2027-xx-xx'])('não anuncia outro dia nem interrompe a tela para %s', day => {
    const task = { dueDate: day, dueDatetime: null, isCompleted: false }
    expect(formatDue(task, TEST_NOW, '24')).toBe('Data inválida')
    expect(formatDateLabel(day, TODAY)).toBe('Data inválida')
    expect(formatGroupTitle(day, TODAY)).toBe('Data inválida')
    expect(dueTone(task, TEST_NOW)).toBe('muted')
  })
})
