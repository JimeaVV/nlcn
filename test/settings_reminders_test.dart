import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/core/cyber_theme.dart';
import 'package:optifit/core/locale_controller.dart';
import 'package:optifit/l10n/app_localizations.dart';
import 'package:optifit/l10n/app_localizations_vi.dart';
import 'package:optifit/models/food_log_entry.dart';
import 'package:optifit/screens/settings_screen.dart';
import 'package:optifit/services/backup_service.dart';
import 'package:optifit/services/database_service.dart';
import 'package:optifit/services/reminder_service.dart';
import 'package:optifit/services/water_reminder_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers/localized_app.dart';

class _Scheduler implements ReminderScheduler {
  bool allow = true;
  List<MealReminder>? scheduled;
  var cancelled = 0;

  /// Whether Android allows exact alarms, and what the user answers when
  /// asked.
  bool exact = true;
  bool grantExact = true;
  var exactRequests = 0;

  @override
  Future<bool> requestPermission() async => allow;

  @override
  Future<void> schedule(List<MealReminder> reminders,
          {required String channelName}) async =>
      scheduled = reminders;

  @override
  Future<void> cancelAll() async {
    cancelled++;
    scheduled = null;
  }

  @override
  Future<bool> exactAllowed() async => exact;

  @override
  Future<bool> requestExact() async {
    exactRequests++;
    return exact = grantExact;
  }
}

class _WaterScheduler implements WaterReminderScheduler {
  List<WaterReminder>? scheduled;
  String? channelName;

  @override
  Future<bool> requestPermission() async => true;

  @override
  Future<void> schedule(List<WaterReminder> reminders,
      {required String channelName}) async {
    scheduled = reminders;
    this.channelName = channelName;
  }

  @override
  Future<void> cancelAll() async => scheduled = null;
}

class _Database extends Fake implements DatabaseService {
  Map<String, dynamic>? restored;

  @override
  Future<void> restoreBackup(Map<String, dynamic> backup) async {
    if (backup['app'] != 'optifit') throw const FormatException('no');
    restored = backup;
  }
}

class _Backup extends BackupService {
  _Backup(this.file);

  final Map<String, dynamic>? file;

  @override
  Future<Map<String, dynamic>?> pick() async => file;
}

