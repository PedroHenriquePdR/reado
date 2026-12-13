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

describe('intervals, anchors and ordinals (E108)', () => {
  it.each([
    ['every 3 days', 'FREQ=DAILY;INTERVAL=3', '2026-12-07'],
    ['every 2 weeks', 'FREQ=WEEKLY;INTERVAL=2', '2026-12-07'],
    ['every 2 months', 'FREQ=MONTHLY;INTERVAL=2', '2026-12-07'],
    ['every workday', 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', '2026-12-07'],
    ['every 15th', 'FREQ=MONTHLY;BYMONTHDAY=15', '2026-12-15'],
    ['cada 2 dias', 'FREQ=DAILY;INTERVAL=2', '2026-12-07'],
    ['a cada segunda', 'FREQ=WEEKLY;BYDAY=MO', '2026-12-07'],
    ['toda 3ª sexta', 'FREQ=MONTHLY;BYDAY=3FR', '2026-12-18'],
    ['every third friday', 'FREQ=MONTHLY;BYDAY=3FR', '2026-12-18'],
    ['todo 25 de dezembro', 'FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=25', '2026-12-25'],
    ['todo dia 29 de fevereiro', 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29', '2028-02-29']
  ])('reconhece %s por inteiro', (phrase, rule, date) => {
    expect(rec('Revisar ' + phrase + ' 14:30')).toEqual({ content: 'Revisar', rule, date, time: '14:30' })
  })

  it('conserva o modo, o início e o limite da série', () => {
    expect(parseQuickAdd('Ler every! 2 weeks starting on dec 10 for 4 times', { now })).toMatchObject({
      content: 'Ler', recurrence: 'FREQ=WEEKLY;INTERVAL=2;COUNT=4', dueDate: '2026-12-10', recurrenceMode: 'completion'
    })
    expect(rec('Revisar a cada segunda começando a partir de 15 dez')).toMatchObject({
      content: 'Revisar', date: '2026-12-21', rule: 'FREQ=WEEKLY;BYDAY=MO'
    })
  })

  it('respeita o fim do mês e a diferença entre ordinal mensal e dia avulso', () => {
    const end = new Date(2027, 0, 31, 12)
    for (const [phrase, dueDate] of [
      ['in 2 months', '2027-03-31'], ['next month', '2027-02-28'], ['the 10th', '2027-02-10']
    ]) {
      expect(parseQuickAdd('Read ' + phrase, { now: end })).toMatchObject({ content: 'Read', recurrence: null, dueDate })
    }
    expect(parseQuickAdd('Check every 31st', { now: new Date(2027, 1, 1) }).dueDate).toBe('2027-02-28')
    expect(parseQuickAdd('Check every workday', { now: new Date(2026, 11, 12) }).dueDate).toBe('2026-12-14')
  })

  it('mantém expressões comuns e números no título', () => {
    for (const content of ['Viagem de 2 semanas', 'Review the 10th chapter', 'Rever cada detalhe', 'Lote №42', 'Project every daydream']) {
      expect(parseQuickAdd(content, { now })).toMatchObject({ content, dueDate: null, recurrence: null })
    }
  })

  it('aceita o sinal de número como marcador de projeto sem alterar o título', () => {
    const projects = [{ id: 'p', name: 'Meu Projeto' }]
    expect(parseQuickAdd('Ler №"Meu Projeto"', { projects, now })).toMatchObject({ content: 'Ler', projectId: 'p' })
    expect(parseQuickAdd('Ler №Estudo', { now })).toMatchObject({ content: 'Ler', projectName: 'Estudo' })
  })
})

it('reconhece o projeto composto conhecido e deixa o restante do título (E108)', () => {
  const projects = [{ id: 'a', name: 'Casa' }, { id: 'b', name: 'Casa Nova' }]
  expect(parseQuickAdd('Ler #Casa Nova no escritório', { now, projects })).toMatchObject({ content: 'Ler no escritório', projectId: 'b' })
  expect(parseQuickAdd('Ler #Casa Novamente', { now, projects })).toMatchObject({ content: 'Ler Novamente', projectId: 'a' })
})

it('começa na segunda ao receber um sábado como início de dias úteis (E108)', () => {
  expect(rec('Fechar cada dia útil')).toMatchObject({ content: 'Fechar', rule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' })
  expect(rec('Fechar every 3 workdays starting dec 12')).toMatchObject({
    content: 'Fechar', date: '2026-12-14', rule: 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR'
  })
})

it('distingue ordinais mensais de contagem de dias e capítulos (E108)', () => {
  expect(rec('Read every 10th chapter')).toMatchObject({ content: 'Read every 10th chapter', rule: null, date: null })
  expect(rec('Read every 3rd day')).toMatchObject({ content: 'Read', rule: 'FREQ=DAILY;INTERVAL=3' })
  expect(rec('Read every 3rd until Jan 10')).toMatchObject({ content: 'Read', date: '2027-01-03' })
})

it('não transforma um intervalo zero em uma série diária (E108)', () => {
  for (const phrase of ['every 0 days', 'cada 0 dias', 'every 0 workdays', 'a cada 0 horas']) {
    expect(rec('X ' + phrase).rule).toBeNull()
  }
})

it.each(['cada 0 dias úteis', 'todo dia 31 de fevereiro', 'todo dia 32'])('não aceita um pedaço da repetição inválida %s (E108)', (text) => {
  expect(rec('Revisar ' + text).rule).toBeNull()
})
