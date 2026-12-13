import { describe, expect, it } from 'vitest'
import { parsePickerDue, parseQuickAdd } from './parser'

// Monday 2026-12-07, 10:00 local.
const now = new Date(2026, 11, 7, 10, 0)
const due = (text: string) => {
  const parsed = parseQuickAdd(text, { now })
  const time = parsed.dueDatetime ? new Date(parsed.dueDatetime) : null
  return {
    content: parsed.content,
    date: parsed.dueDate,
    time: time ? `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}` : null
  }
}

/** Plan E48a: the original's date forms (Todoist help, dates page), pt and en. */
describe('formas de data que faltavam (E48a)', () => {
  it('fim do mês, meados e último dia de um mês', () => {
    expect(due('Pagar fim do mês')).toMatchObject({ content: 'Pagar', date: '2026-12-31' })
    expect(due('Pagar end of month')).toMatchObject({ content: 'Pagar', date: '2026-12-31' })
    expect(due('Viagem meados de janeiro')).toMatchObject({ content: 'Viagem', date: '2027-01-15' })
    expect(due('Viagem mid January')).toMatchObject({ content: 'Viagem', date: '2027-01-15' })
    expect(due('Balanço último dia de maio')).toMatchObject({ content: 'Balanço', date: '2027-05-31' })
    expect(due('Balanço last day of may')).toMatchObject({ content: 'Balanço', date: '2027-05-31' })
  })

  it('n-ésimo dia da semana de um mês', () => {
    // 3rd Monday of May 2027 is the 17th; the last Friday of December 2026 is the 25th.
    expect(due('Feira 3ª segunda de maio')).toMatchObject({ content: 'Feira', date: '2027-05-17' })
    expect(due('Feira 3rd monday in may')).toMatchObject({ content: 'Feira', date: '2027-05-17' })
    expect(due('Ceia última sexta de dezembro')).toMatchObject({ content: 'Ceia', date: '2026-12-25' })
    expect(due('Ceia 3rd friday jan')).toMatchObject({ content: 'Ceia', date: '2027-01-15' })
  })

  it('algum dia são dois meses; ainda esta semana fica na semana', () => {
    expect(due('Ler algum dia')).toMatchObject({ content: 'Ler', date: '2027-02-07' })
    expect(due('Ler someday')).toMatchObject({ content: 'Ler', date: '2027-02-07' })
    expect(due('Ligar ainda esta semana')).toMatchObject({ content: 'Ligar', date: '2026-12-09' })
    expect(due('Ligar later this week')).toMatchObject({ content: 'Ligar', date: '2026-12-09' })
  })

  it('partes do dia: manhã 9h, tarde 12h, noite 19h; night 22h', () => {
    expect(due('Correr amanhã de manhã')).toEqual({ content: 'Correr', date: '2026-12-08', time: '09:00' })
    expect(due('Almoço hoje à tarde')).toEqual({ content: 'Almoço', date: '2026-12-07', time: '12:00' })
    expect(due('Jantar hoje à noite')).toEqual({ content: 'Jantar', date: '2026-12-07', time: '19:00' })
    expect(due('Read tomorrow evening')).toEqual({ content: 'Read', date: '2026-12-08', time: '19:00' })
    expect(due('Sleep tomorrow night')).toEqual({ content: 'Sleep', date: '2026-12-08', time: '22:00' })
    // Bare English words count only with a date: "Movie night" stays a name.
    expect(due('Movie night')).toEqual({ content: 'Movie night', date: null, time: null })
    // "3 da tarde" stays a time, not the afternoon part.
    expect(due('Reunião amanhã às 3 da tarde')).toEqual({ content: 'Reunião', date: '2026-12-08', time: '15:00' })
  })

  it('hora sozinha que já passou hoje vai para amanhã; com "hoje" fica hoje', () => {
    expect(due('Remédio às 8h')).toEqual({ content: 'Remédio', date: '2026-12-08', time: '08:00' })
    expect(due('Remédio às 18h')).toEqual({ content: 'Remédio', date: '2026-12-07', time: '18:00' })
    expect(due('Remédio hoje às 8h')).toEqual({ content: 'Remédio', date: '2026-12-07', time: '08:00' })
  })
})

describe('seletor de data com leitura inteira (E109)', () => {
  const now = new Date(2026, 11, 7, 10)
  it.each([
    'amanhã 15:30h45', 'amanhã 13pm', 'amanhã 0am', 'amanhã texto', 'amanhã 15/12/2027', 'amanhã 9h 14h', 'toda segunda exceto amanhã',
    'amanhã every day', 'every day for 0 times', 'todo dia até 10 dez a partir de 15 dez',
    'every day for 3 times until Dec 31', 'depois', '31/02/2027'
  ])('recusa %s sem alteração parcial', (text) => {
    expect(parsePickerDue(text, { now })).toBeNull()
  })

  it('aceita o comando inteiro, inclusive uma data com hora e a remoção', () => {
    for (const text of ['amanhã 15h30', 'amanhã 3:30pm']) {
      expect(parsePickerDue(text, { now })?.dueDatetime).toBe(new Date(2026, 11, 8, 15, 30).toISOString())
    }
    expect(parsePickerDue('amanhã às 15h', { now })).toMatchObject({
      dueDate: '2026-12-08', dueDatetime: new Date(2026, 11, 8, 15).toISOString(), recurrence: null
    })
    expect(parsePickerDue('sem data', { now })).toMatchObject({ clear: true, dueDate: null })
    expect(parsePickerDue('toda segunda 9h', { now })).toMatchObject({
      dueDate: '2026-12-07', recurrence: 'FREQ=WEEKLY;BYDAY=MO'
    })
  })

  it('aplica a ordem numérica das preferências ao início e fim da série', () => {
    const prefs = { dateFormat: 'mdy' as const }
    expect(parsePickerDue('every! day starting 01/02/2027 until 02/04/2027', { now, prefs })).toMatchObject({
      dueDate: '2027-01-02', recurrence: 'FREQ=DAILY;UNTIL=20270204T235959Z', recurrenceMode: 'completion'
    })
  })

  it('não trunca uma hora ou uma recorrência nos destinos que só guardam o dia', () => {
    expect(parsePickerDue('amanhã 11h', { now, dateOnly: true })).toBeNull()
    expect(parsePickerDue('toda segunda', { now, dateOnly: true })).toBeNull()
    expect(parsePickerDue('amanhã', { now, dateOnly: true })?.dueDate).toBe('2026-12-08')
  })
})

it('a expressão em inglês para retirar o prazo só vale no seletor de prazo (E115)', () => {
  for (const text of ['No deadline', ' no  deadline ', 'SEM PRAZO']) {
    expect(parsePickerDue(text, { deadline: true, dateOnly: true })).toMatchObject({ clear: true })
  }
  expect(parsePickerDue('No deadline', { dateOnly: true })).toBeNull()
})
