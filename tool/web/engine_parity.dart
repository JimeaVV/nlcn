// Writes webapp/test/fixtures/engine-parity.json: what this app's engine
// answers for a spread of inputs. webapp/test/engine-parity.test.ts asks the
// TypeScript port the same questions, so the web app and the Android app
// cannot drift apart. Run again after changing lib/engine or assets/data:
//
//   dart run tool/web/engine_parity.dart
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:intl/intl.dart';
import 'package:optifit/engine/adaptive_tdee.dart';
import 'package:optifit/engine/daily_habits.dart';
import 'package:optifit/engine/fitness_engine.dart';
import 'package:optifit/engine/macro_split.dart';
import 'package:optifit/engine/number_utils.dart';
import 'package:optifit/engine/nutrition_targets.dart';
import 'package:optifit/engine/recommendation_engine.dart';
import 'package:optifit/models/food_log_entry.dart';
import 'package:optifit/models/history_models.dart';
import 'package:optifit/models/user_profile.dart';
import 'package:optifit/models/weight_entry.dart';

const _goals = NutritionGoal.values;

void main() {
  String read(String path) => File('assets/data/$path').readAsStringSync();
  final tables = {
    for (final name in ['components', 'dishes', 'dish_names', 'meal_plan'])
      name: read('vn_food/$name.csv'),
  };
  final exercises =
      (jsonDecode(read('recommendations.json')) as Map)['exercises'] as List;
  final fixture = {
    'random': _random(),
    'rounding': _rounding(),
    'formats': _formats(),
    'targets': _targets(),
    'plans': _plans(tables),
    'workouts': _workouts(exercises),
    'overload': _overload(),
    'habits': _habits(),
    'tdee': _tdee(),
  };
  final file = File('webapp/test/fixtures/engine-parity.json')
    ..parent.createSync(recursive: true);
  // One case per line keeps the diff readable.
  final lines = fixture.entries.map((entry) =>
      '${jsonEncode(entry.key)}:[\n${entry.value.map(jsonEncode).join(',\n')}\n]');
  file.writeAsStringSync('{\n${lines.join(',\n')}\n}\n');
  stdout.writeln('${file.path}: ${file.lengthSync() ~/ 1024} KB, '
      '${fixture.values.fold<int>(0, (sum, list) => sum + list.length)} cases');
}

List<Object> _random() => [
      for (final seed in [0, 1, 7, 42, 20261222, 1 << 30, (1 << 31) - 1])
        () {
          final random = Random(seed);
          return {
            'seed': seed,
            'ints': [
              for (final max in [2, 3, 7, 10, 16, 91, 1000, 1 << 31, 6, 5])
                random.nextInt(max),
            ],
            'shuffled': List.generate(12, (i) => i)..shuffle(random),
          };
        }(),
    ];

List<Object> _rounding() {
  final random = Random(3);
  return [
    for (final value in [
      0.125, 0.375, 2.675, 1.005, 2.5, 3.5, -0.125, 1e-9, 123456789.125, //
      for (var i = 0; i < 60; i++) random.nextInt(4000000) / 800,
    ])
      for (final digits in [0, 2, 3])
        [value, digits, roundLikePython(value, digits: digits)],
  ];
}

List<Map<String, dynamic>> _profiles() {
  final random = Random(11);
  return [
    for (var i = 0; i < 60; i++)
      {
        'age': 18 + random.nextInt(60),
        'gender': random.nextBool() ? 'male' : 'female',
        'height': 145 + random.nextInt(500) / 10,
        'weight': 42 + random.nextInt(700) / 10,
        'activity_level': profileActivityFactors[random.nextInt(5)],
        'goal': _goals[i % 3].name,
        'calorie_override': i % 7 == 0 ? 900.0 + random.nextInt(3000) : null,
        'protein_override': i % 5 == 0 ? 60.0 + random.nextInt(300) : null,
      },
    // Rejected: a target too low, too much protein, impossible entries.
    for (final (age, weight, calories, protein) in const [
      (95, 30.0, null, null),
      (30, 300.0, 9000.0, null),
      (30, 60.0, 1200.0, 400.0),
      (17, 60.0, null, null),
      (30, 501.0, null, null),
      (30, 60.0, 999.0, null),
      (30, 60.0, null, 501.0),
    ])
      {
        'age': age,
        'gender': 'female',
        'height': 150.0,
        'weight': weight,
        'activity_level': 1.2,
        'goal': 'lose',
        'calorie_override': calories,
        'protein_override': protein,
      },
  ];
}

