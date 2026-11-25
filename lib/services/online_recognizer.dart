import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:image/image.dart' as img;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

import 'tflite_food_recognizer.dart' show modelFolder;

/// True only in dev test builds, made with
/// `flutter build apk --dart-define=ONLINE_MODE=true`; other builds (CI,
/// release) have no online mode at all. The Gemini key is not part of any
/// build (CR-A1, docs/bao_tri): anyone with the APK could read it out. The
/// tester pastes it in Settings, and Android keeps it encrypted.
const onlineModeBuild = bool.fromEnvironment('ONLINE_MODE');

/// Whether [key] looks like a Google API key as AI Studio makes it.
bool looksLikeGeminiKey(String key) =>
    RegExp(r'^AIza[0-9A-Za-z_\-]{35}$').hasMatch(key.trim());

/// Where the pasted Gemini key is kept; tests swap in a fake.
abstract class OnlineKeyStore {
  Future<String?> read();

  /// Saves [key], or forgets the saved one when null.
  Future<void> write(String? key);
}

/// The key in Android's encrypted storage (a Keystore key), outside the
/// app's settings and its backups.
class SecureOnlineKeyStore implements OnlineKeyStore {
  const SecureOnlineKeyStore();

  static const _storage = FlutterSecureStorage();
  static const _name = 'gemini_api_key';

  @override
  Future<String?> read() => _storage.read(key: _name);

  @override
  Future<void> write(String? key) => key == null
      ? _storage.delete(key: _name)
      : _storage.write(key: _name, value: key);
}

/// The model, instructions and class descriptions, shared with
/// tool/eval/gemini_compare.py so the app asks what was measured.
const onlineSpecAsset = '$modelFolder/online_classes.json';

/// Gemini Flash-Lite answered in 2.4 s (median) on the test photos; past
/// this the detector's plate is used.
const onlineTimeout = Duration(seconds: 8);

/// How long to wait before asking an overloaded model again. Gemini's 503
/// often comes back within a second, so a short wait can still find room.
const onlineRetryDelays = [Duration(seconds: 1), Duration(seconds: 3)];

/// A try with less time left than this is not started: Flash-Lite's median
/// answer took 2.4 s.
const onlineMinAttempt = Duration(seconds: 4);

/// After a 429 that says neither "per day" nor how long to wait, scans skip
/// Gemini for this long. Short, so a per-minute limit does not block a day.
const onlineQuotaPause = Duration(minutes: 1);

/// When scans may ask Gemini again after the 429 whose body is [body]
/// (CR-C2, docs/bao_tri). Google's error lists the quota that ran out
/// (`QuotaFailure`) and may say how long to wait (`RetryInfo`):
/// - a per-day quota resets at midnight Pacific time;
/// - otherwise the `retryDelay` it gives;
/// - otherwise [onlineQuotaPause].
DateTime quotaResumesAt(String body, DateTime now) {
  Object? details;
  try {
    details = ((jsonDecode(body) as Map)['error'] as Map?)?['details'];
  } catch (_) {}
  var daily = false;
  Duration? retry;
  for (final detail in details is List ? details.whereType<Map>() : <Map>[]) {
    final violations = detail['violations'];
    for (final violation
        in violations is List ? violations.whereType<Map>() : <Map>[]) {
      if ('${violation['quotaId']}'.contains('PerDay')) daily = true;
    }
    final delay = RegExp(r'^(\d+(?:\.\d+)?)s$')
        .firstMatch('${detail['retryDelay'] ?? ''}');
    if (delay != null) {
      retry =
          Duration(milliseconds: (double.parse(delay.group(1)!) * 1000).ceil());
    }
  }
  if (daily) return nextPacificMidnight(now);
  return now.add(retry ?? onlineQuotaPause);
}

/// The first midnight in Los Angeles after [now], when Gemini's daily free
/// quota resets, in UTC.
DateTime nextPacificMidnight(DateTime now) {
  if (!tz.timeZoneDatabase.isInitialized) tz_data.initializeTimeZones();
  final la = tz.getLocation('America/Los_Angeles');
  final there = tz.TZDateTime.from(now, la);
  final midnight = tz.TZDateTime(la, there.year, there.month, there.day + 1);
  return DateTime.fromMillisecondsSinceEpoch(midnight.millisecondsSinceEpoch,
      isUtc: true);
}

