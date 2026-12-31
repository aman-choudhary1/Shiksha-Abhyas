import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../widgets/illustrations.dart';

import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

const _gold = Color(0xFFF5B83D);

enum _Art { student, teacher, parent }

/// First screen for a signed-out user: who are you? Picking a role opens the
/// sign-in for that role.
class RoleScreen extends StatelessWidget {
  const RoleScreen({super.key});

  static const _cards = [
    (
      UserRole.student,
      'Student',
      'Practise, learn and track your progress',
      _Art.student,
      Color(0xFF1E9E63),
      Color(0xFFE3F6EB),
    ),
    (
      UserRole.teacher,
      'Teacher',
      'Take practice tests and get access after approval',
      _Art.teacher,
      Color(0xFFE8801E),
      Color(0xFFFDEEDC),
    ),
    (
      UserRole.parent,
      'Parent',
      "Progress, attendance, diary and school chat",
      _Art.parent,
      Color(0xFF2F7BE0),
      Color(0xFFE2EFFC),
    ),
  ];

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: AppColors.bg,
        body: Stack(
          children: [
            const Positioned.fill(child: SoftBackdrop()),
            SafeArea(
              child: ListView(
                padding: EdgeInsets.fromLTRB(
                  20,
                  18 + MediaQuery.sizeOf(context).height * 0.06,
                  20,
                  40,
                ),
                children: [
                  FadeIn(child: const _Brand()),
                  const SizedBox(height: 30),
                  FadeIn(
                    index: 1,
                    child: const Column(
                      children: [
                        _Title(),
                        SizedBox(height: 10),
                        Text('Continue as', style: AppText.bodyText),
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  for (var i = 0; i < _cards.length; i++) ...[
                    FadeIn(
                      index: i + 2,
                      child: _RoleCard(
                        role: _cards[i].$1,
                        title: _cards[i].$2,
                        text: _cards[i].$3,
                        art: _cards[i].$4,
                        color: _cards[i].$5,
                        bg: _cards[i].$6,
                      ),
                    ),
                    const SizedBox(height: 10),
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

void _open(BuildContext context, UserRole role) {
  HapticFeedback.selectionClick();
  Navigator.of(context).push(Routes.loginRoute(role));
}

/// App tile, the name, and the Hindi name between two lines.
class _Brand extends StatelessWidget {
  const _Brand();

  @override
  Widget build(BuildContext context) {
    Widget line() => Container(
      width: 44,
      height: 1.5,
      color: AppColors.primary.withValues(alpha: 0.5),
    );
    return Column(
      children: [
        Container(
          width: 66,
          height: 66,
          decoration: BoxDecoration(
            color: AppColors.primaryDeep,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: AppColors.primaryDeep.withValues(alpha: 0.25),
                blurRadius: 14,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: const CustomPaint(painter: _LogoMark()),
        ),
        const SizedBox(height: 10),
        const Text(
          'Shiksha Abhyas',
          style: TextStyle(
            fontFamily: AppText.heading,
            fontSize: 19,
            fontWeight: FontWeight.w800,
            color: AppColors.text,
          ),
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            line(),
            const SizedBox(width: 10),
            const Text(
              'शिक्षा अभ्यास',
              style: TextStyle(fontSize: 13, color: AppColors.textMuted),
            ),
            const SizedBox(width: 10),
            line(),
          ],
        ),
      ],
    );
  }
}

/// Small sunrise-over-book mark with "SA".
class _LogoMark extends CustomPainter {
  const _LogoMark();
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, cx = w / 2;
    canvas.drawArc(
      Rect.fromCircle(center: Offset(cx, w * 0.3), radius: w * 0.11),
      math.pi,
      math.pi,
      true,
      Paint()..color = _gold,
    );
    final ray = Paint()
      ..color = _gold
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 5; i++) {
      final ang = math.pi * (1.1 + i * 0.2);
      canvas.drawLine(
        Offset(
          cx + math.cos(ang) * w * 0.15,
          w * 0.3 + math.sin(ang) * w * 0.15,
        ),
        Offset(cx + math.cos(ang) * w * 0.2, w * 0.3 + math.sin(ang) * w * 0.2),
        ray,
      );
    }
    final tp = TextPainter(
      text: const TextSpan(
        text: 'SA',
        style: TextStyle(
          fontFamily: AppText.heading,
          fontSize: 24,
          fontWeight: FontWeight.w800,
          color: Colors.white,
          height: 1,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(cx - tp.width / 2, w * 0.3));
    final book = Paint()..color = AppColors.primaryEnd;
    for (final sd in [-1.0, 1.0]) {
      canvas.drawPath(
        Path()
          ..moveTo(cx, w * 0.82)
          ..quadraticBezierTo(
            cx + sd * w * 0.12,
            w * 0.72,
            cx + sd * w * 0.27,
            w * 0.75,
          )
          ..lineTo(cx + sd * w * 0.24, w * 0.82)
          ..quadraticBezierTo(cx + sd * w * 0.1, w * 0.79, cx, w * 0.87)
          ..close(),
        book,
      );
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// "Choose Your Role" with a gold underline and little spark lines.
class _Title extends StatelessWidget {
  const _Title();

  @override
  Widget build(BuildContext context) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        const Padding(
          padding: EdgeInsets.only(bottom: 8),
          child: Text(
            'Choose Your Role',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 27,
              fontWeight: FontWeight.w800,
              color: AppColors.primaryDeep,
            ),
          ),
        ),
        const Positioned(
          left: 112,
          right: 2,
          bottom: 0,
          height: 8,
          child: CustomPaint(painter: _Underline()),
        ),
        const Positioned(
          right: -18,
          top: -8,
          width: 20,
          height: 20,
          child: CustomPaint(painter: _Sparks()),
        ),
      ],
    );
  }
}

class _Sparks extends CustomPainter {
  const _Sparks();
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = _gold
      ..strokeWidth = 2.4
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(const Offset(3, 14), const Offset(9, 9), p);
    canvas.drawLine(const Offset(9, 5), const Offset(11, 11), p);
    canvas.drawLine(const Offset(15, 4), const Offset(14, 11), p);
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

class _Underline extends CustomPainter {
  const _Underline();
  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawPath(
      Path()
        ..moveTo(0, size.height * 0.7)
        ..quadraticBezierTo(
          size.width * 0.5,
          -size.height * 0.5,
          size.width,
          size.height * 0.5,
        ),
      Paint()
        ..color = _gold
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3
        ..strokeCap = StrokeCap.round,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

class _RoleCard extends StatelessWidget {
  const _RoleCard({
    required this.role,
    required this.title,
    required this.text,
    required this.art,
    required this.color,
    required this.bg,
  });
  final UserRole role;
  final String title;
  final String text;
  final _Art art;
  final Color color;
  final Color bg;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: 'Continue as $title',
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          boxShadow: [
            BoxShadow(
              color: color.withValues(alpha: 0.14),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Material(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(22),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => _open(context, role),
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [bg, Colors.white],
                  begin: Alignment.centerLeft,
                  end: Alignment.centerRight,
                ),
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: color.withValues(alpha: 0.35)),
              ),
              child: Stack(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(8, 8, 12, 8),
                    child: Row(
                      children: [
                        Container(
                          width: 62,
                          height: 62,
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: color.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: FittedBox(
                            child: SizedBox(
                              width: 96,
                              height: 84,
                              child: CustomPaint(painter: _RoleArt(art, color)),
                            ),
                          ),
                        ),
                        Container(
                          width: 1,
                          height: 40,
                          margin: const EdgeInsets.symmetric(horizontal: 10),
                          color: color.withValues(alpha: 0.3),
                        ),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Text(
                                    title,
                                    style: const TextStyle(
                                      fontFamily: AppText.heading,
                                      fontSize: 16.5,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.text,
                                    ),
                                  ),
                                  if (role.comingSoon) ...[
                                    const SizedBox(width: 8),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 2,
                                      ),
                                      decoration: BoxDecoration(
                                        color: Colors.white,
                                        borderRadius: BorderRadius.circular(99),
                                      ),
                                      child: Text(
                                        'Soon',
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w800,
                                          color: color,
                                        ),
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                              const SizedBox(height: 2),
                              Text(
                                text,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w500,
                                  color: AppColors.text,
                                  height: 1.35,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          width: 30,
                          height: 30,
                          decoration: BoxDecoration(
                            color: color.withValues(alpha: 0.16),
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            LucideIcons.chevronRight,
                            size: 20,
                            color: AppColors.text,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Small flat illustration for each role, in a soft round backdrop.
class _RoleArt extends CustomPainter {
  const _RoleArt(this.art, this.color);
  final _Art art;
  final Color color;

  RRect _r(double x, double y, double w, double h, double r) =>
      RRect.fromRectAndRadius(Rect.fromLTWH(x, y, w, h), Radius.circular(r));

  @override
  void paint(Canvas canvas, Size size) {
    switch (art) {
      case _Art.student:
        canvas.drawRRect(
          _r(22, 52, 54, 12, 3),
          Paint()..color = const Color(0xFF1E9E63),
        );
        canvas.drawRRect(_r(26, 42, 46, 11, 3), Paint()..color = _gold);
        canvas.drawRRect(
          _r(20, 32, 50, 11, 3),
          Paint()..color = const Color(0xFF14664A),
        );
        // Cap.
        final cap = Paint()..color = const Color(0xFF14664A);
        canvas.drawPath(
          Path()
            ..moveTo(48, 14)
            ..lineTo(76, 26)
            ..lineTo(48, 36)
            ..lineTo(20, 26)
            ..close(),
          cap,
        );
        canvas.drawRRect(
          _r(34, 30, 28, 10, 4),
          Paint()..color = const Color(0xFF0F4F3A),
        );
        canvas.drawLine(
          const Offset(74, 27),
          const Offset(74, 40),
          Paint()
            ..color = _gold
            ..strokeWidth = 2,
        );
        canvas.drawCircle(const Offset(74, 41), 2.5, Paint()..color = _gold);
      case _Art.teacher:
        canvas.drawLine(
          const Offset(30, 58),
          const Offset(24, 76),
          Paint()
            ..color = _gold
            ..strokeWidth = 3
            ..strokeCap = StrokeCap.round,
        );
        canvas.drawLine(
          const Offset(66, 58),
          const Offset(72, 76),
          Paint()
            ..color = _gold
            ..strokeWidth = 3
            ..strokeCap = StrokeCap.round,
        );
        canvas.drawRRect(
          _r(18, 16, 60, 44, 6),
          Paint()..color = const Color(0xFFD99A3D),
        );
        canvas.drawRRect(
          _r(22, 20, 52, 36, 4),
          Paint()..color = const Color(0xFF1E7B58),
        );
        canvas.drawCircle(
          const Offset(38, 32),
          5,
          Paint()..color = Colors.white,
        );
        canvas.drawPath(
          Path()
            ..moveTo(29, 50)
            ..quadraticBezierTo(38, 38, 47, 50)
            ..close(),
          Paint()..color = Colors.white,
        );
        final chalk = Paint()
          ..color = Colors.white.withValues(alpha: 0.85)
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round;
        canvas.drawLine(const Offset(54, 28), const Offset(68, 28), chalk);
        canvas.drawLine(const Offset(54, 36), const Offset(64, 36), chalk);
        canvas.drawLine(const Offset(54, 44), const Offset(68, 44), chalk);
      case _Art.parent:
        void person(Offset o, double r, Color col) {
          canvas.drawCircle(
            Offset(o.dx, o.dy - r * 1.1),
            r * 0.62,
            Paint()..color = col,
          );
          canvas.drawPath(
            Path()
              ..moveTo(o.dx - r, o.dy + r * 0.9)
              ..quadraticBezierTo(
                o.dx,
                o.dy - r * 0.7,
                o.dx + r,
                o.dy + r * 0.9,
              )
              ..close(),
            Paint()..color = col,
          );
        }
        person(const Offset(32, 46), 16, const Color(0xFF14664A));
        person(const Offset(64, 46), 16, const Color(0xFF2F7BE0));
        person(const Offset(48, 56), 12, _gold);
    }
  }

  @override
  bool shouldRepaint(covariant _RoleArt old) => old.art != art;
}
