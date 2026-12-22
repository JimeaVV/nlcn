# MacroRunner web rewrite: specification

Source of truth: the Flutter app in `lib/` at commit `8d2f3f5`. This file says
what the React + TypeScript version must do so that no feature of the current
**web** build is lost. Paths are relative to the repo root; `file:line` points
at the Dart code to read when a sentence here is not enough. Copy is named by
its key in `lib/l10n/app_vi.arb` / `app_en.arb`; never retype it.

Contents: [0 Ground rules](#0-ground-rules) ·
[1 Screens](#1-screens) · [2 Data](#2-data) · [3 Engine](#3-engine) ·
[4 Scan](#4-scan-flow) · [5 Data files](#5-data-files) ·
[6 IndexedDB of the Flutter web build](#6-indexeddb-of-the-flutter-web-build) ·
[7 Checklist](#7-checklist) · [8 Open decisions](#8-open-decisions)

---

## 0. Ground rules

### 0.1 What the web build is today

- `kIsWeb` / `relayBuild` select the web path: `lib/main.dart:23,31,32`
  (SQLite factory, no reminders), `lib/services/online_recognizer.dart:28`
  (`relayBuild = kIsWeb`), `:593-604`, `lib/screens/scan_result_screen.dart:371`
  (photo from a blob URL), `lib/screens/scan_screen.dart:267` (no file delete),
  `lib/screens/settings_screen.dart:367` (no photo collection card),
  `lib/services/home_widget_sync.dart:12`,
  `lib/services/on_device_models_web.dart` (no recognizer, no detector).
- The only recognition is `/api/scan` (Claude Haiku through the relay). The
  relay (`api/scan.js`, `web_relay/relay.js`) is kept as is.

### 0.2 Android only: do NOT port

| Not ported | Where |
|---|---|
| Meal reminders, exact-alarm hint | `lib/services/reminder_service.dart`, `settings_screen.dart:675` |
| Water reminders | `lib/services/water_reminder_service.dart`, `settings_screen.dart:611` |
| Home-screen widget | `lib/services/home_widget_sync.dart` |
| Photo collection for training | `lib/services/photo_collector.dart`, `settings_screen.dart:540` |
| TFLite dish model, plate detector, meat classifier | `tflite_food_recognizer.dart`, `food_detector.dart`, `meat_classifier.dart` |
| Detection boxes on the photo, scan timing line | `scan_result_screen.dart:380`, `scan_result/dish_card.dart:164` |
| Dish guesses with %, "maybe" badges, folded component suggestions, low-confidence and not-in-app hints | `dish_card.dart:66-110,135-145`, `components_card.dart:78-167` |
| Gemini / Claude key fields, model chooser, direct calls, model fallback | `settings_screen.dart:734`, `online_recognizer.dart:996` and below |

Unused on the web, so their keys need no UI: `reminder*`, `waterReminders*`,
`widget*`, `collect*`, `onlineKey*`, `onlineClaudeKey*`, `onlineNeedsKey`,
`onlineTitle/Body/Switch/Note` (without `Web`), `scanOnlineFailed`,
`scanOnlineFellBack`, `scanDetected*`, `scanSuggestions*`, `scanMaybe`,
`scanLowConfidence`, `scanNotInApp`, `scanModelPending`, `scanTiming`,
`scanAskingOnline`, `scanUseOffline`, `scanBoxesLabel`, `onlineModelLabel`,
`detectorClassName`. Unused anywhere in `lib/`: `logResult`,
`diaryProteinProgress`, `diaryMacros`, `proteinGrams`, `restTimerStart`,
`remindersChangeTime`.

### 0.3 Localisation

- Two languages, `vi` (default) and `en`; 525 message keys, the same set in
  both files. Generate the TS messages from the arb files, do not copy by hand.
- ICU syntax used: `select` in `detectorClassName`, `scanOnlineFailed`,
  `onlineNeedsKey`, `scanOnlineFailedWeb` (both languages); `plural` in
  `scanOnlinePlate` and `scanDetectedPlate` (**English only**; Vietnamese has a
  plain string). Of these the web needs `scanOnlineFailedWeb` and
  `scanOnlinePlate`.
- About 55 messages contain NBSP (U+00A0) between a number and its unit. Keep
  it. Code adds more: `"\u00A0kcal"`, `"\u00A0g"`, `"\u00A0kg"`.
- Changing the language retranslates everything on screen, visible error
  messages included. Exceptions: a generated or saved meal plan and logged food
  names keep the language they were made in.
- Label mappings (dataset value → key) are in `lib/l10n/l10n.dart:45-157`:
  `goalLabel`, `goalShortLabel`, `mealLabel` (`Breakfast`…), `mealSlotLabel`,
  `levelLabel` (`pro` and `expert` → `levelPro`), `difficultyLabel`,
  `muscleLabel` (16), `equipmentLabel` (8), `overloadMessage`, `targetError`,
  `recommendationError`. An unknown value is shown as it is. Exercise names are
  English in both languages.

### 0.4 Number and date formatting (`l10n.dart:15-43`)

- `formatNumber(v, decimals=0)`: fixed decimals; vi `1.800,5`, en `1,800.5`.
  Dart `intl` 0.20.2 splits off the integer part, multiplies the fraction by
  10^decimals and rounds that product half away from zero. `Intl.NumberFormat`
  is not the same: 1.15 with 1 decimal is `1.1` in Dart and `1.2` in
  `Intl`; of the values 0.00, 0.01, … 4 % differ at 1 decimal (none at 0
  decimals; checked in Node against a transcription of the Dart code). Port
  the split-and-round step and use `Intl` for the separators only.
- `formatMeasurement(v)`: 0 decimals when whole, else 1.
- `formatSigned(v, decimals)`: `+` only when `v > 0`; decided before rounding,
  so `0.04` prints `+0.0`.
- Dates in both languages: `dd/mm/yyyy`; short `dd/mm`; with time
  `dd/mm/yyyy HH:mm` in local time.
- Input fields are filled two ways: `_inputNumber` (`profile_screen.dart:917`)
  prints with a decimal **point** and no grouping; `formatMeasurement` (grams,
  exercise load) uses the language's separators and 1 decimal.
- `parseDecimal` (`lib/core/number_input.dart:4`): trim, replace every `,` with
  `.`, parse as a double, finite or null. So `1,5` and `1.5` are both 1.5, and
  `1.800` is 1.8, never 1800. Do not use `parseFloat` (it accepts trailing
  text).
- `foldForSearch` / `matchesSearch` (`lib/core/text_search.dart:18`):
  lowercase, strip Vietnamese diacritics, `đ`→`d`; every word of the query
  must be a substring of the folded fields joined with a space; an empty query
  matches nothing. Tests: `test/text_input_test.dart`.

### 0.5 Shell and navigation (`lib/screens/home_screen.dart`)

- App bar: logo `assets/brand/logo.png` (30 px, radius 7), `MACRORUNNER`, and a
  gear (`navSettings`) that opens Settings as a page with a back button.
- Bottom bar, in order: Today `navToday`, Food `navFood`, a raised centre
  button `navScan`, Workout `navWorkout`, Profile `navProfile`. Scan is an
  action, never a selected tab. Start on Today.
- Food has tabs `navDiary`, `tabMealPlan`, `tabSaved`; Workout has
  `tabWorkoutPlan`, `navHistory`. Tabs swipe. All pages stay mounted: a typed
  form, a generated plan and a running rest timer survive switching.
- Refresh rules. These are easy to lose:

| Event | Refreshes |
|---|---|
| Select Today | Today |
| Select Food | Diary, Meal plan profile |
| Select Workout | Workout history |
| Select Profile | nothing (a draft is kept) |
| Open a Food tab | that tab (Diary / Meal plan profile / Saved) |
| Open Workout → History | Workout history |
| Profile or weight saved | Meal plan profile, Diary, Today |
| Meal plan logged | Diary, Today |
| Meal plan saved | Saved |
| Workout saved or exercise logged | Workout history, Today |
| Scan logged something | go to Food → Diary, refresh Diary and Today, snackbar `diaryAdded` |
| Training history cleared | Saved, Workout history, Today |
| Backup restored | everything |

- A second Scan cannot open while one is open (`home_screen.dart:104`).
- Loads carry a version number: a slow older load never overwrites a newer one
  (`today_screen.dart:78`, `diary_screen.dart:64`, `meal_screen.dart:81`,
  `profile_screen.dart:70`).
- Test: `test/navigation_test.dart`.

### 0.6 Look (`lib/core/cyber_theme.dart`)

Font Be Vietnam Pro (400–900, OFL licence text must stay reachable). Four
styles, default `cyberpunk`:

| Token | cyberpunk | minimalLight | forest | sunset |
|---|---|---|---|---|
| background | 070A12 | F5F7FA | 07130F | 160C18 |
| surface | 101626 | FFFFFF | 10231C | 28152E |
| surfaceAlt | 151D30 | F0F3F8 | 183229 | 38203F |
| primary (`cyan`) | 00F5FF | 1769E0 | 4ADE80 | FF8A3D |
| secondary (`magenta`) | FF2BD6 | 6C4DFF | 2DD4BF | B46CFF |
| highlight (`lime`) | B7FF00 | 138A5B | FACC15 | FFD166 |
| text | F3F7FF | 172033 | F0FFF7 | FFF6F0 |
| muted | A8B3C7 | 667085 | A7C5B5 | D4B7CF |
| danger | FF5370 | D92D20 | FB7185 | FF5D73 |
| warning | FFA62B | B54708 | FB923C | FFC14D |
| border | 273653 | D5DCE8 | 315748 | 654366 |
| brightness | dark | light | dark | dark |

Shared pieces: card (surface, radius 18, padding 18, border; at most one
`highlight` card per screen, with accent border and glow), full-width 52 px
main button that shows `processingButton` and a spinner while loading, info
button (`infoTooltip`; dialog with paragraphs), error box, floating snackbar, metric tile.
The Scan button face differs per style (`lib/widgets/scan_button_face.dart`,
`test/scan_button_face_test.dart`). Respect reduced motion. Do not use images,
names or branding of CD Projekt Red or Cyberpunk: Edgerunners (CLAUDE.md).

PWA manifest: standalone, portrait, theme and background `#070A12`, `lang: vi`,
icons 192/512/maskable (`web/manifest.json`).

---

## 1. Screens

### 1.1 Today / Hôm nay (`lib/screens/today_screen.dart`)

Title `todayTitle`, today's date, pull to refresh. Spinner while first loading.
Load failure: error box `todayLoadFailed` instead of the cards. Daily totals
and water are extras: if only they fail, the rest still shows (`:89-95`).

1. **No profile**: prompt card `mealProfileRequiredTitle`, text `diaryNoTarget`,
   button `mealOpenProfile` → Profile. The other cards still show.
2. **Nutrition** (highlight, `:279`): title `diaryEaten`; streak badge
   (`streakBadge`, semantics `streakDays`, `streakKeep`; dimmed when nothing is
   logged today); info `macroInfoTitle` / `macroInfo`; `streakNone` when the
   streak is 0; the intake summary (1.2); links `todayOpenDiary` and `navScan`.
3. **Water** (`:347`): `waterTitle`, info `waterNote`; − and + 250 ml
   (`waterRemove`, disabled at 0; `waterAdd`); `waterProgress(ml, 2000)`;
   `waterGlasses(floor(ml/250), 250)`; 8 tappable glasses
   (`lib/widgets/water_glasses.dart`: tapping glass n sets n×250, tapping the
   last full one removes it; more than 8 shows "+N"; two rows when narrow;
   semantics `waterGlassSemantics`). The number changes at once and is then
   saved; a failed save shows `diarySaveFailed` and does not roll back.
4. **Week** (`:407`): `weekTitle`; `weekEmpty` when no logged day, no training
   day and no weight change; else `weekLogged`, `weekAverage` (kcal 0
   decimals, protein 1) if any day is logged, `weekVsTarget(target, signed)`
   only with a target **and** at least 3 logged days, then `weekTraining` and
   `weekWeight(signed kg 1 decimal, dd/mm)` joined by ` • `.
5. **Weight** (`:460`): `weightTracking`; `noWeights` or `latestWeight` plus
   `todayWeightWeek`; button `logWeight` → Profile.
6. **Training** (`:507`): `navWorkout`; `todayNoExercise` or
   `todayExercisesLogged(count)`; `todayLastWorkout("<split> • <level>", date)`
   from the newest saved workout; button `workoutGenerate` → Workout. The split
   is printed raw (`Push`).

An invalid profile gives no targets (gauge shows eaten only), not an error.

### 1.2 Intake summary (`lib/widgets/intake_summary.dart`, shared)

- Today: 240° gauge, filled `clamp(eaten/target, 0, 1)`, amber past the target.
  Big number = |target − eaten|, or eaten without a target; label
  `gaugeLeftLabel` / `gaugeOverLabel` / `gaugeEatenLabel`; then
  `diaryCaloriesProgress(eaten, target)`. Emblem state (`:234`): empty (≤ 0),
  eating, nearly there (≥ 90 %), over.
- Diary: a one-line bar instead of the gauge (`:152`).
- Macro chips (`:345`; `macroCarbs`, `macroProtein`, `macroFat`): C/P/F share of energy in %, `–` when nothing with
  macros is logged. Bars (`:397`): eaten / target grams. Colours: carbs
  primary, protein highlight, fat secondary.
- Screen reader: `diaryRemaining`, `diaryOver`.
- Tests: `test/intake_summary_test.dart`.

### 1.3 Diary (`lib/screens/diary_screen.dart`)

- `diarySubtitle`; day selector: `diaryToday` or the date, `diaryPreviousDay`,
  `diaryNextDay` (disabled on today; the future is unreachable). Changing day
  shows the spinner. Pull to refresh. Failure: `diaryLoadFailed`.
- Summary card (highlight) `diaryEaten`, with `diaryNoTarget` without targets.
- Button `diaryAddFood` opens the add sheet (1.4); success `diaryAdded`,
  failure `diarySaveFailed`.
- Four cards, breakfast/lunch/dinner/snack. Empty: `diaryEmptyMeal`. Total
  `mealTotalKcal` only when the card has 2 or more rows/groups.
- Row: name; `diaryEntryDetails(grams, kcal, protein)` or
  `diaryEntryDetailsNoGrams`; star (`diaryFavoriteAdd` / `diaryFavoriteRemove`;
  messages `diaryFavoriteAdded(name)` / `diaryFavoriteRemoved(name)`); delete
  `diaryDeleteEntry`.
- **Grouping** (`:507-540`): the name is matched with `^(.+) \((.+)\)$` (greedy
  first part). *Neighbouring* entries of a meal with the same second part form
  one expandable group titled with the dish (`diaryDishSummary`), rows titled
  with the first part. A group of one is shown as a plain row with its full
  name. Entries of the same dish separated by another food stay separate.
- **Delete** is immediate, then `diaryDeleted` for 5 s with `diaryUndo`. Undo
  re-inserts every field but the id, so the row moves to the end of its meal.
- **Copy** (`:225`): on a past day a non-empty meal offers `diaryCopyToToday`;
  today an empty meal offers `diaryRepeatYesterday(count, kcal)` if yesterday
  had that meal. Copies become source `manual` without confidence; message
  `diaryCopied(count)`.
- Actions are disabled while saving.
- Tests: `test/diary_screen_test.dart`, `test/food_favorites_test.dart`.

### 1.4 Add food sheet (`lib/widgets/food_log_sheet.dart`)

- `diaryAddTitle`; meal dropdown `diaryMealSlot`. Default by the hour now
  (`:37`): <10 breakfast, <14 lunch, 17–20 dinner, otherwise (14–16, 21–23)
  snack.
- Quick rows: `diaryFavorites` (all, by name) then `diaryRecent` (latest 8
  distinct names, minus favourites) as chips `diaryQuickChip(name, kcal)`; one
  tap logs that food into the chosen day and meal and closes the sheet. Hint
  `diaryQuickHint`. Hidden when both are empty.
- Switch `diaryFromDataset` / `diaryCustom`. Changing it clears the picked food.
- **From data**: variant chips `variantPickHint` for `ga heo bo trung ca
  tinh_bot` (`variantGroupChicken`, `…Pork`, `…Beef`, `…Eggs`, `…Fish`,
  `…Starch`; sheet 1.6); search `diaryFoodSearch` (`matchesSearch` over `name` and
  `search`); grams `diaryGrams`, default 100, set to one unit's weight when the
  food has `unit_grams`. Typing after a pick un-picks it. Errors
  `diaryFoodRequired`, `diaryGramsError` (0 < g ≤ 5000).
- Search list order (`diary_screen.dart:117-138`): Vietnamese components with
  nutrition in CSV order (`_base_` ones included), then all variants in group
  order, then the 160 English foods of `recommendations.json`. If one source
  fails to load the others are still offered.
- **Custom**: `diaryCustomName` (`diaryCustomNameError` when blank),
  `diaryCustomCalories` 0–10000 (`diaryCustomCaloriesError`),
  `diaryProteinLabel` / `diaryCarbsLabel` / `diaryFatLabel` default `0`,
  0–1000 (`diaryMacroError`), `diaryOptionalGrams` blank or 0 < g ≤ 5000. The
  storage limit of 200 characters for a name is not checked here: a longer one
  ends in `diarySaveFailed`.
- Live preview `diaryPreview(kcal, protein)`; button `diarySave`. Values are
  `per100 × grams / 100`, stored unrounded.
- Variation: opened from the Scan camera it has only the 160 English foods, no
  variants and no quick rows; opened by "new food" on the result it has no
  foods, so only the custom form shows.

### 1.5 Food picker sheet (`lib/widgets/food_picker_sheet.dart`)

- Height 75 %, draggable to 95 %. Search hint `pickerSearch`, or
  `pickerSearchComponents` when adding a component; clear `pickerClear`.
- Two groups: `pickerDishes` (91) and `pickerSingle` (components without
  `_base_`, subtitle `pickerPer100g(kcal)`). Nothing found: `pickerNoMatch`.
  Last row of the dish picker: `pickerNewFood` / `pickerNewFoodHint`.
- Ranking (`:62-83`): items matching all words first, in list order; then items
  where any query word of 2+ letters is a prefix of a word of the vi or en name
  (split on `[^a-z0-9]+` after folding).

### 1.6 Variant picker sheet (`lib/widgets/variant_picker_sheet.dart`)

- `variantTitle`; chip rows `variantPart`, `variantSkin` (`variantSkinOff` /
  `variantSkinOn`, only if the part has skin options), `variantStyle` (hidden if
  the only style is `chin`). Styles the part does not have are disabled. After
  a part or skin change the style is kept if available, else the first
  available one is taken (`_settle`, `:100`).
- Shows `variantPer100g`; button `variantChoose`.
- Opens at: the given key, else the remembered one, else the first of the
  group. The pick is remembered per group (`food_variant_<group>`).
- Tests: `test/food_variant_test.dart`.

### 1.7 Meal plan (`lib/screens/meal_screen.dart`)

- `mealSubtitle`; spinner while the profile loads.
- No profile: `mealProfileRequiredTitle`, `mealProfileRequiredBody`,
  `mealOpenProfile`.
- Profile: highlight card titled `goalLabel`; `mealProfileSummary(weight 1
  decimal, height 0, age)`; tiles `caloriesPerDay` (0 decimals) and
  `proteinPerDay` (1 decimal); `targetSources` with `sourceManual` /
  `sourceEstimated`; `mealEditProfile` → Profile; button `mealGenerate`,
  disabled without valid targets or while saving.
- Errors in a box: `profileLoadFailed` (with `retry` when no profile is
  loaded), `targetError…`, `recommendationError…`.
- If any of the 8 profile fields changes, the shown plan is dropped and a
  running generation is ignored (`:68-103`).
- Each press uses a new random seed. The plan's language is the app language at
  that moment.
- Result (`lib/widgets/meal_result.dart`): `mealTargetsTitle` tiles
  BMR / TDEE / `targetLabel`; `mealComparisonTitle` with `mealWithinTarget`
  (highlight colour) or `mealOutsideTarget` (warning), rows `caloriesLabel` and
  `proteinLabel` with actual, target and `comparisonDifference(signed, unit,
  signed % 1 decimal)`, `mealToleranceNote`; `mealsTitle` with one block per
  meal: `• display_name` lines and `mealMacroLine`. Macro values: kcal 0
  decimals, others 1.
- Within target: |kcal deviation| ≤ 5 % and protein −10 %…+20 %, inclusive.
- `mealSave` → `savingButton` → `planAlreadySaved` (one save per result);
  `mealSaved` / `mealSaveFailed`.
- `mealLogPlan` → `mealPlanAlreadyLogged` (one log per result); only shown if
  every item has kcal and protein. All items go to today in one transaction,
  by meal, source `mealPlan`, name = item `name` (no portion text), grams =
  `portion_g`. Messages `mealPlanLogged` / `diarySaveFailed`.
- Tests: `test/meal_screen_test.dart`, `test/meal_result_test.dart`.

### 1.8 Saved plans (`lib/screens/history_screen.dart`, meals)

- Spinner; `historyLoadFailed` line above the (old) lists on failure; pull to
  refresh. `historyMealPlans`, empty `noMealPlans`.
- Row: `mealHistoryTitle(round(kcal), protein 1 decimal)`, date and time. Tap:
  sheet `savedMealPlan` with the same result view (no save/log buttons);
  unreadable JSON → `savedMealCorrupted`.
- Delete `deleteMealPlan` → confirm `deleteRecordTitle(recordMealPlan)`,
  `deleteRecordBody`, `cancel`, `delete`; failure `deleteRecordFailed`.

### 1.9 Workout plan (`lib/screens/workout_screen.dart`)

- `workoutSubtitle`; highlight card `trainingSetup`: `workoutSplit`
  (Push default, Pull, Legs, Core: `splitPush`, `splitPull`, `splitLegs`,
  `splitCore`), `experienceLevel` (Beginner
  default) with `levelOption(level, max exercises 5/7/9)`, `availableTime`
  default `45`, whole number 15–180 (`availableTimeError`); button
  `workoutGenerate`. Errors: `recommendationError…`.
- Result (`lib/widgets/workout_result.dart`): `sessionSummary` tiles
  `targetLabel`, `estimatedLabel` (`minutesUnit`), `exercisesLabel`;
  `remainingTimeNote` if time is left; `levelFallbackNote` if another level was
  used; `exerciseSequence` numbered cards with `exerciseDetails(muscle,
  equipment, minutes)`, last session line (`lastSessionLine`), rest button
  `restTimerFor`, log button `logResultFor` / `savingResult`. Empty:
  `noExerciseData`.
- Save: `workoutSave` → `savingButton` → `planAlreadySaved`; `workoutSaved` /
  `workoutSaveFailed`. It stores the split and level used for generation, not
  what the dropdowns show now.
- **Log an exercise** (`lib/widgets/exercise_log_dialog.dart`):
  `logExerciseTitle`, `progressionModel`, `currentLoadKg` 0–1000
  (`currentLoadError`; empty is an error), three reps fields `setLabel`, default
  12, 0–30 (`repsRange`), difficulty Easy / Moderate (default) / Hard / Failure.
  With an earlier session: shows it with its suggestion
  (`lastSessionSuggestion`) and fills load and reps from that suggestion.
  Buttons `cancel` / `calculate`.
  On submit: read the newest log with exactly the same name as the previous
  session, compute with the two-session rule on, save, refresh, then dialog
  `nextSessionTitle`, `nextSessionSummary(load, reps)`, the explanation, `ok`.
  Failure `exerciseLogSaveFailed`.
- **Rest timer** (`lib/widgets/rest_timer.dart`): bar over the bottom of the
  screen, 90 s, −15 / +15 s (0–600; + also works after it ended),
  `restTimerLess` / `restTimerMore`, `restTimerLabel(m:ss)`, `restTimerDone` with vibration, close `restTimerStop`.
  Starting another exercise restarts it.
- Tests: `test/workout_screen_test.dart`, `test/exercise_log_dialog_test.dart`,
  `test/rest_timer_test.dart`.

### 1.10 Workout history (`history_screen.dart`, workouts)

- `historyWorkoutPlans` / `noWorkoutPlans`; row `<split> • <level>`,
  `workoutHistorySubtitle(minutes, datetime)`; tap → sheet `savedWorkout`
  (numbered exercises) or `savedWorkoutCorrupted`; delete
  (`deleteWorkoutPlan`) with `recordWorkoutPlan`.
- `progressTitle` (only with logs; `lib/widgets/exercise_progress.dart`):
  dropdown of exercises, most recently trained first; default is the first one
  with 2+ logs, else the first. One log: `progressNeedTwo`. Otherwise a line
  chart of the load, or of total reps when every log is at 0 kg, and
  `progressSummary(first, last, volume first, volume last)` or
  `progressRepsSummary` (unit `progressRepsUnit`; chart semantics
  `progressChartSemantics`). Volume = load × total reps, rounded.
- `historyOverloadLogs` / `noExerciseLogs`; row `exerciseLogSubtitle`; tap →
  dialog with the explanation; delete
  (`deleteExerciseLog`) with `recordExerciseLog`.
- Chart (`lib/widgets/trend_chart.dart`): x by time, y range padded by
  max(15 % of the range, 0.5 kg or 2 reps) and never below 0, three y labels
  with unit, first and last date.
- Tests: `test/exercise_progress_test.dart`.

### 1.11 Profile (`lib/screens/profile_screen.dart`)

Defaults without a profile: 21 years, 175 cm, 70 kg, male, activity 1.55,
maintain.

- **Targets** (highlight): `dailyTargetsTitle`; two tiles computed live from
  the *typed* values, each `sourceManual` / `sourceEstimated`; invalid →
  `targetsInvalidHint`. Info `howCalculated`: `estimateFormula`, BMR · TDEE,
  `profileDisclaimer`.
- **Adaptive TDEE** (`:400`, only with a saved profile and valid targets):
  `adaptiveTdeeTitle`. Not enough data: `adaptiveTdeeProgress`, details in the
  info dialog (`adaptiveTdeeNeedMore`, `adaptiveTdeeInfo`). Ready:
  `adaptiveTdeeValue`, `adaptiveTdeeDetails` (weekly change 2 decimals),
  `adaptiveTdeeCompare`; not plausible → `adaptiveTdeeUnsure`; else button
  `adaptiveTdeeUse(round(tdee × goal factor) clamped to 1000–10000)`, which
  switches manual calories on and fills the field; it is saved only by Save.
  Message `adaptiveTdeeUsed`.
- **Form** `personalInfo`: `age` whole 18–100 (`ageError`); `heightShort`
  0 < h ≤ 300; `weightShort` 0 < w ≤ 500; `genderShort`; `activityLevel` with
  five factors 1.2 / 1.375 / 1.55 / 1.725 / 1.9 (`activitySedentary`,
  `activityLight`, `activityModerate`, `activityActive`, `activityVeryActive`,
  each given the factor in the language's decimals; the closed dropdown shows the
  part before ` · `); `goal` (`goalShortLabel`); switches `customCalories`
  (`manualCalories`, 1000–10000) and `customProtein` (`manualProtein`,
  0 < p ≤ 500). Switching one on fills it
  with the rounded estimate; off clears it. Errors `numberInvalid`,
  `numberPositiveMax`, `numberRange`, naming the field with `heightName`,
  `weightName`, `caloriesLabel` or `proteinLabel`. Button `saveProfile` / `savingProfile`;
  messages `profileSaved`, `profileSaveFailed`, `profileLoadFailed`,
  `targetError…`.
- **Weight** (`:486`): `weightTracking`, info `weightHistoryNote`, `noWeights`,
  `weightChange(signed 1 decimal, first date, last date)` with 2+ entries,
  chart (`weightChartSemantics`), `logWeight` (disabled without a saved
  profile), newest 5 rows, `showAllWeights(n)` / `showFewerWeights` past 5.
  - Row buttons `editWeightTooltip(date)`, `deleteWeightTooltip(date)`.
  - Dialog (`:951`), titled `logWeight` or `editWeight`: `weightKg` (`weightValueError`), `weighInDateField`
    `dd/mm/yyyy` or date picker 1900…today (`chooseWeighInDate`, `choose`,
    `datePickerFuture`, `datePickerInvalid`); `dateFormatError` (not a real date,
    or year outside 1900–9999), `dateAfterToday`. Editing locks the date.
    `saveWeight`; `weightSaved(date)` / `weightSaveFailed`.
  - Delete: `deleteWeightTitle` confirm; `weightDeleted` / `weightDeleteFailed`.
  - After a weight change the form's weight is updated but the user's other
    unsaved edits stay.
- Tests: `test/profile_screen_test.dart`.

### 1.12 Settings (`lib/screens/settings_screen.dart`), web version

Heading `settingsTitle`.

1. `languageTitle`: Tiếng Việt / English.
2. `interfaceStyle`: four options with their Scan button as preview
   (`styleCyan`, `styleBlue`, `styleGreen`, `styleOrange`; `styleDarkBackground`
   / `styleLightBackground`).
3. AI card (`:458`): `onlineTitleWeb`, info `onlineBodyWeb`.
   - No code: field `onlineInviteLabel`, `onlineInviteNote`, `onlineInviteSave`
     (Enter works; blank does nothing). The code is **not** checked until a
     scan. Saved: `onlineInviteSaved(last 2 characters)`, `onlineInviteRemove`,
     which also turns the switch off.
   - Switch `onlineSwitchWeb`, disabled without a code. The first time on:
     dialog `onlineConsentTitle`, `onlineConsentBodyWeb`, `cancel`,
     `onlineConsentAccept`. Declining leaves it off. Consent is kept, so later
     switching asks nothing.
   - `onlineNoteWeb`, `onlineUnmeasuredNoteWeb(model name)` while the model is
     `measured: false`, else the model's own note.
4. `backupTitle`: `backupBody`, `backupExport`, `backupImport` → confirm
   `backupImportTitle` / `backupImportBody` / `backupRestore`, **then** the
   file picker. Messages `backupFailed`, `backupRestored`, `backupInvalid`.
   Cancelling is silent.
5. `dataTitle`: `clearAllHistory` → `clearAllTitle` / `clearAllBody`;
   `historyCleared` / `clearAllFailed`. Deletes meal plans, workout plans and
   exercise logs only.

Tests: `test/settings_screen_test.dart`, `test/online_relay_test.dart`, restore
cases in `test/settings_reminders_test.dart`.

### 1.13 Scan and scan result: see section 4.

---

## 2. Data

### 2.1 Tables (`lib/services/database_service.dart:59-231`, schema version 6)

Every value the user owns must survive, and the backup format (2.3) uses these
names, so keep them even if the storage is not SQLite. `nn` = not null.

| Table | Columns |
|---|---|
| `user_profile` | `id` integer pk (always 1), `age` integer nn, `gender` text nn, `height` real nn, `weight` real nn, `activity_level` real nn, `goal` text nn default `'maintain'`, `calorie_override` real, `protein_override` real, `updated_at` text nn |
| `weight_history` | `id` pk autoincrement, `recorded_date` text unique nn, `weight_kg` real nn, `updated_at` text nn |
| `meal_plan_history` | `id` pk autoincrement, `target_calories`, `protein_target`, `total_calories`, `total_protein`, `total_carb`, `total_fat` real nn, `plan_json` text nn, `created_at` text nn |
| `workout_plan_history` | `id` pk autoincrement, `split` text nn, `level` text nn, `target_time` integer nn, `estimated_time` integer nn, `exercises_json` text nn, `created_at` text nn |
| `workout_logs` | `id` pk autoincrement, `exercise_name` text nn, `weight_kg` real nn, `set_1_reps`, `set_2_reps`, `set_3_reps` integer nn, `difficulty` text nn, `suggested_weight` real nn, `suggested_reps` integer nn, `action` text nn, `suggestion_message` text nn, `performed_at` text nn |
| `food_log` | `id` pk autoincrement, `logged_date` text nn (indexed), `meal` text nn, `food_name` text nn, `grams` real, `calories`, `protein`, `carbs`, `fat` real nn, `source` text nn, `confidence` real, `created_at` text nn |
| `favorite_food` | `id` pk autoincrement, `food_name` text unique nn, `grams` real, `calories`, `protein`, `carbs`, `fat` real nn, `created_at` text nn |
| `water_log` | `logged_date` text pk, `ml` integer nn, `updated_at` text nn |

Stored enums: `goal` `lose|maintain|gain`; `gender` `male|female`; `meal`
`breakfast|lunch|dinner|snack`; `source` `manual|mealPlan|camera`; `difficulty`
`Easy|Moderate|Hard|Failure`; `split` `Push|Pull|Legs|Core`; `level`
`Beginner|Intermediate|Pro`.

Upgrades from an old database: v2 adds `workout_logs`; v3 adds the three
profile columns (`goal` default **`'lose'`** there) and `weight_history` with
one baseline row from the profile, dated by the first 10 characters of
`updated_at`; v4 `food_log`; v5 `favorite_food`; v6 `water_log`. The web build
was first released at v6, so v1–5 can only reach the web through a backup file.

### 2.2 Invariants

- Days are **local** calendar days, `YYYY-MM-DD`. Never derive them with
  `toISOString()` (UTC: wrong before 07:00 in Vietnam). Timestamps are local
  ISO strings **without a zone** (`2026-12-22T14:10:05.123`; Android writes 6
  fractional digits). Accept both; `new Date()` reads them as local.
- **Weight sync.** The profile's weight always equals the newest weigh-in by
  `recorded_date`. Saving a profile replaces row 1, adds or updates today's
  weigh-in only if there is none at all or the newest differs by ≥ 0.005 kg,
  then copies the newest weigh-in into the profile (`:277-301`). Saving a
  weight upserts by date (keeping the id) and syncs. Deleting one syncs; when
  none are left the profile keeps its weight. All in one transaction.
- No weigh-in or diary entry after today. Weight 0 < w ≤ 500.
- `food_log` (`lib/models/food_log_entry.dart`, `validate`): name 1–200 code
  points after trimming, grams null or 0 < g ≤ 5000, kcal 0–10000, macros
  0–1000, confidence null or 0–1. A batch is all or nothing.
- Favourites are unique by trimmed name; starring again replaces portion and
  values (new id). Ordered by name in SQLite binary order (UTF-8 bytes), not
  localeCompare: `Đ…` sorts after `Z`.
- Recent foods: for each `food_name` the row with the largest id, by id
  descending, 8 at most.
- Water: clamped to 0–10000, one row per day, 0 when absent.
- Weight history reads the newest 90 (Today: 30). Other histories are unlimited
  and ordered by their timestamp text, descending. Diary rows by id.
- `plan_json` is the whole diet response (3.4), `exercises_json` the whole
  workout response (3.5). Old rows without portion nutrition must still open.
- Clear history touches only the three training/plan tables (`:720`).

### 2.3 Backup file (`lib/services/backup_service.dart`, `database_service.dart:674-718`)

Name `optifit_backup_YYYY-MM-DD.json`; UTF-8, 1-space indent; handed to the
share sheet or downloaded.

```json
{
 "app": "optifit",
 "schema": 6,
 "exported_at": "2026-12-22T14:10:05.123",
 "tables": {
  "user_profile": [ { "id": 1, "age": 21, "...": "every column" } ],
  "weight_history": [], "meal_plan_history": [], "workout_plan_history": [],
  "workout_logs": [], "food_log": [], "favorite_food": [], "water_log": []
 }
}
```

Android and web files are interchangeable; keep it that way. The app name in
the file stays `optifit`.

Restore: a JSON object, `app === "optifit"`, `schema` an integer 1–6, `tables`
an object, no unknown table names; each table missing/null (→ empty) or a list
of objects. In one transaction: delete everything, insert the rows with their
ids. Any violation (unknown column, missing not-null value, duplicate key)
rolls back and shows `backupInvalid`; the current data stays. Rows are not
checked against the app's ranges. No conversion of old schemas: a column absent
from an old file takes the table default (so `goal` becomes `maintain`).
Settings, consent and the invite code are not in the backup.

A non-SQLite store has to enforce by itself what SQLite did here: column names,
not-null, unique (`recorded_date`, `food_name`, `logged_date`, ids), rollback.

Tests: `test/backup_test.dart`, `test/database_migration_test.dart`.

### 2.4 Preferences (localStorage)

Stored key = `flutter.` + key, value JSON-encoded (6.5).

| Key | Type | Default | Meaning |
|---|---|---|---|
| `selected_app_style` | string | `cyberpunk` | `cyberpunk`, `minimalLight`, `forest`, `sunset`; unknown → default |
| `selected_app_language` | string | `vi` | `vi`, `en` |
| `online_recognition` | bool | false | the AI switch |
| `online_consent` | int | 0 | consent version agreed to; counts when ≥ 2 |
| `online_invite_code` | string | absent | the invite code |
| `online_model` | string | absent | ignored on the web: always `haiku` |
| `online_quota_until_haiku` | int | absent | epoch ms; no scan request before it |
| `food_variant_<ga\|heo\|bo\|trung\|ca\|tinh_bot>` | string | absent | last pick, `part\|skin\|style` |
| `collect_photos` | bool | false | Android feature; ignore |

**Secrets.** The invite code is the only one on the web and lies in plain text
in `localStorage["flutter.online_invite_code"]`. The browser holds no API key.
Keep the code out of URLs, logs, error reports and backups.

AI is *enabled* when: a code is saved **and** `online_recognition` **and**
`online_consent ≥ 2` (`online_recognizer.dart:757`). Reading the existing
values lets users keep their setup; do not ask for consent again unless the
consent text changes.

---

## 3. Engine

Port function by function; do not redesign. `tool/web/engine_parity.dart`
writes `webapp/test/fixtures/engine-parity.json` from the Dart engine; the
port should be checked against it, because the Dart tests mostly pin
properties, not exact plans. Sections: `random`, `rounding`, `targets`, `plans`,
`workouts`, `overload`, `habits`, `tdee`. Not covered there, so test them
separately: scan plates and typical portions (4.6), food variants, CSV parsing,
diary grouping, number formatting, backup restore.

### 3.1 Dart semantics to reproduce

| Dart | TypeScript |
|---|---|
| `x.round()` half away from zero | `x < 0 ? -Math.round(-x) : Math.round(x)` |
| `x.toInt()`, `a ~/ b` | `Math.trunc(x)`, `Math.trunc(a / b)` |
| `(x + 0.5).floor()` (targets only) | `Math.floor(x + 0.5)` |
| `roundLikePython` | exact binary value, ties to even (3.2) |
| `String.compareTo` | `a < b ? -1 : a > b ? 1 : 0`, never `localeCompare` |
| `List.sort` | on the web build it already is JS's stable sort; on Android it is unstable above 32 items, so comparators end in a total order where it matters |
| `Random(seed)`, `shuffle(rng)` | 3.3 |
| Map / Set | insertion order, as in JS; but a JS *object* reorders integer-like keys, so use `Map` |
| `double` printed | whole doubles print `100` on the web, `100.0` on Android; readers accept both |
| `DateTime(y, m, d - n)` | `new Date(y, m-1, d-n)`; count days with UTC midnights, not by dividing local ms |

Sum floats in the same order as Dart; the results are compared with strict `<`.

### 3.2 `roundLikePython(value, digits = 2)` (`lib/engine/number_utils.dart:8`)

Take the double's exact fraction (sign, 53-bit significand, exponent) as
BigInt, scale by 10^digits, divide, round half to even on the exact remainder,
then parse `"<sign><int>e-<digits>"`. `toFixed` rounds the exact value too but
breaks ties away from zero, so it is wrong for `7.125`.

| Input | Result |
|---|---|
| 7.125 / 7.375 | 7.12 / 7.38 |
| 1.125 / 1.375 | 1.12 / 1.38 |
| 2.675 / 2.685 | 2.67 / 2.69 |
| 1.0625, 1.1875 (3 digits) | 1.062, 1.188 |
| 1.0078125, 1.0234375 (6) | 1.007812, 1.023438 |
| 250 / −350 (−2 digits) | 200 / −400 |
| −0.001 | −0 |
| not finite | throws |

Test: `test/number_utils_test.dart`.

### 3.3 Seeded random

Same sequence on Android and web (checked against the SDK source
`_internal/js_runtime/lib/math_patch.dart` in the Dart SDK). 64-bit state, use BigInt or two 32-bit
halves:

```text
seed (0 ≤ n < 2^64), all mod 2^64:
  n = ~n + (n << 21);  n ^= n >>> 24;  n *= 265;  n ^= n >>> 14
  n *= 21;             n ^= n >>> 28;  n += n << 31
  state = n == 0 ? 0x5A17 : n;  advance 4 times
advance: state = 0xFFFFDA61 * (state & 0xFFFFFFFF) + (state >>> 32)
nextInt(max):
  max a power of two: advance; return lo32 & (max - 1)
  else: do { advance; r = lo32; res = r % max } while (r - res + max >= 2^32)
shuffle(list): n = length; while (n > 1) { p = nextInt(n); n--; swap(list[n], list[p]) }
```

| Seed | First 8 of `nextInt(10)` | `[0..10]` shuffled (fresh generator) |
|---|---|---|
| 0 | 5 9 4 9 6 1 4 1 | 0 6 5 8 4 7 10 3 1 9 2 |
| 1 | 4 7 5 9 5 7 8 9 | 10 4 0 1 5 9 6 3 8 7 2 |
| 42 | 7 8 4 5 7 4 5 5 | 7 4 3 1 9 2 6 5 10 8 0 |
| 2147483647 | 6 7 9 3 5 6 6 7 | 3 2 8 4 10 6 0 1 5 7 9 |

(Computed with a Python transcription of the SDK code. That transcription gives
the same integers and shuffles as the `random` section Dart wrote into
`engine-parity.json`, for all 7 seeds there.)

### 3.4 Nutrition

**`UserProfile.validate`** (`lib/models/user_profile.dart:82`): limits of 1.11.
Reading a stored row: a missing goal means `lose`; an unknown goal, a
non-integer age or a non-numeric field is an error.

**`calculateNutritionTargets(profile)`** (`lib/engine/nutrition_targets.dart:25`)

```text
bmr  = 10·kg + 6.25·cm − 5·age + (male ? 5 : −161);  tdee = bmr · activity
estimated_calories = floor(tdee · {lose .90, maintain 1, gain 1.10} + .5)
estimated_protein  = kg · 1.8              (not rounded)
target_* = manual value if set, else the estimate; each independently
```

Errors, checked in this order: kcal outside 1000–10000 (`calorieRange`);
protein ≤ 0 or > 500 (`proteinRange`); protein·4 > kcal
(`proteinExceedsCalories`). Returns `bmr`, `tdee` (rounded half up),
`target_calories`, `protein_target`, `goal`, `calorie_source`,
`protein_source` (`estimated|manual`), `estimated_calories`,
`estimated_protein`. Example: male, 21, 175 cm, 70 kg, 1.55 → BMR 1694, TDEE
2625, 126 g; lose 2363, gain 2888. Test: `test/nutrition_targets_test.dart`.

**`estimateMacroTargets`, `energyShares`** (`lib/engine/macro_split.dart`): fat
= kcal·0.30/9; carbs = max(0, (kcal − 4p − 9·fat)/4). Shares from 4/4/9 kcal/g,
null when the sum is ≤ 0. Test: `test/intake_summary_test.dart`.

**`estimateAdaptiveTdee`** (`lib/engine/adaptive_tdee.dart:67`): 28 days ending
today; only days with ≥ 500 kcal; needs ≥ 10 such days, ≥ 3 weigh-ins, ≥ 10
days between the first and last. tdee = mean intake − slope·7700, slope =
least squares kg/day. Plausible: 1000–6000 and 0.7–1.4 × the formula TDEE.
Counts, mean and `weeklyChangeKg` = slope·7 are returned even when not ready.
Test: `test/adaptive_tdee_test.dart`.

**Habits** (`lib/engine/daily_habits.dart`): `loggingStreak(days, today)`
counts back from today, or from yesterday if today has nothing.
`weeklyWeightChange` compares the latest weigh-in with the earlier one closest
to 7 days before it (the older on a tie); null with fewer than 2.
`summarizeWeek`: 7 days including today; averages over logged days only;
distinct days with an exercise log; the weight change only if there is a
weigh-in in the week. Today loads 365 days back for the streak. Test:
`test/daily_habits_test.dart`.

### 3.5 Workout (`lib/engine/fitness_engine.dart`)

**`recommendWorkoutRoutine(exercises, {targetSplit, targetLevel,
availableTimeMins})`** (`:33`), deterministic:

1. Muscles: Push `Chest, Shoulders, Triceps`; Pull `Back, Biceps, Lats,
   Forearms, Traps`; Legs `Quadriceps, Hamstrings, Calves, Glutes, Adductors,
   Abductors`; Core `Abdominals`. Match = lower-case substring of
   `muscle_group` (`Back` takes `Lower Back` and `Middle Back`).
2. Level ranks 0/1/2. Skip exercises more than one level **above** the target.
   Score = unknown level 0, else max(0, 6 − 3·|difference|); +2 if the
   equipment contains `barbell` or `dumbbell`.
3. Minutes = `estimated_time_mins` if positive (truncated), else `barbell` 12,
   `machine`/`dumbbell` 10, other 7. The data has no such field today.
4. Sort by score desc, minutes asc, name asc, source index asc.
5. Round robin over the muscles in the order above: from each list take the
   next exercise whose name (trimmed, lower case) is unused and that fits the
   time left; non-fitting ones are passed for good. Stop at the level's limit
   (5/7/9) or when a full round adds nothing.
6. Errors: bad split, level or time → invalid input; no candidate or nothing
   fits → workout not found.

Returns `status, message, target_time, estimated_time, remaining_time,
total_exercises, exercise_limit, requested_level, used_levels` (sorted),
`level_fallback_used, note, data[{name, muscle_group, equipment, level,
estimated_time_mins, score}]`, saved whole as `exercises_json`.

**`suggestProgressiveOverload`** (`:175`). Limits: name 1–200 code points, load
0–1000, exactly 3 sets of 0–30, known difficulty.

| Case, first match wins | Action | Next load | Next reps |
|---|---|---|---|
| all ≥ 12, Easy/Moderate, load 0 | `increase_reps_bodyweight` | 0 | min(30, max reps + 2) |
| … load > 0, previous session not comfortable at this load | `confirm_increase` | same | 12 |
| … otherwise | `increase_weight` | +2.5 | 8 |
| all ≥ 12, Hard/Failure | `maintain_weight` | same | 12 |
| Failure, or any set < 8, load 0 | `decrease_reps_bodyweight` | 0 | 8 |
| … load > 0 | `decrease_weight` | max(0, −2.5) | 8 |
| otherwise | `increase_reps` | same | 12 |

"Comfortable": |load difference| < 0.01, three sets ≥ 12, Easy or Moderate.
The app always passes `twoSessionRule: true`. The English `message` strings
(`:209-244`) are stored in `suggestion_message`; keep them word for word, and
show the arb text by `action`.

Tests: `test/fitness_engine_test.dart`, `test/exercise_data_test.dart`.

### 3.6 Meal planner (`lib/engine/vn_meal_planner.dart`)

`generateVnMealPlan(data, tags, {dailyCalories, proteinTarget, bodyWeightKg,
goal, seed, languageCode='vi', nodeBudget=300000, calorieBound=true})`. The
other planner, `meal_planner.dart: generateMealPlan`, is not reachable from the
UI; only `scoreMeal` and its constants are used from that file.

**Day split.** kcal ≥ 2600: Breakfast .25, Lunch .30, Dinner .30, Snack .15;
else lose: .25/.375/.375; else .30/.35/.35. Protein: Breakfast .20, Snack .05,
the rest halved between Lunch and Dinner.

**Order and carry-over.** Plan Breakfast, Snack, Lunch, Dinner; output in day
order. Before each meal:

```text
targetKcal    = max(100, leftKcal    · ratio[slot]        / leftRatio)
targetProtein = max(1,   leftProtein · proteinShare[slot] / leftShare)
```

after it subtract the meal's **rounded** kcal and protein, and its shares.

**Score** (`meal_planner.dart:398`), lower is better:
`120·max(0, tP − p) + 15·max(0, p − 1.2·tP) + |kcal − tK| +
50·(max(0, .20 − 4c/max(kcal,1)) + max(0, 9f/max(kcal,1) − .40))`.

**One meal** (`planMeal`, `:291`). Ceiling = 1.12 × targetKcal.

1. Whole dishes: tags of kind `dish` fitting slot and goal, in file order; the
   ones not used today, or all if none are left. Servings: lose
   .75/1/1.25/1.5/2, maintain .75/1/1.25/1.5, gain 1/1.25/1.5/2. Count one node
   per try; skip above the ceiling; keep the best serving per dish (strict `<`).
2. If any: `near` = dishes, codes sorted ascending, with score ≤ best +
   0.12·targetKcal; pick `near[rng.nextInt(near.length)]`. **This draws even
   when there is one candidate.** It is the incumbent.
3. If a `combo` tag fits, build the groups. RNG draws, in this order: shuffle
   the unused mains (if there are none: shuffle all mains), take 4; shuffle the
   fitting soups, take 1. The draws happen even if the combo is then dropped
   because rice, mains or sides are missing.
4. Groups: rice; main; second main (optional, the same choices); side; soup
   (optional, .75 and 1 serving, only if there is one).
   - Rice: lose 100/150/200 g, plus 250/300 if targetKcal > 600; maintain 1,
     1.5, 2 bowls of 150 g; gain 1–3 by .5.
   - Mains with a named unit of ≥ 30 g go by unit: < 80 g → 1, 2, 3; else .5,
     1, 1.5, 2; at most 300 g. Others: gain 80/100/150/200/250 g, else
     60/80/100/120/150/200 g.
   - Sides: 80/120/150/200 g of each side component.
5. Branch & Bound, depth first in that group order. At each node: if nodes ≥
   budget, set `budget_exhausted` and return; nodes++; bound = 120·max(0, tP −
   p − proteinRest) + distance of targetKcal from [kcal + minRest, min(kcal +
   maxRest, ceiling)]; if bound ≥ best, pruned++ and return; at the end accept
   only on strict `<`. An optional group tries "none" first. Skip an option
   above the ceiling. A second main must have a different code **and** a higher
   `order` (index among the main choices) than the first.
6. No result: error, meal not found. Otherwise mark the dish and mains as used.

`nodes` keeps counting from step 1, so the budget includes it.

**Dish nutrition** (`_dishChoice`): sum of the parts with nutrition; grams =
(default_grams ?? (default_units ?? 1)·(unit_grams ?? 100)) · servings.

**Labels.** vi with units: `<count> <unit> <name>`; else `<round g>\u00A0g
<name>`. Whole dishes: vi `<count> suất <name>`; en `<name>` for 1, else
`<count> × <name>`. Count: `1`, `1.5`, `0.75`; vi with a comma.
`suggested_prep` = parts `<round g>\u00A0g <name>` joined with `, `.

**Rounding.** Item kcal/macros 2 digits, `portion_g` 0, `score` 3, `time` 6.
Meal totals round the sum of the *unrounded* items; day totals round the sum of
the rounded meals. `protein_difference` = rounded protein − target.

**Response** saved as `plan_json`: `{status, message, ...targets, data}`, where
`data` has `planner:"vn", seed, meals, target_calo, protein_target,
protein_per_kg, body_weight_kg, total_calo, total_protein, total_carb,
total_fat, calorie_difference, protein_difference, time`; a meal `items,
target_calo, target_protein, calo, protein, carb, fat, protein_difference,
score, search{nodes, pruned, budget_exhausted}`; an item `code, name,
display_name, food_group, portion_g, serving_calo, serving_protein,
serving_carb, serving_fat, suggested_prep`. `time` is wall clock: leave it out
of comparisons.

The search can visit 300 000 nodes per meal. Run it in a worker so the page
stays responsive.

Tests: `test/vn_meal_planner_test.dart` (same seed same plan; targets met for
at least 8 of 10 seeds; the calorie bound does not change the score; budget
exhaustion).

### 3.7 Service and repositories

- `RecommendationService` (`lib/services/recommendation_service.dart:44`):
  `recommendDiet` (seed `floor(Math.random()·2^31)`), `recommendWorkout`,
  `recommendProgressiveOverload`. Error codes: target errors → the three target
  codes; no meal → `errorMealNotFound`; workout state error →
  `errorWorkoutNotFound`; bad argument → `errorInvalidInput`; unreadable data →
  `errorDataUnavailable`; other → `errorUnknown`. Tests:
  `test/recommendation_service_test.dart`,
  `test/recommendation_models_test.dart`.
- `MealPlan`/`WorkoutRecommendation.fromJson`
  (`lib/models/recommendation_models.dart`): required numbers may be numeric
  strings; no meals, no exercises or a missing name is a format error; portion
  nutrition is optional; item label = `display_name` else `name`.
- `DatasetRepository` (`dataset_repository.dart`): `schema_version` must be 1,
  both lists non-empty, all fields checked. `VnFoodRepository`: parses the CSVs
  (5.1). Both cache the parsed data; a failed load is not cached, so the next
  call tries again.

---

## 4. Scan flow

### 4.1 Camera page (`lib/screens/scan_screen.dart`)

- Live preview over the full screen (cover), back camera, 1080p, no audio.
  Needs HTTPS or localhost.
- Controls: close `scanClose`; torch `scanTorchOn` / `scanTorchOff` only if the
  track supports it; tap to focus where supported, with a 900 ms ring; square
  frame (0.78 of the width) with `scanFrameHint`; gallery `scanGalleryShort`;
  shutter `scanTakePhoto`; manual entry `scanManualShort`.
- `scanAiOffWeb` is shown when AI is not enabled. Scanning still works: the
  user picks the dish by hand.
- No camera: page `scanTitle` with `scanCameraDenied` (permission) or
  `scanNoCamera`, and buttons `scanPickGallery`, `scanManual`,
  `scanRetryCamera`. Listing cameras has a 10 s limit; the permission prompt
  has none.
- Release the camera when the page is hidden, unless the result is open; reopen
  on return. Do not reopen just because the permission prompt closed.
- Gallery photo: at most 1280×1280, JPEG quality 85. Cancelling does nothing.
- Manual entry opens the sheet of 1.4 (English foods only) and logs directly.
- Messages: `scanCaptureFailed`, `scanPickFailed`, `scanDataFailed` (the CSVs
  did not load), `diarySaveFailed`.
- Back from the result without logging returns to the camera. Revoke the blob
  URL of the photo when done.

### 4.2 Preparing the photo (`online_recognizer.dart:524`)

Decode; apply EXIF orientation; if the longer side is over 1024 px, scale to
1024 (never up); drop all metadata; JPEG quality 90; standard base64 without a
`data:` prefix. Drawing on a canvas and `toBlob('image/jpeg', 0.9)` drops EXIF;
decode with `imageOrientation: 'from-image'`. The consent text promises that
location and camera data are removed, so this must hold for every path. Test:
`test/online_recognizer_test.dart`.

### 4.3 Request

```http
POST /api/scan
content-type: application/json
x-invite-code: <code>

{"model":"haiku","image":"<base64 JPEG>"}
```

200: `{"model":"haiku","text":"{\"foods\":[{\"class\":\"com\",\"name\":\"rice\",\"grams\":150}]}"}`.
`text` is a JSON **string**: parse twice. The relay cuts to 30 foods, class 40
and name 80 characters; `grams` is a number or null. An unreadable answer
counts as `failed`.

Statuses (`web_relay/relay.js:269-414`); error body `{"error":{"code","message"}}`:

| Status | Cause | Kind | Client does |
|---|---|---|---|
| 401 | wrong or missing code | `invite` (403 too) | stop |
| 429 + `details[].violations[].quotaId` with `PerDay` | the code's daily limit | `quota` | pause until midnight in Los Angeles |
| the same, `RelayScansPerDayPerDevice` with `resumesAt` | the device's 7 photos a day (`web_relay/device_limit.js`) | `quota` | pause until `resumesAt`, midnight in Vietnam |
| 429 without details | Claude rate limit | `quota` | pause 1 minute |
| 422 | Claude declined the photo | `refused` | stop |
| 503 (529) | overloaded | `busy` | retry |
| 504, or no answer in time | timeout | `timeout` | retry |
| network error | – | `offline` | stop |
| 400, 405, 413 (> 3 MiB), 500, 502, other | bad request, relay not set up, Claude failed | `failed` | stop |

- Message: snackbar `scanOnlineFailedWeb(kind)` with `offline timeout busy quota
  refused invite`, anything else `other`.
- The pause: `error.details[].retryDelay` of the form `12.5s` is honoured, but
  `PerDay` wins (`:109`). Save the end as `online_quota_until_haiku`; until
  then a scan fails at once with `quota` and sends nothing. It survives a
  reload. Los Angeles midnight needs `Intl` with the time zone (DST).
- Times: 19 s per try, 29 s in total (15 and 25 s for Haiku plus 4 s for the
  relay). Waits before retries: 1 s, then 3 s, so at most 3 tries; no retry
  that would leave less than 4 s; each try is also cut to the time left.
- Tests: `test/online_relay_test.dart`, `test/online_quota_test.dart`,
  `web_relay/relay.test.js`.

### 4.4 Reading the answer (`online_recognizer.dart:393-484`)

- Known classes: the 21 lines of `assets/models/detector_classes.txt`.
- `codes` = known classes, first occurrence only, in answer order.
- Gram guess per class = the first **positive** `grams` of that class.
- `otherNames` = trimmed non-empty names of foods whose class is not known
  (`other` included), shown with `scanOnlineOthers`; never logged.

### 4.5 Result page (`lib/screens/scan_result_screen.dart`)

- `scanResultTitle`; photo 4:3 cover, fallback icon if it cannot be drawn;
  scan line animation for at least one pass (1.4 s) and while waiting.
- While waiting: `scanAskingOnlineWeb` and `scanSkipAiWeb`. Skipping stops
  retries, hides the failure message and goes on without an answer.
  (`scanRecognizing` shows only for an instant.)
- AI not enabled: no request, no waiting.
- One or more known foods: the plate is built at once (4.6). None: no plate;
  the user picks.

**Dish card** (`scan_result/dish_card.dart`), `scanDishTitle`:

| State | Text |
|---|---|
| AI not enabled | `scanAiOffResultWeb` |
| plate from the AI | `scanOnlineHintUnmeasuredWeb(model name)`; `scanOnlineHintWeb` once the model is `measured` |
| otherwise | `scanNoGuess` |

Chip `scanOnlinePlate(count, model short)` when the AI found something;
tapping it after choosing another dish builds a **fresh** plate, tapping it
while selected keeps the edits. Name of a dish picked by hand. Button
`scanChooseDish` before anything is chosen, `scanOtherDish` after.

**Changing the dish**: picker 1.5 →
- a dish: every part of the recipe, ticked. In units if `default_units` is set,
  or if `default_grams` is missing and the component has a unit; else grams.
  Amount = the default, else 1 unit or 100 g.
- a single food: that component at its typical portion.
- `pickerNewFood`: the custom form; the entry is logged into the **result
  page's** meal and the scan closes.

**Components card** (`scan_result/components_card.dart`), `scanComponentsTitle`:

- `scanPortion` chips ×½, ×1, ×1½, ×2: every amount is multiplied by new/old,
  so manual changes keep their share.
- Row: checkbox; name; `<amount> <unit> · <kcal>`, or `scanNoNutrition`. Unit:
  `unit_name_vi` in Vietnamese; `scanUnitFallback` in English; `g`.
  − / + by 0.5 unit or 10 g (`scanDecrease`, `scanIncrease`); − is disabled
  when it would reach 0.
- Tapping a name refines it (`scanRefine`) for the 15 components in
  `componentVariants` (`lib/models/food_variant.dart:145`): the variant picker
  opens at the earlier pick or the mapped default. The code stays, name and
  nutrition become the variant's, the amount stays: in units if the variant has
  a unit weight, else the same grams.
- Gram guess chip `scanGeminiEstimate(g)`: only for items in grams, value =
  max(10, round(guess/10)·10), hidden when equal to the amount. It is applied
  only when tapped: the guess has not been checked against weighed food.
- `scanAddComponent`: components not on the plate, without `_base_`; typical
  portion × current portion factor.
- `scanNothingSelected` when nothing is ticked; `scanMissingNutrition(names)`
  blocks saving when a ticked item has no nutrition.

**Bottom bar** (`scan_result/total_bar.dart`): energy split bar,
`scanTotal(kcal, protein 1 decimal)`, `scanMacroGrams(carbs, fat)`, meal
dropdown (default by the hour), `scanSave` (disabled when nothing can be
logged).

**Saving** (`scan_plate.dart:303`): one diary row per ticked item, today,
source `camera`, `confidence` null. Name in the current language:
`<component> (<dish>)`; only the component for an AI plate, a single food, or a
dish whose only part is its own `_base_<dish>`. grams = units × unit weight.
Values = per100 × grams / 100, unrounded. Failure `diarySaveFailed`; success
closes Scan (0.5).

### 4.6 From classes to a plate (`scan_plate.dart:199`, `plate_detection.dart:68`)

| Class | Component | Class | Component |
|---|---|---|---|
| `com` | `com` | `muc` | `_base_muc_chien` |
| `bun` | `bun` | `trung` | `trung_kho` |
| `mi` | `mi` | `dau_hu` | `dau_hu` |
| `banh_mi_o` | `banh_mi_o` | `cha` | `cha_lua` |
| `ga` | `ga` | `cha_gio` | `_base_cha_gio` |
| `thit_kho` | `thit_kho` | `rau` | `rau_nau` |
| `thit_nuong` | `thit_nuong` | `dua_leo_ca_chua` | `dua_leo_ca_chua` |
| `heo` | variant `heo` / `nac_mo\|\|luoc`, code `heo` | `do_chua` | `do_chua` |
| `bo` | `bo` | `khoai_tay_chien` | `_base_khoai_tay_chien` |
| `ca` | `ca` | `canh` | `_base_canh_chua` |
| `tom` | `tom` | | |

Two classes giving the same component make one row. All rows are ticked at the
typical portion. The plate's name is the names joined with ` + `.

**Typical portion** (`scan_plate.dart:390`): over all dishes listing the
component, collect default units and default grams. Units if there are any and
at least as many as gram entries; then the median (mean of the middle two).
Else the median grams. Listed nowhere: 1 unit if it has a unit name, else
100 g.

Tests: `test/scan_plate_test.dart`, `test/scan_flow_test.dart`,
`test/scan_online_test.dart`, `test/scan_sweep_test.dart`.

### 4.7 Where kcal and macros come from

Only from the CSVs. The AI names classes and guesses grams; nothing it says
about nutrition exists in the response. Dish → `dishes.csv` rows →
`components.csv` per 100 g (or `food_variants.csv` after refining).

---

## 5. Data files

Ship the files under `assets/` unchanged and share them with the Flutter app;
do not copy numbers into code. Rows below exclude the header.

### 5.1 `assets/data/vn_food/*.csv`

UTF-8. `parseCsv` (`lib/models/vn_food.dart:116`): drops a BOM, handles quoted
cells with commas, line breaks and `""`, LF/CRLF/CR, skips blank rows, trims
cells. Numbers: blank = null, negative or invalid = error. An unknown component
in `dishes.csv` is an error.

| File | Rows | Columns | Sample |
|---|---|---|---|
| `components.csv` | 104 | `code,name_vi,name_en,kcal_per_100g,protein_g,carb_g,fat_g,unit_name_vi,unit_grams,source` | `com,Cơm,Cooked rice,129,2.67,27.99,0.28,chén,150,"USDA FoodData Central FNDDS 2708408…"` |
| `dish_names.csv` | 91 | `code,name_vi,name_en` | `com_tam,Cơm tấm,Broken rice` |
| `dishes.csv` | 204 | `dish,component,default_grams,default_units` | `com_tam,com,,1.5` |
| `food_variants.csv` | 74 | `group,part,part_vi,part_en,skin,style,style_vi,style_en,kcal_per_100g,protein_g,carb_g,fat_g,unit_name_vi,unit_grams,source` | `ga,uc,Ức gà,Chicken breast,bo_da,song,Sống,Raw,120,22.5,0,2.62,,,"USDA … 171077"` |
| `meal_plan.csv` | 68 | `code,kind,slots,goals,note` | `pho_bo,dish,breakfast,maintain\|gain,` |

- `components.csv`: 79 codes start with `_base_` (a broth, sauce or wrapper of
  one dish; not offered as an addable component); 44 have a unit weight; all
  have nutrition now, but null must stay possible.
- `dishes.csv`: exactly one of grams/units is set in every row.
- `food_variants.csv`: groups `ga` 23, `tinh_bot` 13, `ca` 12, `heo` 11, `bo` 9,
  `trung` 6; skin `''`, `bo_da`, `ca_da`; key `part|skin|style`, unique in its
  group. Show groups in the order `ga, heo, bo, trung, ca, tinh_bot`.
- `meal_plan.csv`: kinds `dish` 51, `main` 11, `soup` 3, `combo` 1, `staple` 1,
  `side` 1. An unknown kind, slot or goal is an error.

**Names.** `vi` → `name_vi`, any other language → `name_en`. Variant label: part
name, skin word in lower case (`variantSkinOff` / `variantSkinOn`), style name
in lower case unless the style is `chin`, joined with `, `:
`Ức gà, bỏ da, luộc / hầm`. Diary search covers both languages; the logged name
is in the current one.

`tool/check_vn_food.py` validates these files; every number needs a source.

### 5.2 `assets/data/recommendations.json`

`{schema_version: 1, foods: [160], exercises: [123]}`. English names only.

```json
{"name":"chicken breast raw","category":"Protein","macro_group":"Meat","calories_per_100g":120.0,"protein_g":22.5,"carb_g":0.0,"fat_g":2.6,"max_amount_g":400.0,"suggested_prep":"Boil"}
{"name":"Barbell Bench Press","muscle_group":"Chest","equipment":"Barbell","level":"Intermediate"}
```

Macro groups: Meat 52, Veggie 42, Fruit 30, Fat 15, DairyEgg 12, Starch 9.
Levels: Intermediate 49, Beginner 38, Pro 36. Equipment: Barbell 35, Body Only
26, Dumbbell 19, Machine 16, Cable 14, Other 9, E-Z Curl Bar 2, Kettlebells 2.
The UI uses `foods` only in the add-food search.

### 5.3 `assets/models/`

- `online_classes.json`: `models` (`lite strong haiku sonnet opus`, each with
  `id, name, short, measured, note{vi,en}` and optional `provider, effort,
  thinking_level, server_fallback`), `other{id,vi,en}`, `instructions[]`,
  `classes{21 codes: {vi,en}}`. The web page needs only `models.haiku`
  (`Claude Haiku 5.5`, short `Haiku 5.5`, `measured: false`). The relay reads
  the whole file: do not move it.
- `detector_classes.txt`: 21 lines, read by the relay too.
- `dishes.txt` (92 lines: 91 dishes + `khac`), `components.txt` (24): labels of
  the on-device model. Not needed on the web.

---

## 6. IndexedDB of the Flutter web build

Read from the package sources pinned in `pubspec.lock`: sqflite_common_ffi_web
1.2.2, sqlite3 3.5.2 (`lib/src/wasm/vfs/indexed_db.dart`), shared_preferences_web
2.4.3, flutter_secure_storage_web 2.1.1. Not yet tried against a real browser
profile.

### 6.1 Layout

| What | Value |
|---|---|
| IndexedDB database | `sqflite_databases`, version **1** |
| Store `files` | auto-increment out-of-line key = file id (number); value `{name: string, length: number}` |
| Index on `files` | `fileName`, key path `name`, unique |
| Store `blocks` | out-of-line key = array `[fileId, byteOffset]`, offset a multiple of 4096 |
| Block value | `ArrayBuffer` of exactly 4096 bytes; older package versions wrote a `Blob`, so accept both |
| SQLite file | `/optifit.db` (leading slash) |
| Possible second file | `/optifit.db-journal` (rollback journal) |

- True file size = `files.length`; the last block is zero-padded. Ignore blocks
  at or past that length. A missing block is 4096 zero bytes.
- No WAL is configured, so there is no `-wal` file to look for.
- The schema version is `PRAGMA user_version` (6).

### 6.2 Reading it

Written from the sources above, not run yet; test it on a profile that holds
real data from the old build.

```ts
async function readFlutterDb(): Promise<Uint8Array | null> {
  // indexedDB.open() would CREATE an empty database, which then breaks the
  // Flutter app (version 1 without stores): abort if it does not exist.
  const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
    const open = indexedDB.open('sqflite_databases', 1);
    open.onupgradeneeded = () => open.transaction!.abort();
    open.onsuccess = () => resolve(open.result);
    open.onerror = () =>
      open.error?.name === 'AbortError' ? resolve(null) : reject(open.error);
  });
  if (!db) return null;
  try {
    const tx = db.transaction(['files', 'blocks'], 'readonly');
    const wait = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => {
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const files = tx.objectStore('files');
    const id = await wait(files.index('fileName').getKey('/optifit.db'));
    if (id === undefined) return null;
    const { length } = await wait(files.get(id));
    const range = IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
    const blocks = tx.objectStore('blocks');
    // Nothing but IndexedDB is awaited before this point: awaiting anything
    // else (a Blob, a fetch) would let the transaction close.
    const [keys, values] = await Promise.all([
      wait(blocks.getAllKeys(range)), wait(blocks.getAll(range))]);
    const bytes = new Uint8Array(length);
    for (let i = 0; i < keys.length; i++) {
      const offset = (keys[i] as [number, number])[1];
      if (offset >= length) continue;
      const v = values[i];
      const block = new Uint8Array(v instanceof Blob ? await v.arrayBuffer() : v);
      bytes.set(block.subarray(0, Math.min(4096, length - offset)), offset);
    }
    return bytes;
  } finally {
    db.close();
  }
}
```

Open the bytes with a wasm SQLite (sql.js `new SQL.Database(bytes)`, or
sqlite-wasm `sqlite3_deserialize`), check `PRAGMA user_version` and
`PRAGMA integrity_check`, then read the 8 tables of 2.1. A simple import path:
build the object of 2.3 from them and run the normal restore.

### 6.3 Cautions

- **Same origin only.** The new app must be served from the same scheme, host
  and port as the old one. Another domain (a preview URL included) sees
  nothing; those users need backup → restore. Installed iOS home-screen apps
  can have storage separate from Safari.
- **Journal.** If `/optifit.db-journal` exists with length > 0, the last
  transaction was cut off. Nothing will finish it any more, so the app reads
  the file as it is and lets `pragma integrity_check` decide.
- **Old tab still open.** The Flutter app keeps the whole file in memory and
  writes changed blocks asynchronously (`databaseFactoryFfiWebNoWebWorker`, no
  worker). A stale tab can still write after the import. Import once, record
  that it was done, and do not try to keep both in sync.
- **Do not delete the old database** until the import has been verified; better
  leave it for some releases as a way back.
- Never write to this database from the new app.

### 6.4 Service worker

`flutter_service_worker.js` of the pinned Flutter 3.44.4
(`flutter_tools/lib/src/web/file_generators/js/`) does no caching: it
unregisters itself and reloads its pages. Keep serving that file, with
`no-cache`, for a while. If the new app registers its own worker, use another
file name.

### 6.5 localStorage and secure storage

- `shared_preferences_web`, legacy API as used here: key `flutter.<key>`, value
  `JSON.stringify(value)`: `flutter.selected_app_language` = `"vi"` **with the
  quotes**, `flutter.online_recognition` = `true`, `flutter.online_consent` =
  `2`. Use `JSON.parse`; ignore undecodable values.
- `flutter_secure_storage_web` would write base64 `iv.ciphertext` (AES-GCM)
  under `FlutterSecureStorage.<name>` with its key next to it in localStorage.
  The web build never calls it (`!relay` guards, `online_recognizer.dart:811,
  818`), so there is nothing to migrate.

---

## 7. Checklist

Tick when the web version does it. "Source" is where the behaviour starts.

| ID | Feature | Source | Done |
|---|---|---|---|
| SH-1 | App bar, logo, settings page | `lib/screens/home_screen.dart:212` | ☑ |
| SH-2 | Bottom bar, 4 sections + Scan action | `lib/screens/home_screen.dart:241` | ☑ |
| SH-3 | Food and Workout tabs, swipe, pages stay mounted | `lib/widgets/section_tabs.dart:7` | ☐ |
| SH-4 | Refresh rules between screens (table 0.5) | `lib/screens/home_screen.dart:73` | ☑ |
| SH-5 | vi / en, switch at run time, default vi | `lib/core/locale_controller.dart:17` | ☑ |
| SH-6 | Four styles, remembered | `lib/core/cyber_theme.dart:232` | ☑ |
| SH-7 | Scan button face per style | `lib/widgets/scan_button_face.dart:13` | ☑ |
| SH-8 | Number, signed and date formats | `lib/l10n/l10n.dart:17` | ☑ |
| SH-9 | Decimal input with comma or point | `lib/core/number_input.dart:4` | ☑ |
| SH-10 | Search without diacritics | `lib/core/text_search.dart:18` | ☑ |
| SH-11 | Installable PWA | `web/manifest.json:1` | ☑ |
| SH-12 | Font licence reachable | `lib/main.dart:25` | ☑ |
| TD-1 | Calorie gauge, emblem, over target | `lib/widgets/intake_summary.dart:51` | ☑ |
| TD-2 | Macro chips and bars | `lib/widgets/intake_summary.dart:345` | ☑ |
| TD-3 | Logging streak badge | `lib/widgets/intake_summary.dart:491` | ☑ |
| TD-4 | Water card and glasses | `lib/screens/today_screen.dart:347` | ☑ |
| TD-5 | Week card | `lib/screens/today_screen.dart:407` | ☑ |
| TD-6 | Weight card | `lib/screens/today_screen.dart:460` | ☑ |
| TD-7 | Training card | `lib/screens/today_screen.dart:507` | ☑ |
| TD-8 | No-profile prompt, load failure, pull to refresh (web: data is in memory, so no load failure and no refresh) | `lib/screens/today_screen.dart:200` | ☑ |
| DI-1 | Day selector, no future | `lib/screens/diary_screen.dart:107` | ☑ |
| DI-2 | Summary with targets | `lib/screens/diary_screen.dart:347` | ☑ |
| DI-3 | Four meals, totals, empty state | `lib/screens/diary_screen.dart:391` | ☑ |
| DI-4 | Group rows by dish | `lib/screens/diary_screen.dart:522` | ☑ |
| DI-5 | Delete with 5 s undo | `lib/screens/diary_screen.dart:169` | ☑ |
| DI-6 | Favourite star | `lib/screens/diary_screen.dart:196` | ☑ |
| DI-7 | Copy to today / repeat yesterday | `lib/screens/diary_screen.dart:225` | ☑ |
| DI-8 | Add sheet: search the data | `lib/widgets/food_log_sheet.dart:268` | ☑ |
| DI-9 | Add sheet: custom food | `lib/widgets/food_log_sheet.dart:336` | ☑ |
| DI-10 | Add sheet: favourites and recent, one tap | `lib/widgets/food_log_sheet.dart:217` | ☑ |
| DI-11 | Default meal by the hour | `lib/widgets/food_log_sheet.dart:37` | ☑ |
| DI-12 | Variant picker, last pick remembered | `lib/widgets/variant_picker_sheet.dart:37` | ☑ |
| MP-1 | Profile card with targets | `lib/screens/meal_screen.dart:243` | ☑ |
| MP-2 | Generate plan, new seed each time | `lib/screens/meal_screen.dart:118` | ☑ |
| MP-3 | Plan dropped when the profile changes | `lib/screens/meal_screen.dart:99` | ☑ |
| MP-4 | Result with comparison to targets | `lib/widgets/meal_result.dart:9` | ☑ |
| MP-5 | Save plan once | `lib/screens/meal_screen.dart:153` | ☑ |
| MP-6 | Log plan to the diary once | `lib/screens/meal_screen.dart:172` | ☑ |
| MP-7 | Saved plans: list, open, delete, corrupted | `lib/screens/history_screen.dart:76` | ☑ |
| WO-1 | Setup form and generation | `lib/screens/workout_screen.dart:63` | ☑ |
| WO-2 | Result, level fallback, time left | `lib/widgets/workout_result.dart:11` | ☑ |
| WO-3 | Save workout once | `lib/screens/workout_screen.dart:101` | ☑ |
| WO-4 | Log exercise, prefilled from last session | `lib/widgets/exercise_log_dialog.dart:24` | ☑ |
| WO-5 | Next session dialog, two-session rule | `lib/screens/workout_screen.dart:147` | ☑ |
| WO-6 | Rest timer | `lib/widgets/rest_timer.dart:11` | ☑ |
| WO-7 | Saved workouts: list, open, delete, corrupted | `lib/screens/history_screen.dart:108` | ☑ |
| WO-8 | Exercise progress chart | `lib/widgets/exercise_progress.dart:47` | ☑ |
| WO-9 | Exercise logs: list, explanation, delete | `lib/screens/history_screen.dart:290` | ☑ |
| PR-1 | Live targets from the typed values | `lib/screens/profile_screen.dart:354` | ☑ |
| PR-2 | Form, limits, save | `lib/screens/profile_screen.dart:154` | ☑ |
| PR-3 | Manual calories and protein | `lib/screens/profile_screen.dart:323` | ☑ |
| PR-4 | Adaptive TDEE card and use button | `lib/screens/profile_screen.dart:400` | ☑ |
| PR-5 | Weight chart and list, show all | `lib/screens/profile_screen.dart:486` | ☑ |
| PR-6 | Add, edit, delete weigh-in | `lib/screens/profile_screen.dart:233` | ☑ |
| PR-7 | Weight change keeps the unsaved draft | `lib/screens/profile_screen.dart:70` | ☑ |
| SC-1 | Camera, torch, focus, frame | `lib/screens/scan_screen.dart:132` | ☑ |
| SC-2 | No-camera fallback and retry | `lib/screens/scan_screen.dart:568` | ☑ |
| SC-3 | Gallery photo | `lib/screens/scan_screen.dart:212` | ☑ |
| SC-4 | Manual entry from the camera | `lib/screens/scan_screen.dart:272` | ☑ |
| SC-5 | Photo ≤ 1024 px, upright, no EXIF | `lib/services/online_recognizer.dart:524` | ☑ |
| SC-6 | Request with invite code | `lib/services/online_recognizer.dart:950` | ☑ |
| SC-7 | All error kinds and messages | `lib/services/online_recognizer.dart:968` | ☑ |
| SC-8 | Retries and time limits | `lib/services/online_recognizer.dart:898` | ☑ |
| SC-9 | Quota pause, kept across reloads | `lib/services/online_recognizer.dart:676` | ☑ |
| SC-10 | Skip waiting for the AI | `lib/screens/scan_result_screen.dart:400` | ☑ |
| SC-11 | Plate from classes, typical portions | `lib/models/scan_plate.dart:199` | ☑ |
| SC-12 | Foods outside the data listed by name | `lib/screens/scan_result/dish_card.dart:149` | ☑ |
| SC-13 | Pick another dish or a single food | `lib/screens/scan_result_screen.dart:240` | ☑ |
| SC-14 | New food typed in | `lib/screens/scan_result_screen.dart:289` | ☑ |
| SC-15 | Tick, step amounts, portion chips | `lib/screens/scan_result/components_card.dart:180` | ☑ |
| SC-16 | Refine a component by variant | `lib/screens/scan_result/components_card.dart:53` | ☑ |
| SC-17 | Gram guess offered, never applied by itself | `lib/models/scan_plate.dart:48` | ☑ |
| SC-18 | Add a component | `lib/screens/scan_result_screen.dart:253` | ☑ |
| SC-19 | Totals bar, meal, save to diary | `lib/screens/scan_result/total_bar.dart:14` | ☑ |
| SC-20 | AI off: hints, manual picking still works | `lib/screens/scan_result/dish_card.dart:81` | ☑ |
| SE-1 | Invite code: save, last 2 characters, remove | `lib/screens/settings_screen.dart:841` | ☑ |
| SE-2 | AI switch and consent dialog | `lib/screens/settings_screen.dart:432` | ☑ |
| SE-3 | Backup export | `lib/services/backup_service.dart:19` | ☑ |
| SE-4 | Backup restore with validation and rollback | `lib/services/database_service.dart:689` | ☑ |
| SE-5 | Clear training history | `lib/services/database_service.dart:720` | ☑ |
| DA-1 | Tables and limits of section 2 | `lib/services/database_service.dart:59` | ☑ |
| DA-2 | Weight sync | `lib/services/database_service.dart:277` | ☑ |
| DA-3 | No future dates | `lib/services/database_service.dart:470` | ☑ |
| DA-4 | Local calendar days and timestamps | `lib/services/database_service.dart:319` | ☑ |
| DA-5 | Import of the Flutter IndexedDB (section 6) | `lib/main.dart:23` | ☑ |
| DA-6 | Import of the `flutter.` preferences | `lib/services/online_recognizer.dart:792` | ☑ |
| EN-1 | Rounding | `lib/engine/number_utils.dart:8` | ☑ |
| EN-2 | Nutrition targets | `lib/engine/nutrition_targets.dart:25` | ☑ |
| EN-3 | Macro split | `lib/engine/macro_split.dart:27` | ☑ |
| EN-4 | Adaptive TDEE | `lib/engine/adaptive_tdee.dart:67` | ☑ |
| EN-5 | Streak, week summary, weight change | `lib/engine/daily_habits.dart:16` | ☑ |
| EN-6 | Workout routine | `lib/engine/fitness_engine.dart:33` | ☑ |
| EN-7 | Progressive Overload | `lib/engine/fitness_engine.dart:175` | ☑ |
| EN-8 | Vietnamese meal planner, same plan per seed | `lib/engine/vn_meal_planner.dart:114` | ☑ |
| EN-9 | CSV parsing and names | `lib/models/vn_food.dart:116` | ☑ |

---

## 8. Open decisions

Behaviour of the current build that looks unintended, or copy that does not fit
the web. Keep it or change it on purpose; if the engine changes, change the
Android app too.

1. `scanOnlineFailedWeb(quota)` says no AI scans are left **today**, also after
   a rate limit that pauses for one minute.
2. `pickerNewFoodHint` speaks of kept photos, `backupImportBody` (en: "on this
   phone") and `backupBody` of a phone. The web has no photo collection.
3. Prefilled exercise loads and grams go through `formatMeasurement` (1
   decimal, grouping) and back through `parseDecimal`: 61.25 kg becomes 61.3,
   and 1000 kg in Vietnamese becomes `1.000`, read as 1. Filling the field with
   `_inputNumber` avoids both.
4. The invite code is accepted without a check; a typo shows only at the first
   scan. The relay has no endpoint to test a code without a photo.
5. A failed water save keeps the wrong number on screen until the next refresh.
6. Manual entry from the camera offers only the 160 English foods, while the
   Diary's sheet offers the Vietnamese ones first.
7. Undoing a delete puts the food at the end of its meal, which can split a
   dish group.
8. Restore does not check value ranges, so a hand-edited file can store values
   the forms refuse.
9. The consent text says the photo goes to Anthropic. If the relay's model or
   provider changes, the text and the consent version must change with it.
