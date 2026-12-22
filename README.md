# MacroRunner: offline Android app for Vietnamese food and training

MacroRunner photographs a meal, recognises the dish and the foods on the plate,
and estimates its calories and macros from a sourced Vietnamese nutrition
table. It also plans Vietnamese meals, builds workout routines and suggests
Progressive Overload targets. Everything, including the three recognition
models, runs on the phone. The app is the NLCN project of a two-person team
(`docs/PHAN_CONG.md`) and grew out of OptiFit 1.0, the NLCSN project
(<https://github.com/JimeaVV/nlcsn>). `docs/THAY_DOI_TU_NLCSN.md` lists what
changed since then, in Vietnamese.

In the code the app keeps its old name: Dart package `optifit`, application ID
`io.github.jimeavv.optifit`. Changing the ID would make Android treat it as a
different app and lose the user's data.

## What the app does

- **Scan.** The in-app camera takes a photo; three TFLite models read it:
  - `food_v1.tflite`, EfficientNetB3 with two heads: one of 91 dishes (plus
    `khac` for dishes the app does not know) and 25 components. Test top-1
    87.1%, top-3 95.0% on 22,229 photos.
  - `detector.tflite`, YOLO11s, finds 21 kinds of food on a plate (rice,
    chicken, pork, egg, vegetables…).
  - `meat_classifier.tflite`, MobileNetV3, takes a second look at each meat
    box. With the detector it finds 58.4% of the foods (455/779) on 460 cơm
    phần test photos, with 187 wrong finds.

  The user confirms the dish, components and portion before anything is
  logged. Thresholds come from the model cards in `assets/models/`, so a new
  model needs no code change.
- **Diary.** Meals per day, search without diacritics, favourites, recent
  foods, water. Entries keep a nutrition snapshot, so later dataset fixes do
  not change past days.
- **Meal plan.** Whole Vietnamese dishes or a cơm phần (rice, one or two
  mains, vegetables, soup) composed by Branch & Bound with protein and calorie
  bounds, at most 300,000 nodes and a seed, so the same seed gives the same
  plan.
- **Workout.** 123 exercises (38 Beginner, 49 Intermediate, 36 Pro), routines
  by level and time, Progressive Overload from the last two sessions, a rest
  timer and a progress chart per exercise.
- **Today, profile, reminders.** Calorie ring, macros, water, streak, weight
  history, an adaptive TDEE from logged data, meal and water reminders (exact
  alarms when Android allows them), a home screen widget, JSON backup and
  restore. Vietnamese (default) and English.

### Web app

`webapp/` is a separate web version in React, TypeScript and three.js, for
people without an Android phone: <https://macrorunner.vercel.app>. It has the
same diary, meal plans, workouts and backup file; the recommendation engine is
ported and tested against the Dart one. Scanning needs an invite code: the
photo goes to Claude through a small relay (`api/`, `web_relay/`), which names
the foods, and the numbers come from 3,066 sourced foods in
`assets/data/foods`. Details: `docs/WEB_VERCEL.md`, `docs/web_react/`.

### Optional online mode (test builds only)

Builds made with `--dart-define=ONLINE_MODE=true` can also send the photo to
Gemini (Lite 3.5, Hydrogen 4) or Claude (Haiku, Sonnet, Opus 5.5). The tester
pastes their own API key in Settings; Android stores it encrypted, and no key
is in the repository or any APK. The model only names foods from the
detector's 21 classes; calories still come from the app's CSV files. CI and
release builds have no online mode and never connect. Details:
`docs/CHE_DO_ONLINE.md`.

## Install

Every push to `main` builds signed APKs in GitHub Actions and publishes them
as the rolling [`latest` release](https://github.com/JimeaVV/nlcn/releases/tag/latest).
Pick `OptiFit-…-arm64-v8a.apk` for current phones (the file name still uses
the old name), copy it to the phone and install it. The installed app works
offline from its first launch.

## Run and build

Flutter 3.44.4 and the Android SDK are needed on the development computer.

```powershell
flutter pub get
flutter run
flutter build apk --release --split-per-abi
```

Release builds use the project key when `android/key.properties` exists
(git-ignored; it points to a keystore kept outside the repository). Without
it they fall back to the debug key, which builds but cannot update an install
signed with the real key. Keep the keystore backed up: without it no
installed copy can ever be updated.

## Checks

GitHub Actions (`.github/workflows/ci.yml`) runs on every pull request into
`main` and blocks the merge until it is green:

```powershell
flutter gen-l10n               # lib/l10n must match the .arb files
dart format --output=none --set-exit-if-changed lib test tool
flutter analyze
flutter test                   # 330 tests
flutter test tool/ui_screenshots --update-goldens   # screens render without overflow
python tool/check_vn_food.py   # every nutrition number has a source
python tool/check_secrets.py repo
```

The release workflow also checks the APK signature against
`RELEASE_CERT_SHA256` and scans the APKs for API keys before publishing.

## Project structure

- `lib/screens/`, `lib/widgets/`: screens and shared widgets;
  `lib/screens/scan_result/` holds the cards of the scan result screen.
- `lib/services/`: SQLite (schema version 6), dataset loading, the TFLite
  recogniser, detector and meat classifier, the online recogniser,
  notifications, backup, the home screen widget.
- `lib/engine/`: pure Dart nutrition targets, meal planners, workout ranking,
  Progressive Overload and adaptive TDEE, ported from the original Python
  backend and extended.
- `lib/l10n/`: Vietnamese (`app_vi.arb`, template) and English strings,
  generated by `flutter gen-l10n`.
- `assets/models/`: the three models, their label files and model cards,
  and `online_classes.json` for the online mode.
- `assets/data/vn_food/`: dishes, components, portions and variants with
  their sources (Vietnamese National Institute of Nutrition first, then USDA
  FoodData Central; recipe-based rows are marked as estimates).
- `assets/data/recommendations.json`: exercises and the original food list.
- `tool/train/`: training notebooks (`train_food_model.py`,
  `train_detector.py`, `train_meat_classifier.py`) with smoke tests; training
  runs on Kaggle or Colab.
- `docs/MODEL_CONTRACT.md`: the agreement between app and models (dish and
  component lists, input and output formats, model card lines), version 1.10.
- `docs/QUA_TRINH_THUC_HIEN.md`: the project log, in Vietnamese.
- `backend/`: the original Python implementation, kept as an algorithm
  reference; the app does not use it.

## Limits

- Pork and chicken are the weakest classes on cơm phần photos, and no public
  set of Vietnamese cơm phần photos with a box per food exists yet.
- The test set has no photos taken by the team, so 87.1% may be higher than
  real use. Cơm gà, phở gà and cháo have no test photos.
- Default portions and unit weights are the team's estimates, not weighed.
  The app does not estimate grams from the photo; the online mode offers
  Gemini's gram guess as an unverified suggestion only.
- Nutrition targets use Mifflin-St Jeor and editable defaults for adults
  18–100. They are product defaults, not medical advice.