Future<void> _mount(WidgetTester tester,
    {ReminderController? reminders,
    WaterReminderController? waterReminders,
    LocaleController? localeController,
    DatabaseService? database,
    BackupService backup = const BackupService(),
    VoidCallback? onRestored}) async {
  tester.view.physicalSize = const Size(400, 2600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  await tester.pumpWidget(localizedApp(
    home: Scaffold(
      body: SettingsScreen(
        themeController: ThemeController(),
        localeController: localeController ?? LocaleController(),
        reminders: reminders,
        waterReminders: waterReminders,
        database: database,
        backup: backup,
        onDataRestored: onRestored,
      ),
    ),
  ));
  await tester.pumpAndSettle();
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('reminders are scheduled for three meals and can be turned off',
      (tester) async {
    final scheduler = _Scheduler();
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.load();
    await _mount(tester, reminders: reminders);
    expect(find.text('Nhắc ghi bữa'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('reminders-switch')));
    await tester.pumpAndSettle();
    expect(reminders.enabled, isTrue);
    final scheduled = scheduler.scheduled!;
    expect([for (final r in scheduled) r.meal],
        [MealSlot.breakfast, MealSlot.lunch, MealSlot.dinner]);
    expect(scheduled[1].time, const TimeOfDay(hour: 12, minute: 30));
    expect(scheduled[1].title, 'Bữa trưa: bạn đã ghi chưa?');

    // The choice survives a restart.
    final again = ReminderController(scheduler: _Scheduler());
    await again.load();
    expect(again.enabled, isTrue);

    await tester.tap(find.byKey(const ValueKey('reminders-switch')));
    await tester.pumpAndSettle();
    expect(reminders.enabled, isFalse);
    expect(scheduler.cancelled, 1);
  });

  testWidgets('a refused permission leaves reminders off and says why',
      (tester) async {
    final scheduler = _Scheduler()..allow = false;
    final reminders = ReminderController(scheduler: scheduler);
    await _mount(tester, reminders: reminders);
    await tester.tap(find.byKey(const ValueKey('reminders-switch')));
    await tester.pumpAndSettle();
    expect(reminders.enabled, isFalse);
    expect(scheduler.scheduled, isNull);
    expect(
        find.textContaining('Chưa được cấp quyền thông báo'), findsOneWidget);
  });

  testWidgets('a changed reminder time is rescheduled', (tester) async {
    final scheduler = _Scheduler();
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.setEnabled(true,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    await reminders.setTime(
        MealSlot.dinner, const TimeOfDay(hour: 20, minute: 15),
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    expect(
        scheduler.scheduled!.singleWhere((r) => r.meal == MealSlot.dinner).time,
        const TimeOfDay(hour: 20, minute: 15));
  });

  // CR-C3 (docs/bao_tri): inexact reminders came hours late and together.
  testWidgets(
      'without exact alarms Settings says reminders may be late and asks',
      (tester) async {
    final scheduler = _Scheduler()..exact = false;
    final water = _WaterScheduler();
    final reminders = ReminderController(scheduler: scheduler);
    final waterReminders = WaterReminderController(scheduler: water);
    await reminders.setEnabled(true,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    await waterReminders.setEnabled(true,
        texts: WaterReminderTexts.of(AppLocalizationsVi()),
        goalReachedToday: false);
    water.scheduled = null;
    await _mount(tester, reminders: reminders, waterReminders: waterReminders);

    expect(reminders.exactAllowed, isFalse);
    expect(find.byKey(const ValueKey('reminders-exact-hint')), findsOneWidget);
    expect(find.textContaining('Nhắc có thể tới trễ'), findsOneWidget);

    scheduler.scheduled = null;
    await tester.tap(find.byKey(const ValueKey('reminders-allow-exact')));
    await tester.pumpAndSettle();
    expect(scheduler.exactRequests, 1);
    expect(reminders.exactAllowed, isTrue);
    expect(scheduler.scheduled, hasLength(3),
        reason: 'meal reminders are scheduled again, now exact');
    expect(water.scheduled, isNotNull,
        reason: 'water reminders are scheduled again too');
    expect(find.byKey(const ValueKey('reminders-exact-hint')), findsNothing);
  });

  testWidgets('a refused exact-alarm request keeps the hint', (tester) async {
    final scheduler = _Scheduler()
      ..exact = false
      ..grantExact = false;
    final reminders = ReminderController(scheduler: scheduler);
    await reminders.setEnabled(true,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    await _mount(tester, reminders: reminders);

    await tester.tap(find.byKey(const ValueKey('reminders-allow-exact')));
    await tester.pumpAndSettle();
    expect(reminders.exactAllowed, isFalse);
    expect(scheduler.scheduled, hasLength(3), reason: 'still scheduled');
    expect(find.byKey(const ValueKey('reminders-exact-hint')), findsOneWidget);
  });

  testWidgets('with exact alarms or reminders off there is no hint',
      (tester) async {
    final allowed = ReminderController(scheduler: _Scheduler());
    await allowed.setEnabled(true,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    await _mount(tester, reminders: allowed);
    expect(find.byKey(const ValueKey('reminders-exact-hint')), findsNothing);

    final off = ReminderController(scheduler: _Scheduler()..exact = false);
    await off.setEnabled(true,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    await off.setEnabled(false,
        texts: (meal) => (title: '$meal', body: ''), channelName: 'test');
    expect(off.exactAllowed, isFalse);
    await _mount(tester, reminders: off);
    expect(find.byKey(const ValueKey('reminders-exact-hint')), findsNothing);
  });

  test('loading saved reminders reads whether alarms can be exact', () async {
    SharedPreferences.setMockInitialValues({'reminders_enabled': true});
    final reminders =
        ReminderController(scheduler: _Scheduler()..exact = false);
    await reminders.load();
    expect(reminders.exactAllowed, isFalse);
  });

  testWidgets('switching the language schedules the reminders in it',
      (tester) async {
    final scheduler = _Scheduler();
    final reminders = ReminderController(scheduler: scheduler);
    final waterScheduler = _WaterScheduler();
    final water = WaterReminderController(
        scheduler: waterScheduler, clock: () => DateTime(2026, 11, 2, 7));
    final locale = LocaleController();
    await _mount(tester,
        reminders: reminders,
        waterReminders: water,
        localeController: locale,
        database: _Database());

    await tester.tap(find.byKey(const ValueKey('reminders-switch')));
    await tester.pumpAndSettle();
    final vi =
        WaterReminderTexts.of(lookupAppLocalizations(const Locale('vi')));
    await water.setEnabled(true, texts: vi, goalReachedToday: false);
    expect(scheduler.scheduled![1].title, 'Bữa trưa: bạn đã ghi chưa?');

    await tester.tap(find.byKey(const ValueKey('language-en')));
    await tester.pumpAndSettle();
    expect(locale.language, AppLanguage.en);
    expect(scheduler.scheduled![1].title, 'Lunch: logged it yet?');
    final en =
        WaterReminderTexts.of(lookupAppLocalizations(const Locale('en')));
    final english = {for (final m in en.messages) m.title};
    expect(waterScheduler.scheduled, isNotEmpty);
    expect(waterScheduler.scheduled!.every((r) => english.contains(r.title)),
        isTrue);
    expect(waterScheduler.channelName, 'Water reminders');
  });

  testWidgets('restoring asks first, then replaces the data', (tester) async {
    final database = _Database();
    var restored = 0;
    await _mount(tester,
        database: database,
        backup: _Backup({'app': 'optifit', 'schema': 6, 'tables': {}}),
        onRestored: () => restored++);

    await tester.tap(find.byKey(const ValueKey('backup-import')));
    await tester.pumpAndSettle();
    expect(find.text('Khôi phục dữ liệu?'), findsOneWidget);
    await tester.tap(find.text('Hủy'));
    await tester.pumpAndSettle();
    expect(database.restored, isNull);

    await tester.tap(find.byKey(const ValueKey('backup-import')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Khôi phục'));
    await tester.pumpAndSettle();
    expect(database.restored, isNotNull);
    expect(restored, 1);
    expect(find.text('Đã khôi phục dữ liệu.'), findsOneWidget);
  });

  testWidgets('an invalid backup file is reported, nothing restored',
      (tester) async {
    final database = _Database();
    await _mount(tester,
        database: database, backup: _Backup({'app': 'something else'}));
    await tester.tap(find.byKey(const ValueKey('backup-import')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Khôi phục'));
    await tester.pumpAndSettle();
    expect(database.restored, isNull);
    expect(find.text('File này không phải bản sao lưu MacroRunner hợp lệ.'),
        findsOneWidget);
  });
}
