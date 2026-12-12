import 'food_detector.dart';
import 'food_recognizer.dart';
import 'tflite_food_recognizer.dart';

/// The bundled dish model; its interpreter opens on the first photo.
Future<FoodRecognizer> loadOnDeviceRecognizer() => loadFoodRecognizer();

/// The bundled plate detector, with the meat classifier when it ships.
Future<FoodDetector> loadOnDeviceDetector() => loadFoodDetector();
