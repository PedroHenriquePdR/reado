import { formatDateKey } from '@shared/date'
import type { ActiveView } from '@shared/types'
import type { QuickAddDefaults } from '../store/appStore'

export function quickAddDefaults(view: ActiveView): QuickAddDefaults {
  if (view.type === 'project') return { projectId: view.id }
  if (view.type === 'today') return { dueDate: formatDateKey(new Date()) }
  if (view.type === 'label') return { labelIds: [view.id] }
  return {}
}
