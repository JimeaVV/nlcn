import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/models/food_log_entry.dart';
import 'package:optifit/screens/today_screen.dart';
import 'package:optifit/services/database_service.dart';
import 'package:optifit/services/reminder_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers/localized_app.dart';

/// Every call throws, so the day's numbers fail to load.
class _Database extends Fake implements DatabaseService {}

/// Records what is scheduled; [gate], when set, holds each schedule open.
class _Scheduler implements ReminderScheduler {
  final events = <String>[];
  final batches = <List<MealReminder>>[];
  Completer<void>? gate;

  @override
  Future<bool> requestPermission() async => true;

  @override
  Future<void> schedule(List<MealReminder> reminders,
      {required String channelName}) async {
    events.add('start');
    await gate?.future;
    batches.add(reminders);
    events.add('end');
  }

  @override
  Future<void> cancelAll() async => events.add('cancel');

  @override
  Future<bool> exactAllowed() async => true;

  @override
  Future<bool> requestExact() async => true;
}

void main() {
  // CR-C3 follow-up (docs/bao_tri): HyperOS held the 19:30 reminder while
  // the app was frozen, so it had no next day until the app was opened.
  testWidgets('opening the app schedules the meal reminders again',
      (tester) async {
    SharedPreferences.setMockInitialValues({
      'reminders_enabled': true,
      'reminder_dinner': '19:30',
    });
    final scheduler = _Scheduler();
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.load();

    await tester.pumpWidget(localizedApp(
      home: Scaffold(
        body: TodayScreen(database: _Database(), reminders: reminders),
      ),
    ));
    await tester.pumpAndSettle();

    expect(scheduler.batches, hasLength(1));
    final dinner =
        scheduler.batches.single.singleWhere((r) => r.meal == MealSlot.dinner);
    expect(dinner.time, const TimeOfDay(hour: 19, minute: 30));
    expect(dinner.title, 'Bữa tối: bạn đã ghi chưa?');

    // Reloading the day (a meal logged, water added) does not schedule again.
    await tester.state<TodayScreenState>(find.byType(TodayScreen)).refresh();
    await tester.pumpAndSettle();
    expect(scheduler.batches, hasLength(1));
  });

  testWidgets('reminders stay off when the user turned them off',
      (tester) async {
    SharedPreferences.setMockInitialValues({'reminders_enabled': false});
    final scheduler = _Scheduler();
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.load();

    await tester.pumpWidget(localizedApp(
      home: Scaffold(
        body: TodayScreen(database: _Database(), reminders: reminders),
      ),
    ));
    await tester.pumpAndSettle();

    expect(scheduler.batches, isEmpty);
    expect(scheduler.events, ['cancel']);
  });

  test('two refreshes run one after the other', () async {
    SharedPreferences.setMockInitialValues({'reminders_enabled': true});
    final scheduler = _Scheduler()..gate = Completer<void>();
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.load();
    ({String title, String body}) texts(MealSlot meal) =>
        (title: meal.name, body: '');

    final first = reminders.refresh(texts: texts, channelName: 'c');
    final second = reminders.refresh(texts: texts, channelName: 'c');
    await Future<void>.delayed(Duration.zero);
    expect(scheduler.events, ['start']);

    scheduler.gate!.complete();
    await Future.wait([first, second]);
    expect(scheduler.events, ['start', 'end', 'start', 'end']);
  });
}
