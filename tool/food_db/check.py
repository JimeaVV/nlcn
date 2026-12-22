"""Checks assets/data/foods/ after a build, or after someone edits it.

    python tool/food_db/check.py

Exits with an error when a row has a duplicate id or name, a missing source or
serving, a number out of range, energy that does not fit its macros, or when
the files are too big to send to a phone.
"""
import csv
import gzip
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
FOODS = ROOT / 'assets' / 'data' / 'foods'
VN = ROOT / 'assets' / 'data' / 'vn_food'
MAX_GZIP_KB = 350
MIN_VIETNAMESE = 1500
CATEGORIES = {'drink', 'soup', 'main', 'rice', 'noodle', 'bread', 'dessert', 'dairy', 'sauce',
              'snack', 'fruit', 'veg'}
VIETNAMESE = re.compile('[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹàáãèéìíòóõùúýĩũ]', re.I)
# Energy that 4/4/9 cannot explain: alcohol; fibre, polyols and acids that
# USDA counts as carbohydrate.
ALCOHOL = re.compile(
    r'alcohol|beer|wine|liqueur|whisk|vodka|rum\b|gin\b|brandy|tequila|cocktail|sake|mart|marga|'
    r'mulled|scotch|glug|daiquiri|colada|seltzer|sangria|mimosa|punch|spritz|bloody|mojito|manhattan|collins|mule|'
    r'island|fashioned|cosmo|jager|cider|irish|eggnog|vermouth|sherry|port\b|screwdriver|sour\b|'
    r'gimlet|fizz|michelada|shot|sling|russian|kamikaze|cooler|highball|slammer|mai tai|zombie|'
    r'rusty|mulled|scotch|extract, vanilla|vanilla extract', re.I)
LOW_ENERGY_CARB = re.compile(
    r'bran\b|sugar[- ]?free|sugar free|dietetic|gum|sweetener|sugar substitute|vinegar|leaven|seaweed|'
    r'spices|cocoa|tea|coffee|mushroom|konjac|artichoke|lemon|lime|agar|raspberr|blackberr|'
    r'reduced sugar|no sugar added|low calorie|low carb|stevia|fiber|cinnamon|okra|sugar substitute|'
    r'peel|lemongrass|baking|thyme', re.I)


def read(path):
    with path.open(encoding='utf-8', newline='') as file:
        return list(csv.DictReader(file))


def key(text):
    return ' '.join(re.findall(r'\w+', unicodedata.normalize('NFC', text.lower())))


def check_row(row, errors):
    where = f"{row['id']} {row['name_vi']}"

    def fail(text):
        errors.append(f'{where}: {text}')

    if not row['name_vi'] or not row['name_en']:
        fail('thiếu tên')
    if row['name_vi'] != unicodedata.normalize('NFC', row['name_vi']):
        fail('tên không ở dạng NFC')
    if row['kind'] not in ('food', 'drink') or row['category'] not in CATEGORIES:
        fail(f"loại lạ {row['kind']}/{row['category']}")
    if (row['kind'] == 'drink') != (row['density'] != ''):
        fail('khối lượng riêng chỉ dành cho đồ uống')
    if row['density'] and not .7 <= float(row['density']) <= 1.4:
        fail(f"khối lượng riêng {row['density']}")
    if row['basis'] not in ('measured', 'recipe'):
        fail('basis lạ')
    if row['basis'] == 'measured' and not re.match(r'USDA (FNDDS|SR Legacy) \d+: .', row['source']):
        fail('nguồn không trỏ tới một dòng USDA')
    if row['basis'] == 'recipe' and not re.match(
            r'Công thức nhóm ước lượng .+ g; thành phẩm \d+ g; nguyên liệu theo \S', row['source']):
        fail('ước lượng phải ghi công thức, khối lượng thành phẩm và mã nguyên liệu')

    kcal, protein, carbs, fat = (float(row[k]) for k in ('kcal', 'protein', 'carbs', 'fat'))
    if not 0 <= kcal <= 905 or min(protein, carbs, fat) < 0 or protein + carbs + fat > 101.5:
        fail(f'số liệu ngoài khoảng: {kcal} kcal, P {protein} C {carbs} F {fat}')
    atwater = 4 * protein + 4 * carbs + 9 * fat
    recipe = row['basis'] == 'recipe'
    limit = max(12, .15 * atwater) if recipe else max(25, .22 * atwater)
    if abs(kcal - atwater) > limit:
        text = row['source']
        if not (kcal > atwater and ALCOHOL.search(text)
                or kcal < atwater and LOW_ENERGY_CARB.search(text) and atwater - kcal < 200
                or kcal == 0 and 'Sugar substitute' in text):
            fail(f'{kcal:.0f} kcal nhưng đạm, tinh bột, béo cho {atwater:.0f}')

    servings = [part.rpartition(':') for part in row['servings'].split(';') if part]
    if not servings:
        fail('thiếu khẩu phần')
    for name, _, grams in servings:
        if not name or not 0 < float(grams) <= 2500:
            fail(f'khẩu phần lạ {name}:{grams}')
    first = float(servings[0][2]) if servings else 0
    if recipe and row['category'] not in ('sauce',) and not 15 <= kcal * first / 100 + 15 <= 1015:
        fail(f'1 phần {kcal * first / 100:.0f} kcal')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    foods, dishes = read(FOODS / 'foods.csv'), read(FOODS / 'dishes.csv')
    errors = []
    for row in foods:
        check_row(row, errors)

    codes = {r['code'] for r in read(VN / 'dish_names.csv')}
    names = {r['code']: r for r in read(VN / 'dish_names.csv')}
    if {d['code'] for d in dishes} != codes:
        errors.append(f"dishes.csv lệch dish_names.csv: {codes ^ {d['code'] for d in dishes}}")
    owner, ids = {}, set()
    for dish in dishes:
        for term in {key(t) for t in (names[dish['code']]['name_vi'], *dish['aliases'].split(';'))}:
            if owner.setdefault(term, dish['code']) != dish['code']:
                errors.append(f"từ khóa '{term}' thuộc cả {owner[term]} và {dish['code']}")
    for row in foods:
        if row['id'] in ids:
            errors.append(f"trùng id {row['id']}")
        ids.add(row['id'])
        for term in {key(t) for t in (row['name_vi'], *row['aliases'].split(';')) if t}:
            if owner.setdefault(term, row['id']) != row['id']:
                errors.append(f"từ khóa '{term}' thuộc cả {owner[term]} và {row['id']}")

    vietnamese = sum(bool(VIETNAMESE.search(r['name_vi'])) for r in foods)
    if vietnamese < MIN_VIETNAMESE:
        errors.append(f'chỉ có {vietnamese} tên tiếng Việt')
    size = sum(len(gzip.compress((FOODS / n).read_bytes(), 9)) for n in ('foods.csv', 'dishes.csv')) / 1024
    if size > MAX_GZIP_KB:
        errors.append(f'{size:.0f} KB nén, quá {MAX_GZIP_KB} KB')
    for error in errors:
        print('LỖI', error)
    recipes = sum(r['basis'] == 'recipe' for r in foods)
    print(f"{len(foods)} món ({len(foods) - recipes} USDA, {recipes} ước lượng theo công thức), "
          f"{vietnamese} tên tiếng Việt, {sum(r['kind'] == 'drink' for r in foods)} đồ uống, "
          f'{size:.0f} KB nén; {len(errors)} lỗi')
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
