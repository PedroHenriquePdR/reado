import { describe, expect, it, vi } from 'vitest'
import { localTimeZone } from '@shared/date'
import { formatClock, resetDateFormatters } from './format'
import { createClock, msUntilNextMinute } from './clock'
import { enqueueToast, toastDuration, type ToastMessage } from './toasts'

describe('relógio único (E32.7)', () => {
  it('percebe a troca de fuso ao voltar ao foco no mesmo minuto (E112)', () => {
    let zone = 'America/Sao_Paulo'
    const clock = createClock({
      now: () => new Date(1234),
      zone: () => zone,
      setTimer: () => 1,
      clearTimer: () => {}
    })
    let changes = 0
    const stop = clock.subscribe(() => changes++)
    const before = clock.get()
    zone = 'Asia/Tokyo'
    clock.wake()
    clock.wake()
    expect(changes).toBe(1)
    expect(clock.get()).not.toBe(before)
    stop()
  })

  it('descarta formatadores do fuso anterior antes do aviso (E112)', () => {
    try {
      vi.stubEnv('TZ', 'America/Sao_Paulo')
      const clock = createClock({
        now: () => new Date(1234),
        zone: localTimeZone,
        setTimer: () => 1,
        clearTimer: () => {}
      })
      let text = ''
      const stop = clock.subscribe(() => { text = formatClock(new Date('2026-03-02T00:00:00Z'), '24') })
      expect(formatClock(new Date('2026-03-02T12:00:00Z'), '24')).toBe('09:00')
      vi.stubEnv('TZ', 'Asia/Tokyo')
      clock.wake()
      stop()
      expect(text).toBe('09:00')
    } finally {
      vi.unstubAllEnvs()
      resetDateFormatters()
    }
  })

  it('calcula quanto falta para o próximo minuto', () => {
    expect(msUntilNextMinute(new Date(2026, 11, 4, 10, 0, 30, 500))).toBe(29_500)
    expect(msUntilNextMinute(new Date(2026, 11, 4, 10, 0, 0, 0))).toBe(60_000)
  })

  it('um timer só, avisa uma vez por minuto e para sem assinantes', () => {
    let now = new Date(2026, 11, 4, 10, 0, 30)
    const timers: Array<{ run: () => void; ms: number }> = []
    let cleared = 0
    const clock = createClock({
      now: () => now,
      setTimer: (run, ms) => {
        timers.push({ run, ms })
        return timers.length
      },
      clearTimer: () => {
        cleared += 1
      }
    })
    let first = 0
    let second = 0
    const offFirst = clock.subscribe(() => (first += 1))
    const offSecond = clock.subscribe(() => (second += 1))
    expect(timers).toHaveLength(1)
    expect(timers[0].ms).toBe(30_025)

    now = new Date(2026, 11, 4, 10, 1, 0, 25)
    timers[0].run()
    expect([first, second]).toEqual([1, 1])
    expect(clock.get()).toBe(now)

    // Waking in the same minute changes nothing; after sleep it catches up.
    clock.wake()
    expect(first).toBe(1)
    now = new Date(2026, 11, 4, 12, 30)
    clock.wake()
    expect(first).toBe(2)

    offFirst()
    offSecond()
    expect(cleared).toBe(1)
  })
})

describe('fila de toasts (E31h)', () => {
  const toast = (id: number, message: string, kind: ToastMessage['kind'] = 'success'): ToastMessage => ({
    id,
    kind,
    message
  })

  it('mantém os 3 mais recentes', () => {
    let queue: ToastMessage[] = []
    for (let id = 1; id <= 4; id += 1) queue = enqueueToast(queue, toast(id, `Aviso ${id}`))
    expect(queue.map((item) => item.id)).toEqual([2, 3, 4])
  })

  it('a mesma mensagem substitui a anterior em vez de empilhar', () => {
    const queue = enqueueToast(
      [toast(1, 'Salvo'), toast(2, 'Erro', 'error')],
      toast(3, 'Salvo')
    )
    expect(queue.map((item) => item.id)).toEqual([2, 3])
  })

  it('erro e toast com ação ficam mais tempo', () => {
    expect(toastDuration({ kind: 'success' })).toBeLessThan(toastDuration({ kind: 'error' }))
    expect(toastDuration({ kind: 'success', action: { label: 'Desfazer', run: () => {} } })).toBe(8_000)
  })
})
