import type { FoodVariant, VariantGroup } from '../../engine/foodVariant'
import type { FoodEntry } from '../../food'
import { Sheet } from '../../ui/overlays'

/** Picks one food or dish out of the whole food list. */
export function FoodPicker({ onClose }: { onPick: (food: FoodEntry) => void; onClose: () => void }) {
  return (
    <Sheet title="Chọn món" onClose={onClose} tall>
      {null}
    </Sheet>
  )
}

/** Cut, skin and way of cooking for chicken, pork, beef, egg, fish, starch. */
export function VariantPicker({
  onClose,
}: {
  group: VariantGroup
  /** The variant shown first. */
  start?: FoodVariant
  onPick: (variant: FoodVariant) => void
  onClose: () => void
}) {
  return (
    <Sheet title="Chọn loại" onClose={onClose}>
      {null}
    </Sheet>
  )
}
