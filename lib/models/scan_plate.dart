import 'dart:math' as math;

import '../services/food_recognizer.dart';
import 'food_log_entry.dart';
import 'plate_detection.dart';
import 'vn_food.dart';

/// One component on the scanned plate and the amount the user confirmed.
class PlateItem {
  PlateItem({
    required this.component,
    required this.included,
    required this.inUnits,
    required this.amount,
    this.confidence,
    this.uncertain = false,
    this.suggested = false,
    this.estimatedGrams,
  });

  /// Replaced by [refine] when the user picks the part and cooking.
  VnComponent component;

  /// The variant picked for this item ("part|skin|style"), if any.
  String? variantKey;
  bool included;

  /// True when [amount] counts natural units (e.g. eggs), false for grams.
  bool inUnits;
  double amount;

  /// The recognizer's probability, or null when not recognized by the model.
  final double? confidence;

  /// Shown as "maybe" because the model was not sure.
  bool uncertain;

  /// Outside the dish's recipe, offered because the model saw it; the screen
  /// lists these apart from the dish.
  final bool suggested;

  /// Gemini's guess of the grams on the plate (CR-P3). Not measured against
  /// weighed food, so it is offered, never used by itself.
  final double? estimatedGrams;

  /// [estimatedGrams] on the amount steps, when it can replace [amount]:
  /// the item is weighed in grams and the guess differs from it.
  double? get offeredGrams {
    final guess = estimatedGrams;
    if (guess == null || inUnits) return null;
    final rounded = math.max(step, (guess / step).round() * step);
    return rounded == amount ? null : rounded;
  }

  double get step => inUnits ? 0.5 : 10;

  /// Null while the weight of one unit is not known yet.
  double? get grams => inUnits
      ? (component.unitGrams == null ? null : amount * component.unitGrams!)
      : amount;

  bool get hasNutrition => grams != null && component.hasNutrition;

  double _scaled(double? per100) => per100! * grams! / 100;

  /// Takes [replacement]'s nutrition and keeps the amount eaten: in units
  /// when it has a unit weight, otherwise the same grams.
  void refine(VnComponent replacement, {String? variantKey}) {
    final eaten = grams;
    component = replacement;
    this.variantKey = variantKey;
    if (inUnits && replacement.unitGrams != null) return;
    if (inUnits) {
      inUnits = false;
      amount = eaten ?? 100;
    } else if (replacement.unitGrams != null && eaten == null) {
      amount = replacement.unitGrams!;
    }
  }

  double get calories => _scaled(component.kcalPer100g);
  double get protein => _scaled(component.proteinPer100g);
  double get carbs => _scaled(component.carbPer100g);
  double get fat => _scaled(component.fatPer100g);
}

/// The dish chosen for a photo and the components the user keeps.
class ScanPlate {
  ScanPlate._(this._data, this.dish, this.items);

  /// Default parts of [dish], adjusted by what [recognition] saw: confident
  /// components are ticked and unsure ones are asked about. Confident
  /// components outside the usual recipe are suggested but never ticked:
  /// the model learned components from only some photo sets, so it is least
  /// reliable there, and food that is not on the plate would inflate the
  /// total.
  factory ScanPlate.forDish(
    VnFoodData data,
    VnDish dish,
    FoodRecognition recognition,
  ) {
    // Without trusted component outputs the plate follows the recipe, as it
    // does when no model is bundled.
    final seen = recognition.knowsComponentsOf(dish.code)
        ? recognition.components
        : const <String, double>{};
    final items = <PlateItem>[];
    for (final part in dish.parts) {
      final component = data.components[part.component]!;
      final score = seen[component.code];
      final included = component.isBase ||
          seen.isEmpty ||
          (score ?? 0) >= recognition.thresholds.checked;
      final inUnits = part.defaultUnits != null ||
          (part.defaultGrams == null && component.unitNameVi != null);
      items.add(PlateItem(
        component: component,
        included: included,
        inUnits: inUnits,
        amount: inUnits ? part.defaultUnits ?? 1 : part.defaultGrams ?? 100,
        confidence: component.isBase ? null : score,
        uncertain:
            !included && score != null && score >= recognition.thresholds.ask,
      ));
    }
    final listed = {for (final part in dish.parts) part.component};
    // A model may tune its ticked threshold low for the usual parts; an
    // extra still needs at least the contract's default to be suggested.
    final suggestAt = math.max(
        recognition.thresholds.checked, RecognitionThresholds.contract.checked);
    for (final entry in seen.entries) {
      final component = data.components[entry.key];
      if (component == null ||
          component.isBase ||
          listed.contains(entry.key) ||
          entry.value < suggestAt) {
        continue;
      }
      final portion = typicalPortion(data, component);
      items.add(PlateItem(
        component: component,
        included: false,
        inUnits: portion.inUnits,
        amount: portion.amount,
        confidence: entry.value,
        uncertain: true,
        suggested: true,
      ));
    }
    return ScanPlate._(data, dish, items);
  }

