// Boxes and labels drawn over the scanned photo (CR-V3, split from
// scan_result_screen.dart).

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/cyber_theme.dart';
import '../../l10n/l10n.dart';
import '../../models/plate_detection.dart';

/// Where each box's label goes on a photo of [area], so labels do not cover
/// each other. Boxes are taken in [order] (best score first) and each label
/// gets the first free spot: inside the top edge, above the box, inside the
/// bottom edge, top right, then below. With no free spot it takes the one
/// it overlaps least.
@visibleForTesting
List<Rect> placeBoxLabels({
  required List<Rect> boxes,
  required List<Size> labels,
  required Size area,
  required List<int> order,
}) {
  Rect fit(Offset at, Size label) => Rect.fromLTWH(
        at.dx.clamp(0, math.max(0, area.width - label.width)).toDouble(),
        at.dy.clamp(0, math.max(0, area.height - label.height)).toDouble(),
        label.width,
        label.height,
      );
  final placed = List<Rect?>.filled(boxes.length, null);
  final taken = <Rect>[];
  double overlap(Rect spot) => taken.fold(0.0, (total, other) {
        final both = spot.intersect(other.inflate(2));
        return both.width > 0 && both.height > 0
            ? total + both.width * both.height
            : total;
      });
  for (final i in order) {
    final box = boxes[i];
    final label = labels[i];
    final spots = [
      fit(box.topLeft, label),
      fit(Offset(box.left, box.top - label.height), label),
      fit(Offset(box.left, box.bottom - label.height), label),
      fit(Offset(box.right - label.width, box.top), label),
      fit(box.bottomLeft, label),
    ];
    final spot = spots.firstWhere((spot) => overlap(spot) == 0,
        orElse: () => spots.reduce((a, b) => overlap(b) < overlap(a) ? b : a));
    placed[i] = spot;
    taken.add(spot);
  }
  return [for (final spot in placed) spot!];
}

/// A box around each food the detector found, with its name. The photo is
/// shown cropped to fill its frame, so the boxes are cropped the same way.
class DetectionBoxes extends StatelessWidget {
  const DetectionBoxes({super.key, required this.detection});

  final PlateDetection detection;

  @override
  Widget build(BuildContext context) {
    // Short names fit small boxes: "Trứng", not "Trứng kho / trứng luộc".
    final name = context.l10n.detectorClassName;
    return Semantics(
      label: context.l10n.scanBoxesLabel(detection.codes.map(name).join(', ')),
      child: ExcludeSemantics(
        child: CustomPaint(
          key: const ValueKey('scan-boxes'),
          painter: _BoxesPainter(
            detection: detection,
            names: {for (final code in detection.codes) code: name(code)},
            colour: CyberColors.cyan,
            labelStyle: DefaultTextStyle.of(context).style.copyWith(
                color: CyberColors.background,
                fontSize: 12,
                fontWeight: FontWeight.w700),
            textScaler: MediaQuery.textScalerOf(context),
          ),
        ),
      ),
    );
  }
}

class _BoxesPainter extends CustomPainter {
  _BoxesPainter({
    required this.detection,
    required this.names,
    required this.colour,
    required this.labelStyle,
    required this.textScaler,
  });

  final PlateDetection detection;
  final Map<String, String> names;
  final Color colour;

  /// The app's font, so Vietnamese names draw on the photo.
  final TextStyle labelStyle;
  final TextScaler textScaler;

  @override
  void paint(Canvas canvas, Size size) {
    if (detection.width <= 0 || detection.height <= 0) return;
    // BoxFit.cover: scaled to fill, centred, the overflow cut off.
    final scale = size.width / detection.width > size.height / detection.height
        ? size.width / detection.width
        : size.height / detection.height;
    final shown = Size(detection.width * scale, detection.height * scale);
    final offset = Offset(
        (size.width - shown.width) / 2, (size.height - shown.height) / 2);
    final stroke = Paint()
      ..color = colour
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5;
    canvas.save();
    canvas.clipRect(Offset.zero & size);
    final boxes = [
      for (final food in detection.foods)
        Rect.fromLTRB(
          offset.dx + food.box.left * shown.width,
          offset.dy + food.box.top * shown.height,
          offset.dx + food.box.right * shown.width,
          offset.dy + food.box.bottom * shown.height,
        ),
    ];
    // Every box first, so no box line runs over a label drawn before it.
    for (final box in boxes) {
      canvas.drawRRect(
          RRect.fromRectAndRadius(box, const Radius.circular(8)), stroke);
    }
    final texts = [
      for (final (i, food) in detection.foods.indexed)
        _labelFor(food, boxes[i], size),
    ];
    final spots = placeBoxLabels(
      boxes: boxes,
      labels: [for (final text in texts) Size(text.width + 8, text.height + 4)],
      area: size,
      order: [
        for (final (i, _) in detection.foods.indexed) i,
      ]..sort((a, b) =>
          detection.foods[b].score.compareTo(detection.foods[a].score)),
    );
    final fill = Paint()..color = colour;
    for (final (i, text) in texts.indexed) {
      canvas.drawRRect(
          RRect.fromRectAndRadius(spots[i], const Radius.circular(6)), fill);
      text.paint(canvas, spots[i].topLeft + const Offset(4, 2));
    }
    canvas.restore();
  }

  /// "Cơm 94%", or the name alone when both do not fit. A label may be
  /// wider than a narrow box, up to 120 px, so short names are not cut.
  TextPainter _labelFor(DetectedFood food, Rect box, Size size) {
    final room =
        math.min(size.width - 8, math.max(120.0, box.width - 8)).toDouble();
    TextPainter label(String text) => TextPainter(
          text: TextSpan(text: text, style: labelStyle),
          textDirection: TextDirection.ltr,
          textScaler: textScaler,
          maxLines: 1,
          ellipsis: '…',
        )..layout(maxWidth: room);
    final name = names[food.code] ?? '';
    final text = label('$name ${(food.score * 100).round()}%');
    return text.didExceedMaxLines ? label(name) : text;
  }

  @override
  bool shouldRepaint(_BoxesPainter old) =>
      old.detection != detection ||
      old.colour != colour ||
      old.labelStyle != labelStyle ||
      old.textScaler != textScaler;
}
