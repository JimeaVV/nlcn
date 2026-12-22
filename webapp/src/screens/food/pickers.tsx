import { useText } from '../../app/text'
import type { FoodEntry } from '../../food'
import { Sheet } from '../../ui/overlays'
import { FoodFinder } from './FoodFinder'
import { words } from './text'

export { VariantPicker } from './VariantPicker'

/** Picks one food or dish out of the whole food list. */
export function FoodPicker({ onPick, onClose }: { onPick: (food: FoodEntry) => void; onClose: () => void }) {
  const t = useText(words)
  return (
    <Sheet title={t.pickFood} onClose={onClose} tall>
      <FoodFinder onPick={onPick} />
    </Sheet>
  )
}
