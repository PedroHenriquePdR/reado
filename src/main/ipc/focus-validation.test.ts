import { expect, it } from 'vitest'
import { focusCommandSchema } from './validation'

it('E162, o renderer nunca define o tempo, o estado inicial nem uma revisão implícita', () => {
  const start = { action: 'start', taskId: 't', revision: 0, expected: {
    updatedAt: 'v', dueDate: null, dueDatetime: null, durationAmount: null, durationUnit: null
  } }
  const pause = { action: 'pause', id: 's', revision: 1 }
  expect(focusCommandSchema.parse(start)).toEqual(start)
  expect(focusCommandSchema.parse(pause)).toEqual(pause)
  for (const invalid of [
    { ...start, expected: undefined }, { ...start, revision: undefined }, { ...start, revision: -1 },
    { ...start, elapsedMs: 1 }, { ...start, state: 'paused' }, { ...start, taskId: '' },
    { ...pause, revision: 0 }, { ...pause, revision: 1.5 }, { ...pause, revision: undefined },
    { ...pause, revision: '1' }, { ...pause, id: '' }, { ...pause, measuredAt: 'a' }
  ]) expect(focusCommandSchema.safeParse(invalid).success).toBe(false)
})
