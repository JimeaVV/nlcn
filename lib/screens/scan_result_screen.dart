import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../core/cyber_theme.dart';
import '../core/haptics.dart';
import '../l10n/l10n.dart';
import '../models/food_log_entry.dart';
import '../models/plate_detection.dart';
import '../models/scan_plate.dart';
import '../models/vn_food.dart';
import '../services/database_service.dart';
import '../services/food_detector_base.dart';
import '../services/food_recognizer.dart';
import '../services/online_recognizer.dart';
import '../services/photo_collector.dart';
import '../widgets/error_box.dart';
import '../widgets/food_picker_sheet.dart';
import '../widgets/food_log_sheet.dart';
import '../widgets/scan_sweep.dart';
import 'scan_result/components_card.dart';
import 'scan_result/detection_boxes.dart';
import 'scan_result/dish_card.dart';
import 'scan_result/total_bar.dart';

/// Confirms what is on a photographed plate and logs it to today's diary.
/// Pops with `true` after logging.
class ScanResultScreen extends StatefulWidget {
  const ScanResultScreen({
    super.key,
    required this.imagePath,
    required this.data,
    required this.recognizer,
    this.detector = const NoFoodDetector(),
    this.database,
    this.collector,
    this.online,
  });

  final String imagePath;
  final VnFoodData data;
  final FoodRecognizer recognizer;

  /// Finds each food on the plate, when a detector is bundled.
  final FoodDetector detector;
  final DatabaseService? database;

  /// Where confirmed photos are kept; [PhotoCollector.instance] by default.
  final PhotoCollector? collector;

  /// Online recognition for test builds; [OnlineRecognizer.instance] by
  /// default, which is off unless the build has a key and the user agreed.
  final OnlineRecognizer? online;

  @override
  State<ScanResultScreen> createState() => _ScanResultScreenState();
}

class _ScanResultScreenState extends State<ScanResultScreen> {
  FoodRecognition _recognition = FoodRecognition.empty;
  PlateDetection _detection = PlateDetection.empty;
  bool _recognizing = true;

  /// What Gemini named, when online recognition answered in time.
  OnlineScan? _onlineScan;

  /// True while only Gemini's answer is still awaited.
  bool _waitingOnline = false;
  final _skipOnline = Completer<void>();

  OnlineRecognizer get _online => widget.online ?? OnlineRecognizer.instance;

  /// The detector classes the plate is built from: Gemini's when it named
  /// some, otherwise the detector's.
  List<String> get _foundCodes {
    final online = _onlineScan?.codes ?? const [];
    return online.isNotEmpty ? online : _detection.codes;
  }

  bool get _fromOnline => _onlineScan?.codes.isNotEmpty ?? false;

  /// The detector's boxes; with Gemini's answer, only for the foods it
  /// named too.
  PlateDetection get _shownBoxes {
    if (!_fromOnline) return _detection;
    final codes = _onlineScan!.codes;
    return PlateDetection(
      foods: [
        for (final food in _detection.foods)
          if (codes.contains(food.code)) food,
      ],
      width: _detection.width,
      height: _detection.height,
    );
  }

