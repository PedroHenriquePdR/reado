import { describe, expect, it } from 'vitest'
import { createTranslator } from './i18n'
import { monthlyDayRule, rruleProblem } from './recurrence'
import {
  defaultSpec,
  describeSpec,
  previewDates,
  rruleToSpec,
  specToRRule,
  type RecurrenceSpec
} from './recurrence-spec'
import { TEST_NOW } from './testing/clock'

const pt = createTranslator('pt-BR')
const base: RecurrenceSpec = {
  frequency: 'weekly',
  interval: 1,
  weekdays: [],
  monthly: { kind: 'sameDay' },
  end: { kind: 'never' }
}

describe('editor de recorrência ↔ RRULE (E13a)', () => {
  const cases: Array<[string, RecurrenceSpec]> = [
    ['FREQ=DAILY', { ...base, frequency: 'daily' }],
    ['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE', { ...base, interval: 2, weekdays: ['MO', 'WE'] }],
    ['FREQ=MONTHLY;BYMONTHDAY=15', { ...base, frequency: 'monthly', monthly: { kind: 'day', day: 15 } }],
    ['FREQ=MONTHLY;BYMONTHDAY=-1', { ...base, frequency: 'monthly', monthly: { kind: 'last' } }],
    ['FREQ=MONTHLY;BYDAY=2TU', { ...base, frequency: 'monthly', monthly: { kind: 'nth', nth: 2, weekday: 'TU' } }],
    ['FREQ=MONTHLY;BYDAY=-1FR', { ...base, frequency: 'monthly', monthly: { kind: 'nth', nth: -1, weekday: 'FR' } }],
    ['FREQ=YEARLY;INTERVAL=2;COUNT=5', { ...base, frequency: 'yearly', interval: 2, end: { kind: 'count', count: 5 } }],
    ['FREQ=WEEKLY;BYDAY=FR;UNTIL=20261231T235959Z', { ...base, weekdays: ['FR'], end: { kind: 'until', until: '2026-12-31' } }]
  ]

  it.each(cases)('%s vai e volta igual', (rule, spec) => {
    expect(rruleToSpec(rule)).toEqual(spec)
    expect(specToRRule(spec)).toBe(rule)
    expect(rruleProblem(rule)).toBeNull()
  })

  it('dia 29/30 cai no último dia dos meses curtos; 31 é o último dia', () => {
    const thirtieth = { ...base, frequency: 'monthly' as const, monthly: { kind: 'day' as const, day: 30 } }
    expect(specToRRule(thirtieth)).toBe(monthlyDayRule(30))
    expect(rruleToSpec(monthlyDayRule(30))).toEqual(thirtieth)
    expect(rruleToSpec(monthlyDayRule(31))?.monthly).toEqual({ kind: 'last' })
  })

  it('regra que o editor não representa volta null', () => {
    expect(rruleToSpec('FREQ=MONTHLY;BYMONTH=1,6;BYMONTHDAY=1')).toBeNull()
    // Hourly is part of the model since E48b; minutes are not.
    expect(rruleToSpec('FREQ=MINUTELY')).toBeNull()
    expect(rruleToSpec('FREQ=HOURLY;INTERVAL=3')).toMatchObject({ frequency: 'hourly', interval: 3 })
    expect(specToRRule({ frequency: 'hourly', interval: 3, weekdays: [], monthly: { kind: 'sameDay' }, end: { kind: 'never' } })).toBe('FREQ=HOURLY;INTERVAL=3')
    expect(rruleToSpec('isso não é regra')).toBeNull()
  })

  it('padrão: toda semana no dia da semana do vencimento', () => {
    expect(defaultSpec('2026-12-07', '2026-12-04')).toMatchObject({ frequency: 'weekly', weekdays: ['MO'] })
  })
})

describe('descrição e prévia', () => {
  it('descreve em português', () => {
    expect(describeSpec({ ...base, weekdays: ['MO', 'TU', 'WE', 'TH', 'FR'] }, pt)).toBe('Dias úteis')
    expect(describeSpec({ ...base, interval: 2, weekdays: ['MO', 'WE'] }, pt)).toBe('A cada 2 semanas: seg, qua')
    expect(describeSpec({ ...base, frequency: 'monthly', monthly: { kind: 'nth', nth: 2, weekday: 'TU' } }, pt)).toBe(
      'Todo mês, na segunda terça-feira'
    )
    expect(describeSpec({ ...base, frequency: 'monthly', monthly: { kind: 'nth', nth: -1, weekday: 'SA' } }, pt)).toBe(
      'Todo mês, no último sábado'
    )
    expect(describeSpec({ ...base, frequency: 'daily', end: { kind: 'count', count: 3 } }, pt)).toBe('Todo dia · 3 vezes')
  })

  it('prévia das próximas datas a partir do vencimento, respeitando o fim', () => {
    expect(previewDates('FREQ=WEEKLY;BYDAY=MO', '2026-12-07', TEST_NOW)).toEqual([
      '2026-12-07',
      '2026-12-14',
      '2026-12-21'
    ])
    expect(previewDates('FREQ=DAILY;COUNT=2', '2026-12-04', TEST_NOW)).toEqual(['2026-12-04', '2026-12-05'])
    expect(previewDates('FREQ=MONTHLY;BYDAY=-1FR', null, TEST_NOW)[0]).toBe('2026-12-25')
  })
})

it('E132: o editor simples não reduz o fim exato ou dois limites simultâneos a um fim de dia', () => {
  expect(rruleToSpec('FREQ=HOURLY;UNTIL=20261204T100000Z')).toBeNull()
  expect(rruleToSpec('FREQ=DAILY;COUNT=3;UNTIL=20261204')).toBeNull()
  for (const until of ['20261204', '20261204T235959Z']) {
    expect(rruleToSpec('FREQ=DAILY;UNTIL=' + until)?.end).toEqual({ kind: 'until', until: '2026-12-04' })
  }
})

it('E147: o editor não simplifica a semana de início de uma série importada', () => {
  expect(rruleToSpec('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,SU;WKST=SU')).toBeNull()
})

it('E147: dois dias úteis são diferentes de cinco dias de uma semana alternada', () => {
  const rule = 'FREQ=DAILY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR;COUNT=4'
  const business = rruleToSpec(rule)
  expect(business).toMatchObject({ frequency: 'workdays', interval: 2, end: { kind: 'count', count: 4 } })
  if (!business) throw new Error('Regra não reconhecida')
  expect(specToRRule(business)).toBe(rule)
  expect(describeSpec(business, pt)).toBe('A cada 2 dias úteis · 4 vezes')
  expect(previewDates(specToRRule(business), '2032-02-09', TEST_NOW)).toEqual(['2032-02-09', '2032-02-11', '2032-02-13'])
  const alternate = rule.replace('DAILY', 'WEEKLY')
  expect(rruleToSpec(alternate)).toMatchObject({ frequency: 'weekly', interval: 2 })
  expect(previewDates(alternate, '2032-02-09', TEST_NOW)).toEqual(['2032-02-09', '2032-02-10', '2032-02-11'])
})

it('E147: a prévia considera a conclusão de hoje ao mostrar uma série atrasada', () => {
  const rule = 'FREQ=DAILY;INTERVAL=2;COUNT=3'
  const today = new Date(2032, 1, 16, 14)
  expect(previewDates(rule, '2032-02-01', today, 3, 'completion')).toEqual(['2032-02-01', '2032-02-18', '2032-02-20'])
  expect(previewDates(rule, '2032-02-01', today, 3, 'due')).toEqual(['2032-02-01'])
})
