import '../models/plate_detection.dart';
import 'model_paths.dart';

/// Where the optional plate detector ships (docs/MODEL_CONTRACT.md §7).
const detectorAsset = '$modelFolder/detector.tflite';

/// How long a scan waits for the detector before it goes on with the dish
/// model alone. A run takes well under a second; a model the runtime cannot
/// execute fails inside tflite_flutter's isolate and never answers at all.
const detectorTimeout = Duration(seconds: 8);

/// Finds each food on a photo of a plate.
abstract interface class FoodDetector {
  /// False when no detector is bundled; scanning then uses the dish model
  /// alone.
  bool get isAvailable;

  Future<PlateDetection> detect(String imagePath);
}

class NoFoodDetector implements FoodDetector {
  const NoFoodDetector();

  @override
  bool get isAvailable => false;

  @override
  Future<PlateDetection> detect(String imagePath) async => PlateDetection.empty;
}
