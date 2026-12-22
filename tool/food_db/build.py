"""Builds assets/data/foods/ (the web app's food list) from USDA files and recipes.

    python tool/food_db/build.py <raw folder>

<raw folder> holds the unpacked USDA downloads (see usda.py). Everything else
is in this directory, reviewed by hand:
    names_vi.csv      Vietnamese and English names of the USDA rows we keep
    recipes_vi.txt    Vietnamese foods computed from a recipe
    ingredients.csv   what each ingredient code of the recipes means
    extra_terms.csv   brand names and other search terms
    dishes.csv        search terms of the 91 dishes of assets/data/vn_food

No nutrition number is typed in here: each comes from a USDA row, from the
cited rows of tool/vn_food_recipes.py, or from components.csv.
"""
import csv
import gzip
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'assets' / 'data' / 'foods'
VN = ROOT / 'assets' / 'data' / 'vn_food'
sys.path[:0] = [str(HERE), str(HERE.parent)]
import usda  # noqa: E402
from vn_food_recipes import FOODS  # noqa: E402

FIELDS = ['id', 'name_vi', 'name_en', 'aliases', 'near', 'kind', 'category', 'kcal', 'protein',
          'carbs', 'fat', 'density', 'servings', 'basis', 'source']
MACROS = ('kcal', 'protein', 'carb', 'fat')


def read(path):
    with path.open(encoding='utf-8', newline='') as file:
        return list(csv.DictReader(file))


def key(text):
    """Names compare without case and punctuation, but with their accents."""
    text = unicodedata.normalize('NFC', text.lower())
    return ' '.join(re.findall(r'\w+', text))


def split(text):
    return [part.strip() for part in text.split(';') if part.strip()]


def number(value, digits=2):
    text = f'{value:.{digits}f}'
    return text.rstrip('0').rstrip('.') if '.' in text else text


# --- Categories -------------------------------------------------------------

DRINKS = re.compile(
    r'^(apple|citrus|other fruit|vegetable) juice|^beer$|water$|carbonated water|^coffee|^tea$|'
    r'soft drink|sport and energy|flavored milk|^milk,|milk shakes|fruit drinks|liquor|^wine$|'
    r'smoothies|plant-based milk|nutritional beverages|diet drinks', re.I)
# SR Legacy categories mix foods and drinks: the name decides.
SR_DRINK = {
    'Beverages': r'',
    'Fruits and Fruit Juices': r'\b(juice|nectar)\b(?! pack)',
    'Vegetables and Vegetable Products': r'\bjuice\b(?! pack)',
    'Nut and Seed Products': r'^nuts, coconut water',
    'Dairy and Egg Products': r'^(milk|milk shakes|eggnog)\b(?!.*(dry|condensed))|beverage',
}
CATEGORIES = [
    ('soup', r'soup|^ramen'),
    ('main', r'^stir-fry|^meat|sausage|^soy and meat|^poultry|^seafood mixed'),
    ('rice', r'^rice|grits|oatmeal|cereal grains|ready-to-eat cereal'),
    ('noodle', r'pasta mixed|^pasta,|lo/chow|macaroni'),
    ('bread', r'bread|bagel|rolls and buns|tortillas$|sandwich|burger|pizza|burrito|turnover|^baked products'),
    ('dessert', r'cakes|cookies|candy|doughnut|ice cream|gelatin|pudding|sweets|jams|yogurt|'
                r'pancake|biscuits|sugar|syrup'),
    ('dairy', r'cheese|cream|dairy|butter and'),
    ('sauce', r'dressing|condiment|sauce|mayonnaise|margarine|dips|spices|fats|mustard|gravies'),
    ('snack', r'snack|chips|cracker|popcorn|pretzel|nachos|nuts|bars|egg rolls|dumpling|mexican|'
              r'nut and seed'),
    ('fruit', r'fruit|^apples|banana|berries|melon|grape|mango|peach|^pear|pineapple'),
    ('veg', r'vegetable|potato|bean|peas|broccoli|cabbage|carrot|corn|lettuce|onion|spinach|'
            r'tomato|coleslaw|pickle|legume'),
    ('main', r'beef|pork|chicken|poultry|turkey|fish|seafood|egg|lamb|liver|frankfurter|'
             r'cold cuts|bacon|game'),
]


