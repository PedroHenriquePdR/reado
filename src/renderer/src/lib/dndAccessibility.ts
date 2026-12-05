import type { Announcements, ScreenReaderInstructions } from '@dnd-kit/core'
import type { Translator } from '@shared/i18n'

/**
 * What screen readers hear while dragging with the keyboard (plan E31i),
 * in the interface language instead of dnd-kit's English. Items name
 * themselves through `data.label` (task text, project or label name).
 */

interface Named {
  data: { current?: Record<string, unknown> | undefined }
}

function nameOf(entity: Named | null | undefined, t: Translator): string {
  const label = entity?.data.current?.label
  return typeof label === 'string' && label.trim() ? label : t('dnd.item')
}

export function dndAccessibility(t: Translator): {
  announcements: Announcements
  screenReaderInstructions: ScreenReaderInstructions
} {
  return {
    screenReaderInstructions: { draggable: t('dnd.instructions') },
    announcements: {
      onDragStart: ({ active }) => t('dnd.start', { item: nameOf(active, t) }),
      onDragOver: ({ active, over }) =>
        over
          ? t('dnd.over', { item: nameOf(active, t), target: nameOf(over, t) })
          : t('dnd.outside', { item: nameOf(active, t) }),
      onDragEnd: ({ active, over }) =>
        over
          ? t('dnd.end', { item: nameOf(active, t), target: nameOf(over, t) })
          : t('dnd.dropped', { item: nameOf(active, t) }),
      onDragCancel: ({ active }) => t('dnd.cancel', { item: nameOf(active, t) })
    }
  }
}
