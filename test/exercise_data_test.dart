// CR-P2 (docs/bao_tri): with 9 Pro exercises in all, a Pro routine (9
// exercises) was mostly filled with easier ones.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/engine/fitness_engine.dart';

final _exercises = [
  for (final row in (jsonDecode(
          File('assets/data/recommendations.json').readAsStringSync())
      as Map<String, dynamic>)['exercises'] as List)
    Map<String, dynamic>.from(row as Map),
];

const _splits = ['Push', 'Pull', 'Legs', 'Core'];

void main() {
  test('names are unique and every value is one the app knows', () {
    final names = [for (final e in _exercises) '${e['name']}'.toLowerCase()];
    expect(names.toSet(), hasLength(names.length));
    for (final e in _exercises) {
      expect(['Beginner', 'Intermediate', 'Pro'], contains(e['level']),
          reason: '${e['name']}');
      expect([
        'Barbell', 'Dumbbell', 'Cable', 'Body Only', 'Other', 'Machine', //
        'E-Z Curl Bar', 'Kettlebells',
      ], contains(e['equipment']), reason: '${e['name']}');
    }
  });

  // Before CR-P2, Pro routines of 90 minutes had 2, 1, 3 and 2 Pro
  // exercises (Push, Pull, Legs, Core). The routine still gives every muscle
  // of the split a turn, and forearms, calves, adductors and abductors have
  // no Pro exercise, so Pull and Legs are not all Pro.
  test('Pro routines are mostly Pro exercises', () {
    const atLeast = {'Push': 9, 'Pull': 6, 'Legs': 5, 'Core': 9};
    final report = <String>[];
    for (final split in _splits) {
      final result = recommendWorkoutRoutine(_exercises,
          targetSplit: split, targetLevel: 'Pro', availableTimeMins: 90);
      final routine = result['data'] as List;
      final pro = routine.where((row) => row['level'] == 'Pro').length;
      report.add('$split $pro/${routine.length}');
      expect(pro, greaterThanOrEqualTo(atLeast[split]!), reason: report.last);
      expect(pro * 2, greaterThan(routine.length), reason: report.last);
    }
    // ignore: avoid_print
    print('Pro exercises in a 90-minute Pro routine: ${report.join(', ')}');
  });

  test('a Beginner routine never has a Pro exercise', () {
    for (final split in _splits) {
      for (final minutes in [15, 30, 45, 60, 90, 180]) {
        final routine = recommendWorkoutRoutine(_exercises,
            targetSplit: split,
            targetLevel: 'Beginner',
            availableTimeMins: minutes)['data'] as List;
        expect(
            [for (final row in routine) row['level']], isNot(contains('Pro')),
            reason: '$split, $minutes minutes');
      }
    }
  });
}
