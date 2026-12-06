import { describe, expect, it } from 'vitest'
import { localDate } from './testing/clock'
import { parseQuickAdd } from './parser'

/** Plan E20, part 1 (parser). "Now" is Friday 2026-12-04, 10:00 local. */
const NOW = localDate(2026, 12, 4, 10, 0)
const parse = (text: string): ReturnType<typeof parseQuickAdd> => parseQuickAdd(text, { now: NOW })
const iso = (day: number, hour: number, minute = 0, month = 12, year = 2026): string =>
  localDate(year, month, day, hour, minute).toISOString()

describe('E20d: prioridade', () => {
  it.each([
    ['Pagar !!1', 1],
    ['Pagar !!4', 4],
    ['Pagar p3', 3],
    ['Pagar !2', 2]
  ])('%s', (text, priority) => {
    const parsed = parse(text)
    expect(parsed.priority).toBe(priority)
    expect(parsed.content).toBe('Pagar')
    expect(parsed.reminders).toEqual([])
  })
})

describe('E20g: %etiqueta', () => {
  it('vale como @etiqueta no início de uma palavra', () => {
    expect(parse('Comprar pão %mercado').labelNames).toEqual(['mercado'])
    expect(parse('Comprar pão %mercado @casa').labelNames).toEqual(['mercado', 'casa'])
  })

  it('50% continua no título', () => {
    const parsed = parse('Desconto de 50% na loja')
    expect(parsed.labelNames).toEqual([])
    expect(parsed.content).toBe('Desconto de 50% na loja')
  })
})

describe('E20c: lembrete com !', () => {
  it.each([
    ['Reunião amanhã às 15h !30ma', 30],
    ['Reunião amanhã às 15h !1ha', 60],
    ['Reunião amanhã às 15h !1da', 1_440],
    ['Reunião amanhã às 15h !1sa', 10_080],
    ['Meeting tomorrow at 3pm !30mb', 30],
    ['Meeting tomorrow at 3pm !1hb', 60],
    ['Meeting tomorrow at 3pm !1db', 1_440],
    ['Meeting tomorrow at 3pm !1wb', 10_080]
  ])('antes da tarefa: %s', (text, minutes) => {
    const parsed = parse(text)
    expect(parsed.reminders).toEqual([{ relativeMinutes: minutes }])
    expect(parsed.content).toMatch(/^(Reunião|Meeting)$/)
    expect(parsed.dueDatetime).toBe(iso(5, 15))
    expect(parsed.issues).toEqual([])
  })

  it('antes da tarefa sem hora: recusado, com aviso', () => {
    const parsed = parse('Reunião amanhã !30ma')
    expect(parsed.reminders).toEqual([])
    expect(parsed.issues).toEqual(['reminderNeedsTime'])
    expect(parsed.content).toBe('Reunião')
  })

  it.each([
    ['Ligar !15m', iso(4, 10, 15)],
    ['Ligar !2h', iso(4, 12)],
    ['Ligar !15h', iso(5, 1)],
    ['Ligar !em 30 min', iso(4, 10, 30)],
    ['Ligar !in 30 min', iso(4, 10, 30)]
  ])('daqui a N: %s', (text, remindAt) => {
    const parsed = parse(text)
    expect(parsed.reminders).toEqual([{ remindAt }])
    expect(parsed.content).toBe('Ligar')
    expect(parsed.priority).toBeNull()
  })

  it.each([
    ['Ligar !15:00', iso(4, 15)],
    ['Ligar !3pm', iso(4, 15)],
    ['Ligar !às 15h', iso(4, 15)],
    ['Ligar amanhã !15:00', iso(5, 15)]
  ])('num horário (no dia da tarefa, ou hoje): %s', (text, remindAt) => {
    const parsed = parse(text)
    expect(parsed.reminders).toEqual([{ remindAt }])
    expect(parsed.content).toBe('Ligar')
  })

  it.each([
    ['Ligar !depois', iso(4, 14)],
    ['Ligar !later', iso(4, 14)],
    ['Ligar !amanhã', iso(5, 9)],
    ['Ligar !tomorrow', iso(5, 9)],
    ['Ligar !próxima semana', iso(7, 9)],
    ['Ligar !nextweek', iso(7, 9)]
  ])('atalhos: %s (não viram data da tarefa)', (text, remindAt) => {
    const parsed = parse(text)
    expect(parsed.reminders).toEqual([{ remindAt }])
    expect(parsed.content).toBe('Ligar')
    expect(parsed.dueDate).toBeNull()
  })

  it('!1 sozinho é prioridade; !1h é lembrete; dois lembretes juntos', () => {
    expect(parse('Pagar !1')).toMatchObject({ priority: 1, reminders: [] })
    expect(parse('Pagar !1h')).toMatchObject({ priority: null, reminders: [{ remindAt: iso(4, 11) }] })
    expect(parse('Reunião amanhã às 15h !30ma !1da').reminders).toEqual([
      { relativeMinutes: 30 },
      { relativeMinutes: 1_440 }
    ])
  })

  it('"!" no meio do texto continua no título', () => {
    expect(parse('Que dia!').content).toBe('Que dia!')
    expect(parse('Que dia!').reminders).toEqual([])
  })
})

