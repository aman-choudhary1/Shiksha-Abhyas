import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

/// Flat vector scenes drawn in code (no image files), in the Teal Calm palette.
enum ArtKind {
  study,
  trophy,
  empty,
  lamp,
  cap,
  target,
  exam,
  books,
  notes,
  book,
}

class Illustration extends StatelessWidget {
  const Illustration(
    this.kind, {
    super.key,
    this.size = 160,
    this.onDark = false,
    this.blob,
  });
  final ArtKind kind;
  final double size;

  /// Softer blob colours when drawn on the navy card.
  final bool onDark;

  /// Overrides the round backdrop colour.
  final Color? blob;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: SizedBox(
        width: size,
        height: size * 0.8,
        child: CustomPaint(painter: _ArtPainter(kind, onDark, blob)),
      ),
    );
  }
}

class _ArtPainter extends CustomPainter {
  _ArtPainter(this.kind, this.onDark, this.blobColor);
  final ArtKind kind;
  final bool onDark;
  final Color? blobColor;

  static const _amber = Color(0xFFF5B83D);
  static const _rose = Color(0xFFF0707F);
  static const _sky = Color(0xFF6CB4F0);

  @override
  void paint(Canvas canvas, Size size) {
    // Work in a 200 x 160 box.
    canvas.scale(size.width / 200, size.height / 160);
    final blob = Paint()
      ..color =
          blobColor ??
          (onDark ? Colors.white.withValues(alpha: 0.75) : AppColors.tealTint);
    canvas.drawCircle(const Offset(100, 84), 66, blob);
    canvas.drawCircle(
      const Offset(34, 40),
      9,
      Paint()..color = _amber.withValues(alpha: 0.9),
    );
    canvas.drawCircle(
      const Offset(176, 120),
      6,
      Paint()..color = _rose.withValues(alpha: 0.85),
    );
    _sparkle(canvas, const Offset(168, 34), 9, AppColors.primaryEnd);
    _sparkle(canvas, const Offset(28, 112), 6, _amber);
    switch (kind) {
      case ArtKind.study:
        _study(canvas);
      case ArtKind.trophy:
        _trophy(canvas);
      case ArtKind.empty:
        _empty(canvas);
      case ArtKind.lamp:
        _lamp(canvas);
      case ArtKind.cap:
        _cap(canvas);
      case ArtKind.target:
        _target(canvas);
        _leaf(canvas, const Offset(40, 118), -0.9, 26);
        _leaf(canvas, const Offset(160, 122), 0.9, 24);
      case ArtKind.exam:
        _exam(canvas);
      case ArtKind.books:
        _books(canvas);
      case ArtKind.notes:
        _notes(canvas);
      case ArtKind.book:
        _book(canvas);
    }
  }

