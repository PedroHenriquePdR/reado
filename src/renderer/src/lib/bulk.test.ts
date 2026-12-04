import { describe, expect, it } from 'vitest'
import type { Label, Task } from '@shared/types'
import { buildBulkLabelInput, getBulkLabelState } from './bulk'

const labels: Label[] = [
  {
    id: 'l1',
    name: 'casa',
    color: 'green',
    isFavorite: false,
    labelOrder: 1,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  },
  {
    id: 'l2',
    name: 'trabalho',
    color: 'blue',
    isFavorite: false,
    labelOrder: 2,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z'
  }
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
