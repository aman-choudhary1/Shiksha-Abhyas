import 'package:flutter/widgets.dart';

/// Makes sizes follow the device, so the app looks right on a small phone,
/// a big phone and a tablet.
///
/// Reference design: a 390 px wide phone, where [rs] is 1.0.
extension ResponsiveContext on BuildContext {
  /// Width of the app area (the app is centred and at most 720 px wide).
  double get screenWidth => MediaQuery.sizeOf(this).width;

  /// The user's system text size (1.0 = normal).
  double get textScale => MediaQuery.textScalerOf(this).scale(1.0);

  /// Width factor: about 0.9 on a tiny phone, 1.0 on a normal one, and up to
  /// 1.18 on large screens.
  double get rs => (screenWidth / 390).clamp(0.88, 1.18);

  /// [value] scaled to this device.
  double sz(double value) => value * rs;

  /// Height for a box that holds text: a fixed part (icons, padding) plus a
  /// text part that follows the system text size. It grows on bigger screens
  /// but never shrinks below the design size, so the contents always fit.
  double fit(double fixed, double text) {
    final grow = rs < 1.0 ? 1.0 : rs;
    return (fixed + text * textScale) * grow;
  }

  /// Number of columns for cards: 2 on phones, 3 on wide screens.
  int get cardColumns => screenWidth >= 600 ? 3 : 2;
}