  RRect _r(double x, double y, double w, double h, double r) =>
      RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r));

  void _sparkle(Canvas c, Offset o, double s, Color col) {
    final p = Path()
      ..moveTo(o.dx, o.dy - s)
      ..quadraticBezierTo(o.dx, o.dy, o.dx + s, o.dy)
      ..quadraticBezierTo(o.dx, o.dy, o.dx, o.dy + s)
      ..quadraticBezierTo(o.dx, o.dy, o.dx - s, o.dy)
      ..quadraticBezierTo(o.dx, o.dy, o.dx, o.dy - s);
    c.drawPath(p, Paint()..color = col);
  }

  void _shadow(Canvas c, double cx, double w) {
    c.drawOval(
      Rect.fromCenter(center: Offset(cx, 138), width: w, height: 9),
      Paint()..color = const Color(0x1F0B1B2B),
    );
  }

  void _study(Canvas c) {
    _shadow(c, 100, 120);
    // Book stack.
    c.drawRRect(_r(48, 110, 104, 22, 6), Paint()..color = AppColors.primary);
    c.drawRRect(
      _r(48, 110, 104, 6, 3),
      Paint()..color = const Color(0x33FFFFFF),
    );
    c.drawRRect(_r(58, 90, 88, 22, 6), Paint()..color = AppColors.ink);
    c.drawRRect(_r(58, 90, 88, 6, 3), Paint()..color = const Color(0x22FFFFFF));
    c.drawRRect(_r(52, 70, 84, 22, 6), Paint()..color = _amber);
    c.drawRRect(_r(52, 70, 84, 6, 3), Paint()..color = const Color(0x33FFFFFF));
    // Page edges.
    final page = Paint()..color = Colors.white.withValues(alpha: 0.85);
    c.drawRRect(_r(130, 76, 8, 10, 2), page);
    c.drawRRect(_r(138, 96, 6, 10, 2), page);
    // Floating graph card.
    c.drawRRect(
      _r(86, 18, 76, 54, 12),
      Paint()..color = const Color(0x140B1B2B),
    );
    c.drawRRect(_r(84, 14, 76, 54, 12), Paint()..color = Colors.white);
    final bars = [
      (96.0, 26.0, AppColors.primaryEnd),
      (111.0, 36.0, AppColors.primary),
      (126.0, 30.0, _sky),
      (141.0, 44.0, _amber),
    ];
    for (final b in bars) {
      c.drawRRect(_r(b.$1, 60 - b.$2, 9, b.$2, 3), Paint()..color = b.$3);
    }
    // Pencil.
    c.save();
    c.translate(40, 98);
    c.rotate(-0.55);
    c.drawRRect(_r(0, 0, 11, 56, 3), Paint()..color = _rose);
    c.drawRRect(_r(0, 0, 11, 9, 3), Paint()..color = const Color(0xFF2B3B4B));
    final tip = Path()
      ..moveTo(0, 56)
      ..lineTo(11, 56)
      ..lineTo(5.5, 68)
      ..close();
    c.drawPath(tip, Paint()..color = const Color(0xFFF6D9A8));
    c.restore();
  }

  void _trophy(Canvas c) {
    _shadow(c, 100, 90);
    c.drawRRect(_r(78, 116, 44, 16, 5), Paint()..color = AppColors.ink);
    c.drawRect(const Rect.fromLTWH(94, 98, 12, 20), Paint()..color = _amber);
    final cup = Path()
      ..moveTo(68, 36)
      ..lineTo(132, 36)
      ..quadraticBezierTo(132, 90, 100, 98)
      ..quadraticBezierTo(68, 90, 68, 36)
      ..close();
    c.drawPath(cup, Paint()..color = _amber);
    c.drawPath(
      Path()
        ..moveTo(76, 36)
        ..lineTo(86, 36)
        ..quadraticBezierTo(88, 80, 100, 94)
        ..quadraticBezierTo(78, 84, 76, 36)
        ..close(),
      Paint()..color = const Color(0x44FFFFFF),
    );
    final handle = Paint()
      ..color = _amber
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6;
    c.drawArc(
      const Rect.fromLTWH(48, 40, 28, 30),
      math.pi / 2,
      math.pi,
      false,
      handle,
    );
    c.drawArc(
      const Rect.fromLTWH(124, 40, 28, 30),
      -math.pi / 2,
      math.pi,
      false,
      handle,
    );
    _sparkle(c, const Offset(100, 62), 11, Colors.white);
  }

  void _empty(Canvas c) {
    _shadow(c, 100, 100);
    c.drawRRect(
      _r(62, 22, 80, 104, 14),
      Paint()..color = const Color(0x140B1B2B),
    );
    c.drawRRect(_r(60, 18, 80, 104, 14), Paint()..color = Colors.white);
    c.drawRRect(_r(82, 10, 36, 16, 6), Paint()..color = AppColors.primary);
    for (var i = 0; i < 3; i++) {
      final y = 42.0 + i * 24;
      c.drawCircle(
        Offset(76, y + 4),
        6,
        Paint()..color = i == 0 ? AppColors.primaryEnd : AppColors.tealTint,
      );
      c.drawRRect(
        _r(90, y, 38 - i * 6.0, 8, 4),
        Paint()..color = AppColors.border,
      );
    }
    final tick = Paint()
      ..color = AppColors.ink
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2;
    c.drawPath(
      Path()
        ..moveTo(73, 46)
        ..lineTo(76, 49)
        ..lineTo(80, 43),
      tick,
    );
    // Magnifier.
    final ring = Paint()
      ..color = _sky
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6;
    c.drawCircle(
      const Offset(134, 104),
      17,
      Paint()..color = const Color(0x55FFFFFF),
    );
    c.drawCircle(const Offset(134, 104), 17, ring);
    c.drawLine(
      const Offset(146, 117),
      const Offset(160, 131),
      Paint()
        ..color = _sky
        ..strokeWidth = 7
        ..strokeCap = StrokeCap.round,
    );
  }

  void _lamp(Canvas c) {
    _shadow(c, 100, 120);
    // Books.
    c.drawRRect(
      _r(46, 110, 108, 22, 6),
      Paint()..color = onDark ? const Color(0xFF7FE8D6) : AppColors.primary,
    );
    c.drawRRect(
      _r(46, 110, 108, 6, 3),
      Paint()..color = const Color(0x33FFFFFF),
    );
    c.drawRRect(
      _r(56, 88, 90, 22, 6),
      Paint()..color = onDark ? _amber : const Color(0xFF14877E),
    );
    c.drawRRect(
      _r(56, 88, 90, 22, 6),
      Paint()..color = const Color(0x22000000),
    );
    c.drawRRect(
      _r(138, 92, 8, 14, 2),
      Paint()..color = const Color(0xFFF6E7C1),
    );
    c.drawRRect(
      _r(148, 114, 6, 14, 2),
      Paint()..color = const Color(0xFFF6E7C1),
    );
    // Bulb glow and rays.
    c.drawCircle(
      const Offset(100, 50),
      34,
      Paint()..color = _amber.withValues(alpha: 0.18),
    );
    final ray = Paint()
      ..color = _amber
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 7; i++) {
      final a = -math.pi + (i + 0.5) * math.pi / 7;
      c.drawLine(
        Offset(100 + 30 * math.cos(a), 52 + 30 * math.sin(a)),
        Offset(100 + 38 * math.cos(a), 52 + 38 * math.sin(a)),
        ray,
      );
    }
    c.drawCircle(
      const Offset(100, 52),
      21,
      Paint()..color = const Color(0xFFFFD25E),
    );
    c.drawCircle(
      const Offset(93, 45),
      6,
      Paint()..color = const Color(0x88FFFFFF),
    );
    c.drawRRect(_r(91, 72, 18, 9, 3), Paint()..color = const Color(0xFF8AA0AD));
    c.drawRRect(_r(93, 80, 14, 8, 3), Paint()..color = const Color(0xFF6B8290));
    // Leaf.
    final leaf = Path()
      ..moveTo(150, 110)
      ..quadraticBezierTo(150, 72, 178, 66)
      ..quadraticBezierTo(180, 100, 150, 110)
      ..close();
    c.drawPath(leaf, Paint()..color = const Color(0xFF34B27B));
    c.drawLine(
      const Offset(150, 110),
      const Offset(170, 76),
      Paint()
        ..color = const Color(0x66FFFFFF)
        ..strokeWidth = 2,
    );
  }

  void _cap(Canvas c) {
    _shadow(c, 100, 110);
    // Open book.
    final left = Path()
      ..moveTo(100, 112)
      ..quadraticBezierTo(76, 100, 44, 106)
      ..lineTo(44, 134)
      ..quadraticBezierTo(76, 128, 100, 140)
      ..close();
    final right = Path()
      ..moveTo(100, 112)
      ..quadraticBezierTo(124, 100, 156, 106)
      ..lineTo(156, 134)
      ..quadraticBezierTo(124, 128, 100, 140)
      ..close();
    c.drawPath(left, Paint()..color = Colors.white);
    c.drawPath(right, Paint()..color = const Color(0xFFF3F7F6));
    c.drawPath(
      left,
      Paint()
        ..color = AppColors.primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3,
    );
    c.drawPath(
      right,
      Paint()
        ..color = AppColors.primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3,
    );
    final line = Paint()
      ..color = AppColors.primaryEnd
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 3; i++) {
      c.drawLine(Offset(54, 112 + i * 7.0), Offset(88, 111 + i * 7.0), line);
      c.drawLine(Offset(112, 111 + i * 7.0), Offset(146, 112 + i * 7.0), line);
    }
    // Graduation cap.
    c.drawPath(
      Path()
        ..moveTo(74, 66)
        ..lineTo(74, 86)
        ..quadraticBezierTo(100, 100, 126, 86)
        ..lineTo(126, 66)
        ..close(),
      Paint()..color = AppColors.primary,
    );
    c.drawPath(
      Path()
        ..moveTo(100, 32)
        ..lineTo(152, 56)
        ..lineTo(100, 78)
        ..lineTo(48, 56)
        ..close(),
      Paint()..color = AppColors.ink,
    );
    c.drawLine(
      const Offset(100, 56),
      const Offset(144, 62),
      Paint()
        ..color = _amber
        ..strokeWidth = 2.5,
    );
    c.drawLine(
      const Offset(144, 62),
      const Offset(144, 88),
      Paint()
        ..color = _amber
        ..strokeWidth = 2.5,
    );
    c.drawCircle(const Offset(144, 90), 4.5, Paint()..color = _amber);
  }

  void _target(Canvas c) {
    _shadow(c, 100, 100);
    final ringsData = [
      (46.0, AppColors.primary),
      (35.0, Colors.white),
      (24.0, AppColors.primaryEnd),
      (13.0, Colors.white),
      (5.5, _rose),
    ];
    for (final r in ringsData) {
      c.drawCircle(const Offset(98, 80), r.$1, Paint()..color = r.$2);
    }
    // Arrow.
    final shaft = Paint()
      ..color = AppColors.ink
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round;
    c.drawLine(const Offset(98, 80), const Offset(146, 34), shaft);
    final fletch = Paint()..color = _amber;
    c.drawPath(
      Path()
        ..moveTo(146, 34)
        ..lineTo(158, 30)
        ..lineTo(152, 42)
        ..close(),
      fletch,
    );
    c.drawPath(
      Path()
        ..moveTo(138, 42)
        ..lineTo(150, 38)
        ..lineTo(144, 50)
        ..close(),
      fletch,
    );
  }

  void _leaf(Canvas c, Offset o, double angle, double len) {
    c.save();
    c.translate(o.dx, o.dy);
    c.rotate(angle);
    final p = Path()
      ..moveTo(0, 0)
      ..quadraticBezierTo(len * 0.5, -len * 0.55, 0, -len)
      ..quadraticBezierTo(-len * 0.5, -len * 0.55, 0, 0)
      ..close();
    c.drawPath(p, Paint()..color = const Color(0xFF34B27B));
    c.drawLine(
      Offset.zero,
      Offset(0, -len * 0.9),
      Paint()
        ..color = const Color(0x66FFFFFF)
        ..strokeWidth = 1.6,
    );
    c.restore();
  }

  void _exam(Canvas c) {
    _shadow(c, 100, 120);
    _leaf(c, const Offset(46, 128), -0.7, 34);
    _leaf(c, const Offset(60, 130), -0.2, 28);
    // Clipboard.
    c.save();
    c.translate(84, 74);
    c.rotate(-0.08);
    c.translate(-84, -74);
    c.drawRRect(
      _r(58, 20, 78, 100, 12),
      Paint()..color = AppColors.primaryDeep,
    );
    c.drawRRect(_r(63, 28, 68, 88, 8), Paint()..color = Colors.white);
    c.drawRRect(_r(80, 12, 34, 16, 6), Paint()..color = AppColors.primary);
    final tick = Paint()
      ..color = AppColors.primary
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.4;
    for (var i = 0; i < 4; i++) {
      final y = 42.0 + i * 20;
      c.drawPath(
        Path()
          ..moveTo(70, y + 4)
          ..lineTo(74, y + 8)
          ..lineTo(80, y),
        tick,
      );
      c.drawRRect(
        _r(86, y + 1, 36 - (i % 2) * 8.0, 6, 3),
        Paint()..color = AppColors.border,
      );
    }
    c.restore();
    // Stopwatch.
    c.drawRRect(_r(139, 60, 12, 8, 2), Paint()..color = AppColors.ink);
    c.drawCircle(const Offset(145, 96), 29, Paint()..color = AppColors.primary);
    c.drawCircle(const Offset(145, 96), 23, Paint()..color = Colors.white);
    final hand = Paint()
      ..color = AppColors.ink
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    c.drawLine(const Offset(145, 96), const Offset(145, 80), hand);
    c.drawLine(const Offset(145, 96), const Offset(157, 102), hand);
    c.drawCircle(const Offset(145, 96), 3, Paint()..color = _amber);
  }

  void _books(Canvas c) {
    _shadow(c, 100, 130);
    _leaf(c, const Offset(40, 126), -0.8, 38);
    _leaf(c, const Offset(158, 126), 0.8, 36);
    _leaf(c, const Offset(150, 126), 0.3, 28);
    c.drawRRect(_r(44, 104, 112, 26, 7), Paint()..color = _amber);
    c.drawRRect(
      _r(44, 104, 112, 7, 3),
      Paint()..color = const Color(0x44FFFFFF),
    );
    c.drawRRect(_r(54, 78, 92, 26, 7), Paint()..color = AppColors.primary);
    c.drawRRect(_r(54, 78, 92, 7, 3), Paint()..color = const Color(0x33FFFFFF));
    c.drawRRect(_r(60, 56, 70, 22, 7), Paint()..color = AppColors.primaryDeep);
    _sparkle(c, const Offset(142, 52), 8, _amber);
  }

  void _book(Canvas c) {
    _shadow(c, 100, 130);
    _leaf(c, const Offset(44, 128), -0.8, 34);
    _leaf(c, const Offset(158, 128), 0.8, 36);
    _leaf(c, const Offset(150, 130), 1.2, 26);
    // Cover.
    c.drawRRect(
      _r(34, 78, 132, 52, 10),
      Paint()..color = AppColors.primaryDeep,
    );
    // Pages.
    final left = Path()
      ..moveTo(100, 126)
      ..lineTo(100, 70)
      ..quadraticBezierTo(70, 56, 40, 66)
      ..lineTo(40, 120)
      ..quadraticBezierTo(70, 110, 100, 126)
      ..close();
    final right = Path()
      ..moveTo(100, 126)
      ..lineTo(100, 70)
      ..quadraticBezierTo(130, 56, 160, 66)
      ..lineTo(160, 120)
      ..quadraticBezierTo(130, 110, 100, 126)
      ..close();
    c.drawPath(left, Paint()..color = Colors.white);
    c.drawPath(right, Paint()..color = const Color(0xFFE8F3F1));
    final line = Paint()
      ..color = AppColors.border
      ..strokeWidth = 2.4
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 3; i++) {
      final y = 80.0 + i * 10;
      c.drawLine(Offset(50, y), Offset(90, y + 2), line);
      c.drawLine(Offset(110, y + 2), Offset(150, y), line);
    }
    c.drawLine(
      const Offset(100, 70),
      const Offset(100, 126),
      Paint()
        ..color = AppColors.primary
        ..strokeWidth = 2,
    );
    // Ribbon.
    c.drawPath(
      Path()
        ..moveTo(112, 66)
        ..lineTo(122, 66)
        ..lineTo(122, 90)
        ..lineTo(117, 85)
        ..lineTo(112, 90)
        ..close(),
      Paint()..color = _amber,
    );
  }

  void _notes(Canvas c) {
    _shadow(c, 100, 110);
    final spark = Paint()
      ..color = const Color(0xFFFFD84D)
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.4;
    c.drawLine(const Offset(40, 24), const Offset(47, 31), spark);
    c.drawLine(const Offset(54, 12), const Offset(57, 21), spark);
    c.drawLine(const Offset(70, 8), const Offset(68, 16), spark);
    _leaf(c, const Offset(150, 132), 0.6, 40);
    _leaf(c, const Offset(158, 132), 1.0, 30);
    c.save();
    c.translate(86, 78);
    c.rotate(-0.1);
    c.translate(-86, -78);
    c.drawRRect(
      _r(48, 22, 76, 104, 12),
      Paint()..color = AppColors.primaryDeep,
    );
    c.drawRRect(_r(53, 30, 66, 90, 8), Paint()..color = Colors.white);
    c.drawRRect(_r(70, 14, 32, 16, 6), Paint()..color = AppColors.primary);
    final tick = Paint()
      ..color = AppColors.primary
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.4;
    for (var i = 0; i < 4; i++) {
      final y = 44.0 + i * 20;
      c.drawPath(
        Path()
          ..moveTo(60, y + 4)
          ..lineTo(64, y + 8)
          ..lineTo(70, y),
        tick,
      );
      c.drawRRect(
        _r(76, y + 1, 36 - (i % 2) * 8.0, 6, 3),
        Paint()..color = AppColors.border,
      );
    }
    c.restore();
    // Pencil.
    c.save();
    c.translate(132, 40);
    c.rotate(0.55);
    c.drawRRect(_r(0, 0, 13, 62, 3), Paint()..color = _amber);
    c.drawRRect(_r(0, 0, 13, 10, 3), Paint()..color = _rose);
    c.drawPath(
      Path()
        ..moveTo(0, 62)
        ..lineTo(13, 62)
        ..lineTo(6.5, 76)
        ..close(),
      Paint()..color = const Color(0xFFF6D9A8),
    );
    c.restore();
    _sparkle(c, const Offset(40, 40), 7, _amber);
  }

  @override
  bool shouldRepaint(_ArtPainter old) =>
      old.kind != kind || old.onDark != onDark || old.blobColor != blobColor;
}

