#!/usr/bin/env bash
# The web build on Vercel (vercel.json, docs/WEB_VERCEL.md). Vercel has no
# Flutter, so installCommand clones the version CI uses into .flutter-sdk.
set -euo pipefail

FLUTTER=.flutter-sdk/bin/flutter
# Flutter unpacks its Dart SDK with unzip, which the build image may lack.
command -v unzip >/dev/null || dnf install -y unzip

"$FLUTTER" config --no-analytics >/dev/null
"$FLUTTER" --version
"$FLUTTER" pub get
"$FLUTTER" build web --release

# The web build runs no on-device model (lib/services/on_device_models.dart):
# leave the 36 MB of TFLite files out of the site.
rm -f build/web/assets/assets/models/*.tflite
du -sh build/web
