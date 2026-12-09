import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

/// Subjects that orbit the logo: a hint of what the app is about.
const _orbit = [
  (LucideIcons.sigma, AppColors.primary),
  (LucideIcons.flaskConical, Color(0xFF10B981)),
  (LucideIcons.languages, Color(0xFFF59E0B)),
  (LucideIcons.landmark, Color(0xFF0EA5E9)),
  (LucideIcons.lightbulb, AppColors.orchid),
];

/// Brief branded intro, then on to the portal (if signed in) or login.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with SingleTickerProviderStateMixin {
  Timer? _timer;

  // One slow clock drives the orbit and the drifting glows.
  late final AnimationController _clock = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 16),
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
      _clock.stop();
    } else if (!_clock.isAnimating) {
      _clock.repeat();
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [
                Color(0xFFDCE9FF), // soft lavender
                Color(0xFFDDF1FF), // blush pink
                Color(0xFFFFF2DA), // warm peach
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Stack(
            children: [
              // Aurora glows that drift slowly.
              AnimatedBuilder(
                animation: _clock,
                builder: (context, _) {
                  final t = _clock.value * 2 * math.pi;
                  return Stack(
                    children: [
                      _Glow(
                        left: -120 + 30 * math.sin(t),
                        top: -80 + 20 * math.cos(t),
                        size: 420,
                        color: const Color(0xFF93C5FD),
                        opacity: 0.7,
                      ),
                      _Glow(
                        right: -140 + 26 * math.cos(t),
                        bottom: 40 + 24 * math.sin(t),
                        size: 440,
                        color: const Color(0xFFFFB86B),
                        opacity: 0.55,
                      ),
                      _Glow(
                        left: 40 + 20 * math.sin(t + 1),
                        bottom: -160,
                        size: 360,
                        color: const Color(0xFF7DD3FC),
                        opacity: 0.5,
                      ),
                    ],
                  );
                },
              ),
              SafeArea(
                child: SizedBox(
                  width: double.infinity,
                  child: Column(
                    children: [
                      const Spacer(flex: 4),
                      _OrbitLogo(clock: _clock),
                      const SizedBox(height: 18),
                      _Rise(
                        delay: 350,
                        child: const Text(
                          'Shiksha Abhyas',
                          style: TextStyle(
                            fontFamily: AppText.heading,
                            fontSize: 36,
                            fontWeight: FontWeight.w700,
                            color: AppColors.ink,
                            height: 1.1,
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      _Rise(
                        delay: 500,
                        child: Text(
                          'शिक्षा अभ्यास',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w600,
                            color: AppColors.primaryDeep,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      _Rise(
                        delay: 650,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.75),
                            borderRadius: BorderRadius.circular(99),
                            border: Border.all(color: Colors.white),
                            boxShadow: AppShadows.card,
                          ),
                          child: const Text(
                            'Practice Today. Excel Tomorrow.',
                            style: TextStyle(
                              fontSize: 13,
                              letterSpacing: 0.3,
                              fontWeight: FontWeight.w600,
                              color: AppColors.primaryDeep,
                            ),
                          ),
                        ),
                      ),
                      const Spacer(flex: 3),
                      // Fills over the splash duration.
                      TweenAnimationBuilder<double>(
                        tween: Tween(begin: 0, end: 1),
                        duration: const Duration(milliseconds: 2800),
                        curve: Curves.easeInOut,
                        builder: (context, t, _) => SizedBox(
                          width: 120,
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(99),
                            child: LinearProgressIndicator(
                              value: t,
                              minHeight: 4,
                              backgroundColor: Colors.white.withValues(
                                alpha: 0.7,
                              ),
                              valueColor: const AlwaysStoppedAnimation(
                                AppColors.primary,
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Text(
                        'VSK Education Initiative',
                        style: TextStyle(
                          fontSize: 12,
                          color: AppColors.textDim,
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
      ),
    );
  }
}

class _Glow extends StatelessWidget {
  const _Glow({
    this.left,
    this.right,
    this.top,
    this.bottom,
    required this.size,
    required this.color,
    required this.opacity,
  });
  final double? left, right, top, bottom;
  final double size;
  final Color color;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    return Positioned(
      left: left,
      right: right,
      top: top,
      bottom: bottom,
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(
            colors: [
              color.withValues(alpha: opacity),
              color.withValues(alpha: 0),
            ],
          ),
        ),
      ),
    );
  }
}

/// Logo tile with subject icons circling it.
class _OrbitLogo extends StatelessWidget {
  const _OrbitLogo({required this.clock});
  final Animation<double> clock;

  static const _size = 290.0;
  static const _radius = 118.0;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: _size,
      height: _size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          // Orbit tracks
          for (final r in const [_radius, _radius - 46])
            Container(
              width: r * 2,
              height: r * 2,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: AppColors.primary.withValues(
                    alpha: r == _radius ? 0.25 : 0.14,
                  ),
                ),
              ),
            ),
          AnimatedBuilder(
            animation: clock,
            builder: (context, _) {
              return Stack(
                alignment: Alignment.center,
                children: [
                  for (var i = 0; i < _orbit.length; i++)
                    Transform.translate(
                      offset: Offset.fromDirection(
                        2 * math.pi * (clock.value * 2 + i / _orbit.length),
                        _radius,
                      ),
                      child: _OrbitChip(
                        icon: _orbit[i].$1,
                        color: _orbit[i].$2,
                      ),
                    ),
                ],
              );
            },
          ),
          TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: 1),
            duration: const Duration(milliseconds: 1000),
            curve: Curves.elasticOut,
            builder: (context, t, child) =>
                Transform.scale(scale: t.clamp(0.0, 1.15), child: child),
            child: Container(
              width: 104,
              height: 104,
              decoration: BoxDecoration(
                gradient: AppColors.primaryGradient,
                borderRadius: BorderRadius.circular(34),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.6),
                    blurRadius: 44,
                    spreadRadius: 2,
                  ),
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.25),
                    blurRadius: 24,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              child: const Icon(
                LucideIcons.graduationCap,
                size: 54,
                color: Colors.white,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OrbitChip extends StatelessWidget {
  const _OrbitChip({required this.icon, required this.color});
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 42,
      height: 42,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(14),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.55),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Icon(icon, size: 20, color: Colors.white),
    );
  }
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
