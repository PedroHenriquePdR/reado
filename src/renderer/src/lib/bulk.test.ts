import { describe, expect, it } from 'vitest'
import type { Task } from '@shared/types'
import { makeLabel } from '@shared/testing/factories'
import { buildBulkLabelInput, getBulkLabelState } from './bulk'

const labels = [
  makeLabel({ id: 'l1', name: 'casa', color: 'green', labelOrder: 1 }),
  makeLabel({ id: 'l2', name: 'trabalho', color: 'blue', labelOrder: 2 })
]

function task(labelIds: string[]): Pick<Task, 'labelIds'> {
  return { labelIds }
}

describe('bulk labels', () => {
  it('calcula all/none/mixed', () => {
    const tasks = [task(['l1']), task(['l1', 'l2'])]
    expect(getBulkLabelState(tasks, 'l1')).toBe('all')
    expect(getBulkLabelState(tasks, 'l2')).toBe('mixed')
    expect(getBulkLabelState(tasks, 'l3')).toBe('none')
  })

  it('gera adições e remoções apenas para mudanças explícitas', () => {
    const tasks = [task(['l1']), task(['l1', 'l2'])]
    expect(
      buildBulkLabelInput(tasks, labels, { l1: false, l2: true })
    ).toEqual({
      addLabelIds: ['l2'],
      removeLabelIds: ['l1']
    })
  })
})
