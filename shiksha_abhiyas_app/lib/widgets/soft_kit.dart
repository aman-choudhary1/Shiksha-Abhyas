import 'package:flutter/material.dart';

import 'motion.dart';

import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

/// The blue header band that gives every screen the same identity.
/// The login's blue gradient (avatars, nav, main buttons).
const plusBandGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [AppColors.primary, AppColors.primaryEnd],
);

/// Soft header: sky blue, lavender and a touch of peach, as on the login.
const plusHeaderGradient = LinearGradient(
  begin: Alignment.topLeft,
  end: Alignment.bottomRight,
  colors: [Color(0xFFD9E6FF), Color(0xFFE6EEFF), Color(0xFFFFEEE2)],
  stops: [0.0, 0.55, 1.0],
);

/// Page background: the same colours, gently fading from top to bottom.
const plusPageGradient = LinearGradient(
  begin: Alignment.topCenter,
  end: Alignment.bottomCenter,
  colors: [Color(0xFFF1F5FF), Color(0xFFF8FAFE), Color(0xFFFBFCFF)],
  stops: [0.0, 0.35, 1.0],
);

/// The colour the page fades to at the bottom (the nav bar blends into it).
const plusBg = Color(0xFFFBFCFF);

/// Header band: the soft login gradient with faint rings, dark text on top.
class PlusBand extends StatelessWidget {
  const PlusBand({
    super.key,
    required this.child,
    this.bottom = 18,
    this.horizontal = 16,
  });
  final Widget child;
  final double bottom;
  final double horizontal;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        gradient: plusHeaderGradient,
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(30)),
      ),
      child: CustomPaint(
        painter: const _Rings(),
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            horizontal,
            MediaQuery.paddingOf(context).top + 10,
            horizontal,
            bottom,
          ),
          child: child,
        ),
      ),
    );
  }
}

class _Rings extends CustomPainter {
  const _Rings();

  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.3
      ..color = AppColors.primary.withValues(alpha: 0.14);
    final c = Offset(size.width * 0.92, size.height * 0.12);
    for (final r in [60.0, 100.0, 140.0]) {
      canvas.drawCircle(c, r, p);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// A card with a soft solid tint of [color] and a thin matching border.
/// Clean and flat: colour comes from the fill, not from decoration.
class TintCard extends StatelessWidget {
  const TintCard({
    super.key,
    required this.color,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(14),
    this.radius = 18,
  });
  final Color color;
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Color.alphaBlend(color.withValues(alpha: 0.09), Colors.white),
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: BorderSide(color: color.withValues(alpha: 0.22)),
      ),
      child: InkWell(
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// White rounded chip with a coloured icon; sits on a pastel card.
class IconBubble extends StatelessWidget {
  const IconBubble(this.icon, this.color, {super.key, this.size = 44});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final s = context.sz(size);
    return Container(
      width: s,
      height: s,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(s * 0.32),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.10),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Icon(icon, size: s * 0.5, color: color),
    );
  }
}

/// Frosted white panel that sits on a header band (summaries, hero cards).
class FrostCard extends StatelessWidget {
  const FrostCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
  });
  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Colors.white.withValues(alpha: 0.92),
            Colors.white.withValues(alpha: 0.70),
          ],
        ),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white, width: 1.2),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.08),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: child,
    );
  }
}

/// Small rounded label with an optional icon, tinted by [color].
class SoftChip extends StatelessWidget {
  const SoftChip(
    this.text, {
    super.key,
    this.icon,
    this.color = AppColors.textMuted,
  });
  final String text;
  final IconData? icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: color),
            const SizedBox(width: 5),
          ],
          Flexible(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: color,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Solid gradient icon tile with a coloured glow (light > colour > deep).
class GemIcon extends StatelessWidget {
  const GemIcon(this.icon, this.color, {super.key, this.size = 42});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final s = context.sz(size);
    return PopIn(
      child: Container(
        width: s,
        height: s,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(s * 0.31),
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color.lerp(color, Colors.white, 0.35)!,
              color,
              Color.lerp(color, const Color(0xFF1E1B4B), 0.22)!,
            ],
            stops: const [0.0, 0.6, 1.0],
          ),
          boxShadow: [
            BoxShadow(
              color: color.withValues(alpha: 0.45),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Icon(icon, size: s * 0.46, color: Colors.white),
      ),
    );
  }
}

