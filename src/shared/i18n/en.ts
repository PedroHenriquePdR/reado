import type { Catalog } from './index'

/**
 * English catalog. Partial until v0.6.0 (plan E27c2): missing keys fall
 * back to pt-BR, and the language selector stays hidden until it is complete.
 */
export const en: Catalog = {
  common: {
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    delete: 'Delete',
    undo: 'Undo',
    redo: 'Redo'
  },
  history: {
    undone: 'Undone: {action}',
    redone: 'Redone: {action}',
    nothingToUndo: 'Nothing to undo',
    nothingToRedo: 'Nothing to redo',
    droppedUndo: 'This change could not be undone and was removed from the history.',
    droppedRedo: 'This change could not be redone and was removed from the history.',
    actions: {
      task: {
        create: { one: 'Create task', other: 'Create tasks' },
        update: { one: 'Edit task', other: 'Edit tasks' },
        complete: { one: 'Complete task', other: 'Complete tasks' },
        reopen: { one: 'Reopen task', other: 'Reopen tasks' },
        delete: { one: 'Delete task', other: 'Delete tasks' },
        move: { one: 'Move task', other: 'Move tasks' },
        archive: { one: 'Archive task', other: 'Archive tasks' },
        restore: { one: 'Restore task', other: 'Restore tasks' }
      }
    }
  },
  errors: {
    generic: 'The operation could not be completed',
    validation: { invalid: 'Invalid data.' },
    task: { notFound: 'Task not found' }
  }
}