  /// One component eaten on its own, such as plain rice or a boiled
  /// chicken breast, at its usual portion. Its [dish] is a stand-in named
  /// after the component, whose code starts with [singleCodePrefix].
  factory ScanPlate.single(VnFoodData data, VnComponent component) {
    final typical = typicalPortion(data, component);
    final dish = VnDish(
      code: '$singleCodePrefix${component.code}',
      nameVi: component.nameVi,
      nameEn: component.nameEn,
      parts: [
        VnDishPart(
          component: component.code,
          defaultUnits: typical.inUnits ? typical.amount : null,
          defaultGrams: typical.inUnits ? null : typical.amount,
        ),
      ],
    );
    return ScanPlate._(data, dish, [
      PlateItem(
        component: component,
        included: true,
        inUnits: typical.inUnits,
        amount: typical.amount,
      ),
    ]);
  }

  /// The foods the plate detector found (contract §7.3), each at its usual
  /// portion; eggs, spring rolls and bread get one unit per box
  /// ([countedDetectorClasses]). The stand-in dish is named after them: "Cơm + Thịt gà".
  factory ScanPlate.detected(VnFoodData data, PlateDetection detection) =>
      ScanPlate._found(data, detection.codes, detection, scored: true);

  /// The detector classes Gemini named ([codes], online recognition,
  /// docs/CHE_DO_ONLINE.md), built like [ScanPlate.detected]: each at its
  /// usual portion, eggs, spring rolls and bread one unit per detector box
  /// when the detector boxed them too. Gemini gives no score, so the items
  /// carry none.
  /// [estimatedGrams] is Gemini's guess by detector class, offered on each
  /// item next to the usual portion (CR-P3).
  factory ScanPlate.online(
          VnFoodData data, List<String> codes, PlateDetection detection,
          {Map<String, double> estimatedGrams = const {}}) =>
      ScanPlate._found(data, codes, detection,
          scored: false, estimates: estimatedGrams);

  factory ScanPlate._found(
      VnFoodData data, List<String> codes, PlateDetection detection,
      {required bool scored, Map<String, double> estimates = const {}}) {
    final items = <PlateItem>[];
    for (final code in codes) {
      final component = detectedComponent(data, code);
      if (component == null ||
          items.any((item) => item.component.code == component.code)) {
        continue;
      }
      final typical = typicalPortion(data, component);
      items.add(PlateItem(
        component: component,
        included: true,
        inUnits: typical.inUnits,
        amount: typical.inUnits &&
                countedDetectorClasses.contains(code) &&
                detection.count(code) > 0
            ? detection.count(code).toDouble()
            : typical.amount,
        confidence: scored ? detection.score(code) : null,
        estimatedGrams: estimates[code],
      ));
    }
    String names(String language) =>
        items.map((item) => item.component.name(language)).join(' + ');
    final dish = VnDish(
      code: detectedPlateCode,
      nameVi: names('vi'),
      nameEn: names('en'),
      parts: [
        for (final item in items) VnDishPart(component: item.component.code),
      ],
    );
    return ScanPlate._(data, dish, items);
  }

  static const singleCodePrefix = '_single_';
  static const detectedPlateCode = '_detected';

  final VnFoodData _data;
  final VnDish dish;
  final List<PlateItem> items;

  /// True for a plate from [ScanPlate.single].
  bool get isSingle => dish.code.startsWith(singleCodePrefix);

  /// True for a plate from [ScanPlate.detected].
  bool get isDetected => dish.code == detectedPlateCode;

  /// Servings of the whole dish, 1 for the usual portion.
  double get portion => _portion;
  double _portion = 1;

  /// Scales every component at once, e.g. 1.5 for a large bowl; amounts the
  /// user changed keep their share.
  set portion(double value) {
    if (value <= 0 || value == _portion) return;
    for (final item in items) {
      item.amount = item.amount * value / _portion;
    }
    _portion = value;
  }

  Iterable<PlateItem> get selected => items.where((item) => item.included);

  /// Selected components whose nutrition is still unknown.
  List<PlateItem> get missingNutrition => [
        for (final item in selected)
          if (!item.hasNutrition) item
      ];

  bool get canLog => selected.isNotEmpty && missingNutrition.isEmpty;

  double get calories => selected
      .where((item) => item.hasNutrition)
      .fold(0, (sum, item) => sum + item.calories);

  double get protein => selected
      .where((item) => item.hasNutrition)
      .fold(0, (sum, item) => sum + item.protein);

