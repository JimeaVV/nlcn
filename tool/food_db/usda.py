"""Reads the USDA FoodData Central bulk files and picks the foods worth having.

The files are not in the repo. Download them from
https://fdc.nal.usda.gov/download-datasets (public domain, CC0) and unpack
each zip into the raw folder, in a directory named after the zip
(docs/web_react/FOOD_DATA.md says which ones). Used by build.py.
"""
import csv
import re
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

SURVEY = 'FoodData_Central_survey_food_csv_2024-10-31'
LEGACY = 'FoodData_Central_sr_legacy_food_csv_2018-04'
ML_PER_FL_OZ = 29.5735

# Nutrient ids of SR Legacy and the matching nutrient numbers FNDDS uses.
NUTRIENTS = {'1008': 'kcal', '1003': 'protein', '1004': 'fat', '1005': 'carb',
             '1079': 'fiber', '2000': 'sugar', '1018': 'alcohol',
             '208': 'kcal', '203': 'protein', '204': 'fat', '205': 'carb',
             '291': 'fiber', '269': 'sugar', '221': 'alcohol'}


@dataclass
class Food:
    fdc: str
    name: str
    category: str
    origin: str  # 'FNDDS' or 'SR Legacy'
    values: dict = field(default_factory=dict)
    portions: list = field(default_factory=list)  # (description, grams)

    @property
    def segments(self):
        text = re.sub(r'\s*\([^)]*\)', '', self.name.lower())
        return frozenset(part.strip() for part in re.split(r'[,;]', text) if part.strip())


def rows(path):
    with path.open(encoding='utf-8', newline='') as file:
        yield from csv.DictReader(file)


def folder(raw, name):
    """The zips hold a directory of the same name; accept either depth."""
    path = Path(raw) / name
    return path / name if (path / name).is_dir() else path


def load(raw, name, origin):
    base = folder(raw, name)
    if origin == 'FNDDS':
        names = {r['wweia_food_category']: r['wweia_food_category_description']
                 for r in rows(base / 'wweia_food_category.csv')}
        category = {r['fdc_id']: names.get(r['wweia_category_number'], '')
                    for r in rows(base / 'survey_fndds_food.csv')}
    else:
        names = {r['id']: r['description'] for r in rows(base / 'food_category.csv')}
        category = {r['fdc_id']: names[r['food_category_id']] for r in rows(base / 'food.csv')}
    units = {r['id']: r['name'] for r in rows(base / 'measure_unit.csv')}
    foods = {r['fdc_id']: Food(r['fdc_id'], ' '.join(r['description'].split()),
                               category[r['fdc_id']], origin)
             for r in rows(base / 'food.csv')}
    for r in rows(base / 'food_nutrient.csv'):
        key = NUTRIENTS.get(r['nutrient_id'])
        if key and r['fdc_id'] in foods and r['amount'] != '':
            foods[r['fdc_id']].values[key] = float(r['amount'])
    for r in rows(base / 'food_portion.csv'):
        grams = float(r['gram_weight'] or 0)
        if grams <= 0 or r['fdc_id'] not in foods:
            continue
        text = r['portion_description'].strip()
        if not text:  # SR Legacy: amount + unit (or a free modifier)
            unit = units.get(r['measure_unit_id'], '')
            unit = '' if unit == 'undetermined' else unit
            amount = float(r['amount'] or 1) or 1
            grams, text = grams / amount, f"1 {unit} {r['modifier']}".replace('  ', ' ').strip()
        foods[r['fdc_id']].portions.append((text, grams))
    return foods


# --- Survey foods -----------------------------------------------------------

SKIP_CATEGORY = re.compile(r'baby|formula|human milk|vegetables on a sandwich|tap water', re.I)
# Variants a photo cannot tell apart or that nobody logs.
SKIP_NAME = re.compile(
    r"decaffeinated|from pre-cooked|coating not eaten|crust not eaten|reduced sodium|"
    r"added calcium|high vitamin c|(in|ex)cluding carrots|frozen meal|diet frozen|"
    r"for use (with|on)|as ingredient|industrial|not reconstituted|"
    r"ns as to (fat|type of|added|salt)|puerto rican|no added fat, |low sodium|"
    r"blend of regular|50% less|lowfat milk|lactose free|calcium fortified|"
    r"with non-dairy milk and whipped|\bkerr\b|infant|toddler|"
    r"nutritional powder|meal replacement|^formula|sauce as ingredient|"
    r"cooked with fat, |school|made with fat free|made with skim|"
    r"extra crust|, thick crust|stuffed crust|(cooked|fried), ns as to|"
    r"skin not eaten, from|skin eaten, from|coated, prepared skinless", re.I)