/// Card that fades from white to a tint of [color], with a soft glow in the
/// corner and optionally two gentle waves along the bottom.
class GlowCard extends StatelessWidget {
  const GlowCard({
    super.key,
    required this.color,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.radius = 24,
    this.wave = false,
    this.onTap,
  });
  final Color color;
  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final bool wave;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final shape = BorderRadius.circular(radius);
    return Bouncy(
      enabled: onTap != null,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: shape,
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Colors.white,
              Colors.white,
              Color.alphaBlend(color.withValues(alpha: 0.13), Colors.white),
            ],
            stops: const [0.0, 0.5, 1.0],
          ),
          border: Border.all(
            color: Color.alphaBlend(
              color.withValues(alpha: 0.16),
              AppColors.border,
            ),
          ),
          boxShadow: [
            BoxShadow(
              color: color.withValues(alpha: 0.12),
              blurRadius: 18,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: shape,
          child: Stack(
            children: [
              Positioned(
                right: -48,
                top: -56,
                child: Container(
                  width: 130,
                  height: 130,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(
                      colors: [
                        color.withValues(alpha: 0.22),
                        color.withValues(alpha: 0.0),
                      ],
                    ),
                  ),
                ),
              ),
              if (wave)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: 26,
                  child: CustomPaint(painter: _WavePainter(color)),
                ),
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: onTap,
                  child: SizedBox(
                    width: double.infinity,
                    child: Padding(padding: padding, child: child),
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

class _WavePainter extends CustomPainter {
  const _WavePainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    Path wave(double base, double amp) {
      final w = size.width;
      final h = size.height;
      return Path()
        ..moveTo(0, h * base)
        ..cubicTo(
          w * 0.125,
          h * (base - amp),
          w * 0.25,
          h * (base + amp),
          w * 0.375,
          h * base,
        )
        ..cubicTo(
          w * 0.5,
          h * (base - amp),
          w * 0.625,
          h * (base - amp),
          w * 0.75,
          h * base,
        )
        ..cubicTo(
          w * 0.85,
          h * (base + amp),
          w * 0.92,
          h * (base - amp),
          w,
          h * base,
        )
        ..lineTo(w, h)
        ..lineTo(0, h)
        ..close();
    }

    canvas.drawPath(
      wave(0.55, 0.35),
      Paint()..color = color.withValues(alpha: 0.13),
    );
    canvas.drawPath(
      wave(0.72, 0.3),
      Paint()..color = color.withValues(alpha: 0.10),
    );
  }

  @override
  bool shouldRepaint(covariant _WavePainter old) => old.color != color;
}

/// Page title with a short gradient underline, as on the web portal.
class PageTitle extends StatelessWidget {
  const PageTitle(this.title, {super.key, this.subtitle, this.trailing});
  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: AppText.h1.copyWith(fontSize: 28, height: 1.1),
              ),
              const SizedBox(height: 6),
              Container(
                width: 38,
                height: 4,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(4),
                  gradient: AppColors.primaryGradient,
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 8),
                Text(
                  subtitle!,
                  style: AppText.bodyText.copyWith(fontSize: 13.5),
                ),
              ],
            ],
          ),
        ),
        if (trailing != null) ...[const SizedBox(width: 12), trailing!],
      ],
    );
  }
}

/// Slim progress bar with a light-to-colour gradient fill (0-100).
class GradientBar extends StatelessWidget {
  const GradientBar(this.percentage, this.color, {super.key, this.height = 6});
  final double percentage;
  final Color color;
  final double height;

  @override
  Widget build(BuildContext context) {
    final v = (percentage / 100).clamp(0.0, 1.0);
    return Container(
      height: height,
      decoration: BoxDecoration(
        color: Color.alphaBlend(
          color.withValues(alpha: 0.13),
          const Color(0xFFF1F5F9),
        ),
        borderRadius: BorderRadius.circular(99),
      ),
      alignment: Alignment.centerLeft,
      child: FractionallySizedBox(
        widthFactor: v == 0 ? 0.01 : v,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(99),
            gradient: LinearGradient(
              colors: [Color.lerp(color, Colors.white, 0.45)!, color],
            ),
          ),
        ),
      ),
    );
  }
}