def category_of(food):
    mixed = re.search(r'(?<!not )reconstituted|made with', food.name, re.I)
    if re.search(r'powder|, dry\b|dry mix, not', food.name, re.I) and DRINKS.search(food.category) and not mixed:
        return 'food', 'sauce'
    if DRINKS.search(food.category):
        return 'drink', 'drink'
    if food.category in SR_DRINK and re.search(SR_DRINK[food.category], food.name, re.I):
        return 'drink', 'drink'
    for name, pattern in CATEGORIES:
        if re.search(pattern, food.category, re.I):
            return 'food', name
    return 'food', 'snack'


# --- Servings ---------------------------------------------------------------

# USDA portion text -> Vietnamese serving name; the first match wins.
PORTIONS = [
    (r'^quantity not specified', 'phần'),
    (r'guideline|\boz\b|\blb\b|cubic inch|surface inch|yields|school|100 calorie|snack.size|'
     r'mini|bite|fun|king|cracker-size|sharing|thin|thick|any size|refuse|drop|recipe|crust not|'
     r'ns as to|family|head|bunch|dash|cone, |ground$', None),
    (r'fl oz', 'ml'),
    (r'\b(can or bottle|can)\b', 'lon'), (r'\bbottle\b', 'chai'),
    (r'\b(shot|jigger)\b', 'ly nhỏ'), (r'\b(glass|drink)\b', 'ly'),
    (r'\b(tbsp|tablespoon)\b', 'muỗng canh'), (r'\b(tsp|teaspoon)\b', 'muỗng cà phê'),
    (r'\bcup\b', 'cup'), (r'\begg\b', 'quả'), (r'\b(fruit|berry)\b', 'quả'),
    (r'\bslice\b', 'lát'), (r'\bfillet\b', 'miếng phi lê'), (r'\bscoop\b', 'viên'),
    (r'\bbar\b', 'thanh'), (r'\bleaf\b', 'lá'), (r'\bstick\b', 'que'), (r'\blink\b', 'cây'),
    (r'\b(package|packet|pouch|bag|box)\b', 'gói'), (r'\bcontainer\b', 'hộp'),
    (r'\b(sandwich|submarine|cookie|doughnut|cracker|chip|nugget|bun|roll|muffin|cupcake|taco|'
     r'burrito|pancake|waffle|item|bagel|biscuit|tortilla|croissant|pretzel|patty|whole|unit|'
     r'medium|regular)\b', 'cái'),
    (r'\b(steak|piece|breast|chop|half|section)\b', 'miếng'),
    (r'\b(thigh|drumstick|wing|leg)\b', 'cái'),
    (r'\b(nut|kernel)\b', 'hạt'), (r'\bserving\b', 'phần'),
]


def servings_of(food, kind, category):
    """[(name, grams)], the usual portion first, and g/ml for drinks."""
    found, density = [], None
    for text, grams in food.portions:
        for pattern, name in PORTIONS:
            if re.search(pattern, text, re.I):
                break
        else:
            continue
        if name is None:
            continue
        if name == 'ml':
            ratio = grams / usda.ML_PER_FL_OZ
            if kind == 'drink' and re.match(r'1 fl oz', text) and .8 < ratio < 1.4 \
                    and 'no ice' not in text:
                density = ratio
            continue
        if name == 'cup':
            name = 'ly 240 ml' if kind == 'drink' else 'chén'
        if name == 'cái' and category in ('fruit', 'veg'):
            name = 'quả' if category == 'fruit' else 'củ' if 'otato' in food.name else 'cái'
        if 1 <= grams <= 1500 and all(name != other for other, _ in found):
            found.append((name, grams))
    found.sort(key=lambda s: s[0] != 'phần')
    return found[:4], density


# --- USDA rows --------------------------------------------------------------

def usda_rows(foods, names, dropped_names):
    rows = []
    for item in names:
        food = foods[item['fdc_id']]
        if not set(MACROS) <= food.values.keys():
            sys.exit(f'{food.fdc} {food.name}: missing nutrients')
        kind, category = category_of(food)
        servings, density = servings_of(food, kind, category)
        rows.append({
            'id': f'u{food.fdc}', 'name_vi': item['name_vi'] or item['name_en'],
            'name_en': item['name_en'],
            'aliases': split(item['aliases_vi']) + split(item['aliases_en']), 'near': [],
            'kind': kind, 'category': category,
            **{to: food.values[k] for to, k in zip(('kcal', 'protein', 'carbs', 'fat'), MACROS)},
            'density': (density or 1.0) if kind == 'drink' else None,
            'servings': servings or [('phần', 240 if kind == 'drink' else 100)],
            'basis': 'measured', 'source': f'USDA {food.origin} {food.fdc}: {food.name}',
            'origin': food.origin})
    # One name, one row: the survey row has the servings, so it stays.
    best = {}
    for row in sorted(rows, key=lambda r: r['origin'] != 'FNDDS'):
        other = best.setdefault(key(row['name_vi']), row)
        if other is not row:
            other['aliases'] += [a for a in row['aliases'] if a not in other['aliases']]
            dropped_names.append((row['name_vi'], row['source'], other['source']))
    return list(best.values())