describe('E20e: repetir a partir da conclusão', () => {
  it.each([
    ['Regar plantas a cada! 3 dias', 'FREQ=DAILY;INTERVAL=3'],
    ['Water plants every! week', 'FREQ=WEEKLY'],
    ['Regar plantas depois de 3 dias', 'FREQ=DAILY;INTERVAL=3'],
    ['Water plants after 2 weeks', 'FREQ=WEEKLY;INTERVAL=2']
  ])('%s', (text, recurrence) => {
    const parsed = parse(text)
    expect(parsed.recurrence).toBe(recurrence)
    expect(parsed.recurrenceMode).toBe('completion')
    expect(parsed.content).toMatch(/^(Regar plantas|Water plants)$/)
  })

  it('sem !, segue o vencimento', () => {
    expect(parse('Regar plantas a cada 3 dias')).toMatchObject({ recurrence: 'FREQ=DAILY;INTERVAL=3', recurrenceMode: 'due' })
    expect(parse('Regar plantas').recurrenceMode).toBe('due')
  })
})

describe('E20f: início e fim da recorrência', () => {
  it('até X vira UNTIL só quando há recorrência', () => {
    const parsed = parse('Academia toda segunda até 31 dez')
    expect(parsed.recurrence).toBe('FREQ=WEEKLY;BYDAY=MO;UNTIL=20261231T235959Z')
    expect(parsed.dueDate).toBe('2026-12-07')
    expect(parsed.content).toBe('Academia')
    // Without a recurrence, "até" is still the due date (E33).
    expect(parse('Pagar até o dia 20')).toMatchObject({ content: 'Pagar', dueDate: '2026-12-20', recurrence: null })
  })

  it.each([
    ['Gym every monday until dec 31', 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261231T235959Z'],
    ['Academia toda segunda terminando em 31 dez', 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20261231T235959Z'],
    ['Remédio todo dia por 5 vezes', 'FREQ=DAILY;COUNT=5'],
    ['Curso toda semana por 3 meses', 'FREQ=WEEKLY;UNTIL=20270304T235959Z'],
    ['Course every week for 3 months', 'FREQ=WEEKLY;UNTIL=20270304T235959Z']
  ])('%s', (text, recurrence) => {
    expect(parse(text).recurrence).toBe(recurrence)
  })

  it('a partir de X: a primeira data é a primeira ocorrência a partir de X', () => {
    const parsed = parse('Academia toda segunda a partir de 4 jan')
    expect(parsed).toMatchObject({ recurrence: 'FREQ=WEEKLY;BYDAY=MO', dueDate: '2027-01-04', content: 'Academia' })
    expect(parse('Gym every monday starting jan 6').dueDate).toBe('2027-01-11')
  })
})

describe('E20h: reconhecimento de datas desligado', () => {
  it('as datas ficam no título; etiquetas, prioridade e lembretes continuam', () => {
    const parsed = parseQuickAdd('Pagar conta amanhã às 15h toda segunda @casa !!2 !2h', { now: NOW, parseDates: false })
    expect(parsed).toMatchObject({
      content: 'Pagar conta amanhã às 15h toda segunda',
      dueDate: null,
      dueDatetime: null,
      recurrence: null,
      priority: 2,
      labelNames: ['casa'],
      reminders: [{ remindAt: iso(4, 12) }]
    })
  })
})

describe('E20a: /Seção', () => {
  const projects = [
    { id: 'work', name: 'Trabalho' },
    { id: 'home', name: 'Casa' }
  ]
  const sections = [
    { id: 's-meet', projectId: 'work', name: 'Reuniões' },
    { id: 's-home', projectId: 'home', name: 'Reuniões' },
    { id: 's-plan', projectId: 'home', name: 'Plano de obra' }
  ]
  const run = (text: string, defaultProjectId: string | null = null): ReturnType<typeof parseQuickAdd> =>
    parseQuickAdd(text, { now: NOW, projects, sections, defaultProjectId })

  it('procura no projeto digitado com #, sem acentos', () => {
    expect(run('Pauta #Trabalho /reunioes')).toMatchObject({
      content: 'Pauta',
      projectId: 'work',
      sectionId: 's-meet',
      sectionName: 'Reuniões'
    })
  })

  it('sem #, procura no projeto da visão; nome com espaço entre aspas', () => {
    expect(run('Pauta /Reuniões', 'home')).toMatchObject({ sectionId: 's-home', content: 'Pauta' })
    expect(run('Comprar tinta /"Plano de obra"', 'home')).toMatchObject({ sectionId: 's-plan', content: 'Comprar tinta' })
  })

  it('seção que não existe: nome para criar junto', () => {
    expect(run('Pauta #Trabalho /Diretoria')).toMatchObject({ sectionId: null, sectionName: 'Diretoria', content: 'Pauta' })
  })

  it('sem projeto (Caixa de entrada) o trecho fica no título; datas e URLs não são seção', () => {
    expect(run('Ler /docs hoje')).toMatchObject({ sectionId: null, sectionName: null, content: 'Ler /docs' })
    expect(run('Pagar dia 27/1', 'home')).toMatchObject({ sectionName: null })
    expect(run('Abrir https://exemplo.com/site', 'home')).toMatchObject({ sectionName: null })
  })
})

describe('prazo no quick add: {data} (E42c)', () => {
  const now = new Date(2026, 11, 6, 10, 0)

  it('{data} define o prazo, sem mexer no vencimento', () => {
    const parsed = parseQuickAdd('Relatório amanhã {sexta}', { now })
    expect(parsed.content).toBe('Relatório')
    expect(parsed.dueDate).toBe('2026-12-07')
    expect(parsed.deadline).toBe('2026-12-11')
    expect(parseQuickAdd('Entrega {20 dez}', { now }).deadline).toBe('2026-12-20')
    expect(parseQuickAdd('Release {next friday}', { now }).deadline).toBe('2026-12-11')
  })

  it('{sem prazo} e {no deadline} somem do título; chaves soltas ficam', () => {
    expect(parseQuickAdd('Ideia {sem prazo}', { now })).toMatchObject({ content: 'Ideia', deadline: null })
    expect(parseQuickAdd('Ideia {no deadline}', { now })).toMatchObject({ content: 'Ideia', deadline: null })
    expect(parseQuickAdd('Objeto {chave} JSON', { now })).toMatchObject({ content: 'Objeto {chave} JSON', deadline: null })
  })

  it('a recorrência não vale como prazo; a hora é descartada', () => {
    expect(parseQuickAdd('X {toda segunda}', { now }).deadline).toBeNull()
    expect(parseQuickAdd('X {amanhã às 15h}', { now }).deadline).toBe('2026-12-07')
  })
})

describe('duração no quick add (E43c)', () => {
  const now = new Date(2026, 11, 4, 10, 0)

  it('for, por e colchetes, em minutos e horas', () => {
    expect(parseQuickAdd('Escrever relatório for 1h', { now })).toMatchObject({ content: 'Escrever relatório', durationAmount: 60 })
    expect(parseQuickAdd('Ler for 1h 30m', { now }).durationAmount).toBe(90)
    expect(parseQuickAdd('Ler por 30min', { now })).toMatchObject({ content: 'Ler', durationAmount: 30 })
    expect(parseQuickAdd('Treino por 2 horas', { now }).durationAmount).toBe(120)
    expect(parseQuickAdd('Ligar [45m]', { now })).toMatchObject({ content: 'Ligar', durationAmount: 45 })
    expect(parseQuickAdd('Nada sem duração', { now })).toMatchObject({ content: 'Nada', durationAmount: null })
  })

  it('intervalo de horas: hora de início e duração', () => {
    const parsed = parseQuickAdd('Reunião amanhã 9:30-10:00', { now })
    expect(parsed.content).toBe('Reunião')
    expect(parsed.durationAmount).toBe(30)
    expect(new Date(parsed.dueDatetime!).getHours()).toBe(9)
    expect(new Date(parsed.dueDatetime!).getMinutes()).toBe(30)
    const evening = parseQuickAdd('Jantar das 21:00 às 22:30', { now })
    expect(evening.durationAmount).toBe(90)
    expect(new Date(evening.dueDatetime!).getHours()).toBe(21)
  })

  it('fora dos limites, ou o fim de uma recorrência, não é duração', () => {
    expect(parseQuickAdd('Maratona for 25h', { now }).durationAmount).toBeNull()
    expect(parseQuickAdd('Remédio todo dia por 3 meses', { now }).durationAmount).toBeNull()
  })
})