/// The two kinds of Gemini model a dev test build can use. Which Gemini
/// model each one is, its name and its note come from "models" in
/// [onlineSpecAsset] (CR-A2, docs/bao_tri), so a new Gemini model changes
/// that file only. [lite] is the measured one
/// (docs/QUA_TRINH_THUC_HIEN.md, 2026-11-02); [strong] thinks before
/// answering, so it is given longer.
enum OnlineModel {
  lite(onlineTimeout, Duration(seconds: 20)),
  strong(Duration(seconds: 20), Duration(seconds: 30));

  const OnlineModel(this.timeout, this.totalWait);

  /// How long one try may take.
  final Duration timeout;

  /// How long a scan may wait in all, retries and fallback included.
  final Duration totalWait;

  /// The kind saved in settings. Builds before CR-A2 saved the Gemini id.
  static OnlineModel fromSaved(String? saved) {
    for (final model in values) {
      if (model.name == saved) return model;
    }
    if (saved != null &&
        saved.startsWith('gemini') &&
        !saved.contains('lite')) {
      return strong;
    }
    return lite;
  }
}

/// One Gemini model as [onlineSpecAsset] describes it.
class OnlineModelInfo {
  const OnlineModelInfo({
    required this.id,
    required this.name,
    required this.short,
    required this.measured,
    this.thinkingLevel,
    this.note = const {},
  });

  factory OnlineModelInfo.parse(Map<String, dynamic> json) => OnlineModelInfo(
        id: json['id'] as String,
        name: json['name'] as String,
        short: json['short'] as String,
        measured: json['measured'] as bool? ?? false,
        thinkingLevel: json['thinking_level'] as String?,
        note: {
          for (final MapEntry(:key, :value)
              in ((json['note'] as Map?) ?? const {}).entries)
            '$key': '$value',
        },
      );

  /// What the API is asked for, e.g. `gemini-3.5-flash-lite`.
  final String id;

  /// Shown in sentences ("Gemini Lite 3.5") and on chips ("Lite 3.5").
  final String name;
  final String short;

  /// Whether its numbers were measured on the test photos.
  final bool measured;
  final String? thinkingLevel;

  /// What it is like, by language code.
  final Map<String, String> note;

  String noteIn(String language) => note[language] ?? note['en'] ?? '';
}

/// The long side of the photo that is sent.
const onlineMaxSide = 1024;

final _endpoint =
    Uri.parse('https://generativelanguage.googleapis.com/v1beta/interactions');

/// The prompt and answer schema built from [onlineSpecAsset] and the
/// detector classes, exactly as tool/eval/gemini_compare.py builds them.
class OnlineSpec {
  const OnlineSpec({
    required this.models,
    required this.prompt,
    required this.schema,
    required this.classes,
    required this.other,
  });

  factory OnlineSpec.parse(String json, List<String> classes) {
    final spec = jsonDecode(json) as Map<String, dynamic>;
    final other = spec['other'] as Map<String, dynamic>;
    final otherId = other['id'] as String;
    final described = spec['classes'] as Map<String, dynamic>;
    // Exactly the detector's classes, as tool/eval/gemini_compare.py checks.
    final missing = classes.where((code) => !described.containsKey(code));
    final extra = described.keys.where((code) => !classes.contains(code));
    if (missing.isNotEmpty || extra.isNotEmpty) {
      throw FormatException('$onlineSpecAsset does not match the detector '
          'classes: missing ${missing.join(', ')}; extra ${extra.join(', ')}');
    }
    final models = spec['models'] as Map<String, dynamic>;
    final unknown = OnlineModel.values.where((m) => models[m.name] == null);
    if (unknown.isNotEmpty) {
      throw FormatException('$onlineSpecAsset has no model for '
          '${unknown.map((m) => m.name).join(', ')}');
    }
    final prompt = [
      for (final line in spec['instructions'] as List)
        (line as String).replaceAll('{other}', otherId),
      for (final code in classes)
        '- $code: ${described[code]['vi']} / ${described[code]['en']}',
      '- $otherId: ${other['vi']} / ${other['en']}',
    ].join('\n');
    return OnlineSpec(
      models: {
        for (final model in OnlineModel.values)
          model:
              OnlineModelInfo.parse(models[model.name] as Map<String, dynamic>),
      },
      prompt: prompt,
      classes: classes,
      other: otherId,
      schema: {
        'type': 'object',
        'properties': {
          'foods': {
            'type': 'array',
            'items': {
              'type': 'object',
              'properties': {
                'class': {
                  'type': 'string',
                  'enum': [...classes, otherId],
                },
                'name': {
                  'type': 'string',
                  'description': 'what the food is, in a few words',
                },
                'grams': {'type': 'number'},
              },
              'required': ['class', 'name', 'grams'],
            },
          },
        },
        'required': ['foods'],
      },
    );
  }

