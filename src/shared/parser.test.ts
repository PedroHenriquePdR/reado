import { describe, expect, it } from 'vitest'
import { parseDue, parseQuickAdd } from './parser'

const NOW = new Date(2026, 11, 4, 10, 0, 0) // sexta-feira, 4 de dezembro de 2026

describe('parseQuickAdd', () => {
  it('extrai data, hora, etiqueta, prioridade e projeto', () => {
    const parsed = parseQuickAdd('Comprar leite amanhã às 18h @mercado p2 #Pessoal', {
      now: NOW,
      projects: [{ id: 'proj-1', name: 'Pessoal' }]
    })

    expect(parsed.content).toBe('Comprar leite')
    expect(parsed.dueDate).toBe('2026-12-05')
    expect(parsed.dueDatetime).not.toBeNull()
    expect(new Date(parsed.dueDatetime as string).getHours()).toBe(18)
    expect(parsed.priority).toBe(2)
    expect(parsed.labelNames).toEqual(['mercado'])
    expect(parsed.projectId).toBe('proj-1')
    expect(parsed.projectName).toBe('Pessoal')
  })

  it('resolve projeto pelo nome sem diferenciar acentos e caixa', () => {
    const parsed = parseQuickAdd('Organizar arquivo #trabalho', {
      now: NOW,
      projects: [{ id: 'proj-2', name: 'Trabalho' }]
    })
    expect(parsed.projectId).toBe('proj-2')
    expect(parsed.content).toBe('Organizar arquivo')
  })

  it('reconhece recorrência semanal com dia da semana', () => {
    const parsed = parseQuickAdd('Revisar proposta toda sexta às 15h', { now: NOW })
    expect(parsed.content).toBe('Revisar proposta')
    expect(parsed.recurrence).toBe('FREQ=WEEKLY;BYDAY=FR')
    expect(parsed.dueDate).toBe('2026-12-04')
    expect(new Date(parsed.dueDatetime as string).getHours()).toBe(15)
  })

  it('reconhece recorrência com intervalo', () => {
    const parsed = parseQuickAdd('Pagar fornecedor a cada 2 semanas', { now: NOW })
    expect(parsed.recurrence).toBe('FREQ=WEEKLY;INTERVAL=2')
    expect(parsed.content).toBe('Pagar fornecedor')
  })

  it('interpreta datas relativas', () => {
    const parsed = parseQuickAdd('Enviar relatório em 3 dias', { now: NOW })
    expect(parsed.dueDate).toBe('2026-12-07')
    expect(parsed.content).toBe('Enviar relatório')
  })

  it('interpreta próximo dia da semana', () => {
    const parsed = parseQuickAdd('Reunião segunda 10h', { now: NOW })
    expect(parsed.dueDate).toBe('2026-12-07')
    expect(new Date(parsed.dueDatetime as string).getHours()).toBe(10)
    expect(parsed.content).toBe('Reunião')
  })

  it('não confunde o conteúdo com os tokens', () => {
    const parsed = parseQuickAdd('Ler 20 páginas @lazer p4', { now: NOW })
    expect(parsed.content).toBe('Ler 20 páginas')
    expect(parsed.priority).toBe(4)
    expect(parsed.labelNames).toEqual(['lazer'])
    expect(parsed.dueDate).toBeNull()
  })

  it('retorna conteúdo vazio quando só há data', () => {
    const parsed = parseQuickAdd('amanhã', { now: NOW })
    expect(parsed.content).toBe('')
    expect(parsed.dueDate).toBe('2026-12-05')
  })

  it('interpreta horas relativas e meia hora', () => {
    const inTwoHours = parseQuickAdd('Ligar para cliente em 2 horas', { now: NOW })
    expect(inTwoHours.content).toBe('Ligar para cliente')
    expect(inTwoHours.dueDate).toBe('2026-12-04')
    expect(new Date(inTwoHours.dueDatetime as string).getHours()).toBe(12)

    const halfHour = parseQuickAdd('Reunião em meia hora', { now: NOW })
    expect(halfHour.content).toBe('Reunião')
    expect(new Date(halfHour.dueDatetime as string).getMinutes()).toBe(30)
  })

  it('interpreta próxima semana, próximo mês e fim de semana', () => {
    // "Next week" is next Monday by default, as the original (plan E50b).
    expect(parseQuickAdd('Planejar viagem semana que vem', { now: NOW }).dueDate).toBe(
      '2026-12-07'
    )
    expect(parseQuickAdd('Renovar domínio próximo mês', { now: NOW }).dueDate).toBe(
      '2027-01-04'
    )
    expect(parseQuickAdd('Caminhar fim de semana', { now: NOW }).dueDate).toBe('2026-12-05')
  })

  it('reconhece dias úteis', () => {
    const parsed = parseQuickAdd('Revisar contrato todo dia útil', { now: NOW })
    expect(parsed.content).toBe('Revisar contrato')
    expect(parsed.recurrence).toBe('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR')
    expect(parsed.dueDate).toBe('2026-12-04')
  })

  it('"todo mês dia 31" usa o último dia válido e começa no dia 31 deste mês', () => {
    const parsed = parseQuickAdd('Pagar aluguel todo mês dia 31', { now: NOW })
    expect(parsed.content).toBe('Pagar aluguel')
    expect(parsed.recurrence).toBe('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
    expect(parsed.dueDate).toBe('2026-12-31')
    const fifteen = parseQuickAdd('Fatura todo mês dia 15', { now: NOW })
    expect(fifteen.recurrence).toBe('FREQ=MONTHLY;BYMONTHDAY=15')
    expect(fifteen.dueDate).toBe('2026-12-15')
  })
})

describe('parseDue (E13b)', () => {
  it('entende dia, hora e recorrência e devolve o resto do texto', () => {
    expect(parseDue('amanhã 15h', { now: NOW })).toMatchObject({
      dueDate: '2026-12-05',
      dueDatetime: new Date(2026, 11, 5, 15, 0).toISOString(),
      recurrence: null,
      rest: '',
      clear: false
    })
    expect(parseDue('toda segunda', { now: NOW })).toMatchObject({
      dueDate: '2026-12-07',
      recurrence: 'FREQ=WEEKLY;BYDAY=MO',
      rest: ''
    })
    expect(parseDue('Ligar amanhã', { now: NOW })).toMatchObject({ dueDate: '2026-12-05', rest: 'Ligar' })
  })

  it('hora sozinha cai na data-base, não em hoje', () => {
    expect(parseDue('às 15h', { now: NOW, baseDate: '2026-12-10' }).dueDatetime).toBe(
      new Date(2026, 11, 10, 15, 0).toISOString()
    )
    expect(parseDue('às 15h', { now: NOW }).dueDate).toBe('2026-12-04')
  })

  it('"sem data" pede para limpar; texto sem data não acha nada', () => {
    expect(parseDue('Sem data', { now: NOW })).toMatchObject({ clear: true, dueDate: null })
    expect(parseDue('no date', { now: NOW }).clear).toBe(true)
    expect(parseDue('qualquer coisa', { now: NOW })).toMatchObject({ dueDate: null, clear: false })
  })

  it('no quick add, "sem data" sozinho continua sendo o título', () => {
    expect(parseQuickAdd('sem data', { now: NOW })).toMatchObject({
      content: 'sem data',
      dueDate: null
    })
  })
})

describe('precisão do parser (E33)', () => {
  const projects = [{ id: 'p1', name: 'Meu Projeto' }]
  const parse = (text: string, extra: { baseDate?: string } = {}) =>
    parseQuickAdd(text, { now: NOW, projects, ...extra })

  it.each([
    ['Reunião toda terça', 'Reunião', 'FREQ=WEEKLY;BYDAY=TU'],
    ['Academia todas as segundas', 'Academia', 'FREQ=WEEKLY;BYDAY=MO'],
    ['Feira todos os sábados', 'Feira', 'FREQ=WEEKLY;BYDAY=SA'],
    ['Regar toda quarta-feira', 'Regar', 'FREQ=WEEKLY;BYDAY=WE']
  ])('recorrência: "%s"', (text, content, rule) => {
    expect(parse(text)).toMatchObject({ content, recurrence: rule })
  })

  it.each([
    ['Ligar depois de amanhã', 'Ligar', '2026-12-06'],
    ['Festa próximo sábado', 'Festa', '2026-12-05'],
    ['Feira no sábado', 'Feira', '2026-12-05'],
    ['Cinema neste domingo', 'Cinema', '2026-12-06']
  ])('data: "%s"', (text, content, dueDate) => {
    expect(parse(text)).toMatchObject({ content, dueDate })
  })

  it('hora certa do chrono: "amanhã ao meio-dia"', () => {
    expect(parse('Almoço amanhã ao meio-dia')).toMatchObject({
      content: 'Almoço',
      dueDate: '2026-12-05',
      dueDatetime: new Date(2026, 11, 5, 12, 0).toISOString()
    })
  })

  it('hora sozinha cai na data padrão do composer', () => {
    expect(parse('Revisar às 15h', { baseDate: '2026-12-10' }).dueDatetime).toBe(
      new Date(2026, 11, 10, 15, 0).toISOString()
    )
  })

  it.each([
    'Viagem de 2 semanas',
    'Lavar as 2 toalhas',
    '2h de leitura',
    'Tomar café da manhã',
    'Jantar à noite',
    'Ter paciência',
    'Comer 1/2 pizza'
  ])('não vira data, hora nem recorrência: "%s"', (text) => {
    expect(parse(text)).toMatchObject({
      content: text,
      dueDate: null,
      dueDatetime: null,
      recurrence: null
    })
  })

  it.each([
    ['Academia toda segunda e quarta', 'Academia', 'FREQ=WEEKLY;BYDAY=MO,WE', '2026-12-07'],
    ['Yoga todas as terças e quintas', 'Yoga', 'FREQ=WEEKLY;BYDAY=TU,TH', '2026-12-08'],
    ['Run every monday and thursday', 'Run', 'FREQ=WEEKLY;BYDAY=MO,TH', '2026-12-07'],
    ['Regar de 3 em 3 dias', 'Regar', 'FREQ=DAILY;INTERVAL=3', '2026-12-04'],
    ['Backup a cada mês', 'Backup', 'FREQ=MONTHLY', '2026-12-04']
  ])('recorrência com lista ou intervalo: "%s"', (text, content, rule, dueDate) => {
    expect(parse(text)).toMatchObject({ content, recurrence: rule, dueDate })
  })

  it.each([
    ['Pagar boleto dia 15', 'Pagar boleto', '2026-12-15'],
    ['Pagar dia 4', 'Pagar', '2026-12-04'],
    ['Pagar dia 3', 'Pagar', '2027-01-03'],
    ['Pagar até o dia 20', 'Pagar', '2026-12-20'],
    ['Prova no dia 10 de março', 'Prova', '2027-03-10'],
    ['Entregar relatório até sexta', 'Entregar relatório', '2026-12-04'],
    ['Comprar pão pra amanhã', 'Comprar pão', '2026-12-05'],
    ['Reunião seg', 'Reunião', '2026-12-07'],
    ['Feriado 1/05', 'Feriado', '2027-05-01']
  ])('dia do mês, "até"/"para" e abreviações: "%s"', (text, content, dueDate) => {
    expect(parse(text)).toMatchObject({ content, dueDate })
  })

  it.each([
    ['Reunião amanhã as 15', 'Reunião', new Date(2026, 11, 5, 15, 0)],
    ['Reunião às 3 da tarde', 'Reunião', new Date(2026, 11, 4, 15, 0)],
    ['Show at noon', 'Show', new Date(2026, 11, 4, 12, 0)],
    ['Call tomorrow at 5pm', 'Call', new Date(2026, 11, 5, 17, 0)],
    ['Entregar até às 18h', 'Entregar', new Date(2026, 11, 4, 18, 0)]
  ])('hora: "%s"', (text, content, at) => {
    expect(parse(text)).toMatchObject({ content, dueDatetime: at.toISOString() })
  })

  it.each([
    ['Lavar as 2 toalhas amanhã', 'Lavar as 2 toalhas', '2026-12-05'],
    ['Roteiro dia 2 da viagem', 'Roteiro dia 2 da viagem', null],
    ['Buy sun cream', 'Buy sun cream', null],
    ['Dom de cantar', 'Dom de cantar', null]
  ])('sem hora inventada: "%s"', (text, content, dueDate) => {
    expect(parse(text)).toMatchObject({ content, dueDate, dueDatetime: null })
  })

  it('#42 não é projeto; aspas aceitam nomes com espaço', () => {
    expect(parse('Issue #42')).toMatchObject({ content: 'Issue #42', projectName: null })
    expect(parse('Plano #"Meu Projeto"')).toMatchObject({ content: 'Plano', projectId: 'p1' })
    expect(parse('Pão @"café da manhã"')).toMatchObject({ content: 'Pão', labelNames: ['café da manhã'] })
  })
})

it('conserva projeto e seção como texto no editor de uma subtarefa (E110)', () => {
  const context = { now: NOW, fixedProject: true, defaultProjectId: 'p' }
  expect(parseQuickAdd('Rever #Hoje amanhã', context)).toMatchObject({ content: 'Rever #Hoje', dueDate: '2026-12-05' })
  for (const text of ['Rever /Amanhã', 'Rever №"Todo dia"', 'Rever #"Dia 1"', 'Detalhe #Novo /Nova', 'Detalhe №"Outro projeto" /Etapa']) {
    expect(parseQuickAdd(text + ' @casa p1', context)).toMatchObject({
      content: text, projectName: null, sectionName: null, labelNames: ['casa'], priority: 1
    })
  }
})

describe('o horário inicial do calendário na Adição rápida (E111)', () => {
  const time = new Date(2026, 11, 8, 10, 15).toISOString()
  const slot = { now: NOW, defaultDueDate: '2026-12-08', defaultDueDatetime: time }

  it('é aplicado antes dos lembretes e também com a leitura inteligente desligada', () => {
    expect(parseQuickAdd('Revisar !30ma', slot)).toMatchObject({
      content: 'Revisar', dueDate: '2026-12-08', dueDatetime: time, reminders: [{ relativeMinutes: 30 }], issues: []
    })
    expect(parseQuickAdd('Amanhã', { ...slot, parseDates: false })).toMatchObject({ content: 'Amanhã', dueDatetime: time })
  })

  it('uma série digitada sem hora mantém o horário no dia calculado', () => {
    expect(parseQuickAdd('Revisão toda segunda', slot)).toMatchObject({
      dueDate: '2026-12-07', dueDatetime: new Date(2026, 11, 7, 10, 15).toISOString(), recurrence: 'FREQ=WEEKLY;BYDAY=MO'
    })
  })

  it('uma hora digitada ou a remoção no seletor têm prioridade', () => {
    expect(parseQuickAdd('Reunião às 13h', slot)).toMatchObject({
      dueDate: '2026-12-08', dueDatetime: new Date(2026, 11, 8, 13).toISOString()
    })
    expect(parseQuickAdd('Reunião', {
      ...slot,
      selectedDue: { dueDate: null, dueDatetime: null, dueString: null, recurrence: null, recurrenceMode: 'due' }
    })).toMatchObject({ dateCleared: true, dueDate: null, dueDatetime: null })
  })
})

describe('Adição rápida com formatação visual (E120)', () => {
  for (const literal of [
    '**Conferir amanhã às 17h p1 @teste #pasta**',
    '_Revisar hoje e amanhã_',
    '~~Ligar às 9h~~',
    '`comando @contato p1 #casa`',
    '[Ler a pauta hoje](https://example.org/pauta)'
  ]) {
    it('mantém literal o trecho formatado ' + literal, () => {
      const item = parseQuickAdd(literal + ' domingo p2 @trabalho', { now: NOW })
      expect(item.content).toBe(literal)
      expect(item.dueDate).toBe('2026-12-06')
      expect(item.priority).toBe(2)
      expect(item.labelNames).toEqual(['trabalho'])
      expect(item.projectName).toBeNull()
      expect(item.dueDatetime).toBeNull()
    })
  }

  it('o prefixo de tarefa sem conclusão não interrompe as regras fora do trecho', () => {
    expect(parseQuickAdd('* **Projeto** amanhã p1', { now: NOW })).toMatchObject({
      content: '* **Projeto**', priority: 1, dueDate: '2026-12-05'
    })
  })
})