  double get carbs => selected
      .where((item) => item.hasNutrition)
      .fold(0, (sum, item) => sum + item.carbs);

  double get fat => selected
      .where((item) => item.hasNutrition)
      .fold(0, (sum, item) => sum + item.fat);

  /// Adds a component the user found on the plate; the model did not see it.
  /// It starts at its usual portion, scaled like the rest of the dish.
  void add(VnComponent component) {
    if (items.any((item) => item.component.code == component.code)) return;
    final typical = typicalPortion(_data, component);
    items.add(PlateItem(
      component: component,
      included: true,
      inUnits: typical.inUnits,
      amount: typical.amount * _portion,
    ));
  }

  /// One diary row per selected component, named "Component (Dish)".
  List<FoodLogEntry> toEntries({
    required DateTime date,
    required MealSlot meal,
    required String languageCode,
  }) {
    if (!canLog) {
      throw StateError('Every selected component needs nutrition data.');
    }
    return [
      for (final item in selected)
        FoodLogEntry(
          date: date,
          meal: meal,
          // A dish that is only its own base row (ức gà, pizza) is named
          // once, not "Ức gà (Ức gà)"; a sauce that is one of several parts
          // keeps its dish.
          name: isSingle ||
                  isDetected ||
                  (dish.parts.length == 1 &&
                      item.component.code == '_base_${dish.code}')
              ? item.component.name(languageCode)
              : '${item.component.name(languageCode)} '
                  '(${dish.name(languageCode)})',
          grams: item.grams,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
          source: FoodLogSource.camera,
          confidence: item.confidence,
        ),
    ];
  }
}

/// Components that count as the same food as a detector class when
/// checking a dish: an egg box on cơm tấm is its fried egg.
const _detectorAlso = <String, Set<String>>{
  'trung': {'trung_op_la', '_base_trung_chien'},
  'cha': {'cha_trung'},
  'rau': {'rau_song'},
  'ga': {'ga_chien', '_base_uc_ga'},
  'heo': {'thit_kho', 'thit_nuong', 'suon_nuong', 'bi'},
  'thit_nuong': {'suon_nuong'},
  'bo': {'_base_bo_bit_tet'},
  'ca': {'_base_ca_kho', '_base_ca_hoi'},
  'mi': {'_base_mi_y'},
};

/// True when every food found ([codes], detector classes) is a part of
/// [dish], so the dish's recipe already describes the plate (contract §7.3).
bool dishShowsAll(VnDish dish, Iterable<String> codes) {
  final parts = {for (final part in dish.parts) part.component};
  return codes.every((code) =>
      parts.contains(detectorFoods[code]) ||
      (_detectorAlso[code] ?? const {}).any(parts.contains));
}

/// The app food for detector class [code] (contract §7.1), or null when
/// the data has none.
VnComponent? detectedComponent(VnFoodData data, String code) {
  final food = detectorFoods[code];
  if (food == null) return null;
  final component = data.components[food];
  if (component != null) return component;
  final (group, key) = detectorVariantFoods[code] ?? ('', '');
  final variant = data.variants.find(group, key);
  if (variant == null) return null;
  // A variant without skin names itself, so no skin names are needed.
  String name(String language) => variant.label(language, (_) => '');
  return VnComponent(
    code: food,
    nameVi: name('vi'),
    nameEn: name('en'),
    kcalPer100g: variant.kcal,
    proteinPer100g: variant.protein,
    carbPer100g: variant.carbs,
    fatPer100g: variant.fat,
    unitNameVi: variant.unitNameVi,
    unitGrams: variant.unitGrams,
  );
}

/// How much of [component] a plate usually holds when it is added outside the
/// dish's recipe: the median amount among the dishes that list it, in units
/// when most of them count it in units (10 g of scallion oil, not 100 g).
/// A component no dish lists starts at one unit, or 100 g without a unit.
({bool inUnits, double amount}) typicalPortion(
    VnFoodData data, VnComponent component) {
  final units = <double>[];
  final grams = <double>[];
  for (final dish in data.dishes) {
    for (final part in dish.parts) {
      if (part.component != component.code) continue;
      if (part.defaultUnits != null) {
        units.add(part.defaultUnits!);
      } else if (part.defaultGrams != null) {
        grams.add(part.defaultGrams!);
      }
    }
  }
  if (units.isNotEmpty && units.length >= grams.length) {
    return (inUnits: true, amount: _median(units));
  }
  if (grams.isNotEmpty) return (inUnits: false, amount: _median(grams));
  return component.unitNameVi != null
      ? (inUnits: true, amount: 1)
      : (inUnits: false, amount: 100);
}

double _median(List<double> values) {
  final sorted = [...values]..sort();
  final middle = sorted.length ~/ 2;
  return sorted.length.isOdd
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
}
