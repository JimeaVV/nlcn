import { stripAccents } from '../food/text'

// Which cut-through picture a food gets. This is only how a slice looks; its
// numbers always come from the diary.

export const tileNames = [
  'banhmi', 'bo', 'ca', 'chien', 'com', 'cu', 'ga', 'min', 'mo', 'nuoc', 'nuong', 'qua', 'rau', 'soi', 'sot', 'trung', 'uong',
] as const // prettier-ignore
export type Tile = (typeof tileNames)[number]

const files = import.meta.glob<string>('./tiles/*.webp', { eager: true, query: '?url', import: 'default' })
export const tileUrl = (tile: Tile): string => files[`./tiles/${tile}.webp`]!

/** Components of assets/data/vn_food/components.csv, by tile; `_base_` left out. */
const codes: Record<Tile, string> = {
  com: 'com xoi_nep chao sushi banh_chung banh_tet banh_u chao_long',
  soi: 'bun mi banh_pho mi_y nui_xao_bo banh_hoi ramen hoanh_thanh_nuoc bi',
  min: 'dau_hu tau_hu kem banh_kem banh_beo banh_duc banh_gio ha_cao sui_cao banh_bot_loc banh_cuon banh_uot goi_cuon',
  bo: 'bo bo_bit_tet nem_chua',
  nuong: 'thit_nuong suon_nuong thit_kho pha_lau hamburger hot_dog ca_kho bo_la_lot',
  ga: 'ga cha_lua uc_ga bun_dau',
  ca: 'ca tom ca_hoi sashimi',
  chien: 'ga_chien muc_chien pizza banh_xeo banh_khot banh_can bot_chien khoai_tay_chien cha_gio banh_trang_nuong',
  trung: 'trung_op_la trung_kho cha_trung trung_chien trung_vit_lon',
  rau: 'rau_song rau_nau salad canh_kho_qua dua_leo_ca_chua',
  cu: 'do_chua nom_hoa_chuoi banh_trang_tron bap_nuong',
  mo: 'mo_hanh com_chien',
  banhmi: 'banh_mi_o sandwich pancake banh_waffle banh_donut banh_pia',
  qua: 'tao',
  sot: 'com_tam bun_cha bun_thit_nuong bo_kho cao_lau goi_ga banh_mi_chao che',
  uong: 'nuoc_mia',
  nuoc: 'pho_bo pho_ga bun_bo_hue bun_rieu hu_tieu mi_quang banh_canh ca_ri canh_khoai_mo bun_mam canh_chua bun_ca sup_cua',
}
const byCode = new Map(tileNames.flatMap((tile) => codes[tile].split(' ').map((code) => [code, tile] as const)))
export const tileOfCode = (code: string): Tile | undefined => byCode.get(code.replace(/^_base_/, ''))

