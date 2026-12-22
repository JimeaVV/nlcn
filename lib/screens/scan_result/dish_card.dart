// The scan result's dish card: guesses, the detector or Gemini plate, and
// timing (CR-V3, split from scan_result_screen.dart).

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../core/cyber_theme.dart';
import '../../l10n/l10n.dart';
import '../../models/scan_plate.dart';
import '../../models/vn_food.dart';
import '../../services/food_recognizer.dart';
import '../../services/online_recognizer.dart';
import '../../widgets/cyber_card.dart';

/// Below this a dish guess other than the best one is left out.
const _minRunnerUp = 0.3;

class ScanDishCard extends StatelessWidget {
  const ScanDishCard({
    super.key,
    required this.recognition,
    required this.modelAvailable,
    required this.data,
    required this.selected,
    required this.chosenName,
    required this.onChoose,
    required this.onPickOther,
    this.detectedCount,
    this.onChooseDetected,
    this.online,
    this.onlineOthers = const [],
    this.relay = false,
  });

  final FoodRecognition recognition;
  final bool modelAvailable;
  final VnFoodData data;
  final String? selected;

  /// The chosen dish or single component, shown when it is not a guess.
  final String? chosenName;
  final ValueChanged<String> onChoose;
  final VoidCallback onPickOther;

  /// How many foods the detector found, if any.
  final int? detectedCount;
  final VoidCallback? onChooseDetected;

  /// What Gemini named, when the detector did not; says which model
  /// answered and whether it stood in for the chosen one.
  final OnlineScan? online;

  /// Foods Gemini saw that the app has no data for, by name.
  final List<String> onlineOthers;

  /// The web build: the AI through the relay is its only recognition.
  final bool relay;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final language = Localizations.localeOf(context).languageCode;
    // The best guess always shows; the runners-up only when the model gives
    // them a real chance, so a 20% guess does not read as an answer. "Other
    // dish" still opens the full list.
    final top = [
      for (final (i, guess) in recognition.topDishes().indexed)
        if (i == 0 || guess.value >= _minRunnerUp || guess.key == selected)
          guess,
    ];
    final detected = selected == ScanPlate.detectedPlateCode;
    final online = this.online;

    return CyberCard(
      highlight: true,
      title: l10n.scanDishTitle,
      icon: Icons.restaurant_rounded,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!modelAvailable)
            Text(relay ? l10n.scanAiOffResultWeb : l10n.scanModelPending,
                style: TextStyle(color: CyberColors.muted))
          else if (detected)
            Text(
                online != null
                    ? online.fellBack
                        ? l10n.scanOnlineFellBack(
                            online.askedInfo.short, online.modelInfo.name)
                        : switch ((relay, online.modelInfo.measured)) {
                            (true, true) =>
                              l10n.scanOnlineHintWeb(online.modelInfo.name),
                            (true, false) => l10n.scanOnlineHintUnmeasuredWeb(
                                online.modelInfo.name),
                            (false, true) =>
                              l10n.scanOnlineHint(online.modelInfo.name),
                            (false, false) => l10n.scanOnlineHintUnmeasured(
                                online.modelInfo.name),
                          }
                    : detectedCount == 1
                        ? l10n.scanDetectedOneHint
                        : l10n.scanDetectedHint,
                style: TextStyle(color: CyberColors.muted))
          else if (recognition.looksUnknown)
            Text(l10n.scanNotInApp, style: TextStyle(color: CyberColors.muted))
          else if (top.isEmpty)
            Text(l10n.scanNoGuess, style: TextStyle(color: CyberColors.muted))
          else if (top.first.value < recognition.thresholds.confidentDish)
            Text(l10n.scanLowConfidence,
                style: TextStyle(color: CyberColors.muted)),
          if (top.isNotEmpty || detectedCount != null) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (detectedCount case final count?)
                  ChoiceChip(
                    showCheckmark: false,
                    key: const ValueKey('guess-detected'),
                    avatar: Icon(
                        online != null
                            ? Icons.cloud_outlined
                            : Icons.center_focus_strong_rounded,
                        size: 18,
                        color: CyberColors.cyan),
                    selected: detected,
                    label: Text(online != null
                        ? l10n.scanOnlinePlate(count, online.modelInfo.short)
                        : l10n.scanDetectedPlate(count)),
                    // Tapped again it keeps what the user changed.
                    onSelected: (_) =>
                        detected ? null : onChooseDetected?.call(),
                  ),
                for (final guess in top)
                  ChoiceChip(
                    // A checkmark would widen the chip and re-wrap the row.
                    showCheckmark: false,
                    key: ValueKey('guess-${guess.key}'),
                    selected: guess.key == selected,
                    label: Text(
                        '${data.dish(guess.key)?.name(language) ?? guess.key}'
                        ' · ${context.formatNumber(guess.value * 100)}%'),
                    onSelected: (_) => onChoose(guess.key),
                  ),
              ],
            ),
          ],
          if (onlineOthers.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              key: const ValueKey('scan-online-others'),
              l10n.scanOnlineOthers(onlineOthers.join(', ')),
              style: TextStyle(color: CyberColors.muted),
            ),
          ],
          if (chosenName != null &&
              !detected &&
              !top.any((guess) => guess.key == selected)) ...[
            const SizedBox(height: 10),
            Text(chosenName!, style: Theme.of(context).textTheme.titleLarge),
          ],
          // How long the model took is for whoever builds the app.
          if (kDebugMode && recognition.timing != null) ...[
            const SizedBox(height: 8),
            Text(
              key: const ValueKey('scan-timing'),
              l10n.scanTiming(
                  _seconds(context, recognition.timing!.total),
                  _seconds(context, recognition.timing!.prepare),
                  _seconds(context, recognition.timing!.model)),
              style: TextStyle(color: CyberColors.muted, fontSize: 12),
            ),
          ],
          const SizedBox(height: 10),
          OutlinedButton.icon(
            key: const ValueKey('scan-pick-dish'),
            onPressed: onPickOther,
            icon: const Icon(Icons.list_rounded),
            label: Text(selected == null && top.isEmpty
                ? l10n.scanChooseDish
                : l10n.scanOtherDish),
          ),
        ],
      ),
    );
  }
}

String _seconds(BuildContext context, Duration time) =>
    context.formatNumber(time.inMilliseconds / 1000, decimals: 2);
