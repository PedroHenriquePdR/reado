import type { Label } from '@shared/types'
import { useAppStore } from '../store/appStore'
import { SavedItemForm } from './SavedItemForm'

interface EditLabelDialogProps {
  label: Label
  onCancel: () => void
}

export function EditLabelDialog({ label, onCancel }: EditLabelDialogProps): React.JSX.Element {
  const updateLabel = useAppStore((state) => state.updateLabel)
  return (
    <SavedItemForm
      kind="label"
      item={label}
      onCancel={onCancel}
      onSave={(fields) => {
        const { id, name, color, isFavorite } = label
        return updateLabel({ id, ...fields, expected: { name, color, isFavorite } })
      }}
    />
  )
}
