import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

const _deep = Color(0xFF0A3F3C);
const _mint = Color(0xFF2DD4BF);
const _gold = Color(0xFFF5B83D);
const _tau = math.pi * 2;

/// 0..1 progress of [t] between [a] and [b], eased by [curve].
double _seg(
  double t,
  double a,
  double b, [
  Curve curve = Curves.easeOutCubic,
]) => curve.transform(((t - a) / (b - a)).clamp(0.0, 1.0));

/// Stable pseudo-random number in 0..1 for index [i].
double _rand(int i, double salt) {
  final r = math.sin(i * salt) * 43758.5453;
  return r - r.floorToDouble();
}

/// Brief branded intro, then on to the portal (if signed in) or login.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  Timer? _timer;

  /// The entrance: sun rises, logo drops in, icons pop, text follows.
  late final AnimationController _intro = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2600),
  );

  /// Ambient motion that keeps going: clouds, bobbing icons, fireflies, shimmer.
  late final AnimationController _loop = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 12),
  );

  @override
  void initState() {
    super.initState();
    _timer = Timer(const Duration(milliseconds: 3000), () {
      if (mounted) {
        Routes.pushAndRemoveUntil(
          LocalDatabase().isLoggedIn ? Routes.home : Routes.auth,
        );
      }
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Respect the system "reduce motion" setting.
    if (MediaQuery.disableAnimationsOf(context)) {
      _intro.value = 1;
      _loop.stop();
    } else {
      if (!_intro.isAnimating && _intro.value == 0) _intro.forward();
      if (!_loop.isAnimating) _loop.repeat();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _intro.dispose();
    _loop.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: _deep,
        body: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(painter: _SceneBackdrop(_intro, _loop)),
            ),
            SafeArea(
              child: SizedBox(
                width: double.infinity,
                child: Column(
                  children: [
                    const Spacer(flex: 3),
                    _LogoWithOrbit(intro: _intro, loop: _loop),
                    const SizedBox(height: 18),
                    _Rise(
                      delay: 900,
                      child: _Shimmer(
                        loop: _loop,
                        child: const Text(
                          'Shiksha Abhyas',
                          style: TextStyle(
                            fontFamily: AppText.heading,
                            fontSize: 36,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                            height: 1.1,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 8),
                    _Rise(
                      delay: 1100,
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          _GrowLine(delay: 1100),
                          const SizedBox(width: 12),
                          const Text(
                            'शिक्षा अभ्यास',
                            style: TextStyle(
                              fontSize: 18,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFFBFF3EA),
                            ),
                          ),
                          const SizedBox(width: 12),
                          _GrowLine(delay: 1100),
                        ],
                      ),
                    ),
                    const SizedBox(height: 18),
                    _Rise(
                      delay: 1350,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.06),
                          borderRadius: BorderRadius.circular(99),
                          border: Border.all(
                            color: _mint.withValues(alpha: 0.5),
                          ),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              LucideIcons.graduationCap,
                              size: 18,
                              color: _gold,
                            ),
                            SizedBox(width: 10),
                            Text(
                              'Practice Today. Excel Tomorrow.',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: Colors.white,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const Spacer(flex: 6),
                    // Fills over the splash duration.
                    TweenAnimationBuilder<double>(
                      tween: Tween(begin: 0, end: 1),
                      duration: const Duration(milliseconds: 2900),
                      curve: Curves.easeInOut,
                      builder: (context, t, _) => SizedBox(
                        width: 150,
                        height: 12,
                        child: Stack(
                          alignment: Alignment.centerLeft,
                          clipBehavior: Clip.none,
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(99),
                              child: LinearProgressIndicator(
                                value: t,
                                minHeight: 5,
                                backgroundColor: Colors.white.withValues(
                                  alpha: 0.18,
                                ),
                                valueColor: const AlwaysStoppedAnimation(_mint),
                              ),
                            ),
                            Positioned(
                              left: 150 * t - 6,
                              child: Container(
                                width: 12,
                                height: 12,
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  shape: BoxShape.circle,
                                  boxShadow: [
                                    BoxShadow(
                                      color: _mint.withValues(alpha: 0.8),
                                      blurRadius: 10,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    _Rise(
                      delay: 1500,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Container(
                            width: 40,
                            height: 1,
                            color: Colors.white24,
                          ),
                          const SizedBox(width: 12),
                          const Text(
                            'VSK Education Initiative',
                            style: TextStyle(
                              fontSize: 12,
                              color: Colors.white70,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Container(
                            width: 40,
                            height: 1,
                            color: Colors.white24,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A short line that draws itself outward.
class _GrowLine extends StatelessWidget {
  const _GrowLine({required this.delay});
  final int delay;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 700 + delay),
      curve: Interval(delay / (700 + delay), 1, curve: Curves.easeOutCubic),
      builder: (context, t, _) => Container(
        width: 36 * t,
        height: 1.5,
        color: _mint.withValues(alpha: 0.7),
      ),
    );
  }
}

/// A light sweep that glides across [child] every few seconds.
class _Shimmer extends StatelessWidget {
  const _Shimmer({required this.loop, required this.child});
  final Animation<double> loop;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: loop,
      child: child,
      builder: (context, child) {
        final p = -1.2 + 2.4 * ((loop.value * 3) % 1);
        return ShaderMask(
          blendMode: BlendMode.srcIn,
          shaderCallback: (bounds) => LinearGradient(
            colors: const [
              Colors.white,
              Colors.white,
              Color(0xFFFFE9A0),
              Colors.white,
              Colors.white,
            ],
            stops: const [0, 0.42, 0.5, 0.58, 1],
            transform: _Slide(p),
          ).createShader(bounds),
          child: child,
        );
      },
    );
  }
}

class _Slide extends GradientTransform {
  const _Slide(this.percent);
  final double percent;
  @override
  Matrix4? transform(Rect bounds, {TextDirection? textDirection}) =>
      Matrix4.translationValues(bounds.width * percent, 0, 0);
}

/// The app tile with a dashed orbit and three small outline icons above it.
class _LogoWithOrbit extends StatelessWidget {
  const _LogoWithOrbit({required this.intro, required this.loop});
  final Animation<double> intro;
  final Animation<double> loop;

  @override
  Widget build(BuildContext context) {
    const outline = Color(0xB32DD4BF);
    Widget pop(int i, Widget icon) {
      final scale = _seg(
        intro.value,
        0.5 + i * 0.09,
        0.8 + i * 0.09,
        Curves.elasticOut,
      );
      final bob = math.sin(loop.value * _tau * 6 + i * 2) * 3;
      return Transform.translate(
        offset: Offset(0, bob),
        child: Transform.scale(scale: scale, child: icon),
      );
    }

    return AnimatedBuilder(
      animation: Listenable.merge([intro, loop]),
      builder: (context, _) {
        final drop = _seg(intro.value, 0.12, 0.6, Curves.easeOutBack);
        final glow = 0.3 + 0.18 * math.sin(loop.value * _tau * 3);
        return SizedBox(
          width: 300,
          height: 190,
          child: Stack(
            alignment: Alignment.center,
            children: [
              Positioned.fill(
                child: CustomPaint(
                  painter: _OrbitPainter(
                    draw: _seg(intro.value, 0.3, 0.95, Curves.easeInOut),
                    dot: (loop.value * 3) % 1,
                  ),
                ),
              ),
              Positioned(
                top: 6,
                child: pop(
                  0,
                  const Icon(
                    LucideIcons.graduationCap,
                    size: 38,
                    color: outline,
                  ),
                ),
              ),
              Positioned(
                left: 20,
                top: 44,
                child: pop(
                  1,
                  const Icon(LucideIcons.bookOpen, size: 34, color: outline),
                ),
              ),
              Positioned(
                right: 20,
                top: 44,
                child: pop(
                  2,
                  const Icon(LucideIcons.chartColumn, size: 34, color: outline),
                ),
              ),
              Positioned(
                bottom: 0,
                child: Opacity(
                  opacity: drop.clamp(0.0, 1.0),
                  child: Transform.translate(
                    offset: Offset(0, -28 * (1 - drop)),
                    child: Transform.scale(
                      scale: 0.6 + 0.4 * drop,
                      child: Container(
                        width: 124,
                        height: 124,
                        decoration: BoxDecoration(
                          color: const Color(0xFFFAF8F3),
                          borderRadius: BorderRadius.circular(36),
                          boxShadow: [
                            BoxShadow(
                              color: _mint.withValues(alpha: glow),
                              blurRadius: 44,
                              spreadRadius: 2,
                            ),
                          ],
                        ),
                        child: CustomPaint(
                          painter: _LogoPainter(
                            pulse: math.sin(loop.value * _tau * 6),
                            rays: _seg(intro.value, 0.45, 0.85),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _OrbitPainter extends CustomPainter {
  const _OrbitPainter({required this.draw, required this.dot});
  final double draw; // how much of the arc is drawn
  final double dot; // position of the travelling light, 0..1

  static const _start = math.pi * 1.08;
  static const _sweep = math.pi * 0.84;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = _mint.withValues(alpha: 0.35)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    final rect = Rect.fromCenter(
      center: Offset(size.width / 2, size.height - 40),
      width: size.width - 20,
      height: size.height * 1.5,
    );
    const dash = 0.045;
    for (var a = 0.0; a < _sweep * draw; a += dash * 2) {
      canvas.drawArc(rect, _start + a, dash, false, paint);
    }
    if (draw < 1) return;
    // A small light running along the arc.
    final ang = _start + _sweep * dot;
    final p = Offset(
      rect.center.dx + rect.width / 2 * math.cos(ang),
      rect.center.dy + rect.height / 2 * math.sin(ang),
    );
    final fade = math.sin(math.pi * dot);
    canvas.drawCircle(
      p,
      9,
      Paint()
        ..color = _mint.withValues(alpha: 0.5 * fade)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
    );
    canvas.drawCircle(
      p,
      2.6,
      Paint()..color = Colors.white.withValues(alpha: fade),
    );
  }

  @override
  bool shouldRepaint(covariant _OrbitPainter old) =>
      old.draw != draw || old.dot != dot;
}

/// Sunrise over "SA" over an open book. Rays breathe with [pulse].
class _LogoPainter extends CustomPainter {
  const _LogoPainter({required this.pulse, required this.rays});
  final double pulse;
  final double rays;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final cx = w / 2;
    final sc = Offset(cx, w * 0.36);
    canvas.drawArc(
      Rect.fromCircle(center: sc, radius: w * 0.17),
      math.pi,
      math.pi,
      true,
      Paint()..color = _gold,
    );
    final ray = Paint()
      ..color = _gold
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < 5; i++) {
      final a = math.pi * (1.1 + i * 0.2);
      final r1 = w * 0.22;
      final r2 = w * (0.22 + 0.07 * rays * (1 + 0.18 * pulse));
      canvas.drawLine(
        Offset(cx + math.cos(a) * r1, sc.dy + math.sin(a) * r1),
        Offset(cx + math.cos(a) * r2, sc.dy + math.sin(a) * r2),
        ray,
      );
    }
    final tp = TextPainter(
      text: const TextSpan(
        text: 'SA',
        style: TextStyle(
          fontFamily: AppText.heading,
          fontSize: 46,
          fontWeight: FontWeight.w800,
          color: Color(0xFF0F766E),
          height: 1,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(canvas, Offset(cx - tp.width / 2, w * 0.36 - 6));
    // Open book.
    final book = Paint()..color = const Color(0xFF14A58F);
    final dark = Paint()..color = const Color(0xFF0F766E);
    for (final s in [-1.0, 1.0]) {
      canvas.drawPath(
        Path()
          ..moveTo(cx, w * 0.84)
          ..quadraticBezierTo(
            cx + s * w * 0.16,
            w * 0.72,
            cx + s * w * 0.34,
            w * 0.76,
          )
          ..lineTo(cx + s * w * 0.30, w * 0.84)
          ..quadraticBezierTo(cx + s * w * 0.14, w * 0.8, cx, w * 0.9)
          ..close(),
        book,
      );
      canvas.drawPath(
        Path()
          ..moveTo(cx + s * w * 0.3, w * 0.84)
          ..quadraticBezierTo(cx + s * w * 0.14, w * 0.8, cx, w * 0.9)
          ..lineTo(cx, w * 0.93)
          ..quadraticBezierTo(
            cx + s * w * 0.16,
            w * 0.85,
            cx + s * w * 0.32,
            w * 0.88,
          )
          ..close(),
        dark,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _LogoPainter old) =>
      old.pulse != pulse || old.rays != rays;
}

/// Teal dusk sky: the sun rises, clouds drift, stars twinkle, trees sway,
/// school windows glow and fireflies float up over an open book.
class _SceneBackdrop extends CustomPainter {
  _SceneBackdrop(this.intro, this.loop)
    : super(repaint: Listenable.merge([intro, loop]));
  final Animation<double> intro;
  final Animation<double> loop;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width, h = size.height;
    final t = intro.value;
    final l = loop.value;
    final rect = Offset.zero & size;
    final horizon = h * 0.86;

    // Sky.
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFF0A3F3C),
            Color(0xFF0E5A56),
            Color(0xFF2A8A80),
            Color(0xFFE9B96A),
          ],
          stops: [0, 0.45, 0.7, 0.8],
        ).createShader(rect),
    );

    // Twinkling stars.
    final starsIn = _seg(t, 0.2, 0.8);
    for (var i = 0; i < 18; i++) {
      final x = w * _rand(i, 12.9898);
      final y = h * (0.03 + 0.42 * _rand(i, 78.233));
      final tw = 0.5 + 0.5 * math.sin(l * _tau * 4 + i * 1.9);
      canvas.drawCircle(
        Offset(x, y),
        1 + 1.4 * _rand(i, 39.3),
        Paint()
          ..color = Colors.white.withValues(alpha: starsIn * (0.2 + 0.6 * tw)),
      );
    }

    // Sun: rises from behind the horizon, glow breathes.
    final rise = _seg(t, 0.0, 0.75, Curves.easeOutCubic);
    final sunC = Offset(w * 0.68, horizon - h * 0.015 + (1 - rise) * h * 0.14);
    final glowR = w * (0.5 + 0.03 * math.sin(l * _tau * 3));
    canvas.drawCircle(
      sunC,
      glowR,
      Paint()
        ..shader = RadialGradient(
          colors: [
            const Color(0xFFFFE3A0).withValues(alpha: 0.9 * rise),
            const Color(0xFFFFE3A0).withValues(alpha: 0),
          ],
        ).createShader(Rect.fromCircle(center: sunC, radius: glowR)),
    );
    canvas.drawCircle(
      sunC,
      w * 0.06,
      Paint()..color = const Color(0xFFFFF1C4).withValues(alpha: rise),
    );

    // Drifting clouds.
    for (var k = 0; k < 3; k++) {
      final x = ((k * 0.43 + l) % 1.3 - 0.2) * w;
      final y = h * (0.6 + 0.045 * k);
      final c = Paint()..color = Colors.white.withValues(alpha: 0.09 * rise);
      for (final o in [
        (0.0, 0.0, 0.2),
        (0.09, -0.012, 0.15),
        (0.17, 0.0, 0.18),
      ]) {
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset(x + w * o.$1, y + h * o.$2),
            width: w * o.$3,
            height: h * 0.024,
          ),
          c,
        );
      }
    }

    // Top-left swirl and top-right leafy branch.
    final swirl = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2
      ..color = _gold.withValues(alpha: 0.7);
    final sw = _seg(t, 0.1, 0.7);
    canvas.drawPath(
      Path()
        ..moveTo(0, h * 0.14)
        ..cubicTo(w * 0.18, h * 0.1, w * 0.3, h * 0.04, w * 0.45 * sw, 0),
      swirl,
    );
    canvas.drawPath(
      Path()
        ..moveTo(0, h * 0.13)
        ..cubicTo(w * 0.1, h * 0.08, w * 0.12, h * 0.03, w * 0.2, 0)
        ..lineTo(0, 0)
        ..close(),
      Paint()..color = _mint.withValues(alpha: 0.25 * sw),
    );
    _branch(canvas, w, h, l, _seg(t, 0.2, 0.8));

    // Scenery slides up and fades in.
    final sceneT = _seg(t, 0.15, 0.85);
    canvas.saveLayer(
      rect,
      Paint()..color = Colors.white.withValues(alpha: sceneT),
    );
    canvas.translate(0, (1 - sceneT) * h * 0.04);

    canvas.drawRect(
      Rect.fromLTRB(0, horizon, w, h),
      Paint()..color = const Color(0xFF0B3B39),
    );
    // School.
    final wall = Paint()..color = const Color(0xFF2B5A5A);
    final bx = w * 0.3, bw = w * 0.42, by = h * 0.8;
    canvas.drawRect(Rect.fromLTWH(bx, by, bw, horizon - by), wall);
    canvas.drawPath(
      Path()
        ..moveTo(bx + bw * 0.3, by)
        ..lineTo(bx + bw * 0.5, by - h * 0.03)
        ..lineTo(bx + bw * 0.7, by)
        ..close(),
      wall,
    );
    for (final x in [bx - bw * 0.12, bx + bw]) {
      canvas.drawRect(
        Rect.fromLTWH(x, by + h * 0.01, bw * 0.12, horizon - by - h * 0.01),
        wall,
      );
    }
    // Flag waves.
    final fx = bx + bw * 0.5, fy = by - h * 0.058;
    canvas.drawLine(
      Offset(fx, by - h * 0.03),
      Offset(fx, fy),
      Paint()
        ..color = const Color(0xFF2B5A5A)
        ..strokeWidth = 2,
    );
    final wave = math.sin(l * _tau * 6) * 2;
    canvas.drawPath(
      Path()
        ..moveTo(fx, fy)
        ..quadraticBezierTo(fx + 8, fy - 3 + wave, fx + 16, fy + 1)
        ..quadraticBezierTo(fx + 8, fy + 5 + wave, fx, fy + 6)
        ..close(),
      Paint()..color = _gold,
    );
    // Windows glow in turn.
    for (var i = 0; i < 6; i++) {
      final a = 0.65 + 0.35 * math.sin(l * _tau * 3 + i * 1.7);
      canvas.drawRect(
        Rect.fromLTWH(
          bx + bw * (0.08 + i * 0.15),
          by + h * 0.012,
          w * 0.02,
          h * 0.012,
        ),
        Paint()..color = const Color(0xFFFFD98A).withValues(alpha: a),
      );
    }
    // Trees sway.
    final tree = Paint()..color = const Color(0xFF0D3F3A);
    for (var i = 0; i < 4; i++) {
      const spots = [
        (0.06, 0.8, 0.13),
        (0.17, 0.82, 0.1),
        (0.86, 0.8, 0.13),
        (0.96, 0.82, 0.1),
      ];
      final s = spots[i];
      final sway = math.sin(l * _tau * 3 + i) * w * 0.006;
      canvas.drawCircle(Offset(w * s.$1 + sway, h * s.$2), w * s.$3, tree);
    }
    // Desk, book, glow.
    canvas.drawRect(
      Rect.fromLTRB(0, h * 0.875, w, h * 0.9),
      Paint()..color = const Color(0xFFC79657),
    );
    final bookGlow = Offset(w * 0.5, h * 0.865);
    canvas.drawCircle(
      bookGlow,
      w * 0.28,
      Paint()
        ..shader = RadialGradient(
          colors: [
            const Color(0xFFFFE3A0)
                .withValues(alpha: 0.35 + 0.12 * math.sin(l * _tau * 3)),
            const Color(0x00FFE3A0),
          ],
        ).createShader(Rect.fromCircle(center: bookGlow, radius: w * 0.28)),
    );
    for (final s in [-1.0, 1.0]) {
      canvas.drawPath(
        Path()
          ..moveTo(w * 0.5, h * 0.874)
          ..quadraticBezierTo(
            w * (0.5 + s * 0.12),
            h * 0.845,
            w * (0.5 + s * 0.26),
            h * 0.86,
          )
          ..lineTo(w * (0.5 + s * 0.24), h * 0.88)
          ..lineTo(w * 0.5, h * 0.882)
          ..close(),
        Paint()
          ..color = s < 0 ? const Color(0xFFFFF1D2) : const Color(0xFFFFE5B4),
      );
    }
    // A page that lifts and settles.
    final lift = math.max(0.0, math.sin(l * _tau * 2));
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.5, h * 0.874)
        ..quadraticBezierTo(
          w * 0.56,
          h * (0.85 - 0.03 * lift),
          w * 0.69,
          h * (0.862 - 0.012 * lift),
        )
        ..lineTo(w * 0.5, h * 0.878)
        ..close(),
      Paint()..color = Colors.white.withValues(alpha: 0.85),
    );
    // Books and pencil cup.
    canvas.drawRect(
      Rect.fromLTWH(w * 0.14, h * 0.858, w * 0.12, h * 0.016),
      Paint()..color = const Color(0xFFEFE6D2),
    );
    canvas.drawRect(
      Rect.fromLTWH(w * 0.14, h * 0.874, w * 0.12, h * 0.014),
      Paint()..color = const Color(0xFFD9CDB2),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(w * 0.04, h * 0.846, w * 0.07, h * 0.04),
        const Radius.circular(4),
      ),
      Paint()..color = const Color(0xFF6B5B45),
    );
    final pen = Paint()
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(w * 0.06, h * 0.846),
      Offset(w * 0.075, h * 0.815),
      pen..color = _gold,
    );
    canvas.drawLine(
      Offset(w * 0.085, h * 0.846),
      Offset(w * 0.1, h * 0.82),
      pen..color = const Color(0xFFE08A3C),
    );
    canvas.restore();

    // Fireflies rising from the book.
    for (var i = 0; i < 12; i++) {
      final speed = 1 + (i % 2);
      final phase = (_rand(i, 91.7) + l * speed) % 1;
      final x =
          w * (0.12 + 0.76 * _rand(i, 37.1)) + math.sin(l * _tau * 3 + i) * 8;
      final y = h * 0.9 - phase * h * 0.34;
      final a = math.sin(math.pi * phase) * 0.8 * sceneT;
      canvas.drawCircle(
        Offset(x, y),
        5,
        Paint()
          ..color = const Color(0xFFFFE9A0).withValues(alpha: a * 0.5)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 4),
      );
      canvas.drawCircle(
        Offset(x, y),
        1.6,
        Paint()..color = Colors.white.withValues(alpha: a),
      );
    }

    // Bottom-right swirl.
    final br = _seg(t, 0.3, 0.9);
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.35, h)
        ..cubicTo(w * 0.6, h * 0.98, w * 0.85, h * 0.96, w, h * 0.9)
        ..lineTo(w, h)
        ..close(),
      Paint()..color = _mint.withValues(alpha: 0.35 * br),
    );
    canvas.drawPath(
      Path()
        ..moveTo(w * 0.7, h * 0.985)
        ..cubicTo(w * 0.85, h * 0.97, w * 0.95, h * 0.93, w, h * 0.9),
      swirl..color = _gold.withValues(alpha: 0.7 * br),
    );
  }

  /// Leafy branch in the top-right corner, swaying gently.
  void _branch(Canvas canvas, double w, double h, double l, double a) {
    final stem = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round
      ..color = const Color(0xFF6E8B2F).withValues(alpha: a);
    final base = Offset(w + 6, h * 0.012);
    final tip = Offset(w * 0.78, h * 0.075);
    canvas.drawLine(base, tip, stem);
    for (var i = 0; i < 5; i++) {
      final f = (i + 1) / 5.5;
      final p = Offset.lerp(base, tip, f)!;
      final sway = math.sin(l * _tau * 3 + i * 0.8) * 0.08;
      for (final side in [-1.0, 1.0]) {
        if (i == 4 && side > 0) continue;
        canvas.save();
        canvas.translate(p.dx, p.dy);
        canvas.rotate(math.pi * 0.85 + side * 0.75 + sway);
        final len = w * (0.085 - i * 0.006);
        canvas.drawPath(
          Path()
            ..moveTo(0, 0)
            ..quadraticBezierTo(len * 0.5, -len * 0.32, len, 0)
            ..quadraticBezierTo(len * 0.5, len * 0.32, 0, 0)
            ..close(),
          Paint()
            ..color =
                (i.isEven ? const Color(0xFF9CC13F) : const Color(0xFF7BA32F))
                    .withValues(alpha: 0.9 * a),
        );
        canvas.restore();
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SceneBackdrop old) => false;
}

/// Fade + rise entrance with a start delay (ms).
class _Rise extends StatelessWidget {
  const _Rise({required this.child, required this.delay});
  final Widget child;
  final int delay;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 600 + delay),
      curve: Interval(delay / (600 + delay), 1, curve: Curves.easeOutCubic),
      builder: (context, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, 18 * (1 - t)),
          child: child,
        ),
      ),
      child: child,
    );
  }
}
