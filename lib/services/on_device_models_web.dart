import 'food_detector_base.dart';
import 'food_recognizer.dart';

/// No dish model on the web.
Future<FoodRecognizer> loadOnDeviceRecognizer() async =>
    const NoModelRecognizer();

/// No plate detector on the web.
Future<FoodDetector> loadOnDeviceDetector() async => const NoFoodDetector();
