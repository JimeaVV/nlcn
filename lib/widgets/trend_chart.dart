import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../l10n/l10n.dart';

/// One value at one time.
class TrendPoint {
  const TrendPoint(this.time, this.value);

  final DateTime time;
  final double value;
}

/// A small local line chart over time, for body weight and exercise
/// progress (CR-P1). [semanticsLabel] says what it shows; the data stays
/// listed next to it for screen readers.
class TrendChart extends StatelessWidget {
  const TrendChart({
    super.key,
    required this.points,
    required this.unit,
    required this.semanticsLabel,
    this.decimals = 1,
    this.minRange = .5,
  });

  /// In time order.
  final List<TrendPoint> points;

  /// Shown after each value on the axis, e.g. kg.
  final String unit;
  final String semanticsLabel;
  final int decimals;

  /// The least room above and below the values, so a flat line is not
  /// drawn at the edge.
  final double minRange;

  @override
  Widget build(BuildContext context) {
    if (points.isEmpty) return const SizedBox.shrink();
    final colors = Theme.of(context).colorScheme;
    return Semantics(
      // Its own node: otherwise the label can merge into a neighbour's.
      container: true,
      image: true,
      label: semanticsLabel,
      child: ExcludeSemantics(
        child: SizedBox(
          width: double.infinity,
          height: 180,
          child: CustomPaint(
            painter: _TrendPainter(
              points,
              formatValue: (value) =>
                  context.formatNumber(value, decimals: decimals),
              unit: unit,
              minRange: minRange,
              lineColor: colors.primary,
              labelColor: colors.onSurfaceVariant,
              gridColor: colors.outlineVariant,
              // The app's font, growing with the system text size.
              labelStyle: Theme.of(context).textTheme.bodySmall,
              textScaler: MediaQuery.textScalerOf(context),
            ),
          ),
        ),
      ),
    );
  }
}

class _TrendPainter extends CustomPainter {
  _TrendPainter(
    this.points, {
    required this.formatValue,
    required this.unit,
    required this.minRange,
    required this.lineColor,
    required this.labelColor,
    required this.gridColor,
    this.labelStyle,
    this.textScaler = TextScaler.noScaling,
  });

  final List<TrendPoint> points;
  final String Function(double) formatValue;
  final String unit;
  final double minRange;
  final Color lineColor;
  final Color labelColor;
  final Color gridColor;
  final TextStyle? labelStyle;
  final TextScaler textScaler;

  TextPainter _text(String value) => TextPainter(
        text: TextSpan(
          text: value,
          style: (labelStyle ?? const TextStyle())
              .copyWith(color: labelColor, fontSize: 11),
        ),
        textDirection: TextDirection.ltr,
        textScaler: textScaler,
      )..layout();

  @override
  void paint(Canvas canvas, Size size) {
    if (points.isEmpty || size.width < 100) return;
    final lowest = points.map((p) => p.value).reduce(math.min);
    final highest = points.map((p) => p.value).reduce(math.max);
    final margin = math.max((highest - lowest) * .15, minRange);
    final lower = math.max(0.0, lowest - margin);
    final upper = highest + margin;
    final firstTime = points.first.time.millisecondsSinceEpoch;
    final timeRange = points.last.time.millisecondsSinceEpoch - firstTime;

    // Labels are measured first, so large system text widens the left
    // margin and lowers the dates instead of drawing over the chart.
    final valueLabels = [
      for (var index = 0; index < 3; index++)
        _text('${formatValue(upper - (upper - lower) * index / 2)} $unit'),
    ];
    final firstDate = _text(formatDate(points.first.time));
    final lastDate = _text(formatDate(points.last.time));
    final left = valueLabels.map((label) => label.width).reduce(math.max) + 8;
    final top = valueLabels.first.height / 2;
    final right = size.width - 4;
    final bottom = size.height - firstDate.height - 8;

    final grid = Paint()
      ..color = gridColor
      ..strokeWidth = 1;
    for (var index = 0; index < 3; index++) {
      final y = top + (bottom - top) * index / 2;
      canvas.drawLine(Offset(left, y), Offset(right, y), grid);
      final label = valueLabels[index];
      label.paint(canvas, Offset(0, y - label.height / 2));
    }

    final offsets = points.map((point) {
      final fraction = timeRange == 0
          ? .5
          : (point.time.millisecondsSinceEpoch - firstTime) / timeRange;
      return Offset(
        left + (right - left) * fraction,
        bottom - (point.value - lower) / (upper - lower) * (bottom - top),
      );
    }).toList(growable: false);
    final line = Paint()
      ..color = lineColor
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke;
    final path = Path()..moveTo(offsets.first.dx, offsets.first.dy);
    for (final offset in offsets.skip(1)) {
      path.lineTo(offset.dx, offset.dy);
    }
    canvas.drawPath(path, line);
    final dot = Paint()..color = lineColor;
    for (final offset in offsets) {
      canvas.drawCircle(offset, 3.5, dot);
    }
    final dateTop = bottom + 6;
    firstDate.paint(canvas, Offset(left, dateTop));
    final lastLeft = right - lastDate.width;
    if (timeRange != 0 && lastLeft >= left + firstDate.width + 12) {
      lastDate.paint(canvas, Offset(lastLeft, dateTop));
    }
  }

  @override
  bool shouldRepaint(covariant _TrendPainter oldDelegate) =>
      oldDelegate.points != points ||
      oldDelegate.unit != unit ||
      oldDelegate.lineColor != lineColor ||
      oldDelegate.labelColor != labelColor ||
      oldDelegate.gridColor != gridColor ||
      oldDelegate.labelStyle != labelStyle ||
      oldDelegate.textScaler != textScaler;
}