List<Object> _targets() => [
      for (final input in _profiles())
        {
          'input': input,
          ...() {
            try {
              final targets =
                  calculateNutritionTargets(UserProfile.fromMap(input));
              final macros = estimateMacroTargets(
                  calories: targets['target_calories'] as double,
                  protein: targets['protein_target'] as double);
              return {
                'output': targets,
                'macros': [macros.carbs, macros.protein, macros.fat],
              };
            } on NutritionTargetError catch (error) {
              return {'issue': error.issue.name};
            } on ArgumentError {
              return {'invalid': true};
            }
          }(),
        },
    ];

List<Object> _plans(Map<String, String> tables) {
  final cases = <Object>[];
  var seed = 1;
  for (final goal in _goals) {
    for (final (weight, calories, protein) in const [
      (48.0, 1400.0, 80.0),
      (60.0, 1850.0, 110.0),
      (68.4, 2559.0, 121.0),
      (82.0, 3100.0, 170.0),
      (55.0, 2600.0, 99.0),
    ]) {
      for (var i = 0; i < 8; i++) {
        seed = (seed * 48271) % 2147483647;
        final language = i.isEven ? 'vi' : 'en';
        final plan = runRecommendation({
          'operation': 'diet',
          'age': 22,
          'gender': 'male',
          'height': 170.0,
          'weight': weight,
          'activity_level': 1.55,
          'goal': goal.name,
          'calorie_override': calories,
          'protein_override': protein,
          'seed': seed,
          'language': language,
          'vn_tables': tables,
        })['data'] as Map<String, dynamic>
          ..remove('time');
        cases.add({
          'goal': goal.name,
          'weight': weight,
          'calories': calories,
          'protein': protein,
          'seed': seed,
          'language': language,
          // Two whole plans per target; the rest as one line per meal.
          if (i < 2) 'plan': plan,
          'meals': [
            for (final meal in (plan['meals'] as Map).values)
              [
                for (final item in meal['items'] as List)
                  '${item['code']} ${(item['portion_g'] as double).round()}',
                '${meal['search']['nodes']}/${meal['search']['pruned']}',
              ].join(', '),
          ],
          'totals': [plan['total_calo'], plan['total_protein']],
        });
      }
    }
  }
  return cases;
}

List<Object> _workouts(List<dynamic> exercises) => [
      for (final split in ['Push', 'Pull', 'Legs', 'Core'])
        for (final level in ['Beginner', 'Intermediate', 'Pro'])
          for (final minutes in [15, 30, 45, 60, 90, 180])
            {
              'split': split,
              'level': level,
              'minutes': minutes,
              ...() {
                try {
                  final result = runRecommendation({
                    'operation': 'workout',
                    'exercises': exercises,
                    'target_split': split,
                    'target_level': level,
                    'available_time_mins': minutes,
                  });
                  return {'output': result};
                } on StateError {
                  return {'notFound': true};
                }
              }(),
            },
    ];

List<Object> _overload() => [
      for (final weight in [0.0, 1.25, 40.0, 42.5])
        for (final reps in const [
          [12, 12, 12],
          [13, 12, 14],
          [30, 30, 30],
          [10, 10, 9],
          [12, 11, 12],
          [8, 8, 7],
          [0, 0, 0],
        ])
          for (final difficulty in ['Easy', 'Moderate', 'Hard', 'Failure'])
            for (final previous in [
              null,
              {
                'weight': weight,
                'reps': [12, 12, 12],
                'difficulty': 'Moderate',
              },
              {
                'weight': weight,
                'reps': [12, 12, 12],
                'difficulty': 'Hard',
              },
            ])
              {
                'weight': weight,
                'reps': reps,
                'difficulty': difficulty,
                'previous': previous,
                'two_session_rule': previous != null || weight == 42.5,
                'output': suggestProgressiveOverload(
                  exerciseName: 'Bench',
                  currentWeight: weight,
                  repsPerSet: reps,
                  difficulty: difficulty,
                  twoSessionRule: previous != null || weight == 42.5,
                  previousSession: previous,
                )['data'],
              },
    ];