  static Future<OnlineSpec> load(AssetBundle bundle) async =>
      OnlineSpec.parse(await bundle.loadString(onlineSpecAsset), [
        for (final line
            in (await bundle.loadString('$modelFolder/detector_classes.txt'))
                .split('\n'))
          if (line.trim().isNotEmpty) line.trim(),
      ]);

  final Map<OnlineModel, OnlineModelInfo> models;

  /// The measured model, which tool/eval/gemini_compare.py asks by default.
  String get model => models[OnlineModel.lite]!.id;
  final String prompt;
  final Map<String, dynamic> schema;
  final List<String> classes;

  /// The class for food outside [classes].
  final String other;
}

/// One food Gemini named.
class OnlineFood {
  const OnlineFood({required this.code, required this.name, this.grams});

  /// A detector class, or [OnlineSpec.other].
  final String code;

  /// What Gemini called it, in English.
  final String name;

  /// Gemini's guess, not yet checked against weighed food, so the plate
  /// does not use it (docs/CHE_DO_ONLINE.md §3).
  final double? grams;
}

/// What Gemini saw on one photo.
class OnlineScan {
  const OnlineScan({
    required this.foods,
    required this.classes,
    required this.models,
    this.model = OnlineModel.lite,
    OnlineModel? asked,
  }) : asked = asked ?? model;

  final List<OnlineFood> foods;
  final List<String> classes;

  /// The model that answered. Only the lite one was measured, so
  /// the screen says which one this was.
  final OnlineModel model;

  /// The model the user picked, when overload made another one answer.
  final OnlineModel asked;

  /// Names and notes of the models, from [OnlineSpec.models].
  final Map<OnlineModel, OnlineModelInfo> models;

  OnlineModelInfo get modelInfo => models[model]!;
  OnlineModelInfo get askedInfo => models[asked]!;

  bool get fellBack => model != asked;

  /// The detector classes named, each once, in Gemini's order.
  List<String> get codes => [
        for (final (i, food) in foods.indexed)
          if (classes.contains(food.code) &&
              foods.take(i).every((earlier) => earlier.code != food.code))
            food.code,
      ];

  /// Gemini's gram guess for each detector class it named, when it gave
  /// one. Not checked against weighed food, so the plate only offers it
  /// (CR-P3, docs/bao_tri).
  Map<String, double> get estimatedGrams => {
        for (final food in foods.reversed)
          if (classes.contains(food.code) && (food.grams ?? 0) > 0)
            food.code: food.grams!,
      };

  /// Foods outside the classes: shown by name only, with no nutrition.
  List<String> get otherNames => [
        for (final food in foods)
          if (!classes.contains(food.code) && food.name.isNotEmpty) food.name,
      ];

  /// Reads Gemini's answer: the JSON text of its output, wherever the
  /// response keeps it. Unknown classes count as other food.
  factory OnlineScan.fromResponse(
    String body,
    OnlineSpec spec, {
    OnlineModel model = OnlineModel.lite,
    OnlineModel? asked,
  }) {
    String? answer(Object? node) {
      if (node is Map) {
        final text = node['text'];
        if (text is String && text.contains('"foods"')) return text;
        node = node.values.toList();
      }
      if (node is List) {
        for (final item in node) {
          final found = answer(item);
          if (found != null) return found;
        }
      }
      return null;
    }

    final text = answer(jsonDecode(body));
    if (text == null) throw const FormatException('No answer in the response');
    final foods = (jsonDecode(text) as Map<String, dynamic>)['foods'] as List;
    return OnlineScan(
      model: model,
      asked: asked,
      models: spec.models,
      classes: spec.classes,
      foods: [
        for (final food in foods.whereType<Map<String, dynamic>>())
          OnlineFood(
            code: food['class'] is String ? food['class'] as String : '',
            name: food['name'] is String ? (food['name'] as String).trim() : '',
            grams: (food['grams'] as num?)?.toDouble(),
          ),
      ],
    );
  }
}

