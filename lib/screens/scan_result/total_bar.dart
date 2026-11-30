// The scan result's bottom bar: totals, macro split, meal and save (CR-V3,
// split from scan_result_screen.dart).

import 'package:flutter/material.dart';

import '../../core/cyber_theme.dart';
import '../../l10n/l10n.dart';
import '../../models/food_log_entry.dart';
import '../../models/scan_plate.dart';
import '../../widgets/intake_summary.dart';

/// Stays at the bottom: the running total, where its calories come from,
/// the meal and the button that logs the plate. Numbers count to new values.
class ScanTotalBar extends StatelessWidget {
  const ScanTotalBar({
    super.key,
    required this.plate,
    required this.meal,
    required this.saving,
    required this.onMealChanged,
    required this.onSave,
  });

  final ScanPlate plate;
  final MealSlot meal;
  final bool saving;
  final ValueChanged<MealSlot> onMealChanged;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Material(
      color: CyberColors.surface,
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: CyberColors.cyan, width: 1.2)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
            child: TweenAnimationBuilder<_Totals>(
              tween: _TotalsTween(end: _Totals.of(plate)),
              duration: const Duration(milliseconds: 260),
              curve: Curves.easeOutCubic,
              builder: (context, totals, _) => Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _MacroSplit(totals: totals),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l10n.scanTotal(
                                  context.formatNumber(totals.calories),
                                  context.formatNumber(totals.protein,
                                      decimals: 1)),
                              style: Theme.of(context)
                                  .textTheme
                                  .titleMedium
                                  ?.copyWith(fontWeight: FontWeight.w800),
                            ),
                            Text(
                              l10n.scanMacroGrams(
                                  context.formatNumber(totals.carbs),
                                  context.formatNumber(totals.fat)),
                              style: TextStyle(
                                  color: CyberColors.muted, fontSize: 12),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      DropdownButton<MealSlot>(
                        key: const ValueKey('scan-meal'),
                        value: meal,
                        underline: const SizedBox.shrink(),
                        items: [
                          for (final slot in MealSlot.values)
                            DropdownMenuItem(
                                value: slot,
                                child: Text(l10n.mealSlotLabel(slot))),
                        ],
                        onChanged: (value) => onMealChanged(value!),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  FilledButton.icon(
                    key: const ValueKey('scan-save'),
                    onPressed: plate.canLog && !saving ? onSave : null,
                    icon: const Icon(Icons.menu_book_rounded),
                    label: Text(l10n.scanSave),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The plate's totals, animated together.
class _Totals {
  const _Totals(this.calories, this.protein, this.carbs, this.fat);

  factory _Totals.of(ScanPlate plate) =>
      _Totals(plate.calories, plate.protein, plate.carbs, plate.fat);

  final double calories;
  final double protein;
  final double carbs;
  final double fat;
}

class _TotalsTween extends Tween<_Totals> {
  _TotalsTween({required super.end});

  @override
  _Totals lerp(double t) {
    final from = begin ?? end!;
    double mix(double a, double b) => a + (b - a) * t;
    return _Totals(
      mix(from.calories, end!.calories),
      mix(from.protein, end!.protein),
      mix(from.carbs, end!.carbs),
      mix(from.fat, end!.fat),
    );
  }
}

/// A thin bar split by where the calories come from: protein, carbs, fat.
class _MacroSplit extends StatelessWidget {
  const _MacroSplit({required this.totals});

  final _Totals totals;

  @override
  Widget build(BuildContext context) {
    // Same order and colours as the Today and Diary cards.
    final parts = [
      (totals.carbs * 4, macroColor('carbs')),
      (totals.protein * 4, macroColor('protein')),
      (totals.fat * 9, macroColor('fat')),
    ];
    final sum = parts.fold<double>(0, (total, part) => total + part.$1);
    return ClipRRect(
      borderRadius: BorderRadius.circular(4),
      child: SizedBox(
        height: 6,
        child: sum <= 0
            ? ColoredBox(color: CyberColors.surfaceAlt)
            : Row(
                children: [
                  for (final (energy, colour) in parts)
                    if (energy > 0)
                      Expanded(
                        flex: (energy / sum * 1000).round().clamp(1, 1000),
                        child: ColoredBox(color: colour),
                      ),
                ],
              ),
      ),
    );
  }
}
