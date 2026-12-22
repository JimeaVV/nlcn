import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:sqflite/sqflite.dart' show databaseFactory;
import 'package:sqflite_common_ffi_web/sqflite_ffi_web.dart';

import 'core/cyber_theme.dart';
import 'core/locale_controller.dart';
import 'l10n/app_localizations.dart';
import 'screens/home_screen.dart';
import 'services/online_recognizer.dart';
import 'services/photo_collector.dart';
import 'services/reminder_service.dart';
import 'services/water_reminder_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // The web build keeps its SQLite database in the browser (IndexedDB), and
  // has no notifications: browsers cannot fire a scheduled one when the page
  // is closed (docs/WEB_VERCEL.md). SQLite runs on the page itself, not in a
  // shared worker: some phone browsers have no shared workers, and the
  // app's queries are small.
  if (kIsWeb) databaseFactory = databaseFactoryFfiWebNoWebWorker;
  // The bundled font's licence, listed on the licences page.
  LicenseRegistry.addLicense(() async* {
    yield LicenseEntryWithLineBreaks(['Be Vietnam Pro'],
        await rootBundle.loadString('assets/fonts/BeVietnamPro/OFL.txt'));
  });
  final themeController = ThemeController();
  final localeController = LocaleController();
  final reminders = kIsWeb ? null : ReminderController();
  final waterReminders = kIsWeb ? null : WaterReminderController();
  await Future.wait([
    themeController.load(),
    localeController.load(),
    if (reminders != null) reminders.load(),
    if (waterReminders != null) waterReminders.load(),
    PhotoCollector.instance.load(),
    OnlineRecognizer.instance.load(),
  ]);
  runApp(OptiFitApp(
    themeController: themeController,
    localeController: localeController,
    reminders: reminders,
    waterReminders: waterReminders,
  ));
}

class OptiFitApp extends StatelessWidget {
  const OptiFitApp({
    super.key,
    required this.themeController,
    required this.localeController,
    this.reminders,
    this.waterReminders,
  });

  final ThemeController themeController;
  final LocaleController localeController;
  final ReminderController? reminders;
  final WaterReminderController? waterReminders;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([themeController, localeController]),
      builder: (context, _) {
        return MaterialApp(
          debugShowCheckedModeBanner: false,
          title: 'MacroRunner',
          theme: themeController.theme,
          locale: localeController.locale,
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: HomeScreen(
            themeController: themeController,
            localeController: localeController,
            reminders: reminders,
            waterReminders: waterReminders,
          ),
        );
      },
    );
  }
}
