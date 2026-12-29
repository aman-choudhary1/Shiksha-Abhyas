import 'dart:math' as math;

import 'package:flutter/gestures.dart' show kTouchSlop;
import 'package:flutter/material.dart';

/// The app's motion, in one place. Everything here stands still when the phone
/// has animations turned off.
Duration motion(BuildContext context, int ms) =>
    MediaQuery.disableAnimationsOf(context)
    ? Duration.zero
    : Duration(milliseconds: ms);

/// Shrinks a little while a finger is on it, then springs back.
class Bouncy extends StatefulWidget {
  const Bouncy({super.key, required this.child, this.enabled = true});
  final Widget child;
  final bool enabled;

  @override
  State<Bouncy> createState() => _BouncyState();
}

class _BouncyState extends State<Bouncy> {
  Offset? _down;

  void _release() {
    if (_down != null) setState(() => _down = null);
  }

  @override
  Widget build(BuildContext context) {
    final pressed = _down != null;
    return Listener(
      onPointerDown: widget.enabled
          ? (e) => setState(() => _down = e.position)
          : null,
      // A scroll that starts on a card should not keep it pressed.
      onPointerMove: (e) {
        if (_down != null && (e.position - _down!).distance > kTouchSlop) {
          _release();
        }
      },
      onPointerUp: (_) => _release(),
      onPointerCancel: (_) => _release(),
      child: AnimatedScale(
        scale: pressed ? 0.96 : 1,
        duration: motion(context, pressed ? 90 : 320),
        curve: pressed ? Curves.easeOut : Curves.easeOutBack,
        child: widget.child,
      ),
    );
  }
}

/// Springs in from small, with a little twist (icons).
class PopIn extends StatelessWidget {
  const PopIn({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 0, end: 1),
    duration: motion(context, 900),
    curve: Curves.elasticOut,
    builder: (context, t, child) => Transform.rotate(
      angle: (1 - t) * -0.5,
      child: Transform.scale(scale: t, child: child),
    ),
    child: child,
  );
}

/// Slides and fades the page in each time [index] changes, keeping its state.
class TabSwitch extends StatefulWidget {
  const TabSwitch({super.key, required this.index, required this.child});
  final int index;
  final Widget child;

  @override
  State<TabSwitch> createState() => _TabSwitchState();
}

class _TabSwitchState extends State<TabSwitch>
    with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, value: 1);
  int _from = 0;

  @override
  void didUpdateWidget(TabSwitch old) {
    super.didUpdateWidget(old);
    if (old.index != widget.index) {
      _from = old.index;
      _c.duration = motion(context, 320);
      _c.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _c,
    builder: (context, child) {
      final t = Curves.easeOutCubic.transform(_c.value);
      // Comes in from the side the tab was tapped on.
      final side = widget.index > _from ? 1.0 : -1.0;
      return Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(36 * side * (1 - t), 0),
          child: child,
        ),
      );
    },
    child: widget.child,
  );
}

/// One burst of confetti over [child], for a good score.
class Celebrate extends StatelessWidget {
  const Celebrate({super.key, required this.child, this.when = true});
  final Widget child;
  final bool when;

  @override
  Widget build(BuildContext context) {
    final show = when && !MediaQuery.disableAnimationsOf(context);
    return Stack(
      fit: StackFit.passthrough,
      children: [
        child,
        if (show)
          Positioned.fill(
            child: IgnorePointer(
              child: TweenAnimationBuilder<double>(
                tween: Tween(begin: 0, end: 1),
                duration: const Duration(milliseconds: 2600),
                builder: (context, t, _) =>
                    CustomPaint(painter: _ConfettiPainter(t)),
              ),
            ),
          ),
      ],
    );
  }
}

class _ConfettiPainter extends CustomPainter {
  const _ConfettiPainter(this.t);
  final double t;

  static const _colors = [
    Color(0xFF4F86F7),
    Color(0xFF10B981),
    Color(0xFFF59E0B),
    Color(0xFFEC4899),
    Color(0xFF8B5CF6),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    if (t >= 1) return;
    final random = math.Random(7);
    final fade = t < 0.7 ? 1.0 : (1 - t) / 0.3;
    for (var i = 0; i < 90; i++) {
      final angle = -math.pi / 2 + (random.nextDouble() - 0.5) * 2.4;
      final speed = 0.35 + random.nextDouble() * 0.65;
      final spin = random.nextDouble() * 12;
      // Thrown up from the middle, then gravity takes over.
      final x = size.width / 2 + math.cos(angle) * speed * size.width * t * 1.1;
      final y =
          size.height * 0.34 +
          math.sin(angle) * speed * size.height * 0.62 * t +
          size.height * 0.75 * t * t;
      canvas
        ..save()
        ..translate(x, y)
        ..rotate(spin * t * math.pi)
        ..drawRRect(
          RRect.fromRectAndRadius(
            const Rect.fromLTWH(-4, -2.5, 8, 5),
            const Radius.circular(2),
          ),
          Paint()..color = _colors[i % _colors.length].withValues(alpha: fade),
        )
        ..restore();
    }
  }

  @override
  bool shouldRepaint(_ConfettiPainter old) => old.t != t;
}
