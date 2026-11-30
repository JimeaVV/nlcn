// CR-A5 (docs/bao_tri): Claude models next to Gemini, with their own key.
// Dart has no Anthropic SDK, so these tests check the raw request and how
// each Claude answer and error is read.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/services/online_recognizer.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'helpers/online_models.dart';

/// Made-up keys of the right shape, put together at run time so the file
/// holds nothing tool/check_secrets.py would flag.
final _claudeKey = 'sk-ant-${'api03'}-${'q' * 40}wxyz';
final _geminiKey = 'AIza${'Sy'}${'k' * 29}abcd';

class _Store implements OnlineKeyStore {
  String? saved;

  @override
  Future<String?> read() async => saved;

  @override
  Future<void> write(String? key) async => saved = key;
}

final _classes = [
  for (final line
      in File('assets/models/detector_classes.txt').readAsLinesSync())
    if (line.trim().isNotEmpty) line.trim(),
];
final _spec = OnlineSpec.parse(
    File('assets/models/online_classes.json').readAsStringSync(), _classes);

/// A Claude Messages API answer naming [foods].
String _answer(List<Map<String, Object>> foods,
        {String model = 'claude-haiku-5-5', String stop = 'end_turn'}) =>
    jsonEncode({
      'id': 'msg_test',
      'type': 'message',
      'role': 'assistant',
      'model': model,
      'content': [
        {'type': 'thinking', 'thinking': '', 'signature': 'sig'},
        {
          'type': 'text',
          'text': jsonEncode({'foods': foods}),
        },
      ],
      'stop_reason': stop,
      'stop_details': null,
      'usage': {'input_tokens': 900, 'output_tokens': 60},
    });

class _Sent {
  _Sent(this.url, this.headers, this.body);
  final Uri url;
  final Map<String, String> headers;
  final Map<String, dynamic> body;
}

