import { describe, expect, it } from 'vitest'
import { localDate, localIso, TEST_NOW } from './testing/clock'
import {
  firstOccurrenceOnOrAfter,
  monthlyDayRule,
  nextOccurrence,
  rruleProblem
} from './recurrence'

// TEST_NOW: sexta, 4 dez 2026, 10:00 (horário local de cada fuso de teste).

function localTime(iso: string | null): string {
  if (!iso) return 'sem hora'
  const date = new Date(iso)
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`
}

describe('próxima ocorrência (E8a/b)', () => {
  it('segunda 22h avança para a próxima segunda 22h em qualquer fuso', () => {
    const next = nextOccurrence({
      rrule: 'FREQ=WEEKLY;BYDAY=MO',
      dueDate: '2026-12-07',
      dueDatetime: localIso(2026, 12, 7, 22, 0),
      now: TEST_NOW
    })
    expect(next?.dueDate).toBe('2026-12-14')
    expect(localTime(next?.dueDatetime ?? null)).toBe('22:00')
  })

  it('segunda sem hora continua segunda (antes ia para terça a leste de UTC)', () => {
    const next = nextOccurrence({
      rrule: 'FREQ=WEEKLY;BYDAY=MO',
      dueDate: '2026-12-07',
      dueDatetime: null,
      now: TEST_NOW
    })
    expect(next).toEqual({ dueDate: '2026-12-14', dueDatetime: null, rrule: 'FREQ=WEEKLY;BYDAY=MO' })
  })

  it('tarefa diária atrasada pula para amanhã em vez de outra data passada', () => {
    const next = nextOccurrence({ rrule: 'FREQ=DAILY', dueDate: '2026-11-29', dueDatetime: null, now: TEST_NOW })
    expect(next?.dueDate).toBe('2026-12-05')
  })

  it('vencida hoje vai para amanhã; concluída adiantada avança um passo', () => {
    expect(
      nextOccurrence({ rrule: 'FREQ=DAILY', dueDate: '2026-12-04', dueDatetime: null, now: TEST_NOW })?.dueDate
    ).toBe('2026-12-05')
    expect(
      nextOccurrence({ rrule: 'FREQ=DAILY', dueDate: '2026-12-06', dueDatetime: null, now: TEST_NOW })?.dueDate
    ).toBe('2026-12-07')
  })

  it('mensal dia 15 às 22h mantém o dia e a hora', () => {
    const next = nextOccurrence({
      rrule: 'FREQ=MONTHLY;BYMONTHDAY=15',
      dueDate: '2026-12-15',
      dueDatetime: localIso(2026, 12, 15, 22, 0),
      now: TEST_NOW
    })
    expect(next?.dueDate).toBe('2027-01-15')
    expect(localTime(next?.dueDatetime ?? null)).toBe('22:00')
  })

  it('mantém a hora de parede na virada do horário de verão', () => {
    const next = nextOccurrence({
      rrule: 'FREQ=DAILY',
      dueDate: '2026-03-07',
      dueDatetime: localIso(2026, 3, 7, 0, 30),
      now: localDate(2026, 3, 7, 0, 10)
    })
    expect(next?.dueDate).toBe('2026-03-08')
    expect(localTime(next?.dueDatetime ?? null)).toBe('0:30')
  })
})

describe('fim da série (E8d)', () => {
  it('COUNT decrementa e termina', () => {
    const first = nextOccurrence({ rrule: 'FREQ=DAILY;COUNT=3', dueDate: '2026-12-04', dueDatetime: null, now: TEST_NOW })
    expect(first).toEqual({ dueDate: '2026-12-05', dueDatetime: null, rrule: 'FREQ=DAILY;COUNT=2' })
    expect(
      nextOccurrence({ rrule: 'FREQ=DAILY;COUNT=1', dueDate: '2026-12-04', dueDatetime: null, now: TEST_NOW })
    ).toBeNull()
  })

  it('COUNT desconta as ocorrências puladas por atraso', () => {
    const next = nextOccurrence({ rrule: 'FREQ=DAILY;COUNT=10', dueDate: '2026-12-01', dueDatetime: null, now: TEST_NOW })
    expect(next).toMatchObject({ dueDate: '2026-12-05', rrule: 'FREQ=DAILY;COUNT=6' })
  })

  it('UNTIL no passado encerra a série', () => {
    expect(
      nextOccurrence({
        rrule: 'FREQ=DAILY;UNTIL=20261201T235959Z',
        dueDate: '2026-11-30',
        dueDatetime: null,
        now: TEST_NOW
      })
    ).toBeNull()
  })
})

describe('dia 29–31 (E8e)', () => {
  it('usa o último dia válido do mês', () => {
    const rule = monthlyDayRule(31)
    expect(rule).toBe('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1')
    expect(rruleProblem(rule)).toBeNull()
    const january = localDate(2027, 1, 31, 9, 0)
    const february = nextOccurrence({ rrule: rule, dueDate: '2027-01-31', dueDatetime: null, now: january })
    expect(february?.dueDate).toBe('2027-02-28')
    const march = nextOccurrence({ rrule: rule, dueDate: '2027-02-28', dueDatetime: null, now: localDate(2027, 2, 28) })
    expect(march?.dueDate).toBe('2027-03-31')
    expect(monthlyDayRule(15)).toBe('FREQ=MONTHLY;BYMONTHDAY=15')
  })
})

describe('a partir da conclusão (E8c)', () => {
  it('recomeça o padrão a partir de hoje', () => {
    const next = nextOccurrence({
      rrule: 'FREQ=WEEKLY',
      mode: 'completion',
      dueDate: '2026-11-30',
      dueDatetime: null,
      now: TEST_NOW
    })
    expect(next?.dueDate).toBe('2026-12-11')
  })

  it('COUNT conta conclusões', () => {
    const next = nextOccurrence({ rrule: 'FREQ=DAILY;COUNT=2', mode: 'completion', dueDate: '2026-12-01', dueDatetime: null, now: TEST_NOW })
    expect(next).toMatchObject({ dueDate: '2026-12-05', rrule: 'FREQ=DAILY;COUNT=1' })
    expect(
      nextOccurrence({ rrule: 'FREQ=DAILY;COUNT=1', mode: 'completion', dueDate: '2026-12-05', dueDatetime: null, now: TEST_NOW })
    ).toBeNull()
  })
})

describe('primeira ocorrência (E8g)', () => {
  it('a partir de hoje, inclusive', () => {
    expect(firstOccurrenceOnOrAfter({ rrule: 'FREQ=WEEKLY;BYDAY=MO', now: TEST_NOW })).toEqual({
      dueDate: '2026-12-07',
      dueDatetime: null
    })
    expect(firstOccurrenceOnOrAfter({ rrule: 'FREQ=WEEKLY;BYDAY=FR', now: TEST_NOW })?.dueDate).toBe(
      '2026-12-04'
    )
    expect(firstOccurrenceOnOrAfter({ rrule: monthlyDayRule(31), now: TEST_NOW })?.dueDate).toBe(
      '2026-12-31'
    )
    const withTime = firstOccurrenceOnOrAfter({ rrule: 'FREQ=DAILY', now: TEST_NOW, time: { hour: 7, minute: 15 } })
    expect(localTime(withTime?.dueDatetime ?? null)).toBe('7:15')
  })

  it('regra inválida não avança', () => {
    // Hourly became valid in E48b; minutes are still refused.
    expect(nextOccurrence({ rrule: 'FREQ=MINUTELY', dueDate: '2026-12-04', dueDatetime: null, now: TEST_NOW })).toBeNull()
  })
})

/** Plan E48b: "a cada N horas" / "every N hours", from the task's time. */
describe('recorrência por hora (E48b)', () => {
  it('avança N horas a partir do horário da tarefa, sempre para o futuro', () => {
    const now = new Date(2026, 11, 7, 10, 30)
    const due = new Date(2026, 11, 7, 9, 0).toISOString()
    const next = nextOccurrence({ dueDate: '2026-12-07', dueDatetime: due, rrule: 'FREQ=HOURLY;INTERVAL=3', now })
    expect(next?.dueDatetime).toBe(new Date(2026, 11, 7, 12, 0).toISOString())
    expect(next?.dueDate).toBe('2026-12-07')
    // Past midnight, the day follows.
    const late = nextOccurrence({ dueDate: '2026-12-07', dueDatetime: new Date(2026, 11, 7, 23, 0).toISOString(), rrule: 'FREQ=HOURLY;INTERVAL=3', now: new Date(2026, 11, 7, 23, 10) })
    expect(late).toMatchObject({ dueDate: '2026-12-08', dueDatetime: new Date(2026, 11, 8, 2, 0).toISOString() })
  })

  it('a partir da conclusão (every!): N horas depois de agora', () => {
    const now = new Date(2026, 11, 7, 10, 30)
    const next = nextOccurrence({ dueDate: '2026-12-07', dueDatetime: new Date(2026, 11, 7, 9, 0).toISOString(), rrule: 'FREQ=HOURLY;INTERVAL=2', mode: 'completion', now })
    expect(next?.dueDatetime).toBe(new Date(2026, 11, 7, 12, 30).toISOString())
  })

  it('a regra por hora é válida; minuto e segundo continuam recusados', () => {
    expect(rruleProblem('FREQ=HOURLY;INTERVAL=3')).toBeNull()
    expect(rruleProblem('FREQ=MINUTELY')).not.toBeNull()
  })
})

/** "every 3 workday" (Todoist help): every 3 working days from the date. */
describe('de N em N dias úteis (E48b)', () => {
  const rule = 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR'
  it('pula N dias úteis, sem contar sábado e domingo', () => {
    // Monday 7th → Thursday 10th → Tuesday 15th.
    const monday = new Date(2026, 11, 7, 10)
    expect(nextOccurrence({ dueDate: '2026-12-07', dueDatetime: null, rrule: rule, now: monday })?.dueDate).toBe('2026-12-10')
    expect(nextOccurrence({ dueDate: '2026-12-10', dueDatetime: null, rrule: rule, now: new Date(2026, 11, 10, 10) })?.dueDate).toBe('2026-12-15')
  })
  it('atrasada vai para o futuro; com every!, conta de hoje', () => {
    // The series stays anchored at its date (12-01, 12-04, 12-09…), as the other rules.
    expect(nextOccurrence({ dueDate: '2026-12-01', dueDatetime: null, rrule: rule, now: new Date(2026, 11, 7, 10) })?.dueDate).toBe('2026-12-09')
    expect(nextOccurrence({ dueDate: '2026-12-01', dueDatetime: null, rrule: rule, mode: 'completion', now: new Date(2026, 11, 11, 10) })?.dueDate).toBe('2026-12-16')
  })
})

describe('dias úteis com limites (E108)', () => {
  const friday = { dueDate: '2026-12-04', dueDatetime: null, now: TEST_NOW }
  const rule = 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR'
  it('aplica o intervalo de dias úteis antes de verificar o limite', () => {
    expect(nextOccurrence({ ...friday, rrule: rule + ';UNTIL=20261209T235959Z' })?.dueDate).toBe('2026-12-09')
    expect(nextOccurrence({ ...friday, rrule: rule + ';UNTIL=20261208T235959Z' })).toBeNull()
  })
  it('desconta as ocorrências vencidas de uma série finita', () => {
    const late = { ...friday, now: new Date(2026, 11, 9, 12) }
    expect(nextOccurrence({ ...late, rrule: rule + ';COUNT=2' })).toBeNull()
    expect(nextOccurrence({ ...late, rrule: rule + ';COUNT=3' })).toMatchObject({
      dueDate: '2026-12-14', rrule: rule + ';COUNT=1'
    })
  })
})

it('inicia uma série em dias úteis no primeiro dia válido (E108)', () => {
  expect(firstOccurrenceOnOrAfter({ rrule: 'FREQ=DAILY;INTERVAL=3;BYDAY=MO,TU,WE,TH,FR', now: localDate(2026, 12, 12) })?.dueDate)
    .toBe('2026-12-14')
})

describe('séries por hora no limite (E132)', () => {
  const base = {
    dueDate: '2026-12-31', dueDatetime: localIso(2026, 12, 31, 18, 15),
    now: localDate(2026, 12, 31, 23, 42)
  }
  const everyTwo = 'FREQ=HOURLY;INTERVAL=2'

  it('desconta as ocorrências da data marcada, inclusive ao virar o ano', () => {
    expect(nextOccurrence({ ...base, rrule: everyTwo + ';COUNT=3' })).toBeNull()
    expect(nextOccurrence({ ...base, rrule: everyTwo + ';COUNT=4' })).toEqual({
      dueDate: '2027-01-01', dueDatetime: localIso(2027, 1, 1, 0, 15), rrule: everyTwo + ';COUNT=1'
    })
  })

  it('ao concluir no minuto de uma ocorrência pulada, procura o horário seguinte', () => {
    const now = localDate(2026, 12, 31, 22, 15)
    expect(nextOccurrence({ ...base, now, rrule: everyTwo + ';COUNT=3' })).toBeNull()
    const early = nextOccurrence({ ...base, now: localDate(2026, 12, 31, 16, 15), rrule: everyTwo + ';COUNT=3' })
    expect(early).toMatchObject({ dueDatetime: localIso(2026, 12, 31, 20, 15), rrule: everyTwo + ';COUNT=2' })
  })

  it('conta conclusões e conserva o minuto quando a série recomeça ao concluir', () => {
    expect(nextOccurrence({ ...base, mode: 'completion', rrule: everyTwo + ';COUNT=4' })).toEqual({
      dueDate: '2027-01-01', dueDatetime: localIso(2027, 1, 1, 1, 42), rrule: everyTwo + ';COUNT=3'
    })
    expect(nextOccurrence({ ...base, mode: 'completion', rrule: everyTwo + ';COUNT=1' })).toBeNull()
  })

  it('aceita o próprio limite de hora e não atravessa um limite anterior', () => {
    const end = everyTwo + ';UNTIL=20270101T001500Z'
    expect(nextOccurrence({ ...base, rrule: end })?.dueDatetime).toBe(localIso(2027, 1, 1, 0, 15))
    expect(nextOccurrence({ ...base, rrule: everyTwo + ';UNTIL=20270101T001459Z' })).toBeNull()
  })

  it('respeita dias restritos ao avançar a contagem de uma regra importada', () => {
    const rule = everyTwo + ';BYDAY=TH,MO'
    const next = nextOccurrence({ ...base, rrule: rule + ';COUNT=4' })
    expect(next).toEqual({
      dueDate: '2027-01-04', dueDatetime: localIso(2027, 1, 4, 0, 15), rrule: rule + ';COUNT=1'
    })
    expect(nextOccurrence({ ...base, rrule: rule + ';COUNT=3' })).toBeNull()
  })

  it('mede o intervalo pelo relógio local na troca de horário de verão', () => {
    const next = nextOccurrence({
      dueDate: '2026-03-07', dueDatetime: localIso(2026, 3, 7, 23, 30),
      now: localDate(2026, 3, 8, 1, 46), rrule: everyTwo + ';COUNT=5'
    })
    expect(next).toEqual({
      dueDate: '2026-03-08', dueDatetime: localIso(2026, 3, 8, 3, 30), rrule: everyTwo + ';COUNT=3'
    })
  })
})

describe('limites de regras informadas (E132)', () => {
  it('rejeita formas que não permitem descontar uma ocorrência com segurança', () => {
    for (const value of ['+2', '2,4', '2x', '-1', '0', '1.5', '1;COUNT=2', '9007199254740992']) {
      expect(rruleProblem('FREQ=DAILY;COUNT=' + value), value).not.toBeNull()
    }
    expect(rruleProblem('FREQ=DAILY;COUNT=2')).toBeNull()
  })

  it('rejeita fim impossível em vez de converter para o mês seguinte', () => {
    for (const value of ['20260230', '20260229T120000Z', '20261201T240000Z', '20260101;UNTIL=20260202']) {
      expect(rruleProblem('FREQ=DAILY;UNTIL=' + value), value).not.toBeNull()
    }
    expect(rruleProblem('FREQ=DAILY;UNTIL=20280229T235959Z')).toBeNull()
  })

  it('o último dia inclui a hora da tarefa quando a regra indica só uma data', () => {
    const entry = {
      dueDate: '2026-12-31', dueDatetime: localIso(2026, 12, 31, 11, 30),
      now: localDate(2026, 12, 31), rrule: 'FREQ=DAILY;UNTIL=20270101'
    }
    const next = nextOccurrence(entry)
    expect(next?.dueDatetime).toBe(localIso(2027, 1, 1, 11, 30))
    expect(nextOccurrence({ ...entry, ...next, now: localDate(2027, 1, 1) })).toBeNull()
  })
})

it('E132 ao criar no próprio dia final, o limite sem hora inclui a tarde', () => {
  const now = localDate(2028, 2, 29, 8)
  const time = { hour: 16, minute: 30 }
  expect(firstOccurrenceOnOrAfter({ rrule: 'FREQ=DAILY;UNTIL=20280229', time, now })).toEqual({
    dueDate: '2028-02-29', dueDatetime: localIso(2028, 2, 29, 16, 30)
  })
  expect(firstOccurrenceOnOrAfter({ rrule: 'FREQ=DAILY;UNTIL=20280229T162959Z', time, now })).toBeNull()
})

describe('séries ajustadas ou importadas (E132)', () => {
  it('aceita uma única regra e nenhuma cláusula que o motor não consiga construir', () => {
    for (const rule of [
      'FREQ=HOURLY\nCOUNT=+2', 'FREQ=DAILY\r\nUNTIL=20260230',
      'EXRULE:FREQ=DAILY', 'FREQ=HOURLY;BYSETPOS=0', 'FREQ=HOURLY;BYDAY=XX'
    ]) {
      expect(rruleProblem(rule), rule).not.toBeNull()
      expect(nextOccurrence({ now: TEST_NOW, rrule: rule, dueDate: '2026-12-04', dueDatetime: null })).toBeNull()
    }
    expect(rruleProblem('RRULE:FREQ=HOURLY;INTERVAL=2;COUNT=4')).toBeNull()
  })

  it('conta o dia escolhido mesmo fora dos dias da semana da regra', () => {
    const dueDate = '2026-12-08'
    const now = localDate(2026, 12, 8, 10, 0)
    const dueDatetime = now.toISOString()
    for (const freq of ['WEEKLY', 'HOURLY']) {
      const prefix = 'FREQ=' + freq + ';BYDAY=MO;COUNT='
      const item = { dueDate, dueDatetime, now }
      expect(nextOccurrence({ ...item, rrule: prefix + '1' })).toBeNull()
      expect(nextOccurrence({ ...item, rrule: prefix + '2' })).toMatchObject({ dueDate: '2026-12-14', rrule: prefix + '1' })
      expect(nextOccurrence({ ...item, now: localDate(2026, 12, 14, 10, 20), rrule: prefix + '2' })).toBeNull()
    }
  })

  it('respeita o instante civil final inclusive se a mudança de fuso pula uma hora', () => {
    const wall = localDate(2026, 3, 8, 2, 30)
    const adjusted = wall.getHours() > 2
    for (const freq of ['HOURLY', 'DAILY']) {
      const hourly = freq === 'HOURLY'
      const item = {
        dueDate: hourly ? '2026-03-08' : '2026-03-07',
        dueDatetime: hourly ? localIso(2026, 3, 8, 1, 30) : localIso(2026, 3, 7, 2, 30),
        now: hourly ? localDate(2026, 3, 8, 1, 40) : localDate(2026, 3, 7, 10)
      }
      const prefix = 'FREQ=' + freq + ';UNTIL=20260308T'
      expect(nextOccurrence({ ...item, rrule: prefix + '030000Z' })?.dueDatetime ?? null)
        .toBe(adjusted ? null : wall.toISOString())
      expect(nextOccurrence({ ...item, rrule: prefix + '033000Z' })?.dueDatetime).toBe(wall.toISOString())
    }
    const first = firstOccurrenceOnOrAfter({
      rrule: 'FREQ=DAILY;UNTIL=20260308T030000Z', now: localDate(2026, 3, 8), time: { hour: 2, minute: 30 }
    })
    expect(first?.dueDatetime ?? null).toBe(adjusted ? null : wall.toISOString())
  })
})

describe('hora civil na passagem de março e segundos importados (E132)', () => {
  it('não esgota a série antes de uma hora que precisou avançar na lacuna', () => {
    const dueDatetime = localIso(2026, 3, 8, 1, 30)
    const gap = localDate(2026, 3, 8, 2, 30).getHours() > 2
    for (const suffix of ['', ';BYDAY=SU']) {
      const next = (hour: number, minute: number) => nextOccurrence({
        dueDate: '2026-03-08', dueDatetime, now: localDate(2026, 3, 8, hour, minute),
        rrule: 'FREQ=HOURLY;COUNT=2' + suffix
      })
      expect(next(1, 59)?.dueDatetime).toBe(localIso(2026, 3, 8, 2, 30))
      expect(next(3, 5)?.dueDatetime ?? null).toBe(gap ? localIso(2026, 3, 8, 3, 30) : null)
      expect(next(3, 30)).toBeNull()
    }
  })

  it('uma data limite exata mantém a precisão dos segundos da tarefa', () => {
    const make = (day: number) => new Date(2026, 11, day, 9, 0, 45).toISOString()
    const base = { dueDate: '2026-12-04', dueDatetime: make(4), now: TEST_NOW }
    expect(nextOccurrence({ ...base, rrule: 'FREQ=DAILY;UNTIL=20261205T090000Z' })).toBeNull()
    expect(nextOccurrence({ ...base, rrule: 'FREQ=DAILY;UNTIL=20261205T090045Z' })?.dueDatetime).toBe(make(5))
  })
})

describe('instantes efetivos da série (E132)', () => {
  it('o mesmo instante após a lacuna não consome dois lugares na contagem', () => {
    const now = localDate(2026, 3, 8, 3, 31)
    const gap = localDate(2026, 3, 8, 2, 30).getHours() > 2
    for (const suffix of ['', ';BYDAY=SU']) {
      const base = {
        dueDate: '2026-03-08', dueDatetime: localIso(2026, 3, 8, 1, 30), now,
        rrule: 'FREQ=HOURLY;COUNT=3' + suffix
      }
      const advanced = nextOccurrence(base)
      expect(advanced?.dueDatetime ?? null).toBe(gap ? localIso(2026, 3, 8, 4, 30) : null)
      const previous = nextOccurrence({ ...base, now: localDate(2026, 3, 8, 1, 59) })!
      expect(advanced).toEqual(nextOccurrence({ ...previous, now }))
    }
  })

  it('o fim indicado apenas por uma data inclui o último milissegundo do dia', () => {
    const instant = (day: number) => new Date(2026, 11, day, 23, 59, 59, 999).toISOString()
    const base = { dueDatetime: instant(4), dueDate: '2026-12-04', now: TEST_NOW }
    expect(nextOccurrence({ ...base, rrule: 'FREQ=DAILY;UNTIL=20261205' })?.dueDatetime).toBe(instant(5))
    expect(nextOccurrence({ ...base, rrule: 'FREQ=DAILY;UNTIL=20261205T235958Z' })).toBeNull()
  })
})
