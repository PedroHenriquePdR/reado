import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppSettings, AppSnapshot, Task } from '@shared/types'
import { useAppStore } from './appStore'

const state = useAppStore.getState
const initial = state()
const blue: AppSettings = { ...initial.settings, themePalette: 'blueberry' }
const green: AppSettings = { ...initial.settings, themePalette: 'kale', theme: 'dark' }
const ok = <T>(data: T) => ({ ok: true, data })
const snapshot = (settings: AppSettings): AppSnapshot => ({
  settings, locale: initial.locale, tasks: [{ id: 'nova' } as Task],
  projects: [], sections: [], labels: [], filters: [], templates: [],
  recurringCompletedToday: [], collapsedTaskIds: []
})

function pendingResponse<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(accept => { resolve = accept })
  return { promise, resolve }
}

afterEach(() => {
  useAppStore.setState(initial, true)
  vi.unstubAllGlobals()
})

it('a sequência muda mesmo quando duas gravações têm o mesmo estado dos botões (E129)', () => {
  const first = { canUndo: true, canRedo: false, undoSeq: 8 }
  state().setHistoryStatus(first)
  state().setHistoryStatus({ ...first, undoSeq: 9 })
  expect(state().history.undoSeq).toBe(9)
})

it('arquivar uma seleção obsoleta remove as linhas antigas sem sugerir outro desfazer (E129)', async () => {
  vi.stubGlobal('window', { rea: {
    tasks: { bulk: async () => ok({ count: 0, tasks: [], removedIds: ['nova'], undoSeq: null }) },
    history: { status: async () => ok({ canUndo: true, canRedo: false, undoSeq: 5 }) },
    archive: { list: async () => ok(initial.archiveSnapshot) }
  } })
  useAppStore.setState({ loaded: true, tasks: snapshot(initial.settings).tasks })
  expect(await state().bulkTasks({ action: 'archive', ids: ['nova'] })).toBe(true)
  expect(state().tasks).toEqual([])
  // Flush the async lookup performed by the old undo notification.
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(state().toasts).toEqual([])
})

it('uma leitura pendente não apaga as cópias já confirmadas (E129)', async () => {
  const delayed = pendingResponse<AppSnapshot>()
  const original = snapshot(initial.settings)
  const added = { ...original.tasks[0], id: 'cópia', childOrder: 2 }
  const latest = { ...original, tasks: [...original.tasks, added] }
  const bootstrap = vi.fn().mockReturnValueOnce(delayed.promise.then(ok)).mockResolvedValueOnce(ok(latest))
  vi.stubGlobal('window', { rea: {
    bootstrap,
    tasks: { bulk: async () => ok({ count: 1, tasks: [added], removedIds: [], undoSeq: 3 }) }
  } })
  useAppStore.setState({ loaded: true, tasks: original.tasks })
  const pending = state().refresh()
  expect(await state().bulkTasks({ action: 'duplicate', ids: ['nova'] })).toBe(true)
  expect(state().tasks).toContainEqual(added)
  delayed.resolve(original)
  await pending
  expect(state().tasks.map(task => task.id).sort()).toEqual(['cópia', 'nova'])
})

describe('ordem das respostas de preferências (E127)', () => {
  it.each([true, false])('a segunda gravação é a válida apenas em caso de sucesso (%s)', async (success) => {
    const first = pendingResponse<AppSettings>()
    const update = vi.fn().mockReturnValueOnce(first.promise.then(ok))
      .mockResolvedValueOnce(success ? ok(green) : { ok: false, error: 'Falha simulada' })
    vi.stubGlobal('window', { rea: { settings: { update } } })
    const pending = state().updateSettings({ themePalette: 'blueberry' })
    await state().updateSettings({ themePalette: 'kale', theme: 'dark' })
    first.resolve(blue)
    await pending
    expect(state().settings).toEqual(success ? green : blue)
    expect(state().toasts).toHaveLength(success ? 0 : 1)
  })

  it('uma leitura antiga ainda carrega as tarefas, sem reverter a paleta', async () => {
    const before = pendingResponse<AppSnapshot>()
    vi.stubGlobal('window', { rea: {
      bootstrap: () => before.promise.then(ok),
      settings: { update: async () => ok(blue) }
    } })
    const pending = state().refresh()
    await state().updateSettings({ themePalette: 'blueberry' })
    before.resolve(snapshot(initial.settings))
    await pending
    expect(state().tasks.map(task => task.id)).toEqual(['nova'])
    expect(state().settings).toEqual(blue)
    expect(state().loaded).toBe(true)
  })

  it('uma nova leitura protege as alterações recebidas de outra janela', async () => {
    const before = pendingResponse<AppSettings>()
    vi.stubGlobal('window', { rea: {
      bootstrap: async () => ok(snapshot(green)),
      settings: { update: () => before.promise.then(ok) }
    } })
    const pending = state().updateSettings({ themePalette: 'blueberry' })
    await state().refresh()
    before.resolve(blue)
    await pending
    expect(state().settings).toEqual(green)
  })
})
