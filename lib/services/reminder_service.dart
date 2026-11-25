import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/timezone.dart' as tz;

import '../l10n/l10n.dart';
import '../models/food_log_entry.dart';
import 'local_notifications.dart';

/// Meals that get a reminder, with their default times.
const reminderDefaults = {
  MealSlot.breakfast: TimeOfDay(hour: 8, minute: 0),
  MealSlot.lunch: TimeOfDay(hour: 12, minute: 30),
  MealSlot.dinner: TimeOfDay(hour: 19, minute: 30),
};

/// Each meal reminder's title and body in the app's language.
({String title, String body}) Function(MealSlot) mealReminderTexts(
        AppLocalizations l10n) =>
    (meal) => (
          title: l10n.reminderNotificationTitle(l10n.mealSlotLabel(meal)),
          body: l10n.reminderNotificationBody,
        );

/// One daily notification: its meal, time and text in the app's language.
class MealReminder {
  const MealReminder({
    required this.meal,
    required this.time,
    required this.title,
    required this.body,
  });

  final MealSlot meal;
  final TimeOfDay time;
  final String title;
  final String body;
}

/// Shows the notifications; tests swap in a fake.
abstract class ReminderScheduler {
  /// Asks Android 13+ for permission to notify; true when allowed.
  Future<bool> requestPermission();

  /// Replaces every scheduled reminder with [reminders], repeating daily.
  Future<void> schedule(List<MealReminder> reminders,
      {required String channelName});

  /// Cancels every meal reminder; water reminders stay.
  Future<void> cancelAll();

  /// True when reminders can be exact; otherwise Android may hold them back.
  Future<bool> exactAllowed();

  /// Asks the user to allow exact alarms; true when allowed afterwards.
  Future<bool> requestExact();
}

/// Notification ids of the meal reminders: 100 + the meal's index.
const mealReminderIds = (first: 100, last: 199);

/// Daily local notifications through flutter_local_notifications. Exact
/// when the user allowed exact alarms, inexact otherwise; nothing is sent
/// over the network.
class LocalReminderScheduler implements ReminderScheduler {
  final _notifications = LocalNotifications.instance;

  FlutterLocalNotificationsPlugin get _plugin => _notifications.plugin;

  @override
  Future<bool> requestPermission() => _notifications.requestPermission();

  @override
  Future<void> schedule(List<MealReminder> reminders,
      {required String channelName}) async {
    await cancelAll();
    final mode = await _notifications.scheduleMode();
    final now = tz.TZDateTime.now(tz.local);
    for (final reminder in reminders) {
      var when = tz.TZDateTime(tz.local, now.year, now.month, now.day,
          reminder.time.hour, reminder.time.minute);
      if (!when.isAfter(now)) when = when.add(const Duration(days: 1));
      await _plugin.zonedSchedule(
        id: mealReminderIds.first + reminder.meal.index,
        scheduledDate: when,
        title: reminder.title,
        body: reminder.body,
        notificationDetails: NotificationDetails(
          android: AndroidNotificationDetails('meal_reminders', channelName),
        ),
        androidScheduleMode: mode,
        matchDateTimeComponents: DateTimeComponents.time,
      );
    }
  }

  @override
  Future<void> cancelAll() =>
      _notifications.cancelRange(mealReminderIds.first, mealReminderIds.last);

  @override
  Future<bool> exactAllowed() => _notifications.canScheduleExact();

  @override
  Future<bool> requestExact() => _notifications.requestExact();
}

/// Whether meal reminders are on and at what times, kept on the device.
class ReminderController extends ChangeNotifier {
  ReminderController({ReminderScheduler? scheduler})
      : _scheduler = scheduler ?? LocalReminderScheduler();

  final ReminderScheduler _scheduler;
  bool _enabled = false;
  bool _exact = true;

  /// False when reminders are on but Android only allows inexact alarms,
  /// so they may come late (CR-C3); Settings then offers [allowExact].
  bool get exactAllowed => _exact;
  final Map<MealSlot, TimeOfDay> _times = Map.of(reminderDefaults);

  bool get enabled => _enabled;
  Map<MealSlot, TimeOfDay> get times => Map.unmodifiable(_times);

  static const _enabledKey = 'reminders_enabled';
  static String _timeKey(MealSlot meal) => 'reminder_${meal.name}';

  Future<void> load() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _enabled = prefs.getBool(_enabledKey) ?? false;
      for (final meal in reminderDefaults.keys) {
        final saved = prefs.getString(_timeKey(meal));
        final parts = saved?.split(':');
        if (parts != null && parts.length == 2) {
          final hour = int.tryParse(parts[0]);
          final minute = int.tryParse(parts[1]);
          if (hour != null && minute != null) {
            _times[meal] = TimeOfDay(hour: hour, minute: minute);
          }
        }
      }
    } catch (_) {
      // Defaults stay.
    }
    if (_enabled) {
      try {
        _exact = await _scheduler.exactAllowed();
      } catch (error) {
        debugPrint('Exact alarm permission not read: $error');
      }
    }
    notifyListeners();
  }

  /// Turns reminders on or off; [texts] gives each meal's title and body in
  /// the current language. Returns false when Android refused permission.
  Future<bool> setEnabled(bool value,
      {required ({String title, String body}) Function(MealSlot) texts,
      required String channelName}) async {
    if (value && !await _scheduler.requestPermission()) return false;
    _enabled = value;
    await _save();
    await _apply(texts, channelName);
    notifyListeners();
    return true;
  }

  Future<void> setTime(MealSlot meal, TimeOfDay time,
      {required ({String title, String body}) Function(MealSlot) texts,
      required String channelName}) async {
    _times[meal] = time;
    await _save();
    await _apply(texts, channelName);
    notifyListeners();
  }

  /// Schedules the reminders again with [texts]: when the app opens, so a
  /// reminder HyperOS held while the app was frozen still has its next day
  /// (CR-C3, docs/bao_tri), and after the app's language changed, since
  /// Android keeps the text given when scheduling.
  Future<void> refresh(
      {required ({String title, String body}) Function(MealSlot) texts,
      required String channelName}) {
    // One at a time, like the water reminders: two overlapping runs could
    // each cancel before the other schedules.
    return _queue = _queue.then((_) => _apply(texts, channelName));
  }

  Future<void> _queue = Future.value();

  /// Asks for exact alarms, then schedules the reminders again so they
  /// become exact. True when allowed.
  Future<bool> allowExact(
      {required ({String title, String body}) Function(MealSlot) texts,
      required String channelName}) async {
    try {
      await _scheduler.requestExact();
    } catch (error) {
      debugPrint('Exact alarms not requested: $error');
    }
    await _apply(texts, channelName);
    notifyListeners();
    return _exact;
  }

  Future<void> _apply(({String title, String body}) Function(MealSlot) texts,
      String channelName) async {
    if (!_enabled) {
      await _scheduler.cancelAll();
      return;
    }
    try {
      _exact = await _scheduler.exactAllowed();
    } catch (error) {
      debugPrint('Exact alarm permission not read: $error');
    }
    await _scheduler.schedule([
      for (final entry in _times.entries)
        MealReminder(
          meal: entry.key,
          time: entry.value,
          title: texts(entry.key).title,
          body: texts(entry.key).body,
        ),
    ], channelName: channelName);
  }

  Future<void> _save() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_enabledKey, _enabled);
      for (final entry in _times.entries) {
        await prefs.setString(
            _timeKey(entry.key), '${entry.value.hour}:${entry.value.minute}');
      }
    } catch (error) {
      debugPrint('Could not save reminder settings: $error');
    }
  }
}
