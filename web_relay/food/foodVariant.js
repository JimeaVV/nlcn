// Generated from webapp/src/engine/foodVariant.ts by tool/food_db/sync_matcher.mjs: edit that file.
import { csvNumber, parseCsv } from './csv.js'

/**
 * Food groups whose nutrition depends a lot on the part and the cooking, in
 * the order the app shows them.
 */
export const variantGroups = ['ga', 'heo', 'bo', 'trung', 'ca', 'tinh_bot']

/** One food by part, skin and cooking style (food_variants.csv), per 100 g. */

/**
 * "Ức gà, bỏ da, luộc / hầm"; a food with one way of serving (cooked rice)
 * is just its name. skinName gives "bỏ da" or "cả da".
 */
export function variantLabel(variant             , language          , skinName                        )         {
  const vi = language === 'vi'
  const words = [vi ? variant.partVi : variant.partEn]
  if (variant.skin) words.push(skinName(variant.skin))
  if (variant.style !== 'chin') words.push((vi ? variant.styleVi : variant.styleEn).toLowerCase())
  return words.join(', ')
}

export function variantToFood(
  variant             ,
  language          ,
  skinName                        ,
)            {
  const { partVi, partEn, styleVi, styleEn, skin } = variant
  return {
    name: variantLabel(variant, language, skinName),
    search: `${partVi} ${partEn} ${styleVi} ${styleEn} ${skinName(skin)}`,
    kcal: variant.kcal,
    protein: variant.protein,
    carbs: variant.carbs,
    fat: variant.fat,
    unitGrams: variant.unitGrams,
    unitNameVi: variant.unitNameVi,
    variant: `${variant.group}|${variant.key}`,
  }
}

/**
 * This variant standing in for a component on a scanned plate: the same code,
 * so the plate and its photo label stay the same.
 */
export function variantAsComponent(
  variant             ,
  original             ,
  nameVi        ,
  nameEn        ,
)              {
  return {
    code: original.code,
    nameVi,
    nameEn,
    kcal: variant.kcal,
    protein: variant.protein,
    carbs: variant.carbs,
    fat: variant.fat,
    unitNameVi: variant.unitNameVi,
    unitGrams: variant.unitGrams,
  }
}

export function parseFoodVariants(csv        )               {
  const groups = Object.fromEntries(variantGroups.map((group) => [group, []]))
  const required = (text                    ) => {
    const value = csvNumber(text)
    if (value === null) throw new Error('Missing number in food_variants.csv')
    return value
  }
  for (const row of parseCsv(csv)) {
    const group = groups[row['group']                ]
    if (!group) continue
    group.push({
      group: row['group']                ,
      key: `${row['part']}|${row['skin']}|${row['style']}`,
      part: row['part'] ,
      partVi: row['part_vi'] ,
      partEn: row['part_en'] ,
      skin: row['skin']        ,
      style: row['style'] ,
      styleVi: row['style_vi'] ,
      styleEn: row['style_en'] ,
      kcal: required(row['kcal_per_100g']),
      protein: required(row['protein_g']),
      carbs: required(row['carb_g']),
      fat: required(row['fat_g']),
      unitNameVi: row['unit_name_vi'] || null,
      unitGrams: csvNumber(row['unit_grams']),
    })
  }
  return groups
}

/**
 * Which group a scanned component belongs to, and the variant closest to what
 * its nutrition row assumes, so the picker opens there.
 */
export const componentVariants                                                  = {
  ga: ['ga', 'ma_dui|bo_da|luoc'],
  ga_chien: ['ga', 'ma_dui|bo_da|chien'],
  _base_uc_ga: ['ga', 'uc|bo_da|nuong'],
  bo: ['bo', 'bap||luoc'],
  _base_bo_bit_tet: ['bo', 'than||nuong'],
  ca: ['ca', 'ro_phi||nuong'],
  _base_ca_hoi: ['ca', 'ca_hoi||nuong'],
  trung_kho: ['trung', 'ca_qua||luoc'],
  trung_op_la: ['trung', 'ca_qua||op_la'],
  _base_trung_chien: ['trung', 'ca_qua||bac'],
  com: ['tinh_bot', 'com_trang||chin'],
  thit_kho: ['heo', 'nac_mo||luoc'],
  thit_nuong: ['heo', 'cot_let||nuong'],
  suon_nuong: ['heo', 'cot_let||nuong'],
  heo: ['heo', 'nac_mo||luoc'],
}
