// CR-P1 (docs/bao_tri): a progress chart for each exercise, instead of only
// the list of Progressive Overload logs.
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/models/history_models.dart';
import 'package:optifit/widgets/exercise_progress.dart';
import 'package:optifit/widgets/trend_chart.dart';

import 'helpers/localized_app.dart';

var _id = 0;

WorkoutLogEntry _log(String name, double weight, List<int> reps, int day) =>
    WorkoutLogEntry(
      id: ++_id,
      exerciseName: name,
      weight: weight,
      set1Reps: reps[0],
      set2Reps: reps[1],
      set3Reps: reps[2],
      suggestedWeight: weight,
      suggestedReps: reps[0],
      message: '',
      performedAt: DateTime(2026, 11, day, 18),
    );

final _logs = [
  _log('Bench Press', 40, [8, 8, 8], 3),
  _log('Squat', 60, [5, 5, 5], 4),
  _log('Bench Press', 42.5, [8, 8, 7], 10),
  _log('Push-up', 0, [12, 10, 10], 11),
  _log('Push-up', 0, [15, 12, 12], 18),
  _log('Bench Press', 45, [8, 8, 8], 17),
];

Future<void> _mount(WidgetTester tester, List<WorkoutLogEntry> logs) async {
  tester.view.physicalSize = const Size(420, 900);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(localizedApp(
      home: Scaffold(
          body:
              SingleChildScrollView(child: ExerciseProgressCard(logs: logs)))));
  await tester.pumpAndSettle();
}

void main() {
  test('logs are grouped by exercise, the latest trained first', () {
    final groups = exerciseProgress(_logs);
    expect(
        [for (final g in groups) g.name], ['Push-up', 'Bench Press', 'Squat']);
    final bench = groups[1];
    expect([for (final log in bench.logs) log.weight], [40, 42.5, 45],
        reason: 'oldest first');
    expect(bench.bodyweight, isFalse);
    expect(groups.first.bodyweight, isTrue);
    expect(volume(bench.logs.first), 40 * 24);
    expect(totalReps(groups.first.logs.last), 39);
  });

  testWidgets('the latest exercise with two logs is charted in reps or kg',
      (tester) async {
    final semantics = tester.ensureSemantics();
    await _mount(tester, _logs);
    // Push-up was trained last and has two logs, with no weight: reps.
    expect(find.byType(TrendChart), findsOneWidget);
    expect(
        tester
            .widget<TrendChart>(find.byType(TrendChart))
            .points
            .map((p) => p.value),
        [32, 39]);
    expect(find.text('Tổng số lần 3 hiệp: 32 → 39.'), findsOneWidget);
    expect(find.bySemanticsLabel(RegExp('Biểu đồ Push-up, 2 lần ghi')),
        findsOneWidget);
    semantics.dispose();

    await tester.tap(find.byKey(const ValueKey('exercise-progress-pick')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Bench Press').last);
    await tester.pumpAndSettle();
    expect(
        tester
            .widget<TrendChart>(find.byType(TrendChart))
            .points
            .map((p) => p.value),
        [40, 42.5, 45]);
    expect(
        find.text('Mức tạ: 40 → 45 kg. Khối lượng 3 hiệp (tạ × số lần): '
            '960 → 1.080 kg.'),
        findsOneWidget);
  });

  testWidgets('one log is not enough for a line', (tester) async {
    await _mount(tester, [
      _log('Squat', 60, [5, 5, 5], 4)
    ]);
    expect(find.byType(TrendChart), findsNothing);
    expect(find.byKey(const ValueKey('exercise-progress-need-two')),
        findsOneWidget);
  });

  testWidgets('no logs, no card', (tester) async {
    await _mount(tester, const []);
    expect(find.byKey(const ValueKey('exercise-progress')), findsNothing);
  });
}