// Names as they stand in the diary, without marks, Vietnamese or English. The
// first rule that fits wins, so the narrow ones come first: "ca" is a fish,
// but not in "ca chua"; "bo" is beef, but not in "bo da" (skinless).
const rules: readonly (readonly [Tile, RegExp])[] = [
  ['cu', /banh trang tron|rice paper salad|\bnom\b|banana blossom|\bbap (?!bo)|\bcorn\b|dau phong|peanut(?! oil)/],
  ['chien', /banh trang nuong|grilled rice paper/],
  ['min', /^banh trang|rice paper/],
  ['uong', /^(ca ?cao|ca phe|tra|bia|ruou|sinh to|matcha)\b|^sua (?!chua)|^sua$|^nuoc (ep|cam|ngot|mia|dua|chanh|khoang|suoi|loc|tang luc)|hot (chocolate|cocoa)|\b(juice|coffee|tea|cocoa|latte|beer|wine|soda|cola|smoothie|milk(?! choc))\b(?!.*\b(cake|cookie|ice cream|bread|sauce)\b)/],
  ['nuoc', /curry|ca ri\b|broth/],
  ['trung', /^trung\b|boiled egg/],
  ['sot', /^nuoc (mam|cham|sot|tron|tuong)|^mam\b|^tuong\b|^che\b|sauce|dressing|dessert soup|\bpate\b|mat ong|honey|ketchup|chocolate|\bjam\b/],
  ['rau', /kho qua|bitter melon/],
  ['nuong', /\bkho\b|braised (pork|fish|beef)|la lot|betel|pha lau|offal stew|burger|hot ?dog/],
  ['com', /^chao\b|porridge|congee|sushi|banh (chung|tet|u)\b|sticky rice|pyramid rice/],
  ['soi', /\b(bun|mien|nui|ramen|udon|hu tieu|banh canh|banh hoi|hoanh thanh)\b(?!.* cha ca)(?<!nuoc.*)|(?<!banh |khoai |nuoc.*)\bmi\b|(?<!nuoc.*)\bpho\b(?! mai)|noodles?|vermicelli|spaghetti|pasta|macaroni|wonton|^bi$|pork skin/],
  ['nuoc', /^nuoc|^canh (?!ga\b)|^(sup|lau)\b|\b(soup|water)\b/],
  ['mo', /mo hanh|scallion oil|^dầu|\boil\b|frying oil|(^| )bơ( |$)|butter|avocado|mayonnaise|\blard\b/],
  ['trung', /\btrung\b(?! binh)|\beggs?\b|omelette|balut/],
  ['com', /\b(com|xoi(?! mo)|gao|oats?|oatmeal|yen mach|quinoa|cereal)\b|(cooked|brown|white) rice/],
  ['chien', /\b(chien|ran|fried|fries|crispy|sizzling|pizza|cha gio|spring rolls?|snack|chips)\b|banh (xeo|khot|can)\b|mini rice pancakes/],
  ['banhmi', /banh (mi|pia|bao|quy|donut|waffle|pancake)\b|bread|baguette|sandwich|toast|pancake|waffle|dough?nut|cookie|cracker|biscuit|muffin|pastry/],
  ['min', /dau (hu|phu)|tau hu|tofu|tempeh|sua chua|yogh?urt|pho mai|cheese|whey|\bkem\b|ice cream|\bcakes?\b|banh (kem|beo|duc|gio|uot|cuon|bot loc|flan)|ha cao|sui cao|dumplings?|rice (rolls|sheets)/],
  ['bo', /nem chua|fermented pork/],
  ['ga', /cha lua|\bgio\b|pork sausage|(thit|heo) luoc|boiled pork|\b(ga|vit|ngong|chicken|turkey|duck|goose|squab|pheasant)\b/],
  ['rau', /ca (chua|tim|phao)\b|oyster mushroom/],
  ['cu', /ca rot/],
  ['ca', /\b(ca|tom|muc|ngheu|cua|oc|hau|ghe)\b|fish|salmon|tuna|\bcod\b|lingcod|shrimp|prawn|squid|clams?|crab|sashimi|tilapia|mackerel|trout|halibut|haddock|snapper|grouper|anchovy|herring|mullet|perch|flounder|oyster/],
  ['bo', /\b(bo|beef|steak)\b/],
  ['nuong', /\b(heo|lon|suon|nuong|quay|thit|ba chi|xuc xich)\b|pork|\bribs?\b|bacon|\bham\b|sausage|lamb|goat|veal|grilled|roast/],
  ['cu', /\b(khoai|bap|hat|cu cai|cu den|bi do|dau (xanh|den|do|nanh|lang))\b|do chua|pickled|potato|\byam\b|\btaro\b|carrot|radish|squash|parsnip|kohlrabi|chestnut|lentil|\bnuts?\b|almond|walnut|pistachio|pecan|seeds?\b|beans?\b/],
  ['rau', /\b(rau|xa lach|cai|dua (leo|chua|gang)|nam|muop|bau|bi|sup lo|bong cai|mang|gia|rong bien|dau (que|dua|bap))\b|salad|vegetable|greens?\b|herbs|cucumber|tomato|lettuce|spinach|broccoli|asparagus|cauliflower|cabbage|zucchini|celery|pepper|eggplant|onion|shallot|mushroom|bamboo|romanesco|cress|chard|seaweed|sprout/],
  ['qua', /\b(tao|chuoi|cam|quyt|xoai|oi|buoi|nho|dua|thanh long|le|dao|man|chanh|vai|nhan|mit|du du|sau rieng|trai cay|hoa qua|dau tay)\b|apple|banana|orange|mango|guava|grape|melon|pear|peach|berr(y|ies)|kiwi|papaya|plum|cherr|\blimes?\b|lemon|pomegranate|apricot|nectarine|clementine|tangerine|fruit/],
] // prettier-ignore

interface Values {
  grams?: number | null
  calories: number
  protein: number
  carbs: number
  fat: number
}

const known = new Map<string, Tile | null>()

/** The tile of any food: by the words of its name, else by what it mostly is. */
export function tileOfFood(name: string, values: Values): Tile {
  let tile = known.get(name)
  if (tile === undefined) {
    // "Thịt bò (Phở bò)" is the beef of a dish, not the dish.
    const part = name.toLowerCase().normalize('NFC').replace(/(.)\s*\(.*$/s, '$1').trim()
    const plain = stripAccents(part)
    tile = rules.find(([, words]) => words.test(plain) || words.test(part))?.[0] ?? null
    known.set(name, tile)
  }
  return tile ?? tileOfValues(values)
}

function tileOfValues({ grams, calories, protein, carbs, fat }: Values): Tile {
  if (grams && calories / grams < 0.35) return 'nuoc'
  const energy = { com: carbs * 4, ga: protein * 4, mo: fat * 9 }
  if (energy.mo >= energy.com && energy.mo >= energy.ga && energy.mo > 0) return 'mo'
  return energy.ga > energy.com ? 'ga' : 'com'
}