/// Why no online answer came: the screen then uses the detector's plate.
enum OnlineFailure {
  offline,
  timeout,

  /// HTTP 503: the model has no room right now.
  busy,

  /// HTTP 429: the calls are used up, so asking again before the quota
  /// resets cannot help. Later scans skip Gemini until then.
  quota,
  failed;

  /// Overload passes, so these are worth another try or another model.
  bool get mayPass => this == timeout || this == busy;
}

class OnlineScanException implements Exception {
  const OnlineScanException(this.kind, [this.detail = '']);

  final OnlineFailure kind;
  final String detail;

  @override
  String toString() => 'OnlineScanException(${kind.name}) $detail';
}

typedef OnlinePost = Future<({int status, String body})> Function(
    Uri url, Map<String, String> headers, List<int> body);

/// The photo as sent: upright, at most [onlineMaxSide] px, and re-encoded
/// without EXIF, so no location or camera data leaves the phone.
Uint8List prepareOnlinePhoto(Uint8List encoded) {
  final decoded = img.decodeImage(encoded);
  if (decoded == null) throw const FormatException('Not an image');
  var photo = img.bakeOrientation(decoded);
  if (math.max(photo.width, photo.height) > onlineMaxSide) {
    photo = photo.width >= photo.height
        ? img.copyResize(photo, width: onlineMaxSide)
        : img.copyResize(photo, height: onlineMaxSide);
  }
  photo.exif = img.ExifData();
  return img.encodeJpg(photo, quality: 90);
}

Future<({int status, String body})> _httpPost(
    Uri url, Map<String, String> headers, List<int> body) async {
  final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
  try {
    final request = await client.postUrl(url);
    headers.forEach(request.headers.set);
    request.add(body);
    final response = await request.close();
    return (
      status: response.statusCode,
      body: await response.transform(utf8.decoder).join(),
    );
  } finally {
    client.close(force: true);
  }
}

/// Optional online recognition with Gemini, for test builds only
/// (docs/CHE_DO_ONLINE.md). Off by default; a photo is sent only when the
/// tester saved a key and turned it on after agreeing to send photos.
class OnlineRecognizer extends ChangeNotifier {
  /// [apiKey] stands in for a saved key, in tests and screenshots.
  OnlineRecognizer({
    String? apiKey,
    bool? onlineBuild,
    OnlineKeyStore keyStore = const SecureOnlineKeyStore(),
    OnlinePost? post,
    AssetBundle? bundle,
    OnlineSpec? spec,
    Future<Uint8List> Function(String imagePath)? readPhoto,
    Duration? timeout,
    Duration? totalWait,
    this.retryDelays = onlineRetryDelays,
    DateTime Function()? clock,
  })  : _key = apiKey?.trim() ?? '',
        _keyGiven = apiKey != null,
        onlineBuild =
            onlineBuild ?? (onlineModeBuild || (apiKey?.isNotEmpty ?? false)),
        _keyStore = keyStore,
        _now = clock ?? DateTime.now,
        _timeout = timeout,
        _totalWait = totalWait,
        _post = post ?? _httpPost,
        _bundle = bundle,
        _spec = spec == null ? null : Future.value(spec),
        _loadedSpec = spec,
        _readPhoto = readPhoto ?? _preparedPhoto;

  static final instance = OnlineRecognizer();

  static Future<Uint8List> _preparedPhoto(String imagePath) async =>
      compute(prepareOnlinePhoto, await File(imagePath).readAsBytes());

  static const _enabledKey = 'online_recognition';
  static const _consentKey = 'online_consent';
  static const _modelKey = 'online_model';
  static String _quotaKey(OnlineModel model) =>
      'online_quota_until_${model.name}';

  /// Raised when the consent text changes, so it is asked again.
  static const consentVersion = 1;

  /// True in builds with the online mode; see [onlineModeBuild].
  final bool onlineBuild;
  final OnlineKeyStore _keyStore;
  final bool _keyGiven;
  String _key;

  /// How long one try may take; the model's own time unless set.
  Duration get timeout => _timeout ?? _model.timeout;
  final Duration? _timeout;

  /// Past this the detector's plate is used; the model's own time unless set.
  final Duration? _totalWait;

