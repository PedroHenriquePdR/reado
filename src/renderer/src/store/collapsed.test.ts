import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppSnapshot, Task } from '@shared/types'
import { useAppStore } from './appStore'

const state = useAppStore.getState
const initial = state()
const task = { id: 'pai' } as Task
const snapshot = (ids: string[]) => ({
  tasks: [task], projects: [], filters: [], labels: [], templates: [], sections: [],
  settings: initial.settings, locale: initial.locale, recurringCompletedToday: [], collapsedTaskIds: ids
}) satisfies AppSnapshot
const ok = <T>(data: T) => ({ ok: true, data })
function pending<T>() {
  let finish!: (value: T) => void
  const promise = new Promise<T>((resolve) => { finish = resolve })
  return { promise, finish }
}

afterEach(() => {
  useAppStore.setState(initial, true)
  vi.unstubAllGlobals()
})

describe('respostas simultâneas de recolhimento (E116)', () => {
  it('a leitura antiga não desfaz a mais recente nem um clique posterior', async () => {
    const a = pending<ReturnType<typeof snapshot>>()
    const b = pending<ReturnType<typeof snapshot>>()
    const c = pending<ReturnType<typeof snapshot>>()
    const bootstrap = vi.fn().mockReturnValueOnce(a.promise.then(ok)).mockReturnValueOnce(b.promise.then(ok))
      .mockReturnValueOnce(c.promise.then(ok))
    vi.stubGlobal('window', { rea: { bootstrap, tasks: { collapse: async () => ok([]) } } })
    const first = state().refresh()
    const second = state().refresh()
    expect(bootstrap).toHaveBeenCalledTimes(2)
    b.finish(snapshot(['pai']))
    await second
    expect(state().collapsedTaskIds).toEqual(['pai'])
    a.finish({ ...snapshot([]), tasks: [{ ...task, id: 'antiga' }] })
    await first
    expect(state().tasks.map((row) => row.id)).toEqual(['pai'])
    expect(state().collapsedTaskIds).toEqual(['pai'])
    const third = state().refresh()
    state().toggleCollapsed('pai')
    c.finish(snapshot(['pai']))
    await third
    expect(state().collapsedTaskIds).toEqual([])
  })

  it.each(['inicial', 'atualização', 'nenhuma'])('termina a abertura com dois pedidos e falha em %s', async (failed) => {
    const a = pending<ReturnType<typeof snapshot>>()
    const b = pending<ReturnType<typeof snapshot>>()
    const bootstrap = vi.fn().mockReturnValueOnce(a.promise.then((data) =>
      failed === 'inicial' ? { ok: false, error: 'A' } : ok(data)))
      .mockReturnValueOnce(b.promise.then((data) =>
        failed === 'atualização' ? { ok: false, error: 'B' } : ok(data)))
    vi.stubGlobal('window', { rea: { bootstrap } })
    const first = state().initialize()
    const second = state().refresh()
    expect(bootstrap).toHaveBeenCalledTimes(2)
    b.finish(snapshot(['pai']))
    await second
    a.finish({ ...snapshot([]), tasks: [{ ...task, id: 'anterior' }] })
    await first
    expect(state().loaded).toBe(true)
    expect(state().error).toBeNull()
    expect(state().activeView.type).toBe('today')
    expect(state().tasks[0]?.id).toBe(failed === 'atualização' ? 'anterior' : 'pai')
    expect(state().collapsedTaskIds).toEqual(failed === 'atualização' ? [] : ['pai'])
  })

  it('dois cliques enviam duas mudanças e a resposta atrasada não reverte a segunda', async () => {
    const a = pending<string[]>()
    const b = pending<string[]>()
    const collapse = vi.fn().mockReturnValueOnce(a.promise.then(ok)).mockReturnValueOnce(b.promise.then(ok))
    vi.stubGlobal('window', { rea: { tasks: { collapse } } })
    useAppStore.setState({ tasks: [task] })
    state().toggleCollapsed('pai')
    state().toggleCollapsed('pai')
    expect(collapse.mock.calls).toEqual([[{ ids: ['pai'], collapsed: true }], [{ ids: ['pai'], collapsed: false }]])
    b.finish([])
    await new Promise((resolve) => setTimeout(resolve, 0))
    a.finish(['pai'])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(state().collapsedTaskIds).toEqual([])
  })

  it('um erro ao persistir é comunicado e a lista volta ao estado gravado', async () => {
    const bootstrap = vi.fn(async () => ok(snapshot([])))
    const collapse = async () => ({ ok: false, error: 'Falha simulada' })
    vi.stubGlobal('window', { rea: { bootstrap, tasks: { collapse } } })
    useAppStore.setState({ tasks: [task] })
    state().toggleCollapsed('pai')
    expect(state().collapsedTaskIds).toEqual(['pai'])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(bootstrap).toHaveBeenCalledOnce()
    expect(state().collapsedTaskIds).toEqual([])
    expect(state().toasts.at(-1)?.message).toBe('Falha simulada')
  })
})
