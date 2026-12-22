import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../core/cyber_theme.dart';
import '../core/locale_controller.dart';
import '../l10n/l10n.dart';
import '../models/food_log_entry.dart';
import '../services/backup_service.dart';
import '../services/database_service.dart';
import '../services/online_recognizer.dart';
import '../services/photo_collector.dart';
import '../engine/daily_habits.dart';
import '../services/reminder_service.dart';
import '../services/water_reminder_service.dart';
import '../widgets/cyber_card.dart';
import '../widgets/info_button.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import '../widgets/scan_button_face.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({
    super.key,
    required this.themeController,
    required this.localeController,
    this.database,
    this.onHistoryCleared,
    this.reminders,
    this.waterReminders,
    this.backup = const BackupService(),
    this.onDataRestored,
    this.collector,
    this.online,
  });

  /// Kept scan photos; [PhotoCollector.instance] by default.
  final PhotoCollector? collector;
  PhotoCollector get _photos => collector ?? PhotoCollector.instance;

  /// Online recognition; [OnlineRecognizer.instance] by default. Its card
  /// shows only in test builds with a Gemini key.
  final OnlineRecognizer? online;
  OnlineRecognizer get _online => online ?? OnlineRecognizer.instance;

  final ThemeController themeController;
  final LocaleController localeController;
  final DatabaseService? database;

  /// Called after saved meal plans, workouts and logs are deleted.
  final VoidCallback? onHistoryCleared;

  /// Meal reminders; the card is hidden without it.
  final ReminderController? reminders;

  /// Water reminders; the card is hidden without it.
  final WaterReminderController? waterReminders;
  final BackupService backup;

  /// Called after a backup replaced all data.
  final VoidCallback? onDataRestored;

  DatabaseService get _database => database ?? DatabaseService.instance;

  Future<void> _toggleReminders(BuildContext context, bool value) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final allowed = await reminders!.setEnabled(value,
        texts: mealReminderTexts(l10n), channelName: l10n.reminderChannel);
    if (!allowed) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.remindersDenied)));
    }
  }

  Future<void> _pickReminderTime(BuildContext context, MealSlot meal) async {
    final l10n = context.l10n;
    final controller = reminders!;
    final time = await showTimePicker(
      context: context,
      initialTime: controller.times[meal]!,
    );
    if (time == null) return;
    await controller.setTime(meal, time,
        texts: mealReminderTexts(l10n), channelName: l10n.reminderChannel);
  }

  /// Asks Android for exact alarms (CR-C3), then schedules the meal and
  /// water reminders again so they use them.
  Future<void> _allowExactReminders(BuildContext context) async {
    final l10n = context.l10n;
    final allowed = await reminders!.allowExact(
        texts: mealReminderTexts(l10n), channelName: l10n.reminderChannel);
    if (allowed) {
      await waterReminders?.refresh(
          texts: WaterReminderTexts.of(l10n),
          goalReachedToday: await _waterGoalReached());
    }
  }

  /// Whether today's water already reaches the goal; reminders then skip
  /// the rest of today.
  Future<bool> _waterGoalReached() async {
    try {
      return await _database.getWater(DateTime.now()) >= waterTargetMl;
    } catch (_) {
      return false;
    }
  }

  Future<void> _toggleWaterReminders(BuildContext context, bool value) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final allowed = await waterReminders!.setEnabled(value,
        texts: WaterReminderTexts.of(l10n),
        goalReachedToday: await _waterGoalReached());
    if (!allowed) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.remindersDenied)));
    }
  }

  Future<void> _setWaterInterval(BuildContext context, double hours) async {
    final texts = WaterReminderTexts.of(context.l10n);
    await waterReminders!.setInterval(hours,
        texts: texts, goalReachedToday: await _waterGoalReached());
  }

  Future<void> _pickWaterTime(BuildContext context,
      {required bool start}) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final controller = waterReminders!;
    final time = await showTimePicker(
      context: context,
      initialTime: start ? controller.from : controller.to,
    );
    if (time == null) return;
    final saved = await controller.setWindow(
        start ? time : controller.from, start ? controller.to : time,
        texts: WaterReminderTexts.of(l10n),
        goalReachedToday: await _waterGoalReached());
    if (!saved) {
      messenger
          .showSnackBar(SnackBar(content: Text(l10n.waterRemindersBadWindow)));
    }
  }

  /// Switches the language and schedules the reminders again in it: a
  /// scheduled notification keeps the text it was given, so without this
  /// the old language would keep showing up.
  Future<void> _setLanguage(AppLanguage language) async {
    await localeController.setLanguage(language);
    final l10n = lookupAppLocalizations(language.locale);
    await reminders?.refresh(
        texts: mealReminderTexts(l10n), channelName: l10n.reminderChannel);
    await waterReminders?.refresh(
        texts: WaterReminderTexts.of(l10n),
        goalReachedToday: await _waterGoalReached());
  }

  Future<void> _exportPhotos(BuildContext context) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final dir = await getTemporaryDirectory();
      final zip = await _photos.exportZip(
          '${dir.path}/macrorunner_photos_${diaryDateKey(DateTime.now())}.zip');
      if (zip == null) {
        messenger.showSnackBar(SnackBar(content: Text(l10n.collectEmpty)));
        return;
      }
      await SharePlus.instance.share(ShareParams(files: [XFile(zip.path)]));
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.collectExportFailed)));
    }
  }

  Future<void> _deletePhotos(BuildContext context) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.collectDeleteTitle),
        content: Text(l10n.collectDeleteBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: CyberColors.danger,
                foregroundColor: CyberColors.background),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(l10n.delete),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _photos.clear();
      messenger.showSnackBar(SnackBar(content: Text(l10n.collectDeleted)));
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.clearAllFailed)));
    }
  }

  Future<void> _export(BuildContext context) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    try {
      await backup.export(_database);
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.backupFailed)));
    }
  }

  Future<void> _restore(BuildContext context) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.backupImportTitle),
        content: Text(l10n.backupImportBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(l10n.backupRestore),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      final data = await backup.pick();
      if (data == null) return;
      await _database.restoreBackup(data);
      onDataRestored?.call();
      messenger.showSnackBar(SnackBar(content: Text(l10n.backupRestored)));
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.backupInvalid)));
    }
  }

  Future<void> _clearHistory(BuildContext context) async {
    final l10n = context.l10n;
    final messenger = ScaffoldMessenger.of(context);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.clearAllTitle),
        content: Text(l10n.clearAllBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
                backgroundColor: CyberColors.danger,
                foregroundColor: CyberColors.background),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(l10n.delete),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await _database.clearAllHistory();
      onHistoryCleared?.call();
      messenger.showSnackBar(SnackBar(content: Text(l10n.historyCleared)));
    } catch (_) {
      messenger.showSnackBar(SnackBar(content: Text(l10n.clearAllFailed)));
    }
  }

  /// Named after its accent colour, which the preview beside it shows.
  String _styleName(AppLocalizations l10n, AppStyle style) => switch (style) {
        AppStyle.cyberpunk => l10n.styleCyan,
        AppStyle.minimalLight => l10n.styleBlue,
        AppStyle.forest => l10n.styleGreen,
        AppStyle.sunset => l10n.styleOrange,
      };

  String _styleBackground(AppLocalizations l10n, AppStyle style) =>
      AppTheme.paletteFor(style).brightness == Brightness.dark
          ? l10n.styleDarkBackground
          : l10n.styleLightBackground;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([
        themeController,
        localeController,
        if (reminders != null) reminders!,
        if (waterReminders != null) waterReminders!,
        _photos,
        _online,
      ]),
      builder: (context, _) {
        final l10n = context.l10n;
        return SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 28),
            children: [
              Text(l10n.settingsTitle,
                  style: Theme.of(context).textTheme.headlineSmall),
              const SizedBox(height: 18),
              CyberCard(
                title: l10n.languageTitle,
                child: SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<AppLanguage>(
                    showSelectedIcon: false,
                    segments: [
                      for (final language in AppLanguage.values)
                        ButtonSegment(
                          value: language,
                          label: Text(language.nativeName,
                              key: ValueKey('language-${language.name}')),
                        ),
                    ],
                    selected: {localeController.language},
                    onSelectionChanged: (value) => _setLanguage(value.single),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              CyberCard(
                title: l10n.interfaceStyle,
                child: Column(
                  children: [
                    for (final option in appStyleOptions)
                      _OptionTile(
                        key: ValueKey('style-${option.style.name}'),
                        icon: option.icon,
                        preview: ScanButtonFace(
                          style: option.style,
                          size: 40,
                          ringColor: Colors.transparent,
                        ),
                        title: _styleName(l10n, option.style),
                        subtitle: _styleBackground(l10n, option.style),
                        selected: themeController.style == option.style,
                        onTap: () => themeController.setStyle(option.style),
                      ),
                  ],
                ),
              ),
              if (reminders != null) ...[
                const SizedBox(height: 18),
                _remindersCard(context, l10n),
              ],
              if (waterReminders != null) ...[
                const SizedBox(height: 18),
                _waterRemindersCard(context, l10n),
              ],
              // Kept photos live in app files and leave as a zip: the web
              // build has neither (docs/WEB_VERCEL.md).
              if (!kIsWeb) ...[
                const SizedBox(height: 18),
                _collectCard(context, l10n),
              ],
              if (_online.available) ...[
                const SizedBox(height: 18),
                _onlineCard(context, l10n),
              ],
              const SizedBox(height: 18),
              CyberCard(
                key: const ValueKey('backup-card'),
                title: l10n.backupTitle,
                trailing: InfoButton(
                    key: const ValueKey('backup-info'),
                    title: l10n.backupTitle,
                    paragraphs: [l10n.backupBody]),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    FilledButton.icon(
                      key: const ValueKey('backup-export'),
                      onPressed: () => _export(context),
                      icon: const Icon(Icons.ios_share_rounded),
                      label: Text(l10n.backupExport),
                    ),
                    const SizedBox(height: 8),
                    OutlinedButton.icon(
                      key: const ValueKey('backup-import'),
                      onPressed: () => _restore(context),
                      icon: const Icon(Icons.restore_rounded),
                      label: Text(l10n.backupImport),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              CyberCard(
                title: l10n.dataTitle,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    OutlinedButton.icon(
                      key: const ValueKey('clear-history'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: CyberColors.danger,
                        side: BorderSide(color: CyberColors.danger),
                      ),
                      onPressed: () => _clearHistory(context),
                      icon: const Icon(Icons.delete_sweep_outlined),
                      label: Text(l10n.clearAllHistory),
                    ),
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

extension on SettingsScreen {
  /// Turning online recognition on asks first, once, whether photos may be
  /// sent to Google or Anthropic.
  Future<void> _toggleOnline(BuildContext context, bool value) async {
    final online = _online;
    if (!value || online.consented) return online.setEnabled(value);
    final l10n = context.l10n;
    final agreed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(l10n.onlineConsentTitle),
        content: Text(
            online.relay ? l10n.onlineConsentBodyWeb : l10n.onlineConsentBody),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(l10n.cancel),
          ),
          FilledButton(
            key: const ValueKey('online-consent-accept'),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(l10n.onlineConsentAccept),
          ),
        ],
      ),
    );
    if (agreed == true) await online.setEnabled(true, consent: true);
  }

  Widget _onlineCard(BuildContext context, AppLocalizations l10n) {
    return CyberCard(
      key: const ValueKey('online-card'),
      title: _online.relay ? l10n.onlineTitleWeb : l10n.onlineTitle,
      trailing: InfoButton(
          key: const ValueKey('online-info'),
          title: _online.relay ? l10n.onlineTitleWeb : l10n.onlineTitle,
          paragraphs: [_online.relay ? l10n.onlineBodyWeb : l10n.onlineBody]),
      child: Material(
        type: MaterialType.transparency,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // The web build sends scans through the relay, which holds the
            // keys: people there type an invite code instead.
            if (_online.relay)
              _InviteField(online: _online)
            else ...[
              _OnlineKeyField(online: _online),
              const SizedBox(height: 8),
              _OnlineKeyField(
                  online: _online, provider: OnlineProvider.anthropic),
            ],
            SwitchListTile(
              key: const ValueKey('online-switch'),
              contentPadding: EdgeInsets.zero,
              title: Text(
                  _online.relay ? l10n.onlineSwitchWeb : l10n.onlineSwitch),
              value: _online.enabled,
              // A key comes first (CR-A1): no build carries one. It must be
              // the chosen model's key (CR-A5).
              onChanged: _online.hasKeyFor(_online.model)
                  ? (value) => _toggleOnline(context, value)
                  : null,
            ),
            Text(_online.relay ? l10n.onlineNoteWeb : l10n.onlineNote,
                style: TextStyle(color: CyberColors.muted)),
            const SizedBox(height: 14),
            // The web build offers one model: nothing to choose.
            if (_online.offered.length > 1) ...[
              Text(l10n.onlineModelLabel,
                  style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              // Five models do not fit one row at 360 px, so chips wrap.
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final model in _online.offered)
                    ChoiceChip(
                      label: Text(_online.info(model)?.short ?? model.name,
                          key: ValueKey('online-model-${model.name}')),
                      selected: _online.model == model,
                      onSelected: (_) => _online.setModel(model),
                    ),
                ],
              ),
              const SizedBox(height: 8),
            ],
            // The notes in online_classes.json speak of keys and prices,
            // which the web build's users never see.
            Text(
                switch (_online.info(_online.model)) {
                  final info? when _online.relay && !info.measured =>
                    l10n.onlineUnmeasuredNoteWeb(info.name),
                  final info => info?.noteIn(l10n.localeName) ?? '',
                },
                key: const ValueKey('online-model-note'),
                style: TextStyle(color: CyberColors.muted)),
            // On the web the invite field above already says it is needed.
            if (!_online.relay && !_online.hasKeyFor(_online.model)) ...[
              const SizedBox(height: 4),
              Text(l10n.onlineNeedsKey(_online.providerOf(_online.model).name),
                  key: const ValueKey('online-needs-key'),
                  style: TextStyle(color: CyberColors.warning)),
            ],
          ],
        ),
      ),
    );
  }

  Widget _collectCard(BuildContext context, AppLocalizations l10n) {
    final photos = _photos;
    return CyberCard(
      key: const ValueKey('collect-card'),
      title: l10n.collectTitle,
      trailing: InfoButton(
          key: const ValueKey('collect-info'),
          title: l10n.collectTitle,
          paragraphs: [l10n.collectBody]),
      child: Material(
        type: MaterialType.transparency,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SwitchListTile(
              key: const ValueKey('collect-switch'),
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.collectSwitch),
              value: photos.enabled,
              onChanged: photos.setEnabled,
            ),
            FutureBuilder(
              future: photos.stats(),
              builder: (context, snapshot) {
                final stats = snapshot.data;
                // Nothing to export or delete until a photo is kept.
                final has = stats != null && stats.photos > 0;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      key: const ValueKey('collect-stats'),
                      has
                          ? l10n.collectStats(
                              '${stats.photos}',
                              context.formatNumber(stats.bytes / 1e6,
                                  decimals: 1))
                          : l10n.collectEmpty,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        OutlinedButton.icon(
                          key: const ValueKey('collect-export'),
                          onPressed: has ? () => _exportPhotos(context) : null,
                          icon: const Icon(Icons.ios_share_rounded),
                          label: Text(l10n.collectExport),
                        ),
                        TextButton.icon(
                          key: const ValueKey('collect-delete'),
                          style: TextButton.styleFrom(
                              foregroundColor: CyberColors.danger),
                          onPressed: has ? () => _deletePhotos(context) : null,
                          icon: const Icon(Icons.delete_outline_rounded),
                          label: Text(l10n.collectDelete),
                        ),
                      ],
                    ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _waterRemindersCard(BuildContext context, AppLocalizations l10n) {
    final controller = waterReminders!;
    String hours(double value) => l10n.waterRemindersHours(context
        .formatNumber(value, decimals: value == value.roundToDouble() ? 0 : 1));
    return CyberCard(
      key: const ValueKey('water-reminders-card'),
      title: l10n.waterRemindersTitle,
      trailing: InfoButton(
          key: const ValueKey('water-reminders-info'),
          title: l10n.waterRemindersTitle,
          paragraphs: [
            l10n.waterRemindersBody(
                '${context.formatNumber(waterTargetMl)}\u00A0ml'),
          ]),
      child: Material(
        type: MaterialType.transparency,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SwitchListTile(
              key: const ValueKey('water-reminders-switch'),
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.waterRemindersSwitch),
              value: controller.enabled,
              onChanged: (value) => _toggleWaterReminders(context, value),
            ),
            Text(l10n.waterRemindersEvery,
                style: Theme.of(context).textTheme.titleSmall),
            const SizedBox(height: 6),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final option in waterReminderIntervals)
                  ChoiceChip(
                    key: ValueKey('water-every-$option'),
                    label: Text(hours(option)),
                    selected: controller.everyHours == option,
                    onSelected: controller.enabled
                        ? (_) => _setWaterInterval(context, option)
                        : null,
                  ),
              ],
            ),
            for (final start in [true, false])
              ListTile(
                key: ValueKey(start ? 'water-from' : 'water-to'),
                contentPadding: EdgeInsets.zero,
                enabled: controller.enabled,
                leading: const Icon(Icons.schedule_rounded),
                title: Text(
                    start ? l10n.waterRemindersFrom : l10n.waterRemindersTo),
                trailing: Text(
                  (start ? controller.from : controller.to).format(context),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                onTap: () => _pickWaterTime(context, start: start),
              ),
          ],
        ),
      ),
    );
  }

  Widget _remindersCard(BuildContext context, AppLocalizations l10n) {
    final controller = reminders!;
    return CyberCard(
      key: const ValueKey('reminders-card'),
      title: l10n.remindersTitle,
      // The card paints its own background; the tiles need a Material for
      // their ink.
      child: Material(
        type: MaterialType.transparency,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SwitchListTile(
              key: const ValueKey('reminders-switch'),
              contentPadding: EdgeInsets.zero,
              title: Text(l10n.remindersSwitch),
              value: controller.enabled,
              onChanged: (value) => _toggleReminders(context, value),
            ),
            for (final entry in controller.times.entries)
              ListTile(
                key: ValueKey('reminder-${entry.key.name}'),
                contentPadding: EdgeInsets.zero,
                enabled: controller.enabled,
                leading: const Icon(Icons.schedule_rounded),
                title: Text(l10n.mealSlotLabel(entry.key)),
                trailing: Text(
                  entry.value.format(context),
                  style: Theme.of(context).textTheme.titleMedium,
                ),
                onTap: () => _pickReminderTime(context, entry.key),
              ),
            if (controller.enabled && !controller.exactAllowed)
              Padding(
                key: const ValueKey('reminders-exact-hint'),
                padding: const EdgeInsets.only(top: 4),
                child: Row(
                  children: [
                    const Icon(Icons.alarm_off_rounded, size: 20),
                    const SizedBox(width: 12),
                    Expanded(child: Text(l10n.remindersExactHint)),
                    TextButton(
                      key: const ValueKey('reminders-allow-exact'),
                      onPressed: () => _allowExactReminders(context),
                      child: Text(l10n.remindersExactAllow),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The tester's Gemini key (CR-A1, docs/bao_tri): a field to paste it in,
/// then only its last four characters and a way to remove it.
/// The field for one provider's key: Gemini (CR-A1) or Claude (CR-A5).
class _OnlineKeyField extends StatefulWidget {
  const _OnlineKeyField(
      {required this.online, this.provider = OnlineProvider.google});

  final OnlineRecognizer online;
  final OnlineProvider provider;

  @override
  State<_OnlineKeyField> createState() => _OnlineKeyFieldState();
}

class _OnlineKeyFieldState extends State<_OnlineKeyField> {
  final _controller = TextEditingController();
  bool _invalid = false;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  bool get _claude => widget.provider == OnlineProvider.anthropic;

  /// Keys of the Gemini field stay as they were, so tests and screenshots
  /// still find them.
  ValueKey<String> _id(String part) =>
      ValueKey(_claude ? 'online-claude-key-$part' : 'online-key-$part');

  Future<void> _save() async {
    final saved = _claude
        ? await widget.online.setClaudeKey(_controller.text)
        : await widget.online.setKey(_controller.text);
    if (!mounted) return;
    setState(() => _invalid = !saved);
    if (saved) _controller.clear();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final online = widget.online;
    final muted = TextStyle(color: CyberColors.muted);
    final ending = _claude ? online.claudeKeyEnding : online.keyEnding;
    if (ending != null) {
      return Row(
        children: [
          Icon(_claude ? Icons.vpn_key_outlined : Icons.key_rounded, size: 20),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
                '${_claude ? 'Claude' : 'Gemini'} · ${l10n.onlineKeySaved(ending)}',
                key: _id('saved')),
          ),
          TextButton(
            key: _id('remove'),
            onPressed: () async {
              if (online.providerOf(online.model) == widget.provider) {
                await online.setEnabled(false);
              }
              _claude
                  ? await online.setClaudeKey(null)
                  : await online.setKey(null);
            },
            child: Text(l10n.onlineKeyRemove),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          key: _id('field'),
          controller: _controller,
          obscureText: true,
          autocorrect: false,
          enableSuggestions: false,
          decoration: InputDecoration(
            labelText:
                _claude ? l10n.onlineClaudeKeyLabel : l10n.onlineKeyLabel,
            errorText: _invalid
                ? (_claude
                    ? l10n.onlineClaudeKeyInvalid
                    : l10n.onlineKeyInvalid)
                : null,
            errorMaxLines: 3,
          ),
          onSubmitted: (_) => _save(),
        ),
        const SizedBox(height: 6),
        Text(_claude ? l10n.onlineClaudeKeyNote : l10n.onlineKeyNote,
            style: muted),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            key: _id('save'),
            onPressed: _save,
            child: Text(l10n.onlineKeySave),
          ),
        ),
      ],
    );
  }
}

/// The invite code of the web build (docs/WEB_VERCEL.md): a field to type
/// it in, then only its last two characters and a way to remove it.
class _InviteField extends StatefulWidget {
  const _InviteField({required this.online});

  final OnlineRecognizer online;

  @override
  State<_InviteField> createState() => _InviteFieldState();
}

class _InviteFieldState extends State<_InviteField> {
  final _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_controller.text.trim().isEmpty) return;
    await widget.online.setInvite(_controller.text);
    if (mounted) _controller.clear();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final online = widget.online;
    if (online.inviteEnding case final ending?) {
      return Row(
        children: [
          const Icon(Icons.confirmation_number_outlined, size: 20),
          const SizedBox(width: 12),
          Expanded(
            child: Text(l10n.onlineInviteSaved(ending),
                key: const ValueKey('online-invite-saved')),
          ),
          TextButton(
            key: const ValueKey('online-invite-remove'),
            onPressed: () async {
              await online.setEnabled(false);
              await online.setInvite(null);
            },
            child: Text(l10n.onlineInviteRemove),
          ),
        ],
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          key: const ValueKey('online-invite-field'),
          controller: _controller,
          autocorrect: false,
          enableSuggestions: false,
          decoration: InputDecoration(labelText: l10n.onlineInviteLabel),
          onSubmitted: (_) => _save(),
        ),
        const SizedBox(height: 6),
        Text(l10n.onlineInviteNote, style: TextStyle(color: CyberColors.muted)),
        Align(
          alignment: Alignment.centerRight,
          child: TextButton(
            key: const ValueKey('online-invite-save'),
            onPressed: _save,
            child: Text(l10n.onlineInviteSave),
          ),
        ),
      ],
    );
  }
}

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
    this.preview,
  });

  final IconData icon;

  /// Shown instead of [icon] when given, e.g. a style's Scan button.
  final Widget? preview;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Semantics(
        selected: selected,
        button: true,
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: onTap,
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: CyberColors.surfaceAlt,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: selected ? CyberColors.cyan : CyberColors.border,
                  width: selected ? 1.6 : 1,
                ),
              ),
              child: Row(
                children: [
                  preview == null
                      ? Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: CyberColors.cyan.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(icon, color: CyberColors.cyan),
                        )
                      : SizedBox.square(
                          dimension: 44, child: Center(child: preview)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: TextStyle(
                            color: CyberColors.text,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          subtitle,
                          style: TextStyle(
                            color: CyberColors.muted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Icon(
                    selected
                        ? Icons.check_circle_rounded
                        : Icons.circle_outlined,
                    color: selected ? CyberColors.lime : CyberColors.muted,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
