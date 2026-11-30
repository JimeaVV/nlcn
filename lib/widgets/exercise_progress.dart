import 'package:flutter/material.dart';

import '../core/cyber_theme.dart';
import '../l10n/l10n.dart';
import '../models/history_models.dart';
import 'trend_chart.dart';

/// One exercise's logs in time order (CR-P1).
class ExerciseProgress {
  const ExerciseProgress(this.name, this.logs);

  final String name;

  /// Oldest first.
  final List<WorkoutLogEntry> logs;

  /// No weight was ever logged (push-ups, pull-ups): progress is in reps.
  bool get bodyweight => logs.every((log) => log.weight <= 0);

  DateTime get latest => logs.last.performedAt;
}

/// Reps over the three logged sets.
int totalReps(WorkoutLogEntry log) =>
    log.set1Reps + log.set2Reps + log.set3Reps;

/// Weight times the reps of the three sets: the work done that session.
double volume(WorkoutLogEntry log) => log.weight * totalReps(log);

/// [logs] grouped by exercise, the most recently trained first.
List<ExerciseProgress> exerciseProgress(List<WorkoutLogEntry> logs) {
  final byName = <String, List<WorkoutLogEntry>>{};
  for (final log in logs) {
    final name = log.exerciseName.trim();
    if (name.isEmpty) continue;
    byName.putIfAbsent(name, () => []).add(log);
  }
  return [
    for (final MapEntry(:key, :value) in byName.entries)
      ExerciseProgress(
          key, value..sort((a, b) => a.performedAt.compareTo(b.performedAt))),
  ]..sort((a, b) => b.latest.compareTo(a.latest));
}

/// The chosen exercise's weight (or reps) over time, with how far it moved.
/// The logs below stay the list a screen reader goes through.
class ExerciseProgressCard extends StatefulWidget {
  const ExerciseProgressCard({super.key, required this.logs});

  final List<WorkoutLogEntry> logs;

  @override
  State<ExerciseProgressCard> createState() => _ExerciseProgressCardState();
}

class _ExerciseProgressCardState extends State<ExerciseProgressCard> {
  String? _chosen;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final exercises = exerciseProgress(widget.logs);
    if (exercises.isEmpty) return const SizedBox.shrink();
    // The latest one with a line to draw, unless the user picked another.
    final shown = exercises.firstWhere((e) => e.name == _chosen,
        orElse: () => exercises.firstWhere((e) => e.logs.length >= 2,
            orElse: () => exercises.first));
    final first = shown.logs.first;
    final last = shown.logs.last;
    final reps = shown.bodyweight;
    final unit = reps ? l10n.progressRepsUnit : 'kg';
    String value(WorkoutLogEntry log) => reps
        ? context.formatNumber(totalReps(log))
        : context.formatMeasurement(log.weight);

    return Card(
      key: const ValueKey('exercise-progress'),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            DropdownButton<String>(
              key: const ValueKey('exercise-progress-pick'),
              isExpanded: true,
              value: shown.name,
              items: [
                for (final exercise in exercises)
                  DropdownMenuItem(
                    value: exercise.name,
                    child: Text(exercise.name, overflow: TextOverflow.ellipsis),
                  ),
              ],
              onChanged: (name) => setState(() => _chosen = name),
            ),
            const SizedBox(height: 8),
            if (shown.logs.length < 2)
              Text(l10n.progressNeedTwo,
                  key: const ValueKey('exercise-progress-need-two'),
                  style: TextStyle(color: CyberColors.muted))
            else ...[
              TrendChart(
                key: const ValueKey('exercise-progress-chart'),
                points: [
                  for (final log in shown.logs)
                    TrendPoint(
                        log.performedAt,
                        reps
                            ? totalReps(log).toDouble()
                            : log.weight.toDouble()),
                ],
                unit: unit,
                decimals: reps ? 0 : 1,
                minRange: reps ? 2 : .5,
                semanticsLabel: l10n.progressChartSemantics(
                  shown.name,
                  '${shown.logs.length}',
                  formatDate(first.performedAt),
                  value(first),
                  formatDate(last.performedAt),
                  value(last),
                  unit,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                key: const ValueKey('exercise-progress-summary'),
                reps
                    ? l10n.progressRepsSummary(value(first), value(last))
                    : l10n.progressSummary(
                        value(first),
                        value(last),
                        context.formatNumber(volume(first).round()),
                        context.formatNumber(volume(last).round()),
                      ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