/// An online build with a Claude key whose requests go to [reply];
/// [sent] collects each request.
Future<OnlineRecognizer> _online(
  List<_Sent> sent,
  ({int status, String body}) Function(_Sent request) reply, {
  OnlineModel model = OnlineModel.haiku,
  String? geminiKey,
}) async {
  final online = OnlineRecognizer(
    onlineBuild: true,
    claudeKey: _claudeKey,
    apiKey: geminiKey ?? '',
    spec: _spec,
    readPhoto: (_) async => Uint8List.fromList([1, 2, 3]),
    timeout: const Duration(milliseconds: 200),
    totalWait: const Duration(seconds: 5),
    retryDelays: const [Duration.zero],
    post: (url, headers, body) async {
      final request = _Sent(
          url, headers, jsonDecode(utf8.decode(body)) as Map<String, dynamic>);
      sent.add(request);
      return reply(request);
    },
  );
  await online.load();
  await online.setModel(model);
  await online.setEnabled(true, consent: true);
  return online;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('the Claude models come from online_classes.json', () {
    expect(testOnlineModels[OnlineModel.haiku]!.id, 'claude-haiku-5-5');
    expect(testOnlineModels[OnlineModel.sonnet]!.id, 'claude-sonnet-5-5');
    expect(testOnlineModels[OnlineModel.opus]!.id, 'claude-opus-5-5');
    for (final model in [
      OnlineModel.haiku,
      OnlineModel.sonnet,
      OnlineModel.opus
    ]) {
      final info = testOnlineModels[model]!;
      expect(info.provider, OnlineProvider.anthropic);
      expect(info.effort, 'low');
      expect(info.measured, isFalse);
    }
    // Haiku has no server-side fallback; Sonnet and Opus use the default.
    expect(testOnlineModels[OnlineModel.haiku]!.serverFallback, isFalse);
    expect(testOnlineModels[OnlineModel.sonnet]!.serverFallback, isTrue);
    expect(testOnlineModels[OnlineModel.opus]!.serverFallback, isTrue);
    expect(liteModel.provider, OnlineProvider.google);
    expect(strongModel.provider, OnlineProvider.google);
  });

  test('the request carries the photo, the prompt and the closed schema',
      () async {
    final sent = <_Sent>[];
    final online = await _online(
        sent,
        (_) => (
              status: 200,
              body: _answer([
                {'class': 'com', 'name': 'white rice', 'grams': 180},
              ]),
            ));
    await online.recognize('plate.jpg');

    final request = sent.single;
    expect(request.url.toString(), 'https://api.anthropic.com/v1/messages');
    expect(request.headers['x-api-key'], _claudeKey);
    expect(request.headers['anthropic-version'], '2026-10-21');
    expect(request.headers['content-type'], 'application/json');
    // Haiku: no fallback beta.
    expect(request.headers.containsKey('anthropic-beta'), isFalse);
    expect(request.headers.containsKey('x-goog-api-key'), isFalse);

    final body = request.body;
    expect(body['model'], 'claude-haiku-5-5');
    expect(body['max_tokens'], claudeMaxTokens);
    expect(body.containsKey('temperature'), isFalse);
    expect(body.containsKey('fallbacks'), isFalse);
    final messages = body['messages'] as List;
    // No prefilled answer: the only message is the user's.
    expect(messages, hasLength(1));
    expect(messages.single['role'], 'user');
    final content = messages.single['content'] as List;
    expect(content.first['type'], 'image');
    expect(content.first['source'], {
      'type': 'base64',
      'media_type': 'image/jpeg',
      'data': base64Encode([1, 2, 3]),
    });
    expect(content.last, {'type': 'text', 'text': _spec.prompt});

    final config = body['output_config'] as Map;
    expect(config['effort'], 'low');
    expect(config['format']['type'], 'json_schema');
    final schema = config['format']['schema'] as Map;
    expect(schema['additionalProperties'], false);
    final item = schema['properties']['foods']['items'] as Map;
    expect(item['additionalProperties'], false);
    expect(item['properties']['class']['enum'], [..._classes, _spec.other]);
    expect(item['required'], ['class', 'name', 'grams']);
  });

  test('Sonnet and Opus opt into the default fallback', () async {
    for (final model in [OnlineModel.sonnet, OnlineModel.opus]) {
      final sent = <_Sent>[];
      final online = await _online(
          sent,
          (request) => (
                status: 200,
                body: _answer([
                  {'class': 'ga', 'name': 'chicken', 'grams': 90},
                ], model: request.body['model'] as String),
              ),
          model: model);
      final scan = await online.recognize('plate.jpg');
      expect(scan.model, model);
      expect(sent.single.headers['anthropic-beta'],
          'server-side-fallback-2026-07-01');
      expect(sent.single.body['fallbacks'], 'default');
      expect(sent.single.body['output_config']['effort'], 'low');
    }
  });

  test('an answer is read like Gemini\'s: classes, other food and grams',
      () async {
    final online = await _online(
        [],
        (_) => (
              status: 200,
              body: _answer([
                {'class': 'com', 'name': 'white rice', 'grams': 180},
                {'class': 'ga', 'name': 'grilled chicken', 'grams': 95},
                {'class': 'other', 'name': 'pickled carrot', 'grams': 20},
              ]),
            ));
    final scan = await online.recognize('plate.jpg');
    expect(scan.codes, ['com', 'ga']);
    expect(scan.otherNames, ['pickled carrot']);
    expect(scan.estimatedGrams, {'com': 180.0, 'ga': 95.0});
    expect(scan.modelInfo.name, 'Claude Haiku 5.5');
  });

  test('a refusal is reported, not read as foods', () async {
    final online = await _online(
        [],
        (_) => (
              status: 200,
              body: jsonEncode({
                'type': 'message',
                'model': 'claude-haiku-5-5',
                'content': [],
                'stop_reason': 'refusal',
                'stop_details': {
                  'type': 'refusal',
                  'category': 'general_harms',
                  'explanation': 'x',
                },
              }),
            ));
    await expectLater(
        online.recognize('plate.jpg'),
        throwsA(isA<OnlineScanException>()
            .having((e) => e.kind, 'kind', OnlineFailure.refused)
            .having((e) => e.detail, 'detail', contains('general_harms'))));
  });

  test('an answer cut off at max_tokens is a failure', () async {
    final online = await _online(
        [], (_) => (status: 200, body: _answer(const [], stop: 'max_tokens')));
    await expectLater(
        online.recognize('plate.jpg'),
        throwsA(isA<OnlineScanException>()
            .having((e) => e.kind, 'kind', OnlineFailure.failed)
            .having((e) => e.detail, 'detail', contains('max_tokens'))));
  });

  test('a 429 pauses the Claude model and later scans send nothing', () async {
    final sent = <_Sent>[];
    final online = await _online(
        sent,
        (_) => (
              status: 429,
              body: jsonEncode({
                'type': 'error',
                'error': {'type': 'rate_limit_error', 'message': 'slow down'},
              }),
            ));
    for (var i = 0; i < 3; i++) {
      await expectLater(
          online.recognize('plate.jpg'),
          throwsA(isA<OnlineScanException>()
              .having((e) => e.kind, 'kind', OnlineFailure.quota)));
    }
    expect(sent, hasLength(1));
    expect(online.quotaPausedUntil(OnlineModel.haiku), isNotNull);
    expect(online.quotaPausedUntil(OnlineModel.lite), isNull);
  });

  test('529 is retried, then Haiku answers for an overloaded Opus', () async {
    final sent = <_Sent>[];
    final online = await _online(sent, (request) {
      if (request.body['model'] == 'claude-opus-5-5') {
        return (
          status: 529,
          body: jsonEncode({
            'type': 'error',
            'error': {'type': 'overloaded_error', 'message': 'Overloaded'},
          }),
        );
      }
      return (
        status: 200,
        body: _answer([
          {'class': 'trung', 'name': 'egg', 'grams': 50},
        ]),
      );
    }, model: OnlineModel.opus);
    final scan = await online.recognize('plate.jpg');
    expect([for (final r in sent) r.body['model']],
        ['claude-opus-5-5', 'claude-opus-5-5', 'claude-haiku-5-5']);
    expect(scan.model, OnlineModel.haiku);
    expect(scan.asked, OnlineModel.opus);
    expect(scan.fellBack, isTrue);
    // Haiku is Claude too: the Claude key, never the Gemini one.
    expect(sent.last.headers['x-api-key'], _claudeKey);
  });

  test('a rejected key says so', () async {
    final online = await _online(
        [],
        (_) => (
              status: 401,
              body: jsonEncode({
                'type': 'error',
                'error': {'type': 'authentication_error', 'message': 'x'},
              }),
            ));
    await expectLater(
        online.recognize('plate.jpg'),
        throwsA(isA<OnlineScanException>()
            .having((e) => e.kind, 'kind', OnlineFailure.failed)
            .having((e) => e.detail, 'detail', contains('key rejected'))));
  });

  test('the Claude key is checked and kept apart from the Gemini key',
      () async {
    expect(looksLikeClaudeKey(_claudeKey), isTrue);
    expect(looksLikeClaudeKey(' $_claudeKey '), isTrue);
    expect(looksLikeClaudeKey(_geminiKey), isFalse);
    expect(looksLikeClaudeKey('sk-ant-short'), isFalse);

    final gemini = _Store(), claude = _Store();
    final online = OnlineRecognizer(
        onlineBuild: true,
        keyStore: gemini,
        claudeKeyStore: claude,
        spec: _spec);
    await online.load();
    expect(await online.setClaudeKey('test-key'), isFalse);
    expect(claude.saved, isNull);
    expect(await online.setClaudeKey(_claudeKey), isTrue);
    expect(claude.saved, _claudeKey);
    expect(gemini.saved, isNull);
    expect(online.claudeKeyEnding, 'wxyz');
    expect(online.hasKey, isFalse);

    expect(await online.setKey(_geminiKey), isTrue);
    await online.setClaudeKey(null);
    expect(claude.saved, isNull);
    expect(gemini.saved, _geminiKey);
  });

  test('scans need the key of the chosen model', () async {
    final online = OnlineRecognizer(
        onlineBuild: true,
        apiKey: _geminiKey,
        keyStore: _Store(),
        claudeKeyStore: _Store(),
        spec: _spec);
    await online.load();
    await online.setEnabled(true, consent: true);
    expect(online.enabled, isTrue);
    await online.setModel(OnlineModel.sonnet);
    expect(online.hasKeyFor(OnlineModel.sonnet), isFalse);
    expect(online.enabled, isFalse);
    await online.setClaudeKey(_claudeKey);
    expect(online.enabled, isTrue);
  });

  test('consent given before Claude is asked again', () async {
    SharedPreferences.setMockInitialValues({
      'online_recognition': true,
      'online_consent': 1,
    });
    final online = OnlineRecognizer(
        onlineBuild: true,
        claudeKey: _claudeKey,
        keyStore: _Store(),
        spec: _spec);
    await online.load();
    expect(online.consented, isFalse);
  });
}
