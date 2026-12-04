import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parser'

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
    expect(parseQuickAdd('Planejar viagem semana que vem', { now: NOW }).dueDate).toBe(
      '2026-12-11'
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
})
