"""Reproduces CR-C1: how often the detector reports cucumber/tomato
(dua_leo_ca_chua) on plates that have none, on the 459 FoodInsSeg test
photos (cơm phần), the way the app runs it.

    python docs/bao_tri/tai_hien/cr_c1_eval.py FOODINSSEG_ROOT WORK_DIR
        [--models assets/models]

FOODINSSEG_ROOT holds `annotations/Test.json` and `images/test/` from the
FoodInsSeg zip (tool/train/train_detector.py, FOODINSSEG_ID). The test half
is built exactly as train_detector.py does it: Test.json photos with an odd
id, no food from FIS_UNSURE, at least one food of ours. The photos are
copied to WORK_DIR/images with their classes in WORK_DIR/labels, and the
detector runs through tool/train/eval_meat_classifier.py's collect(), so the
letterbox, per-class thresholds and NMS are the app's.

Needs tensorflow 2.18, pillow and numpy (tool/train/.venv).
"""
import argparse
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
sys.path.insert(0, os.path.join(REPO, 'tool', 'train'))
import eval_meat_classifier as ev  # noqa: E402

# Copied from tool/train/train_detector.py.
FIS_CLASS = {
    'rice': 'com', 'pork': 'heo', 'chicken duck': 'ga', 'steak': 'bo',
    'fish': 'ca', 'shrimp': 'tom', 'egg': 'trung', 'tofu': 'dau_hu',
    'french fries': 'khoai_tay_chien', 'cucumber': 'dua_leo_ca_chua',
    'tomato': 'dua_leo_ca_chua', 'lettuce': 'rau', 'broccoli': 'rau',
    'cabbage': 'rau', 'bean sprouts': 'rau', 'rape': 'rau',
}
FIS_UNSURE = {
    'bread', 'noodles', 'pasta', 'soup', 'fried meat', 'sausage',
    'wonton dumplings', 'hanamaki baozi', 'hamburg', 'salad',
    'other ingredients',
}
TARGET = 'dua_leo_ca_chua'


def build(root, work, classes, half='test'):
    """Copies the [half] of FoodInsSeg's test photos (test: odd ids, val:
    even ids) into [work]; returns how many."""
    with open(os.path.join(root, 'annotations', 'Test.json')) as f:
        coco = json.load(f)
    names = {c['id']: c['name'] for c in coco['categories']}
    per_image = {}
    for a in coco['annotations']:
        per_image.setdefault(a['image_id'], []).append(a)
    os.makedirs(os.path.join(work, 'images'), exist_ok=True)
    os.makedirs(os.path.join(work, 'labels'), exist_ok=True)
    count = 0
    for image in coco['images']:
        if image['id'] % 2 != (1 if half == 'test' else 0):
            continue
        found = per_image.get(image['id'], [])
        if any(names[a['category_id']] in FIS_UNSURE for a in found):
            continue
        codes = {FIS_CLASS[names[a['category_id']]] for a in found
                 if names[a['category_id']] in FIS_CLASS
                 and a['bbox'][2] > 0 and a['bbox'][3] > 0}
        if not codes:
            continue
        name = image['file_name']
        target = os.path.join(work, 'images', os.path.basename(name))
        if not os.path.exists(target):
            shutil.copyfile(os.path.join(root, 'images', 'test', name), target)
        stem = os.path.splitext(os.path.basename(name))[0]
        with open(os.path.join(work, 'labels', stem + '.txt'), 'w') as f:
            f.writelines(f'{classes.index(c)}\n' for c in sorted(codes))
        count += 1
    return count


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('root')
    parser.add_argument('work')
    parser.add_argument('--models', default=os.path.join(REPO, 'assets', 'models'))
    parser.add_argument('--half', choices=['test', 'val'], default='test')
    args = parser.parse_args()
    classes = open(os.path.join(args.models, 'detector_classes.txt')).read().split()
    print(f'{build(args.root, args.work, classes, args.half)} {args.half} photos')

    photos, meat_ids, thresholds, iou_limit = ev.collect(
        args.work, args.models, os.path.join(args.models, 'meat_classifier.tflite'))
    ev.show('Detector alone, card thresholds',
            ev.run(photos, thresholds, iou_limit, meat_ids))

    # Wrong finds per class at the card's thresholds.
    wrong = {c: 0 for c in classes}
    for truth, boxes in photos:
        found = {c for c, s, *_ in boxes if s >= thresholds[c]}
        for c in found - truth:
            wrong[classes[c]] += 1
    print('\nWrong finds per class (card thresholds):')
    for name, n in sorted(wrong.items(), key=lambda kv: -kv[1])[:8]:
        print(f'  {name:18} {n}')

    t = classes.index(TARGET)
    has = sum(t in truth for truth, _ in photos)
    print(f'\n{TARGET}: on {has} of {len(photos)} photos; current threshold '
          f'{thresholds[t]:.2f}')
    print('threshold  found     wrong  (wrong = reported on a plate without it)')
    for th in [0.10, 0.12, 0.14, 0.16, 0.18, 0.20, 0.22, 0.25, 0.28, 0.30,
               0.35, 0.40, 0.45, 0.50]:
        hit = bad = 0
        for truth, boxes in photos:
            reported = any(c == t and s >= th for c, s, *_ in boxes)
            hit += reported and t in truth
            bad += reported and t not in truth
        mark = '  <- card' if abs(th - thresholds[t]) < 1e-9 else ''
        print(f'  {th:.2f}     {hit:3}/{has}   {bad:3}{mark}')


if __name__ == '__main__':
    main()
