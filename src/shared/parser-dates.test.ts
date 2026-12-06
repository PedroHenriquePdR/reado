import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parser'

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