final _today = DateTime(2026, 3, 3);
DateTime _ago(int days) =>
    DateTime(_today.year, _today.month, _today.day - days);

/// Diary, weigh-ins and training over the 40 days before [_today].
({
  Map<DateTime, FoodLogTotals> days,
  List<WeightEntry> weights,
  List<int> trained
}) _history(int seed) {
  final random = Random(seed);
  final density = 1 + random.nextInt(9);
  return (
    days: {
      for (var i = 40; i >= 0; i--)
        if (random.nextInt(10) < density)
          _ago(i): FoodLogTotals(
              calories: random.nextInt(40000) / 10,
              protein: random.nextInt(1800) / 10),
    },
    weights: [
      for (var i = 40; i >= 0; i--)
        if (random.nextInt(12) < density)
          WeightEntry(
              id: i + 1,
              weight: 60 + i * 0.05 + random.nextInt(20) / 10,
              recordedAt: _ago(i)),
    ],
    trained: [
      for (var i = 0; i < 10; i++)
        if (random.nextInt(3) == 0) i,
    ],
  );
}

Map<String, Object?> _historyInput(int seed) {
  final history = _history(seed);
  return {
    'today': diaryDateKey(_today),
    'days': [
      for (final day in history.days.entries)
        [diaryDateKey(day.key), day.value.calories, day.value.protein],
    ],
    'weights': [
      for (final weight in history.weights)
        [diaryDateKey(weight.recordedAt), weight.weight],
    ],
  };
}

List<Object> _habits() => [
      for (var seed = 0; seed < 40; seed++)
        () {
          final history = _history(seed);
          final week = summarizeWeek(
            dailyTotals: history.days,
            weights: history.weights,
            today: _today,
            workoutLogs: [
              for (final days in history.trained)
                WorkoutLogEntry(
                    id: 1,
                    exerciseName: 'Bench',
                    weight: 40,
                    set1Reps: 8,
                    set2Reps: 8,
                    set3Reps: 8,
                    suggestedWeight: 40,
                    suggestedReps: 8,
                    message: '',
                    performedAt: _ago(days)),
            ],
          );
          final change = weeklyWeightChange(history.weights);
          return {
            ..._historyInput(seed),
            'trained': [
              for (final days in history.trained) diaryDateKey(_ago(days)),
            ],
            'streak': loggingStreak(history.days.keys, _today),
            'change':
                change == null ? null : [change.kg, diaryDateKey(change.since)],
            'week': [
              week.loggedDays,
              week.averageCalories,
              week.averageProtein,
              week.trainingDays,
              week.weightChange?.kg,
            ],
          };
        }(),
    ];

List<Object> _tdee() => [
      for (var seed = 0; seed < 40; seed++)
        () {
          final history = _history(seed);
          final result = estimateAdaptiveTdee(
            dailyCalories: history.days
                .map((day, totals) => MapEntry(day, totals.calories)),
            weights: history.weights,
            formulaTdee: 2300,
            today: _today,
          );
          return {
            ..._historyInput(seed),
            'output': [
              result.tdee,
              result.averageIntake,
              result.weeklyChangeKg,
              result.loggedDays,
              result.weighIns,
              result.weighInSpanDays,
              result.plausible,
            ],
          };
        }(),
    ];

/// Numbers as lib/l10n/l10n.dart prints them.
List<Object> _formats() => [
      for (final language in ['vi', 'en'])
        for (var decimals = 0; decimals <= 2; decimals++)
          for (final value in [
            for (var i = 0; i <= 200; i++) i / 100,
            0.04,
            -0.04,
            -1.15,
            -2.5,
            9.999,
            99.95,
            999.95,
            1234.5678,
            1234567.891,
            68.45,
          ])
            [
              language,
              decimals,
              value,
              NumberFormat.decimalPatternDigits(
                      locale: language, decimalDigits: decimals)
                  .format(value),
            ],
    ];
