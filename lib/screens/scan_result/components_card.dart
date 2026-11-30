// The scan result's components card: each food, its amount and portion
// (CR-V3, split from scan_result_screen.dart).

import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/cyber_theme.dart';
import '../../core/haptics.dart';
import '../../l10n/l10n.dart';
import '../../models/scan_plate.dart';
import '../../models/vn_food.dart';
import '../../widgets/cyber_card.dart';
import '../../widgets/variant_picker_sheet.dart';

/// Servings offered for the whole dish.
const _portions = [0.5, 1.0, 1.5, 2.0];

String _portionLabel(double servings) {
  final whole = servings.floor();
  final half = servings - whole >= .5 ? '½' : '';
  return '×${whole == 0 ? '' : whole}$half';
}

class ScanComponentsCard extends StatefulWidget {
  const ScanComponentsCard({
    super.key,
    required this.plate,
    required this.variants,
    required this.onChanged,
    required this.onAdd,
  });

  final ScanPlate plate;
  final FoodVariants variants;
  final VoidCallback onChanged;
  final VoidCallback onAdd;

  @override
  State<ScanComponentsCard> createState() => _ScanComponentsCardState();
}

class _ScanComponentsCardState extends State<ScanComponentsCard> {
  bool _showSuggestions = false;

  bool _canRefine(PlateItem item) {
    final match = componentVariants[item.component.code];
    return match != null && widget.variants.inGroup(match.$1).isNotEmpty;
  }

  /// Chicken, pork, beef, fish, eggs and rice by part and cooking: the item
  /// keeps its amount and takes the variant's nutrition and name.
  Future<void> _refine(PlateItem item) async {
    final (group, key) = componentVariants[item.component.code]!;
    // Opens at the earlier pick, if there was one.
    final variant = await pickFoodVariant(context,
        variants: widget.variants,
        group: group,
        initialKey: item.variantKey ?? key);
    if (variant == null || !mounted) return;
    // Each name in its own language, "bỏ da" and "skinless" alike.
    String name(String language) => variant.label(
        language, skinNamer(lookupAppLocalizations(Locale(language))));
    item.refine(variant.asComponent(item.component, name('vi'), name('en')),
        variantKey: variant.key);
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final language = Localizations.localeOf(context).languageCode;
    final plate = widget.plate;
    final dishItems = [
      for (final item in plate.items)
        if (!item.suggested) item
    ];
    final suggestions = [
      for (final item in plate.items)
        if (item.suggested) item
    ];
    final chosen = suggestions.where((item) => item.included).length;
    Widget row(PlateItem item) => _ComponentRow(
          key: ValueKey('component-${item.component.code}'),
          item: item,
          language: language,
          onChanged: widget.onChanged,
          onRefine: _canRefine(item) ? () => _refine(item) : null,
        );
    return CyberCard(
      title: l10n.scanComponentsTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(l10n.scanPortion,
              style: TextStyle(color: CyberColors.muted, fontSize: 12)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 8,
            children: [
              for (final servings in _portions)
                ChoiceChip(
                  // A checkmark would widen the chip and re-wrap the row.
                  showCheckmark: false,
                  key: ValueKey('portion-$servings'),
                  label: Text(_portionLabel(servings)),
                  selected: plate.portion == servings,
                  onSelected: (_) {
                    Haptics.tap();
                    plate.portion = servings;
                    widget.onChanged();
                  },
                ),
            ],
          ),
          const SizedBox(height: 8),
          for (final item in dishItems) row(item),
          // Components outside the recipe are folded away: the model is least
          // sure about them, and they would push the dish off the screen.
          if (suggestions.isNotEmpty) ...[
            const Divider(height: 20),
            Material(
              type: MaterialType.transparency,
              child: InkWell(
                key: const ValueKey('scan-suggestions'),
                borderRadius: BorderRadius.circular(8),
                onTap: () =>
                    setState(() => _showSuggestions = !_showSuggestions),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Row(
                    children: [
                      Icon(Icons.help_outline_rounded,
                          size: 18, color: CyberColors.warning),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          chosen == 0
                              ? l10n.scanSuggestions(suggestions.length)
                              : l10n.scanSuggestionsChosen(
                                  suggestions.length, chosen),
                          style: TextStyle(
                              color: CyberColors.text,
                              fontWeight: FontWeight.w700),
                        ),
                      ),
                      AnimatedRotation(
                        turns: _showSuggestions ? .5 : 0,
                        duration: const Duration(milliseconds: 200),
                        child: Icon(Icons.expand_more_rounded,
                            color: CyberColors.muted),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              alignment: Alignment.topCenter,
              child: _showSuggestions
                  ? Column(
                      children: [for (final item in suggestions) row(item)])
                  : const SizedBox(width: double.infinity),
            ),
          ],
          TextButton.icon(
            key: const ValueKey('scan-add-component'),
            onPressed: widget.onAdd,
            icon: const Icon(Icons.add_rounded),
            label: Text(l10n.scanAddComponent),
          ),
        ],
      ),
    );
  }
}

