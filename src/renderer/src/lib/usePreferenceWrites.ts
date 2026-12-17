import { create } from 'zustand'
import type { AppSettings } from '@shared/types'
import { useAppStore } from '../store/appStore'

type PreferenceEdit = (settings: AppSettings) => Partial<AppSettings>
interface PendingPreference {
  apply: PreferenceEdit
  changesFolder: boolean
}

// The dialog unmounts when closed. Its next visit must see every write
// still pending in this window, including the displayed backup folder.
const usePending = create<{ edits: PendingPreference[] }>(() => ({ edits: [] }))

async function flush(): Promise<void> {
  while (usePending.getState().edits.length) {
    const [edit] = usePending.getState().edits
    const state = useAppStore.getState()
    try {
      // Reapply each list operation to the last confirmed settings. An
      // optimistic array could bring back a previously rejected choice.
      await state.updateSettings(edit.apply(state.settings))
    } finally {
      usePending.setState(({ edits }) => ({ edits: edits.slice(1) }))
    }
  }
}

function patch(value: Partial<AppSettings> | PreferenceEdit): void {
  const edit = {
    apply: typeof value === 'function' ? value : () => value,
    changesFolder: typeof value !== 'function' && value.backupFolder !== undefined
  }
  const idle = !usePending.getState().edits.length
  usePending.setState(({ edits }) => ({ edits: [...edits, edit] }))
  if (idle) void flush()
}

export function usePreferenceWrites(settings: AppSettings) {
  const { edits } = usePending()
  const draft = edits.reduce((current, edit) => ({ ...current, ...edit.apply(current) }), settings)
  return { draft, folderPending: edits.some(edit => edit.changesFolder), patch }
}