# "Not specified" rows worth keeping because the plain food has no other row.
KEEP_NS = re.compile(
    r'^(chicken, ns as to part and cooking method, skin (not )?eaten|'
    r'chicken, ns as to part, fried, coated, skin / coating eaten|'
    r'milk, nfs|coffee, ns as to type)$', re.I)


# Words that say how the survey got the recipe, not what the food is: rows
# that differ only in these are one food. Earlier patterns mark the row to
# keep when several collapse.
NOISE = [re.compile(p, re.I) for p in (
    r',? from (a )?restaurant( or fast food)?|,? from fast food( / restaurant)?|, restaurant$',
    r',? from raw|, fresh|, made with oil|, cooked with oil|cooked with oil',
    r', made with mayonnaise$|, medium crust',
    r',? (from )?home recipe( or purchased at bakery)?|,? made from',
    r',? ready-to-heat|,? from other sources|,? prepackaged|, with oil$|, frozen|, canned',
    r',? from (pre-?cooked|frozen)|, toasted|, frozen meal|, NFS',
    r', made with (cooking spray|margarine|butter)|cooked with butter or margarine|'
    r', with (margarine|cooking spray)|, whole grain|, gluten free',
)]
SKIP_VARIANT = re.compile(
    r"light (mayonnaise|creamy|italian)|-type salad dressing|fat free|reduced calorie|"
    r"gluten[- ]free|special formula|high protein|high fiber|egg substitute|venison|"
    r"\bnonfat, flavored|with non-dairy milk, flavored|baked or broiled, coated|"
    r"leg, drumstick and thigh|swirl|whole wheat (thin|thick)|topping from|"
    r"frozen, cooked|canned, cooked|italian dressing|creamy dressing|light, |"
    r"other than dark|cornmeal and molasses|with cheese sauce$|, light$|"
    r"^infant|whole grain, with|cooked, ns", re.I)


def canonical(name):
    rank = 0
    for i, noise in enumerate(NOISE, 1):
        name, found = noise.subn('', name)
        if found:
            rank = max(rank, i)
    return ' '.join(name.lower().split()).strip(' ,'), rank


def collapse(foods):
    best, dropped = {}, {}
    for food in foods:
        key, rank = canonical(food.name)
        old = best.get(key)
        if old is None or (rank, len(food.name)) < (old[0], len(old[1].name)):
            if old:
                dropped[old[1].fdc] = food.fdc
            best[key] = (rank, food)
        else:
            dropped[food.fdc] = old[1].fdc
    return [food for _, food in best.values()], dropped


def close(a, b):
    """Whether two foods are the same thing for someone counting calories."""
    ka, kb = a.values['kcal'], b.values['kcal']
    if abs(ka - kb) > max(6, 0.07 * max(ka, kb)):
        return False
    return all(abs(a.values[k] - b.values[k]) <= max(1.5, 0.12 * max(a.values[k], b.values[k]))
               for k in ('protein', 'carb', 'fat'))


# Differences in these words alone do not make another food when the numbers
# agree as well; "cola" against "ginger ale" does, whatever the numbers say.
MINOR = re.compile(
    r'^(nfs|plain|regular|cooked|raw|fresh|frozen|canned|dried|baked or broiled|baked|broiled|'
    r'roasted|grilled( with(out)? sauce)?|steamed|poached|sauteed|rotisserie|fried|coated|toasted|'
    r'ns as to .*|.*\b(fat|oil|butter|margarine|sugar|salt|sweetened|unsweetened)\b.*|'
    r'(thin|medium|thick) crust|from .*|skin( / coating)?( not)? eaten|boiled|drained|'
    r'home[- ]prepared|dry heat|moist heat|all varieties|mature seeds|unspecified)$')


