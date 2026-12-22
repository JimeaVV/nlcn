import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/services/online_recognizer.dart';
import 'package:shared_preferences/shared_preferences.dart';

// The web build's scans through the relay, api/scan.js (docs/WEB_VERCEL.md).

final _classes = [
  for (final line
      in File('assets/models/detector_classes.txt').readAsLinesSync())
    if (line.trim().isNotEmpty) line.trim(),
];

OnlineSpec _spec() => OnlineSpec.parse(
    File('assets/models/online_classes.json').readAsStringSync(), _classes);

/// What the relay answers: only the foods, as the model's JSON text.
String _relayAnswer(List<Map<String, Object>> foods) => jsonEncode({
      'model': 'haiku',
      'text': jsonEncode({'foods': foods})
    });

class _Sent {
  final urls = <Uri>[];
  final headers = <Map<String, String>>[];
  final bodies = <Map<String, dynamic>>[];
}

Future<OnlineRecognizer> _relay(_Sent sent,
    {int status = 200, String? body, String invite = 'ban-be'}) async {
  final online = OnlineRecognizer(
    relay: true,
    inviteCode: invite,
    spec: _spec(),
    readPhoto: (_) async => Uint8List.fromList([0xff, 0xd8, 0xff, 1]),
    timeout: const Duration(milliseconds: 200),
    retryDelays: const [],
    post: (url, headers, bytes) async {
      sent.urls.add(url);
      sent.headers.add(headers);
      sent.bodies.add(jsonDecode(utf8.decode(bytes)) as Map<String, dynamic>);
      return (
        status: status,
        body: body ??
            _relayAnswer([
              {'class': 'com', 'name': 'steamed rice', 'grams': 180},
            ]),
      );
    },
  );
  await online.load();
  await online.setEnabled(true, consent: true);
  return online;
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('sends the photo, the kind of model and the invite code, no key',
      () async {
    final sent = _Sent();
    final online = await _relay(sent);
    expect(online.available, isTrue);
    expect(online.enabled, isTrue);

    final scan = await online.recognize('blob:photo');

    expect(sent.urls.single.path, '/api/scan');
    expect(sent.headers.single['x-invite-code'], 'ban-be');
    expect(sent.headers.single.keys,
        isNot(contains(anyOf('x-api-key', 'x-goog-api-key'))));
    expect(sent.bodies.single['model'], 'haiku');
    expect(base64Decode(sent.bodies.single['image'] as String),
        [0xff, 0xd8, 0xff, 1]);
    expect(scan.codes, ['com']);
    expect(scan.estimatedGrams, {'com': 180});
  });

  test('offers only Claude Haiku and needs an invite code', () async {
    final online = OnlineRecognizer(relay: true, spec: _spec());
    expect(online.model, OnlineModel.haiku, reason: 'before load() too');
    await online.load();
    expect(online.offered, [OnlineModel.haiku]);
    expect(online.model, OnlineModel.haiku);
    expect(online.hasKeyFor(OnlineModel.haiku), isFalse);

    await online.setModel(OnlineModel.lite);
    expect(online.model, OnlineModel.haiku);

    await online.setInvite('  nha-minh ');
    expect(online.hasKeyFor(OnlineModel.haiku), isTrue);
    expect(online.inviteEnding, 'nh');
    expect(
        (await SharedPreferences.getInstance()).getString('online_invite_code'),
        'nha-minh');

    await online.setInvite(null);
    expect(online.hasInvite, isFalse);
  });

  test('a saved model the relay does not offer becomes Haiku', () async {
    SharedPreferences.setMockInitialValues(
        {'online_model': 'lite', 'online_invite_code': 'ban-be'});
    final online = OnlineRecognizer(relay: true, spec: _spec());
    await online.load();
    expect(online.model, OnlineModel.haiku);
    expect(online.hasInvite, isTrue);
  });

  test('a wrong invite code fails as invite', () async {
    final online = await _relay(_Sent(), status: 401, body: '{}');
    await expectLater(
        online.recognize('blob:photo'),
        throwsA(isA<OnlineScanException>()
            .having((e) => e.kind, 'kind', OnlineFailure.invite)));
  });

  test("the code's daily limit pauses AI scans until Pacific midnight",
      () async {
    final sent = _Sent();
    final online = await _relay(sent,
        status: 429,
        body: jsonEncode({
          'error': {
            'details': [
              {
                'violations': [
                  {'quotaId': 'RelayScansPerDay'}
                ]
              }
            ]
          }
        }));
    await expectLater(
        online.recognize('blob:photo'),
        throwsA(isA<OnlineScanException>()
            .having((e) => e.kind, 'kind', OnlineFailure.quota)));
    final until = online.quotaPausedUntil(OnlineModel.haiku);
    expect(until, isNotNull);
    expect(until!.difference(DateTime.now()).inMinutes, greaterThan(1));

    // Paused: the next scan does not reach the relay.
    await expectLater(
        online.recognize('blob:photo'), throwsA(isA<OnlineScanException>()));
    expect(sent.urls, hasLength(1));
  });

  test('maps the relay statuses to the failures the screen shows', () async {
    for (final (status, kind) in [
      (422, OnlineFailure.refused),
      (503, OnlineFailure.busy),
      (504, OnlineFailure.timeout),
      (500, OnlineFailure.failed),
    ]) {
      final online = await _relay(_Sent(), status: status, body: '{}');
      await expectLater(
          online.recognize('blob:photo'),
          throwsA(isA<OnlineScanException>()
              .having((e) => e.kind, 'kind for $status', kind)));
    }
  });
}