  /// The waits before each retry of an overloaded model.
  final List<Duration> retryDelays;
  final OnlinePost _post;
  final AssetBundle? _bundle;
  final Future<Uint8List> Function(String) _readPhoto;
  Future<OnlineSpec>? _spec;
  OnlineSpec? _loadedSpec;
  bool _enabled = false;
  bool _consented = false;
  bool _loaded = false;
  OnlineModel _model = OnlineModel.values.first;
  final DateTime Function() _now;

  /// Per model, when its quota resets after a 429; kept across restarts.
  final Map<OnlineModel, DateTime> _quotaUntil = {};

  /// When [model] may be asked again, or null when it may be asked now.
  DateTime? quotaPausedUntil(OnlineModel model) {
    final until = _quotaUntil[model];
    if (until == null || !_now().isBefore(until)) return null;
    return until;
  }

  Future<void> _pauseQuota(OnlineModel model, DateTime until) async {
    _quotaUntil[model] = until;
    debugPrint('${model.name} quota used up, no requests until $until');
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setInt(_quotaKey(model), until.millisecondsSinceEpoch);
    } catch (error) {
      debugPrint('Quota pause not saved: $error');
    }
  }

  /// The model scans are sent to; the measured one until the user picks.
  OnlineModel get model => _model;

  /// Which Gemini model [model] is, once [load] read [onlineSpecAsset].
  OnlineModelInfo? info(OnlineModel model) => _loadedSpec?.models[model];

  /// False in builds without the online mode: the settings card is hidden.
  bool get available => onlineBuild;

  /// True once the tester saved a Gemini key.
  bool get hasKey => _key.isNotEmpty;

  /// The saved key's last four characters, to tell keys apart; the key
  /// itself is never shown again.
  String? get keyEnding => hasKey ? _key.substring(_key.length - 4) : null;

  bool get consented => _consented;

  /// True when scans may send their photo.
  bool get enabled => available && hasKey && _enabled && _consented;

  /// Saves the tester's Gemini key, or forgets it when [key] is null.
  /// Returns false, saving nothing, when [key] does not look like one.
  Future<bool> setKey(String? key) async {
    final trimmed = key?.trim();
    if (trimmed != null && !looksLikeGeminiKey(trimmed)) return false;
    try {
      await _keyStore.write(trimmed);
    } catch (error) {
      debugPrint('Gemini key not saved: $error');
      return false;
    }
    _key = trimmed ?? '';
    notifyListeners();
    return true;
  }

  Future<void> load() async {
    if (_loaded) return;
    _loaded = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      _enabled = prefs.getBool(_enabledKey) ?? false;
      _consented = (prefs.getInt(_consentKey) ?? 0) >= consentVersion;
      _model = OnlineModel.fromSaved(prefs.getString(_modelKey));
      for (final model in OnlineModel.values) {
        final until = prefs.getInt(_quotaKey(model));
        if (until != null) {
          _quotaUntil[model] = DateTime.fromMillisecondsSinceEpoch(until);
        }
      }
    } catch (error) {
      debugPrint('Online settings not read: $error');
    }
    if (available && !_keyGiven) {
      try {
        _key = (await _keyStore.read())?.trim() ?? '';
      } catch (error) {
        debugPrint('Gemini key not read: $error');
      }
    }
    if (available && _loadedSpec == null) {
      try {
        _loadedSpec = await (_spec ??= OnlineSpec.load(_bundle ?? rootBundle));
      } catch (error) {
        _spec = null;
        debugPrint('Online models not read: $error');
      }
    }
    notifyListeners();
  }

  /// Turning it on needs [consent] true the first time: the user agreed in
  /// the dialog that explains what is sent.
  Future<void> setEnabled(bool value, {bool consent = false}) async {
    if (value && !_consented && !consent) return;
    _enabled = value;
    if (consent) _consented = true;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_enabledKey, value);
      if (consent) await prefs.setInt(_consentKey, consentVersion);
    } catch (error) {
      debugPrint('Online settings not saved: $error');
    }
  }

  Future<void> setModel(OnlineModel model) async {
    if (model == _model) return;
    _model = model;
    notifyListeners();
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_modelKey, model.name);
    } catch (error) {
      debugPrint('Online settings not saved: $error');
    }
  }

  /// What Gemini sees on the photo. Throws [OnlineScanException]; never
  /// called unless [enabled].
  ///
  /// An overloaded model (503 or no answer in time) is asked again, then
  /// Flash-Lite answers instead. The quota and other errors are not retried.
  /// After a 429 the model is not asked again until its quota resets
  /// ([quotaResumesAt]); those scans fail with [OnlineFailure.quota] at once.
  /// Once [cancelled] returns true nothing more is sent.
  Future<OnlineScan> recognize(String imagePath,
      {bool Function()? cancelled}) async {
    if (!enabled) throw const OnlineScanException(OnlineFailure.failed, 'off');
    if (quotaPausedUntil(_model) case final until?) {
      throw OnlineScanException(
          OnlineFailure.quota, 'paused until ${until.toIso8601String()}');
    }
    final OnlineSpec spec;
    final Uint8List photo;
    try {
      spec = _loadedSpec =
          await (_spec ??= OnlineSpec.load(_bundle ?? rootBundle));
      photo = await _readPhoto(imagePath);
    } catch (error) {
      _spec = null;
      throw OnlineScanException(OnlineFailure.failed, '$error');
    }
    final asked = _model;
    final fallback = asked == OnlineModel.lite ? null : OnlineModel.lite;
    final total = _totalWait ?? asked.totalWait;
    final clock = Stopwatch()..start();
    // The time Flash-Lite needs stays free for the fallback.
    final askedUntil =
        fallback == null ? total : total - (_timeout ?? fallback.timeout);
    Future<OnlineScan> askRetrying(OnlineModel model, Duration until) async {
      for (var retries = 0;; retries++) {
        try {
          final left = until - clock.elapsed;
          final wait = _timeout ?? model.timeout;
          return await _ask(
              model, asked, spec, photo, wait < left ? wait : left);
        } on OnlineScanException catch (error) {
          final delay =
              retries < retryDelays.length ? retryDelays[retries] : null;
          if (!error.kind.mayPass ||
              delay == null ||
              until - clock.elapsed - delay < onlineMinAttempt ||
              (cancelled?.call() ?? false)) {
            rethrow;
          }
          debugPrint('${model.name} overloaded (${error.kind.name}), retrying');
          await Future<void>.delayed(delay);
          if (cancelled?.call() ?? false) rethrow;
        }
      }
    }

    try {
      return await askRetrying(asked, askedUntil);
    } on OnlineScanException catch (error) {
      if (fallback == null ||
          !error.kind.mayPass ||
          (cancelled?.call() ?? false)) {
        rethrow;
      }
      debugPrint('${asked.name} overloaded, asking ${fallback.name}');
      return askRetrying(fallback, total);
    }
  }

  /// One request to [model]; [asked] is the model the user picked.
  Future<OnlineScan> _ask(OnlineModel model, OnlineModel asked, OnlineSpec spec,
      Uint8List photo, Duration wait) async {
    final body = utf8.encode(jsonEncode({
      'model': spec.models[model]!.id,
      'input': [
        {'type': 'text', 'text': spec.prompt},
        {
          'type': 'image',
          'data': base64Encode(photo),
          'mime_type': 'image/jpeg'
        },
      ],
      'response_format': {
        'type': 'text',
        'mime_type': 'application/json',
        'schema': spec.schema,
      },
      'generation_config': {
        'seed': 0,
        if (spec.models[model]!.thinkingLevel case final level?)
          'thinking_level': level,
      },
      'store': false,
    }));
    final ({int status, String body}) response;
    try {
      response = await _post(
              _endpoint,
              {'Content-Type': 'application/json', 'x-goog-api-key': _key},
              body)
          .timeout(wait);
    } on TimeoutException {
      throw const OnlineScanException(OnlineFailure.timeout);
    } on IOException catch (error) {
      throw OnlineScanException(OnlineFailure.offline, '$error');
    }
    if (response.status == 429) {
      await _pauseQuota(model, quotaResumesAt(response.body, _now()));
      throw OnlineScanException(OnlineFailure.quota, _short(response.body));
    }
    if (response.status == 503) {
      throw OnlineScanException(OnlineFailure.busy, _short(response.body));
    }
    if (response.status != 200) {
      throw OnlineScanException(OnlineFailure.failed,
          'HTTP ${response.status}: ${_short(response.body)}');
    }
    try {
      return OnlineScan.fromResponse(response.body, spec,
          model: model, asked: asked);
    } catch (error) {
      throw OnlineScanException(OnlineFailure.failed, '$error');
    }
  }

  static String _short(String text) =>
      text.length <= 200 ? text : '${text.substring(0, 200)}…';
}
