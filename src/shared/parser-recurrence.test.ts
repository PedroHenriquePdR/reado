import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parser'

// Monday 2026-12-07, 10:00 local.
const now = new Date(2026, 11, 7, 10, 0)
const rec = (text: string) => {
  const parsed = parseQuickAdd(text, { now })
  const time = parsed.dueDatetime ? new Date(parsed.dueDatetime) : null
  return {
    content: parsed.content,
    rule: parsed.recurrence,
    date: parsed.dueDate,
    time: time ? `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}` : null
  }
}

/** Plan E48b: the original's recurring forms (Todoist help), pt and en. */
describe('recorrências que faltavam (E48b)', () => {
  it('a cada N horas, a partir de agora', () => {
    expect(rec('Água a cada 3 horas')).toEqual({ content: 'Água', rule: 'FREQ=HOURLY;INTERVAL=3', date: '2026-12-07', time: '10:00' })
    expect(rec('Water every 2 hours')).toMatchObject({ content: 'Water', rule: 'FREQ=HOURLY;INTERVAL=2', time: '10:00' })
    expect(rec('Alongar a cada hora')).toMatchObject({ content: 'Alongar', rule: 'FREQ=HOURLY' })
  })

  it('trimestre e dia sim, dia não', () => {
    expect(rec('Relatório todo trimestre')).toMatchObject({ content: 'Relatório', rule: 'FREQ=MONTHLY;INTERVAL=3', date: '2026-12-07' })
    expect(rec('Report every quarter')).toMatchObject({ content: 'Report', rule: 'FREQ=MONTHLY;INTERVAL=3' })
    expect(rec('Regar dia sim, dia não')).toMatchObject({ content: 'Regar', rule: 'FREQ=DAILY;INTERVAL=2' })
    expect(rec('Water every other day')).toMatchObject({ content: 'Water', rule: 'FREQ=DAILY;INTERVAL=2' })
    expect(rec('Gym every other week')).toMatchObject({ rule: 'FREQ=WEEKLY;INTERVAL=2' })
    expect(rec('Gym every other monday')).toMatchObject({ content: 'Gym', rule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO' })
  })

  it('último dia do mês e o n-ésimo dia útil do mês', () => {
    expect(rec('Aluguel todo último dia do mês')).toMatchObject({ content: 'Aluguel', rule: 'FREQ=MONTHLY;BYMONTHDAY=-1', date: '2026-12-31' })
    expect(rec('Rent every last day of the month')).toMatchObject({ content: 'Rent', rule: 'FREQ=MONTHLY;BYMONTHDAY=-1', date: '2026-12-31' })
    // 3rd workday of December (the 3rd) is past: January 5th, 2027.
    expect(rec('Folha todo 3º dia útil')).toMatchObject({ content: 'Folha', rule: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=3', date: '2027-01-05' })
    expect(rec('Payroll every 3rd workday')).toMatchObject({ content: 'Payroll', rule: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=3' })
    expect(rec('Close every last workday')).toMatchObject({ content: 'Close', rule: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1', date: '2026-12-31' })
  })

  it('every mon, fri at 20:00: os dias abreviados e a hora', () => {
    expect(rec('Gym every mon, fri at 20:00')).toEqual({ content: 'Gym', rule: 'FREQ=WEEKLY;BYDAY=MO,FR', date: '2026-12-07', time: '20:00' })
  })
})

/** Plan E48c: what the original refuses is refused here too, with a warning. */
describe('recorrências que o original recusa (E48c)', () => {
  const issues = (text: string) => parseQuickAdd(text, { now }).issues
  it('"exceto", horários diferentes por dia e dois padrões', () => {
    expect(issues('Correr todo dia exceto domingo')).toContain('recurrenceUnsupported')
    expect(issues('Run every day except sunday')).toContain('recurrenceUnsupported')
    expect(issues('Gym every mon at 8pm, tue at 9pm')).toContain('recurrenceUnsupported')
    expect(issues('Gym every monday every 1 hour')).toContain('recurrenceUnsupported')
    expect(issues('Gym every monday at 8pm')).not.toContain('recurrenceUnsupported')
  })
})

describe('every N workday (E48b)', () => {
  it('a cada 3 dias úteis / every 3 workdays', () => {
    expect(rec('Relatório a cada 3 dias úteis')).toMatchObject({ content: 'Relatório', rule: 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR', date: '2026-12-07' })
    expect(rec('Report every 3 workdays')).toMatchObject({ content: 'Report', rule: 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR' })
    expect(rec('Report every 3 workday')).toMatchObject({ rule: 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR' })
  })
})

/** Found with a real Todoist export: its own date texts must read back. */
describe('datas do export real do Todoist', () => {
  it('"todo dia 15" e "todo dia 6º" são todo mês nesse dia, não todo dia', () => {
    expect(rec('Pagar todo dia 15')).toMatchObject({ content: 'Pagar', rule: 'FREQ=MONTHLY;BYMONTHDAY=15', date: '2026-12-15' })
    expect(rec('Pagar todo dia 06')).toMatchObject({ rule: 'FREQ=MONTHLY;BYMONTHDAY=6', date: '2027-01-06' })
    expect(rec('Pagar todo dia 6º')).toMatchObject({ rule: 'FREQ=MONTHLY;BYMONTHDAY=6' })
    // Without a number it is still every day.
    expect(rec('Regar todo dia')).toMatchObject({ rule: 'FREQ=DAILY' })
  })

  it('mês abreviado e dia, como o original escreve: "Dez 31", "Abr 2", "Fev 9 2027"', () => {
    expect(rec('Fechar Dez 31')).toMatchObject({ content: 'Fechar', date: '2026-12-31' })
    expect(rec('Fechar Abr 2')).toMatchObject({ content: 'Fechar', date: '2027-04-02' })
    expect(rec('Fechar Fev 9 2027')).toMatchObject({ content: 'Fechar', date: '2027-02-09' })
    expect(rec('Fechar Mar 2')).toMatchObject({ date: '2027-03-02' })
  })
})
