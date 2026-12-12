/// The on-device models (TFLite), or none on the web: tflite_flutter needs
/// dart:ffi, which the web build does not have. There, scans use the online
/// relay or are logged by hand (docs/WEB_VERCEL.md).
library;

export 'on_device_models_native.dart'
    if (dart.library.js_interop) 'on_device_models_web.dart';
