import 'package:flutter/material.dart';

import '../l10n/l10n.dart';
import '../models/weight_entry.dart';
import 'trend_chart.dart';

/// A small local chart; the measurement list remains the accessible data source.
class WeightTrendChart extends StatelessWidget {
  const WeightTrendChart({super.key, required this.entries});

  final List<WeightEntry> entries;

  @override
  Widget build(BuildContext context) {
    if (entries.isEmpty) return const SizedBox.shrink();
    final ordered = List<WeightEntry>.of(entries)
      ..sort((a, b) => a.recordedAt.compareTo(b.recordedAt));
    return TrendChart(
      points: [for (final e in ordered) TrendPoint(e.recordedAt, e.weight)],
      unit: 'kg',
      semanticsLabel: context.l10n.weightChartSemantics(
        '${ordered.length}',
        formatDate(ordered.first.recordedAt),
        context.formatNumber(ordered.first.weight, decimals: 1),
        formatDate(ordered.last.recordedAt),
        context.formatNumber(ordered.last.weight, decimals: 1),
      ),
    );
  }
}
