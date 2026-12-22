import type { MealSlot } from '../../data/schema'
import type { DayKey } from '../../engine/days'
import { Sheet } from '../../ui/overlays'

/** Search, recent, favourites and manual entry; writes to the diary itself. */
export function AddFoodSheet({ onClose }: { day: DayKey; meal?: MealSlot; onClose: () => void }) {
  return (
    <Sheet title="Thêm món" onClose={onClose} tall>
      {null}
    </Sheet>
  )
}
