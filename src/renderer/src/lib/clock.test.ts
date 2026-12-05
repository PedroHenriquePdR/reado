import { describe, expect, it } from 'vitest'
import { createClock, msUntilNextMinute } from './clock'
import { enqueueToast, toastDuration, type ToastMessage } from './toasts'

describe('relógio único (E32.7)', () => {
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
