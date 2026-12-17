import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from '@shared/parser'
import { mergePastedLine } from './taskText'
import { DURATION_CHOICES } from './duration'
import {
  clockMinute, durationUntil, endText, minuteText, parseDuration, parseTime, quarterHours, startTime, timePatch
} from './timeEditor'

describe('Duração no seletor (E146)', () => {
  it('oferece 49 durações positivas até a última meia hora', () => {
    expect(DURATION_CHOICES).toHaveLength(49)
    expect(DURATION_CHOICES.slice(2)).toEqual([45, ...Array.from({ length: 46 }, (_, n) => 60 + 30 * n)])
  })

  it('herda, substitui ou limpa a duração conforme cada linha colada', () => {
    const base = parseQuickAdd('Café por 45min')
    const merged = (line: string) => mergePastedLine(parseQuickAdd(line), base).durationAmount
    expect(merged('Ovos')).toBe(45)
    expect(merged('Pão por 10min')).toBe(10)
    expect(merged('Queijo sem duração')).toBeNull()
    expect(merged('Tea no duration')).toBeNull()
  })
})

describe('Hora e término (E146)', () => {
  it('lê o campo inteiro e desfaz a formatação em todos os minutos', () => {
    for (const format of ['12', '24'] as const) {
      const minutes = Array.from({ length: 1440 }, (_, minute) => minute)
      expect(minutes.map(minute => parseTime(minuteText(minute, format)))).toEqual(minutes)
    }
    expect(['815', '0815', '8h15', '8:15 am'].map(parseTime)).toEqual(Array(4).fill(495))
    expect(parseTime('12 AM')).toBe(0)
    expect(parseTime('12 pm')).toBe(720)
    expect(parseTime('')).toBeNull()
    for (const invalid of ['24:01', 'pm', '24h', '7:', '-7', '12:60', '14 am', '0 pm', '23:00!']) {
      expect(parseTime(invalid)).toBeUndefined()
    }
  })

  it('distingue retirar de invalidar uma duração', () => {
    const read = (value: string) => parseDuration(value, 'Sem duração')
    expect(['1h30', '1:30', '90', '90m', '1h 30min'].map(read)).toEqual(Array(5).fill(90))
    expect(read('23:59')).toBe(1439)
    expect(read('Sem duração')).toBeNull()
    expect(read('')).toBeNull()
    for (const invalid of ['-', '-2', '1:6', '3h61m', '24h', '90abc', '2d', '0', '1440']) {
      expect(read(invalid)).toBeUndefined()
    }
  })

  it('faz a volta da lista sem duplicar a meia-noite', () => {
    const list = quarterHours(new Date(2026, 11, 20, 23, 53))
    expect(list[0]).toBe(0)
    expect(list.at(-1)).toBe(1425)
    expect(new Set(list).size).toBe(96)
  })

  it('mantém o dia implícito fora da alteração de duração e conserva dias legados', () => {
    const base = { dueDate: null, dueDatetime: null, dueString: null }
    expect(timePatch(base, null, 17)).toEqual({ durationAmount: 17, durationUnit: 'minute' })
    expect(timePatch(base, null, 17, '2028-02-29')).toMatchObject({ dueDate: '2028-02-29' })
    const inDays = { ...base, durationAmount: 2, durationUnit: 'day' as const }
    expect(timePatch(inDays, null, undefined)).toEqual({})
    expect(timePatch(inDays, null, 2)).toEqual({ durationAmount: 2, durationUnit: 'minute' })
    expect(timePatch(inDays, null, null)).toEqual({ durationAmount: null, durationUnit: null })
  })

  it('conserva segundos e o instante da hora escolhida e usa o fim do dia seguinte', () => {
    const original = new Date(2028, 1, 29, 23, 45, 54, 17)
    const base = { dueDatetime: original.toISOString(), dueDate: '2028-02-29', dueString: null }
    const start = startTime(base, base.dueDate, 1425)
    expect(start).toEqual(original)
    expect(durationUntil(start, 1425)).toBeNull()
    expect(durationUntil(start, 30)).toBe(45)
    expect(endText(start, 45, '24')).toBe('00:30')
    expect(timePatch(base, start, 45)).toEqual({ durationAmount: 45, durationUnit: 'minute' })
    expect(timePatch(base, null, 45)).toEqual({ dueDatetime: null, durationAmount: 45, durationUnit: 'minute' })
  })

  it('calcula o término no tempo transcorrido, inclusive na virada para o horário de verão', () => {
    const start = new Date(2030, 2, 10, 1, 45)
    const later = new Date(start.getTime() + 30 * 60_000)
    expect(durationUntil(start, clockMinute(later))).toBe(30)
    if (later.getHours() === 3) expect(durationUntil(start, 135)).toBeUndefined()
  })
})
