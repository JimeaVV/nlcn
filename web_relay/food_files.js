import { readFileSync } from 'node:fs';

import { loadFoodIndex } from './scan_v2.js';

/// Gives the food index of v2 scans from the CSVs under [root], read on the
/// first call and kept while the function stays warm. Null when a file is
/// missing: scans then work without step 2, and v1 scans never need it.
export function foodIndexFrom(root) {
  let index;
  return () => {
    if (index !== undefined) return index;
    const read = (path) => readFileSync(new URL(`assets/data/${path}`, root), 'utf8');
    try {
      index = loadFoodIndex({
        foods: read('foods/foods.csv'),
        foodDishes: read('foods/dishes.csv'),
        components: read('vn_food/components.csv'),
        dishes: read('vn_food/dishes.csv'),
        dishNames: read('vn_food/dish_names.csv'),
      });
    } catch (error) {
      console.error('No food list for v2 scans:', error.message);
      index = null;
    }
    return index;
  };
}