class _ComponentRow extends StatelessWidget {
  const _ComponentRow({
    super.key,
    required this.item,
    required this.language,
    required this.onChanged,
    this.onRefine,
  });

  final PlateItem item;
  final String language;
  final VoidCallback onChanged;

  /// Opens the part and cooking picker; null for foods without variants.
  final VoidCallback? onRefine;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final unit = item.inUnits
        ? (language == 'vi' ? item.component.unitNameVi : null) ??
            l10n.scanUnitFallback
        : 'g';
    final amount = '${context.formatMeasurement(item.amount)}\u00A0$unit';
    final detail = item.hasNutrition
        ? '$amount · ${context.formatNumber(item.calories)}\u00A0kcal'
        : '$amount · ${l10n.scanNoNutrition}';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          Checkbox(
            value: item.included,
            semanticLabel: item.component.name(language),
            onChanged: (value) {
              Haptics.tap();
              item.included = value ?? false;
              item.uncertain = false;
              onChanged();
            },
          ),
          Expanded(
            // The name opens the part and cooking picker where there is one,
            // so the row needs no extra button.
            child: Semantics(
              button: onRefine != null,
              hint: onRefine == null ? null : l10n.scanRefine,
              // Ink needs a Material inside the card.
              child: Material(
                type: MaterialType.transparency,
                child: InkWell(
                  key: ValueKey('refine-${item.component.code}'),
                  borderRadius: BorderRadius.circular(8),
                  onTap: onRefine,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(item.component.name(language),
                                  style: TextStyle(
                                      color: CyberColors.text,
                                      fontWeight: FontWeight.w700)),
                            ),
                            if (onRefine != null) ...[
                              const SizedBox(width: 4),
                              Icon(Icons.tune_rounded,
                                  size: 16, color: CyberColors.cyan),
                            ],
                            if (item.uncertain) ...[
                              const SizedBox(width: 6),
                              _Badge(l10n.scanMaybe),
                            ],
                          ],
                        ),
                        Text(detail,
                            style: TextStyle(
                                color: CyberColors.muted, fontSize: 12)),
                        if (item.offeredGrams case final grams?)
                          _EstimateChip(
                            key: ValueKey('estimate-${item.component.code}'),
                            label: l10n.scanGeminiEstimate(
                                context.formatMeasurement(grams)),
                            onPressed: () {
                              Haptics.tap();
                              item.amount = grams;
                              onChanged();
                            },
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: l10n.scanDecrease(item.component.name(language)),
            onPressed: item.amount - item.step <= 0
                ? null
                : () {
                    item.amount -= item.step;
                    onChanged();
                  },
            icon: const Icon(Icons.remove_circle_outline),
          ),
          IconButton(
            tooltip: l10n.scanIncrease(item.component.name(language)),
            onPressed: () {
              item.amount += item.step;
              onChanged();
            },
            icon: const Icon(Icons.add_circle_outline),
          ),
        ],
      ),
    );
  }
}

/// Offers Gemini's gram guess for one food (CR-P3); tapping uses it.
class _EstimateChip extends StatelessWidget {
  const _EstimateChip(
      {super.key, required this.label, required this.onPressed});

  final String label;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 4),
        child: ActionChip(
          avatar: Icon(Icons.cloud_outlined, size: 16, color: CyberColors.cyan),
          label: Text(label, style: const TextStyle(fontSize: 12)),
          visualDensity: VisualDensity.compact,
          onPressed: onPressed,
        ),
      );
}

class _Badge extends StatelessWidget {
  const _Badge(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
        decoration: BoxDecoration(
          color: CyberColors.warning.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Text(text,
            style: TextStyle(
                color: CyberColors.warning,
                fontSize: 11,
                fontWeight: FontWeight.w700)),
      );
}
