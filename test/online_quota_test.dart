// CR-C2 (docs/bao_tri): after Gemini's 429 the app stops sending requests
// that are known to be refused until the quota resets.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/services/online_recognizer.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'helpers/online_models.dart';

final _classes = [
  for (final line
      in File('assets/models/detector_classes.txt').readAsLinesSync())
    if (line.trim().isNotEmpty) line.trim(),
];

/// Google's 429 shape (google.rpc.QuotaFailure and RetryInfo).
String _quotaBody({String? quotaId, String? retryDelay}) => jsonEncode({
      'error': {
        'code': 429,
        'status': 'RESOURCE_EXHAUSTED',
        'message': 'You exceeded your current quota.',
        'details': [
          if (quotaId != null)
            {
              '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
              'violations': [
                {'quotaId': quotaId, 'quotaValue': '20'},
              ],
            },
          if (retryDelay != null)
            {
              '@type': 'type.googleapis.com/google.rpc.RetryInfo',
              'retryDelay': retryDelay,
            },
        ],
      },
    });

final _daily = _quotaBody(
    quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier',
    retryDelay: '37s');
final _perMinute = _quotaBody(
    quotaId: 'GenerateRequestsPerMinutePerProjectPerModel-FreeTier',
    retryDelay: '37s');

/// The models asked, in order; [reply] answers each request.
class _Gemini {
  _Gemini(this.reply);
  ({int status, String body}) Function(String model) reply;
  final asked = <String>[];
}

OnlineRecognizer _recognizer(_Gemini gemini, DateTime Function() clock) =>
    OnlineRecognizer(
      apiKey: 'test-key',
      spec: OnlineSpec.parse(
          File('assets/models/online_classes.json').readAsStringSync(),
          _classes),
      readPhoto: (_) async => Uint8List.fromList([1, 2, 3]),
      timeout: const Duration(milliseconds: 50),
      retryDelays: const [Duration.zero, Duration.zero],
      clock: clock,
      post: (url, headers, sent) async {
        final model = (jsonDecode(utf8.decode(sent))
            as Map<String, dynamic>)['model'] as String;
        gemini.asked.add(model);
        return gemini.reply(model);
      },
    );

Future<OnlineFailure?> _scan(OnlineRecognizer online) async {
  try {
    await online.recognize('plate.jpg');
    return null;
  } on OnlineScanException catch (error) {
    return error.kind;
  }
}

String _answer() => jsonEncode({
      'status': 'completed',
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
    });

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  // 20:00 in Vietnam on 24/11/2026 is 05:00 in Los Angeles (PST, UTC-8), so
  // the daily quota resets at 08:00 UTC on 25/11.
  final evening = DateTime.utc(2026, 11, 24, 13);

  test('the next Pacific midnight follows daylight saving time', () {
    expect(nextPacificMidnight(evening), DateTime.utc(2026, 11, 25, 8));
    // July is PDT (UTC-7).
    expect(nextPacificMidnight(DateTime.utc(2026, 7, 1, 10)),
        DateTime.utc(2026, 7, 2, 7));
    // Just before midnight there, the reset is minutes away.
    expect(nextPacificMidnight(DateTime.utc(2026, 11, 25, 7, 59)),
        DateTime.utc(2026, 11, 25, 8));
  });

  test('how long to wait is read from the 429', () {
    expect(quotaResumesAt(_daily, evening), DateTime.utc(2026, 11, 25, 8),
        reason: 'a per-day quota waits for the reset, not the retry delay');
    expect(quotaResumesAt(_perMinute, evening),
        evening.add(const Duration(seconds: 37)));
    expect(quotaResumesAt(_quotaBody(retryDelay: '1.5s'), evening),
        evening.add(const Duration(milliseconds: 1500)));
    expect(
        quotaResumesAt('{"error":{"message":"20 requests per day"}}', evening),
        evening.add(onlineQuotaPause));
    expect(quotaResumesAt('not json', evening), evening.add(onlineQuotaPause));
  });

  test('after a daily 429, later scans that day send nothing', () async {
    final gemini = _Gemini((_) => (status: 429, body: _daily));
    var now = evening;
    final online = _recognizer(gemini, () => now);
    await online.setEnabled(true, consent: true);

    for (var scan = 0; scan < 5; scan++) {
      expect(await _scan(online), OnlineFailure.quota);
      now = now.add(const Duration(hours: 2));
    }
    expect(gemini.asked, hasLength(1),
        reason: 'only the first scan reaches Gemini');
    expect(online.quotaPausedUntil(OnlineModel.lite),
        DateTime.utc(2026, 11, 25, 8));

    // After the reset Gemini is asked again.
    gemini.reply = (_) => (status: 200, body: _answer());
    now = DateTime.utc(2026, 11, 25, 8, 1);
    expect(await _scan(online), isNull);
    expect(gemini.asked, hasLength(2));
  });

  test('a per-minute 429 only pauses for the delay it gives', () async {
    final gemini = _Gemini((_) => (status: 429, body: _perMinute));
    var now = evening;
    final online = _recognizer(gemini, () => now);
    await online.setEnabled(true, consent: true);

    expect(await _scan(online), OnlineFailure.quota);
    now = now.add(const Duration(seconds: 30));
    expect(await _scan(online), OnlineFailure.quota);
    expect(gemini.asked, hasLength(1));

    now = now.add(const Duration(seconds: 8));
    gemini.reply = (_) => (status: 200, body: _answer());
    expect(await _scan(online), isNull);
    expect(gemini.asked, hasLength(2));
  });

  test('the pause is kept when the app is opened again', () async {
    final gemini = _Gemini((_) => (status: 429, body: _daily));
    final first = _recognizer(gemini, () => evening);
    await first.setEnabled(true, consent: true);
    expect(await _scan(first), OnlineFailure.quota);

    final reopened = _recognizer(
        gemini,
        () => evening.add(
              const Duration(hours: 1),
            ));
    await reopened.load();
    expect(reopened.enabled, isTrue);
    expect(await _scan(reopened), OnlineFailure.quota);
    expect(gemini.asked, hasLength(1));
  });

  test('each model has its own quota', () async {
    final gemini = _Gemini((model) => model == strongModel.id
        ? (status: 429, body: _daily)
        : (status: 200, body: _answer()));
    final online = _recognizer(gemini, () => evening);
    await online.setEnabled(true, consent: true);
    await online.setModel(OnlineModel.strong);

    expect(await _scan(online), OnlineFailure.quota);
    expect(await _scan(online), OnlineFailure.quota);
    expect(gemini.asked, [strongModel.id]);

    await online.setModel(OnlineModel.lite);
    expect(await _scan(online), isNull);
    expect(gemini.asked, [strongModel.id, liteModel.id]);
  });
}