/// Banner with a line of text, small chips, an optional button and a picture.
class ArtBanner extends StatelessWidget {
  const ArtBanner({
    super.key,
    required this.title,
    required this.subtitle,
    required this.art,
    this.color = AppColors.tealTint,
    this.dark = false,
    this.chips = const [],
    this.actionLabel,
    this.onAction,
    this.padding = const EdgeInsets.fromLTRB(18, 4, 18, 14),
  });
  final String title;
  final String subtitle;
  final ArtKind art;
  final Color color;

  /// Deep teal gradient with white text.
  final bool dark;
  final List<String> chips;
  final String? actionLabel;
  final VoidCallback? onAction;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final fg = dark ? Colors.white : AppColors.ink;
    final sub = dark ? const Color(0xD9FFFFFF) : AppColors.textMuted;
    return Padding(
      padding: padding,
      child: Container(
        constraints: const BoxConstraints(minHeight: 118),
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: dark ? null : color,
          gradient: dark
              ? const LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFF0F766E), Color(0xFF0B4A47)],
                )
              : null,
          borderRadius: BorderRadius.circular(24),
          boxShadow: dark
              ? [
                  BoxShadow(
                    color: AppColors.primaryDeep.withValues(alpha: 0.25),
                    blurRadius: 20,
                    offset: const Offset(0, 10),
                  ),
                ]
              : null,
        ),
        child: Stack(
          children: [
            Positioned(
              right: -34,
              top: -34,
              child: Container(
                width: 130,
                height: 130,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white.withValues(alpha: dark ? 0.07 : 0.55),
                ),
              ),
            ),
            Positioned(
              right: 4,
              bottom: 0,
              child: Illustration(
                art,
                size: 124,
                onDark: true,
                blob: dark ? const Color(0x1FFFFFFF) : null,
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 16, 124, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      color: fg,
                      height: 1.2,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 12, height: 1.35, color: sub),
                  ),
                  if (actionLabel != null) ...[
                    const SizedBox(height: 12),
                    GestureDetector(
                      onTap: onAction,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              actionLabel!,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.ink,
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Icon(
                              LucideIcons.arrowRight,
                              size: 15,
                              color: AppColors.ink,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                  if (chips.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        for (final t in chips)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.16),
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  LucideIcons.check,
                                  size: 11,
                                  color: Color(0xFF7FE8D6),
                                ),
                                const SizedBox(width: 3),
                                Text(
                                  t,
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    color: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Soft teal circles and bubbles behind a screen so the page is not plain.
class SoftBackdrop extends StatelessWidget {
  const SoftBackdrop({super.key});

  @override
  Widget build(BuildContext context) =>
      const IgnorePointer(child: CustomPaint(painter: _BackdropPainter()));
}

class _BackdropPainter extends CustomPainter {
  const _BackdropPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final soft = Paint()
      ..color = const Color(0xFFD7F0EA).withValues(alpha: 0.75);
    final softer = Paint()
      ..color = const Color(0xFFE6F6F1).withValues(alpha: 0.9);
    canvas.drawCircle(Offset(size.width * 0.92, 40), 120, soft);
    canvas.drawCircle(Offset(size.width * 0.80, 18), 46, softer);
    canvas.drawCircle(Offset(-30, size.height * 0.62), 90, softer);
    canvas.drawCircle(Offset(size.width * 0.12, size.height + 10), 130, soft);
    canvas.drawCircle(
      Offset(size.width * 1.02, size.height * 0.86),
      80,
      softer,
    );
    final dot = Paint()
      ..color = const Color(0xFF2DD4BF).withValues(alpha: 0.35);
    canvas.drawCircle(Offset(size.width * 0.62, 24), 3, dot);
    canvas.drawCircle(Offset(size.width * 0.94, size.height * 0.5), 4, dot);
    canvas.drawCircle(Offset(size.width * 0.08, size.height * 0.8), 3.5, dot);
  }

  @override
  bool shouldRepaint(_BackdropPainter old) => false;
}