def drop_near_duplicates(foods):
    """Keeps the plainest name of each run of variants with equal nutrition."""
    kept, dropped = [], {}
    by_head = defaultdict(list)
    order = sorted(foods, key=lambda f: ('NS as to' in f.name, len(f.segments), len(f.name), f.fdc))
    for food in order:
        head = food.name.lower().split(',')[0]
        twin = next((k for k in by_head[head] if close(k, food)
                     and all(MINOR.match(s) for s in k.segments ^ food.segments)), None)
        if twin:
            dropped[food.fdc] = twin.fdc
        else:
            by_head[head].append(food)
            kept.append(food)
    return kept, dropped


def pick_survey(foods):
    wanted = [f for f in foods.values()
              if not SKIP_CATEGORY.search(f.category)
              and {'kcal', 'protein', 'carb', 'fat'} <= f.values.keys()
              and (KEEP_NS.match(f.name)
                   or not (SKIP_NAME.search(f.name) or SKIP_VARIANT.search(f.name)
                            or 'ns as to' in f.name.lower()))]
    wanted, collapsed = collapse(wanted)
    kept, dropped = drop_near_duplicates(wanted)
    return kept, {**collapsed, **dropped}


# --- SR Legacy: foods the survey does not have ------------------------------

SR_CATEGORIES = {
    'Fruits and Fruit Juices', 'Vegetables and Vegetable Products',
    'Finfish and Shellfish Products', 'Legumes and Legume Products',
    'Nut and Seed Products', 'Cereal Grains and Pasta', 'Spices and Herbs',
    'Beverages', 'Sweets', 'Soups, Sauces, and Gravies', 'Snacks',
    'Sausages and Luncheon Meats', 'Dairy and Egg Products', 'Pork Products',
    'Beef Products', 'Poultry Products', 'Baked Products', 'Restaurant Foods',
    'Fats and Oils', 'Lamb, Veal, and Game Products'}
SR_SKIP = re.compile(
    r"[A-Z]{3,}|without salt|with salt|with added|unprepared|dry mix|powder|frozen|canned|"
    r"USDA|separable|trimmed to|imported|fortified|enriched|unenriched|babyfood|"
    r"low sodium|reduced sodium|condensed|industrial|mechanically|vitamin|"
    r"heavy syrup|light syrup|water pack|sulfured|dehydrated|stewed, |"
    r"meat and skin|dark meat|light meat|giblets|\bskin only\b|variety meats|composite|"
    r"previously|shelf stable|alcohol|calcium|cocoa butter|imitation|refrigerated dough|"
    r"with sodium|nonfat|non-fat|low ?fat|reduced fat|fat free|all commercial|"
    r"New Zealand|Australian|commercially prepared,? (reduced|low)", re.S)


def pick_legacy(foods, survey):
    """SR foods whose main words are not already a survey food."""
    def words(name):
        text = re.sub(r'\([^)]*\)', '', name.lower())
        return frozenset(w.rstrip('s') for w in re.findall(r'[a-z]{3,}', text)
                         if w not in {'raw', 'cooked', 'and', 'with', 'nfs', 'the', 'all', 'types',
                                      'fresh', 'varieties', 'boiled', 'drained', 'heat', 'dry',
                                      'mixed', 'species', 'moist', 'mature', 'seeds', 'commercial'})
    have = [(words(f.name), f) for f in survey]
    picked = []
    for food in foods.values():
        if food.category not in SR_CATEGORIES or SR_SKIP.search(food.name):
            continue
        if not {'kcal', 'protein', 'carb', 'fat'} <= food.values.keys():
            continue
        if len(food.segments) > 4:
            continue
        mine = words(food.name)
        if not mine or any(mine <= w and abs(f.values['kcal'] - food.values['kcal'])
                           <= max(12, .15 * f.values['kcal']) for w, f in have):
            continue
        picked.append(food)
    return drop_near_duplicates(picked)


def pick(raw):
    survey, dropped = pick_survey(load(raw, SURVEY, 'FNDDS'))
    legacy, dropped_sr = pick_legacy(load(raw, LEGACY, 'SR Legacy'), survey)
    return survey, legacy, {**dropped, **dropped_sr}
