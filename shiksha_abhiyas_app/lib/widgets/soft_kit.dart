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
  colors: [Color(0xFFE0F1EC), Color(0xFFF1F4EE), Color(0xFFF6F4EE)],
  stops: [0.0, 0.55, 1.0],
);

/// Page background: the same colours, gently fading from top to bottom.
const plusPageGradient = LinearGradient(
  begin: Alignment.topCenter,
  end: Alignment.bottomCenter,
  colors: [Color(0xFFF6F4EE), Color(0xFFF6F4EE), Color(0xFFF6F4EE)],
  stops: [0.0, 0.35, 1.0],
);

/// The colour the page fades to at the bottom (the nav bar blends into it).
const plusBg = Color(0xFFF6F4EE);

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

/// The app's glowing card under its older name (Student Plus screens).
class TintCard extends StatelessWidget {
  const TintCard({
    super.key,
    required this.color,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(14),
    this.radius = 22,
  });
  final Color color;
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double radius;

  @override
  Widget build(BuildContext context) => GlowCard(
    color: color,
    onTap: onTap,
    padding: padding,
    radius: radius,
    child: child,
  );
}

/// The app's solid icon tile under its older name (Student Plus screens).
class IconBubble extends StatelessWidget {
  const IconBubble(this.icon, this.color, {super.key, this.size = 44});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) => GemIcon(icon, color, size: size);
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
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.card,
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
          borderRadius: BorderRadius.circular(s * 0.32),
          color: color.withValues(alpha: 0.12),
        ),
        child: Icon(icon, size: s * 0.46, color: color),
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
          color: Colors.white,
          border: Border.all(color: AppColors.border),
          boxShadow: AppShadows.card,
        ),
        child: ClipRRect(
          borderRadius: shape,
          child: Stack(
            children: [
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
              if (subtitle != null) ...[
                const SizedBox(height: 6),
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
          color.withValues(alpha: 0.14),
          const Color(0xFFF1F0EA),
        ),
        borderRadius: BorderRadius.circular(99),
      ),
      alignment: Alignment.centerLeft,
      child: FractionallySizedBox(
        widthFactor: v == 0 ? 0.01 : v,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(99),
            color: color,
          ),
        ),
      ),
    );
  }
}