# --- Recipes ----------------------------------------------------------------

def parse_mix(text):
    body, _, cooked = text.partition('=')
    parts = [part.split() for part in body.split(',')]
    items = [(code, float(grams)) for code, grams in parts]
    return items, float(cooked) if cooked.strip() else sum(g for _, g in items)


class Kitchen:
    def __init__(self, usda_foods):
        self.usda = usda_foods
        self.refs = {r['code']: r for r in read(HERE / 'ingredients.csv')}
        self.components = {r['code']: r for r in read(VN / 'components.csv')}

    def values(self, code):
        """Per 100 g: (kcal, protein, carb, fat)."""
        ref = 'c:' + code[2:] if code.startswith('c:') else self.refs[code]['ref']
        kind, _, rest = ref.partition(':')
        if kind == 'c':
            row = self.components[rest]
            return tuple(float(row[k]) for k in ('kcal_per_100g', 'protein_g', 'carb_g', 'fat_g'))
        if kind == 'nin':
            return FOODS[rest][1:]
        if kind == 'fdc':
            return tuple(self.usda[rest].values[k] for k in MACROS)
        return self.cook(*parse_mix(rest))

    def cook(self, items, cooked):
        total = [0.0] * 4
        for code, grams in items:
            for i, value in enumerate(self.values(code)):
                total[i] += value * grams / 100
        return tuple(value * 100 / cooked for value in total)

    def name(self, code):
        return self.components[code[2:]]['name_vi'] if code.startswith('c:') else \
            self.refs[code]['name_vi']

    def cite(self, code, seen):
        """Adds the table rows behind an ingredient to [seen]."""
        ref = 'c:' + code[2:] if code.startswith('c:') else self.refs[code]['ref']
        kind, _, rest = ref.partition(':')
        if kind == 'mix':
            for part, _ in parse_mix(rest)[0]:
                self.cite(part, seen)
        elif kind == 'c':
            seen['components.csv'].append(rest)
        elif kind == 'fdc' or rest.startswith('fdc'):
            seen['USDA'].append(rest.removeprefix('fdc'))
        elif rest != 'water':
            seen['Viện Dinh dưỡng'].append(rest)

    def source(self, items, cooked, note):
        text = 'Công thức nhóm ước lượng cho 1 phần: ' + ', '.join(
            f'{self.name(code)} {number(grams, 1)} g' for code, grams in items)
        text += f'; thành phẩm {number(cooked, 0)} g; nguyên liệu theo '
        seen = defaultdict(list)
        for code, _ in items:
            self.cite(code, seen)
        text += ', '.join(f"{name} {' '.join(dict.fromkeys(codes))}"
                          for name, codes in seen.items())
        return f'{text}; {note}' if note else text


def recipe_rows(kitchen):
    rows = []
    for line in (HERE / 'recipes_vi.txt').read_text(encoding='utf-8').splitlines():
        if not line.strip() or line.startswith('#'):
            continue
        parts = (line.split('|') + ['', ''])[:9]
        slug, vi, en, aliases, category, serving, mix, cooked, note = (p.strip() for p in parts)
        items, total = parse_mix(mix)
        cooked = float(cooked) if cooked else total
        kcal, protein, carb, fat = kitchen.cook(items, cooked)
        unit, _, count = serving.partition('/')
        drink = category == 'drink'
        servings = [(unit, cooked / int(count or 1))]
        if count and int(count) > 1:
            servings.insert(0, ('phần', cooked))
        rows.append({
            'id': f'v_{slug}', 'name_vi': vi, 'name_en': en, 'aliases': split(aliases), 'near': [],
            'kind': 'drink' if drink else 'food', 'category': category, 'kcal': kcal,
            'protein': protein, 'carbs': carb, 'fat': fat,
            # Sugar and milk make a drink slightly heavier than water.
            'density': 1.03 if drink else None, 'servings': servings, 'basis': 'recipe',
            'source': kitchen.source(items, cooked, note), 'origin': 'recipe'})
    return rows


