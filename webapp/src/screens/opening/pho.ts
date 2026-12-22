// The bowl of phở that comes apart: one serving as in
// assets/data/vn_food (dishes.csv × components.csv). test/opening.test.ts
// compares every number with those files.

export type Layer = 'herbs' | 'beef' | 'noodles' | 'broth'
/** Bottom to top in the bowl. */
export const layers: readonly Layer[] = ['broth', 'noodles', 'beef', 'herbs']

export const parts: Record<Layer, { code: string; grams: number; kcal: number }> = {
  herbs: { code: 'rau_song', grams: 30, kcal: 5.4 },
  beef: { code: 'bo', grams: 80, kcal: 145.6 },
  noodles: { code: 'banh_pho', grams: 200, kcal: 292 },
  broth: { code: '_base_pho_bo', grams: 400, kcal: 37.24 },
}
export const whole = { grams: 710, kcal: 480.24, protein: 37.458, carbs: 65.529, fat: 7.361 }

/** Written on the counter's display in the alley: dishes of the same table, kcal a serving. */
export const menu = [
  { code: 'pho_bo', name: 'Phở bò', kcal: 480 },
  { code: 'com_tam', name: 'Cơm tấm', kcal: 815 },
  { code: 'bun_cha', name: 'Bún chả', kcal: 809 },
  { code: 'goi_cuon', name: 'Gỏi cuốn', kcal: 272 },
] as const
