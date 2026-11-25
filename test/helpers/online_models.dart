import 'dart:convert';
import 'dart:io';

import 'package:optifit/services/online_recognizer.dart';

/// The Gemini models as assets/models/online_classes.json names them, so a
/// new Gemini model changes that file and not the tests (CR-A2).
final Map<OnlineModel, OnlineModelInfo> testOnlineModels = () {
  final json =
      jsonDecode(File('assets/models/online_classes.json').readAsStringSync())
          as Map<String, dynamic>;
  final models = json['models'] as Map<String, dynamic>;
  return {
    for (final model in OnlineModel.values)
      model: OnlineModelInfo.parse(models[model.name] as Map<String, dynamic>),
  };
}();

OnlineModelInfo get liteModel => testOnlineModels[OnlineModel.lite]!;
OnlineModelInfo get strongModel => testOnlineModels[OnlineModel.strong]!;