# --- Putting it together ----------------------------------------------------

def tidy_terms(rows, dishes, report):
    """A search term belongs to the food that has it as its name; dishes come
    first, then recipes, then USDA rows."""
    owner = {}
    for dish in dishes:
        for term in (dish['name_vi'], dish['name_en'], *split(dish['aliases'])):
            owner.setdefault(key(term), 'd:' + dish['code'])
    for row in rows:
        owner.setdefault(key(row['name_vi']), row['id'])
    for row in rows:
        kept, seen = [], {key(row['name_vi']), key(row['name_en'])}
        for alias in row['aliases']:
            k = key(alias)
            if k in seen:
                continue
            seen.add(k)
            if owner.get(k, row['id']) != row['id']:
                report.append(f"{row['id']} {row['name_vi']}: bỏ từ khóa '{alias}' ({owner[k]})")
                continue
            kept.append(alias)
        row['aliases'] = kept
    # The same alias on several rows stays with the first (recipes, then survey).
    for row in rows:
        for alias in list(row['aliases']):
            if owner.setdefault(key(alias), row['id']) != row['id']:
                row['aliases'].remove(alias)
                report.append(f"{row['id']} {row['name_vi']}: '{alias}' đã thuộc {owner[key(alias)]}")


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    raw = sys.argv[1]
    foods = {**usda.load(raw, usda.SURVEY, 'FNDDS'), **usda.load(raw, usda.LEGACY, 'SR Legacy')}
    dish_names = {r['code']: r for r in read(VN / 'dish_names.csv')}
    dishes = [{**r, **dish_names[r['code']]} for r in read(HERE / 'dishes.csv')]
    report, merged = [], []
    measured = usda_rows(foods, read(HERE / 'names_vi.csv'), merged)
    recipes = recipe_rows(Kitchen(foods))

    taken = {key(d['name_vi']): 'd:' + d['code'] for d in dishes}
    taken.update({key(r['name_vi']): r['id'] for r in recipes if key(r['name_vi']) not in taken})
    rows = list(recipes)
    for row in measured:
        if key(row['name_vi']) in taken:
            report.append(f"bỏ {row['source']} ({row['name_vi']}): đã có {taken[key(row['name_vi'])]}")
        else:
            rows.append(row)

    by_name = {key(r['name_vi']): r for r in rows}
    for extra in read(HERE / 'extra_terms.csv'):
        row = by_name.get(key(extra['name_vi']))
        if row is None:
            sys.exit(f"extra_terms.csv: không có món '{extra['name_vi']}'")
        row['aliases'] = split(extra['exact']) + row['aliases']
        row['near'] += split(extra['near'])
    tidy_terms(rows, dishes, report)

    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / 'foods.csv').open('w', encoding='utf-8', newline='') as file:
        writer = csv.DictWriter(file, FIELDS, lineterminator='\n', extrasaction='ignore')
        writer.writeheader()
        for row in rows:
            writer.writerow({
                **row, 'aliases': ';'.join(row['aliases']), 'near': ';'.join(row['near']),
                'kcal': number(row['kcal'], 1), 'protein': number(row['protein'], 1),
                'carbs': number(row['carbs'], 1), 'fat': number(row['fat'], 1),
                'density': number(row['density']) if row['density'] else '',
                'servings': ';'.join(f'{n}:{number(g, 0 if g >= 20 else 1)}' for n, g in row['servings'])})
    with (OUT / 'dishes.csv').open('w', encoding='utf-8', newline='') as file:
        file.write((HERE / 'dishes.csv').read_text(encoding='utf-8'))

    notes = Path(raw) / 'build_report.txt'
    notes.write_text('\n'.join([*(f'gộp {a}: {b} -> {c}' for a, b, c in merged), *report]) + '\n',
                     encoding='utf-8')
    for name in ('foods.csv', 'dishes.csv'):
        data = (OUT / name).read_bytes()
        print(f'{name}: {len(data) / 1024:.0f} KB, gzip {len(gzip.compress(data, 9)) / 1024:.0f} KB')
    print(f'{len(rows)} foods: {len(rows) - len(recipes)} USDA, {len(recipes)} recipes; '
          f'{len(merged)} USDA rows merged by name; {len(report)} notes in {notes}')


if __name__ == '__main__':
    main()
