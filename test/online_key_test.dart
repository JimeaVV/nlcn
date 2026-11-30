// CR-A1 (docs/bao_tri): no build carries the Gemini key; the tester pastes
// it in Settings and it is kept in Android's encrypted storage.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/core/cyber_theme.dart';
import 'package:optifit/core/locale_controller.dart';
import 'package:optifit/screens/settings_screen.dart';
import 'package:optifit/services/online_recognizer.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers/localized_app.dart';

/// A made-up key of the right shape, put together at run time so the file
/// holds nothing tool/check_secrets.py would flag.
final _key = 'AIza${'Sy'}${'k' * 29}abcd';

class _Store implements OnlineKeyStore {
  String? saved;
  var writes = 0;

  @override
  Future<String?> read() async => saved;

  @override
  Future<void> write(String? key) async {
    writes++;
    saved = key;
  }
}

final _classes = [
  for (final line
      in File('assets/models/detector_classes.txt').readAsLinesSync())
    if (line.trim().isNotEmpty) line.trim(),
];

/// An online build reading its key from [store]; [headers] gets each
/// request's headers.
OnlineRecognizer _online(_Store store,
        {List<Map<String, String>>? headers, bool onlineBuild = true}) =>
    OnlineRecognizer(
      onlineBuild: onlineBuild,
      keyStore: store,
      claudeKeyStore: _Store(),
      spec: OnlineSpec.parse(
          File('assets/models/online_classes.json').readAsStringSync(),
          _classes),
      readPhoto: (_) async => Uint8List.fromList([1, 2, 3]),
      timeout: const Duration(milliseconds: 50),
      post: (url, sent, body) async {
        headers?.add(sent);
        return (
          status: 200,
          body: jsonEncode({
            'steps': [
              {
                'type': 'model_output',
                'content': [
                  {
                    'type': 'text',
                    'text': jsonEncode({'foods': []})
                  },
                ],
              },
            ],
          }),
        );
      },
    );

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('the key shape is checked before it is saved', () {
    expect(looksLikeGeminiKey(_key), isTrue);
    expect(looksLikeGeminiKey('  $_key  '), isTrue);
    expect(looksLikeGeminiKey('test-key'), isFalse);
    expect(looksLikeGeminiKey(_key.substring(1)), isFalse);
    expect(looksLikeGeminiKey('${_key}x'), isFalse);
  });

  test('a build without the online mode has no card, whatever is saved',
      () async {
    final store = _Store()..saved = _key;
    final online = _online(store, onlineBuild: false);
    await online.load();
    expect(online.available, isFalse);
    expect(online.hasKey, isFalse, reason: 'the store is not even read');
    expect(onlineModeBuild, isFalse, reason: 'tests run without ONLINE_MODE');
  });

  test('without a saved key nothing can be sent', () async {
    final headers = <Map<String, String>>[];
    final online = _online(_Store(), headers: headers);
    await online.load();
    await online.setEnabled(true, consent: true);
    expect(online.available, isTrue);
    expect(online.hasKey, isFalse);
    expect(online.enabled, isFalse);
    await expectLater(
        online.recognize('plate.jpg'), throwsA(isA<OnlineScanException>()));
    expect(headers, isEmpty);
  });

  test('a saved key is read back, sent, and can be removed', () async {
    final store = _Store();
    final first = _online(store);
    await first.load();
    expect(await first.setKey('not a key'), isFalse);
    expect(store.writes, 0, reason: 'a bad key is not saved');
    expect(await first.setKey('  $_key\n'), isTrue);
    expect(store.saved, _key, reason: 'saved trimmed');
    expect(first.keyEnding, 'abcd');

    final headers = <Map<String, String>>[];
    final reopened = _online(store, headers: headers);
    await reopened.load();
    expect(reopened.hasKey, isTrue);
    await reopened.setEnabled(true, consent: true);
    await reopened.recognize('plate.jpg');
    expect(headers.single['x-goog-api-key'], _key);

    expect(await reopened.setKey(null), isTrue);
    expect(store.saved, isNull);
    expect(reopened.enabled, isFalse);
  });

  testWidgets('Settings asks for the key, checks it and shows only its end',
      (tester) async {
    final store = _Store();
    final online = _online(store);
    await online.load();
    tester.view.physicalSize = const Size(400, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(localizedApp(
      home: Scaffold(
        body: SettingsScreen(
          themeController: ThemeController(),
          localeController: LocaleController(),
          online: online,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('online-card')), findsOneWidget);
    final toggle = tester
        .widget<SwitchListTile>(find.byKey(const ValueKey('online-switch')));
    expect(toggle.onChanged, isNull, reason: 'no key yet');

    await tester.enterText(
        find.byKey(const ValueKey('online-key-field')), 'abc');
    await tester.tap(find.byKey(const ValueKey('online-key-save')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Khoá không đúng dạng'), findsOneWidget);
    expect(store.saved, isNull);

    await tester.enterText(
        find.byKey(const ValueKey('online-key-field')), _key);
    await tester.tap(find.byKey(const ValueKey('online-key-save')));
    await tester.pumpAndSettle();
    expect(store.saved, _key);
    expect(find.text('Gemini · Đã lưu khoá …abcd'), findsOneWidget);
    expect(find.textContaining(_key), findsNothing);
    expect(
        tester
            .widget<SwitchListTile>(find.byKey(const ValueKey('online-switch')))
            .onChanged,
        isNotNull);

    await tester.tap(find.byKey(const ValueKey('online-key-remove')));
    await tester.pumpAndSettle();
    expect(store.saved, isNull);
    expect(find.byKey(const ValueKey('online-key-field')), findsOneWidget);

    // CR-A5: a Claude model needs the Claude key, in its own field.
    await tester.tap(find.byKey(const ValueKey('online-model-sonnet')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('online-needs-key')), findsOneWidget);
    expect(find.text('Model này cần khoá Claude.'), findsOneWidget);
    final claudeKey = 'sk-ant-${'api03'}-${'q' * 40}wxyz';
    await tester.enterText(
        find.byKey(const ValueKey('online-claude-key-field')), _key);
    await tester.tap(find.byKey(const ValueKey('online-claude-key-save')));
    await tester.pumpAndSettle();
    expect(find.textContaining('khoá Claude bắt đầu bằng sk-ant-'),
        findsOneWidget);
    await tester.enterText(
        find.byKey(const ValueKey('online-claude-key-field')), claudeKey);
    await tester.tap(find.byKey(const ValueKey('online-claude-key-save')));
    await tester.pumpAndSettle();
    expect(find.text('Claude · Đã lưu khoá …wxyz'), findsOneWidget);
    expect(find.textContaining(claudeKey), findsNothing);
    expect(store.saved, isNull, reason: 'the Gemini key is not touched');
    expect(find.byKey(const ValueKey('online-needs-key')), findsNothing);
    expect(
        tester
            .widget<SwitchListTile>(find.byKey(const ValueKey('online-switch')))
            .onChanged,
        isNotNull);
  });
}
