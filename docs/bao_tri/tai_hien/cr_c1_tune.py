"""Picks the new dua_leo_ca_chua threshold for CR-C1 on FoodInsSeg's val
half (even ids) and reports it on the test half (odd ids), so the number
reported was not tuned on.

    python docs/bao_tri/tai_hien/cr_c1_tune.py FOODINSSEG_ROOT VAL_DIR TEST_DIR
        [--models assets/models]

The threshold kept is the one with the best F1 for the class on val, from
the thresholds the card's other classes use in steps of 0.02. The detector's
boxes are cached in each folder (eval_meat_classifier.py), so a second run
takes seconds.
"""
import argparse
import os

import cr_c1_eval as c1

ev = c1.ev


def class_counts(photos, t, threshold):
    hit = wrong = 0
    for truth, boxes in photos:
        reported = any(c == t and s >= threshold for c, s, *_ in boxes)
        hit += reported and t in truth
        wrong += reported and t not in truth
    has = sum(t in truth for truth, _ in photos)
    return hit, has, wrong


def f1(hit, has, wrong):
    return 2 * hit / (has + hit + wrong) if has + hit + wrong else 0.0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('root')
    parser.add_argument('val')
    parser.add_argument('test')
    parser.add_argument('--models', default=os.path.join(c1.REPO, 'assets', 'models'))
    args = parser.parse_args()
    classes = open(os.path.join(args.models, 'detector_classes.txt')).read().split()
    t = classes.index(c1.TARGET)
    classifier = os.path.join(args.models, 'meat_classifier.tflite')

    print(f'{c1.build(args.root, args.val, classes, "val")} val photos')
    print(f'{c1.build(args.root, args.test, classes, "test")} test photos')
    val, meat_ids, thresholds, iou_limit = ev.collect(args.val, args.models, classifier)
    test, *_ = ev.collect(args.test, args.models, classifier)
    current = thresholds[t]

    print(f'\nVal, {c1.TARGET}:  threshold  found  wrong  F1')
    best = None
    for step in range(5, 31):
        th = round(step * 0.02, 2)
        hit, has, wrong = class_counts(val, t, th)
        score = f1(hit, has, wrong)
        if best is None or score > best[1] + 1e-9:
            best = (th, score)
        mark = '  <- card' if abs(th - current) < 1e-9 else ''
        print(f'  {th:.2f}  {hit:3}/{has}  {wrong:3}  {score:.3f}{mark}')
    chosen = best[0]
    print(f'Best F1 on val: {chosen:.2f}')

    print(f'\nTest (not tuned on), {c1.TARGET}:')
    for th in (current, chosen):
        hit, has, wrong = class_counts(test, t, th)
        print(f'  {th:.2f}  found {hit}/{has}, wrong {wrong}, F1 {f1(hit, has, wrong):.3f}')

    print('\nTest, all foods (detector alone, as in DETECTOR_CARD.md):')
    ev.show(f'  card ({current:.2f})', ev.run(test, thresholds, iou_limit, meat_ids))
    new = list(thresholds)
    new[t] = chosen
    ev.show(f'  new ({chosen:.2f})', ev.run(test, new, iou_limit, meat_ids))
    print('\nTest, with the meat classifier (the app\'s full pipeline):')
    meat_card = open(os.path.join(args.models, 'MEAT_CARD.md'), encoding='utf-8').read()
    settings = {k: ev.card_value(meat_card, line) for k, line in ev.CARD_LINES.items()}
    settings = {k: v for k, v in settings.items() if v is not None}
    ev.show(f'  card ({current:.2f})', ev.run(test, thresholds, iou_limit, meat_ids, **settings))
    ev.show(f'  new ({chosen:.2f})', ev.run(test, new, iou_limit, meat_ids, **settings))


if __name__ == '__main__':
    main()