  // The model answers in a fraction of a second, which hid the scan sweep;
  // it now plays at least one full pass over the photo.
  bool _sweepShown = true;
  Timer? _sweepTimer;
  ScanPlate? _plate;
  MealSlot _meal = mealSlotFor(DateTime.now());
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _sweepTimer = Timer(ScanSweep.onePass, () {
      if (mounted) setState(() => _sweepShown = false);
    });
    _recognize();
  }

  @override
  void dispose() {
    _sweepTimer?.cancel();
    super.dispose();
  }

  Future<void> _recognize() async {
    // Both models (and Gemini, when on) at once; any may fail without
    // stopping the others.
    OnlineFailure? failure;
    final asking = _online.enabled
        ? _online
            .recognize(widget.imagePath,
                cancelled: () => _skipOnline.isCompleted || !mounted)
            .then<OnlineScan?>((scan) => scan, onError: (Object error) {
            debugPrint('Online recognition failed: $error');
            failure = error is OnlineScanException
                ? error.kind
                : OnlineFailure.failed;
            return null;
          })
        : null;
    final detecting = widget.detector
        .detect(widget.imagePath)
        .timeout(detectorTimeout)
        .then((found) => found, onError: (Object error, StackTrace stack) {
      debugPrint('Plate detector failed: $error\n$stack');
      return PlateDetection.empty;
    });
    FoodRecognition result;
    try {
      result = await widget.recognizer.recognize(widget.imagePath);
    } catch (_) {
      result = FoodRecognition.empty;
    }
    final found = await detecting;
    OnlineScan? online;
    if (asking != null) {
      if (mounted) setState(() => _waitingOnline = true);
      online = await Future.any([asking, _skipOnline.future.then((_) => null)]);
      // Skipped by the user: no need to say why there is no answer.
      if (_skipOnline.isCompleted) failure = null;
    }
    if (!mounted) return;
    if (failure case final kind?) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text(_online.relay
              ? context.l10n.scanOnlineFailedWeb(kind.name)
              : context.l10n.scanOnlineFailed(kind.name))));
    }
    setState(() {
      _recognition = result;
      _detection = found;
      _onlineScan = online;
      _waitingOnline = false;
      _recognizing = false;
      final top = result.topDishes(1);
      final confident = top.isNotEmpty &&
          !result.looksUnknown &&
          top.first.value >= result.thresholds.confidentDish;
      // Several foods on the plate: one row each, unless a confident dish
      // already holds them all (cơm tấm with its egg and pork). A single food
      // found (rice, the pork missed) still beats an unsure guess: the user
      // adds the rest.
      final dish = confident ? widget.data.dish(top.first.key) : null;
      final detected = _detectedPlate;
      _detectedCount = detected?.items.length;
      final several = (detected?.items.length ?? 0) >= 2;
      if (detected != null &&
          (dish == null || (several && !dishShowsAll(dish, _foundCodes)))) {
        _plate = detected;
        Haptics.found();
      } else if (confident) {
        // A confident guess opens directly; otherwise the user picks.
        _choose(top.first.key);
        Haptics.found();
      }
    });
  }

  /// How many foods the plate built from the detector's boxes has; null
  /// when it found none.
  int? _detectedCount;

  /// A fresh plate from the detector's boxes, or from Gemini's answer.
  ScanPlate? get _detectedPlate {
    if (_foundCodes.isEmpty) return null;
    final plate = _fromOnline
        ? ScanPlate.online(widget.data, _foundCodes, _detection,
            estimatedGrams: _onlineScan!.estimatedGrams)
        : ScanPlate.detected(widget.data, _detection);
    return plate.items.isEmpty ? null : plate;
  }

  void _choose(String code) {
    final dish = widget.data.dish(code);
    if (dish == null) return;
    _plate = ScanPlate.forDish(widget.data, dish, _recognition);
  }

  Future<FoodPick?> _showPicker(
          String title, List<VnDish> dishes, List<VnComponent> components) =>
      showModalBottomSheet<FoodPick>(
        context: context,
        isScrollControlled: true,
        backgroundColor: CyberColors.surface,
        builder: (context) => Padding(
          // The keyboard must not cover the search results.
          padding:
              EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: DraggableScrollableSheet(
            expand: false,
            initialChildSize: .75,
            maxChildSize: .95,
            builder: (context, controller) => FoodPickerSheet(
              title: title,
              dishes: dishes,
              components: components,
              scrollController: controller,
            ),
          ),
        ),
      );

  Future<void> _pickDish() async {
    final pick = await _showPicker(context.l10n.scanChooseDish,
        widget.data.dishes, widget.data.addableComponents);
    if (pick == null || !mounted) return;
    if (pick is NewFoodPick) return _logNewFood();
    setState(() => switch (pick) {
          DishPick(:final code) => _choose(code),
          ComponentPick(:final component) => _plate =
              ScanPlate.single(widget.data, component),
          NewFoodPick() => null,
        });
  }

  Future<void> _addComponent() async {
    final plate = _plate;
    if (plate == null) return;
    final present = {for (final item in plate.items) item.component.code};
    final options = [
      for (final component in widget.data.addableComponents)
        if (!present.contains(component.code)) component,
    ];
    final pick =
        await _showPicker(context.l10n.scanAddComponent, const [], options);
    if (pick is ComponentPick && mounted) {
      setState(() => plate.add(pick.component));
    }
  }

  PhotoCollector get _collector => widget.collector ?? PhotoCollector.instance;

  /// Keeps the photo with what the user confirmed, when collecting is on.
  /// It never stops the meal from being logged.
  Future<void> _keepPhoto(String label, String name) async {
    final top = _recognition.topDishes();
    try {
      await _collector.save(
        widget.imagePath,
        label: label,
        name: name,
        guess: top.isEmpty ? null : top.first.key,
        confidence: top.isEmpty ? null : top.first.value,
      );
    } catch (error) {
      debugPrint('Photo not kept: $error');
    }
  }

  /// A food that is in no list: typed in by hand, and its photo kept under
  /// its own name for a later model.
  Future<void> _logNewFood() async {
    final entry = await showModalBottomSheet<FoodLogEntry>(
      context: context,
      isScrollControlled: true,
      backgroundColor: CyberColors.surface,
      builder: (_) => FoodLogSheet(foods: const [], date: DateTime.now()),
    );
    if (entry == null || !mounted) return;
    setState(() => _saving = true);
    try {
      await (widget.database ?? DatabaseService.instance)
          .addFoodLogEntries([entry.copyTo(entry.date, _meal)]);
      await _keepPhoto(PhotoCollector.labelForNewFood(entry.name), entry.name);
      Haptics.strong();
      if (mounted) Navigator.pop(context, true);
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(context.l10n.diarySaveFailed)));
    }
  }

  Future<void> _save() async {
    final plate = _plate;
    if (plate == null || !plate.canLog || _saving) return;
    setState(() => _saving = true);
    try {
      await (widget.database ?? DatabaseService.instance).addFoodLogEntries(
        plate.toEntries(
          date: DateTime.now(),
          meal: _meal,
          languageCode: Localizations.localeOf(context).languageCode,
        ),
      );
      await _keepPhoto(
          plate.isSingle
              ? 'single_${plate.items.first.component.code}'
              : plate.isDetected
                  ? 'plate'
                  : plate.dish.code,
          plate.dish.nameVi);
      Haptics.strong();
      if (mounted) Navigator.pop(context, true);
    } catch (_) {
      if (!mounted) return;
      setState(() => _saving = false);
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(context.l10n.diarySaveFailed)));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final plate = _plate;
    final language = Localizations.localeOf(context).languageCode;
    final missing = plate?.missingNutrition ?? const <PlateItem>[];
    return Scaffold(
      appBar: AppBar(title: Text(l10n.scanResultTitle)),
      // The total and the log button stay in reach while the list scrolls.
      bottomNavigationBar: plate == null
          ? null
          : ScanTotalBar(
              plate: plate,
              meal: _meal,
              saving: _saving,
              onMealChanged: (meal) => setState(() => _meal = meal),
              onSave: _save,
            ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(16),
              child: AspectRatio(
                aspectRatio: 4 / 3,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    // On the web the photo is a blob URL in the browser.
                    (kIsWeb ? Image.network : _fileImage)(
                      widget.imagePath,
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => Container(
                        color: CyberColors.surfaceAlt,
                        child: Icon(Icons.image_not_supported_outlined,
                            color: CyberColors.muted, size: 48),
                      ),
                    ),
                    if (!_recognizing && _shownBoxes.foods.isNotEmpty)
                      DetectionBoxes(detection: _shownBoxes),
                    if (_recognizing || _sweepShown) const ScanSweep(),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),
            if (_recognizing) ...[
              Center(
                child: Text(
                    _waitingOnline
                        ? (_online.relay
                            ? l10n.scanAskingOnlineWeb
                            : l10n.scanAskingOnline)
                        : l10n.scanRecognizing,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                        color: CyberColors.cyan, fontWeight: FontWeight.w700)),
              ),
              if (_waitingOnline)
                Center(
                  child: TextButton(
                    key: const ValueKey('scan-use-offline'),
                    onPressed: () {
                      if (!_skipOnline.isCompleted) _skipOnline.complete();
                    },
                    child: Text(_online.relay
                        ? l10n.scanSkipAiWeb
                        : l10n.scanUseOffline),
                  ),
                ),
            ] else ...[
              _Appear(
                child: ScanDishCard(
                  recognition: _recognition,
                  // On the web the AI is the only recognition there is.
                  modelAvailable:
                      widget.recognizer.isAvailable || _online.enabled,
                  data: widget.data,
                  selected: plate?.dish.code,
                  chosenName: plate?.dish.name(language),
                  detectedCount: _detectedCount,
                  online: _fromOnline ? _onlineScan : null,
                  relay: _online.relay,
                  onlineOthers: _onlineScan?.otherNames ?? const [],
                  onChoose: (code) {
                    Haptics.tap();
                    setState(() => _choose(code));
                  },
                  onChooseDetected: () {
                    Haptics.tap();
                    setState(() => _plate = _detectedPlate);
                  },
                  onPickOther: _pickDish,
                ),
              ),
              if (plate != null) ...[
                const SizedBox(height: 14),
                _Appear(
                  delay: 1,
                  // Switching dish cross-fades the list and eases its height,
                  // instead of shifting everything below in one frame.
                  child: AnimatedSize(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeOutCubic,
                    alignment: Alignment.topCenter,
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 180),
                      layoutBuilder: (current, previous) => Stack(
                        alignment: Alignment.topCenter,
                        children: [...previous, if (current != null) current],
                      ),
                      child: ScanComponentsCard(
                        // Another dish starts with its suggestions folded.
                        key: ValueKey('components-${plate.dish.code}'),
                        plate: plate,
                        variants: widget.data.variants,
                        onChanged: () => setState(() {}),
                        onAdd: _addComponent,
                      ),
                    ),
                  ),
                ),
                if (plate.selected.isEmpty) ...[
                  const SizedBox(height: 12),
                  Text(l10n.scanNothingSelected,
                      style: TextStyle(color: CyberColors.muted)),
                ],
                if (missing.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  ErrorBox(
                    message: l10n.scanMissingNutrition(missing
                        .map((item) => item.component.name(language))
                        .join(', ')),
                  ),
                ],
              ],
            ],
          ],
        ),
      ),
    );
  }
}

/// Fades and slides a card in when it first appears; [delay] staggers cards.
class _Appear extends StatelessWidget {
  const _Appear({required this.child, this.delay = 0});

  final Widget child;
  final int delay;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: 1),
        duration: Duration(milliseconds: 260 + 90 * delay),
        curve: Curves.easeOutCubic,
        child: child,
        builder: (context, t, child) => Opacity(
          opacity: t,
          child: Transform.translate(
              offset: Offset(0, 18 * (1 - t)), child: child),
        ),
      );
}

/// [Image.file] taking a path, so it can stand in for [Image.network].
Image _fileImage(String path,
        {BoxFit? fit, ImageErrorWidgetBuilder? errorBuilder}) =>
    Image.file(File(path), fit: fit, errorBuilder: errorBuilder);
