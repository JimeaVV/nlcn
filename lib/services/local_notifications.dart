import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

/// The one notifications plugin the meal and water reminders share, set up
/// once with the phone's time zone.
class LocalNotifications {
  LocalNotifications._();

  static final instance = LocalNotifications._();

  final plugin = FlutterLocalNotificationsPlugin();
  Future<void>? _ready;

  Future<void> ready() => _ready ??= () async {
        tz_data.initializeTimeZones();
        try {
          final zone = await FlutterTimezone.getLocalTimezone();
          tz.setLocalLocation(tz.getLocation(zone.identifier));
        } catch (_) {
          tz.setLocalLocation(tz.getLocation('Asia/Ho_Chi_Minh'));
        }
        await plugin.initialize(
          settings: const InitializationSettings(
            android: AndroidInitializationSettings('ic_stat_notify'),
          ),
        );
      }();

  /// Asks Android 13+ for permission to notify; true when allowed.
  Future<bool> requestPermission() async {
    await ready();
    return await plugin
            .resolvePlatformSpecificImplementation<
                AndroidFlutterLocalNotificationsPlugin>()
            ?.requestNotificationsPermission() ??
        true;
  }

  AndroidFlutterLocalNotificationsPlugin? get _android =>
      plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();

  /// True when Android lets the app set exact alarms: always before
  /// Android 12, and on 12+ once the user allowed it in Settings.
  Future<bool> canScheduleExact() async {
    await ready();
    return await _android?.canScheduleExactNotifications() ?? false;
  }

  /// Opens Android's "Alarms & reminders" setting for the app; true when
  /// exact alarms are allowed afterwards.
  Future<bool> requestExact() async {
    await ready();
    return await _android?.requestExactAlarmsPermission() ?? false;
  }

  /// How reminders are scheduled (CR-C3, docs/bao_tri): exact when allowed.
  /// Inexact alarms count against the app's standby bucket, and in the
  /// RARE bucket Android lets one through an hour, so reminders came late
  /// and several at once.
  Future<AndroidScheduleMode> scheduleMode() async => await canScheduleExact()
      ? AndroidScheduleMode.exactAllowWhileIdle
      : AndroidScheduleMode.inexactAllowWhileIdle;

  /// Cancels the scheduled notifications whose id is in [first, last], and
  /// leaves the others alone.
  Future<void> cancelRange(int first, int last) async {
    await ready();
    for (final pending in await plugin.pendingNotificationRequests()) {
      if (pending.id >= first && pending.id <= last) {
        await plugin.cancel(id: pending.id);
      }
    }
  }
}
