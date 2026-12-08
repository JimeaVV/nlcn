// Reproduces CR-C2 on the original build (tag baotri-goc).
// Copy into test/ and run: flutter test test/cr_c2_quota_test.dart
// Expected on the original build: FAILS, because every scan after a 429
// still sends a request that Gemini is known to refuse until its quota resets.
// Outside test/, the analyzer does not know this file is a test.
// ignore_for_file: invalid_use_of_visible_for_testing_member
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:optifit/services/online_recognizer.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('CR-C2: after a 429 the next scans do not call Gemini again', () async {
    final classes = [
      for (final line
          in File('assets/models/detector_classes.txt').readAsLinesSync())
        if (line.trim().isNotEmpty) line.trim(),
    ];
    var requests = 0;
    final online = OnlineRecognizer(
      apiKey: 'test-key',
      spec: OnlineSpec.parse(
          File('assets/models/online_classes.json').readAsStringSync(),
          classes),
      readPhoto: (_) async => Uint8List.fromList([1, 2, 3]),
      timeout: const Duration(milliseconds: 50),
      retryDelays: const [Duration.zero, Duration.zero],
      post: (url, headers, body) async {
        requests++;
        return (
          status: 429,
          body: '{"error":{"message":"20 requests per day"}}',
        );
      },
    );
    await online.setEnabled(true, consent: true);

    // Five scans in a row on the same day.
    for (var scan = 0; scan < 5; scan++) {
      await expectLater(
          online.recognize('plate.jpg'),
          throwsA(isA<OnlineScanException>()
              .having((error) => error.kind, 'kind', OnlineFailure.quota)));
    }

    // Only the first scan should reach Gemini; the quota is known to be gone.
    expect(requests, 1, reason: 'requests sent after the quota ran out');
  });
}
