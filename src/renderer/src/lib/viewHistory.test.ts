import { describe, expect, it } from 'vitest'
import { EMPTY_VIEW_HISTORY, viewHistoryBack, viewHistoryForward, viewHistoryPush } from './viewHistory'

/** Plan E51d: Alt+← and Alt+→ between views, as the original. */
describe('voltar e avançar entre visões (E51d)', () => {
  it('ir, voltar e avançar; ir para outra visão apaga o avançar', () => {
    let history = viewHistoryPush(EMPTY_VIEW_HISTORY, { type: 'inbox' }, { type: 'today' })
    history = viewHistoryPush(history, { type: 'today' }, { type: 'upcoming' })
    const back = viewHistoryBack(history, { type: 'upcoming' })
    expect(back?.view).toEqual({ type: 'today' })
    const forward = viewHistoryForward(back!.history, { type: 'today' })
    expect(forward?.view).toEqual({ type: 'upcoming' })
    const again = viewHistoryBack(forward!.history, { type: 'upcoming' })!
    const branched = viewHistoryPush(again.history, { type: 'today' }, { type: 'archive' })
    expect(viewHistoryForward(branched, { type: 'archive' })).toBeNull()
  })

  it('a mesma visão não entra duas vezes; o histórico tem limite', () => {
    expect(viewHistoryPush(EMPTY_VIEW_HISTORY, { type: 'today' }, { type: 'today' })).toBe(EMPTY_VIEW_HISTORY)
    let history = EMPTY_VIEW_HISTORY
    for (let index = 0; index < 120; index++) history = viewHistoryPush(history, { type: 'project', id: `p${index}` }, { type: 'today' })
    expect(history.back).toHaveLength(50)
    expect(viewHistoryBack(EMPTY_VIEW_HISTORY, { type: 'today' })).toBeNull()
  })
})
