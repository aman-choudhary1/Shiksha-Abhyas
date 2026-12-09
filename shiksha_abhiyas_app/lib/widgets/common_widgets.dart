import 'dart:ui' as ui;

import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../models/models.dart';

import 'package:shiksha_abhiyas_app/core/responsive.dart';

import '../theme/app_theme.dart';

/// Bottom space so scrolling content clears the floating nav bar.
const kNavClearance = 124.0;
const kPagePadding = EdgeInsets.fromLTRB(16, 8, 16, kNavClearance);

// ── Formatting helpers ────────────────────────────────────────────────────

const _months = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

String formatDate(DateTime d) => '${d.day} ${_months[d.month - 1]} ${d.year}';
String formatShortDate(DateTime d) => '${d.day} ${_months[d.month - 1]}';
String formatTaken(int sec) => '${sec ~/ 60}m ${sec % 60}s';
String formatPct(double v) =>
    v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);
Color scoreColor(double pct) =>
    pct >= 50 ? AppColors.success : AppColors.warning;

String greeting() {
  final h = DateTime.now().hour;
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Subject styling: every subject has a colour + icon ────────────────────

class SubjectStyle {
  const SubjectStyle(this.color, this.icon);
  final Color color;
  final IconData icon;

  /// Soft pastel used as the tile background.
  Color get pastel =>
      Color.alphaBlend(color.withValues(alpha: 0.13), Colors.white);
}

SubjectStyle subjectStyle(String subject) {
  final s = subject.toLowerCase();
  if (s.contains('math')) {
    return const SubjectStyle(AppColors.primary, LucideIcons.sigma);
  }
  if (s.contains('science')) {
    return s.contains('social')
        ? const SubjectStyle(Color(0xFF0EA5E9), LucideIcons.landmark)
        : const SubjectStyle(AppColors.success, LucideIcons.flaskConical);
  }
  if (s.contains('hindi')) {
    return const SubjectStyle(AppColors.warning, LucideIcons.languages);
  }
  if (s.contains('general')) {
    return const SubjectStyle(AppColors.orchid, LucideIcons.lightbulb);
  }
  return const SubjectStyle(AppColors.primaryDeep, LucideIcons.bookOpen);
}

// ── Motion ────────────────────────────────────────────────────────────────

/// Gentle fade + rise used to stagger sections in.
class FadeIn extends StatelessWidget {
  const FadeIn({super.key, required this.child, this.index = 0});
  final Widget child;
  final int index;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: Duration(milliseconds: 380 + index * 70),
      curve: Curves.easeOutCubic,
      builder: (context, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, 14 * (1 - t)),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

/// Number that counts up to [value] (used for scores).
class CountUp extends StatelessWidget {
  const CountUp(this.value, {super.key, required this.style, this.suffix = ''});
  final double value;
  final TextStyle style;
  final String suffix;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: value),
      duration: const Duration(milliseconds: 1100),
      curve: Curves.easeOutCubic,
      builder: (context, v, _) => Text('${v.round()}$suffix', style: style),
    );
  }
}

// ── Small building blocks ─────────────────────────────────────────────────

class AppBadge extends StatelessWidget {
  const AppBadge(
    this.text, {
    super.key,
    this.color = AppColors.primaryDeep,
    this.icon,
  });
  final String text;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: AppColors.tint(color, 0.12),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: color),
            const SizedBox(width: 4),
          ],
          Text(
            text,
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}

class MetaItem extends StatelessWidget {
  const MetaItem(
    this.icon,
    this.text, {
    super.key,
    this.color = AppColors.textDim,
  });
  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 5),
        Text(
          text,
          style: AppText.small.copyWith(
            fontWeight: FontWeight.w500,
            color: color,
          ),
        ),
      ],
    );
  }
}

class IconChip extends StatelessWidget {
  const IconChip(
    this.icon, {
    super.key,
    this.color = AppColors.primary,
    this.size = 40,
  });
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
        color: AppColors.tint(color, 0.13),
        borderRadius: BorderRadius.circular(s * 0.34),
      ),
      child: Icon(icon, color: color, size: s * 0.5),
    );
  }
}

/// Borderless white card with a soft violet shadow.
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(16),
    this.color = AppColors.surface,
  });
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        boxShadow: AppShadows.card,
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.lg),
          onTap: onTap,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// Light hero card (lavender -> blush -> peach, like the splash) with a soft
/// glow; text on it is dark ink.
class InkCard extends StatelessWidget {
  const InkCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(20),
    this.glow = AppColors.primary,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color glow;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFE3EDFF), Color(0xFFE4F4FF), Color(0xFFFFF2E5)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(AppRadius.xl),
        border: Border.all(color: Colors.white, width: 1.5),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.14),
            blurRadius: 28,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Stack(
        children: [
          Positioned(
            right: -50,
            top: -60,
            child: Container(
              width: 190,
              height: 190,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    glow.withValues(alpha: 0.22),
                    glow.withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Padding(padding: padding, child: child),
        ],
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader(
    this.title, {
    super.key,
    this.subtitle,
    this.actionLabel,
    this.onAction,
  });
  final String title;
  final String? subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12, top: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: AppText.h3.copyWith(fontSize: 18)),
                if (subtitle != null) Text(subtitle!, style: AppText.small),
              ],
            ),
          ),
          if (actionLabel != null)
            GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: onAction,
              child: Padding(
                padding: const EdgeInsets.only(left: 12, top: 4, bottom: 2),
                child: Row(
                  children: [
                    Text(
                      actionLabel!,
                      style: const TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: AppColors.primaryDeep,
                      ),
                    ),
                    const Icon(
                      LucideIcons.chevronRight,
                      size: 16,
                      color: AppColors.primaryDeep,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class GradientButton extends StatelessWidget {
  const GradientButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.gradient = AppColors.primaryGradient,
    this.height = 54,
  });
  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final Gradient gradient;
  final double height;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    final shadowColor = (gradient as LinearGradient).colors.first;
    return Opacity(
      opacity: onPressed == null && !loading ? 0.5 : 1,
      child: Container(
        height: height,
        decoration: BoxDecoration(
          gradient: gradient,
          borderRadius: BorderRadius.circular(height / 2.6),
          boxShadow: enabled
              ? [
                  BoxShadow(
                    color: shadowColor.withValues(alpha: 0.32),
                    blurRadius: 18,
                    offset: const Offset(0, 8),
                  ),
                ]
              : null,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(height / 2.6),
            onTap: enabled ? onPressed : null,
            child: Center(
              child: loading
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.4,
                        color: Colors.white,
                      ),
                    )
                  : Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          label,
                          style: const TextStyle(
                            fontFamily: AppText.heading,
                            fontSize: 15.5,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                        ),
                        if (icon != null) ...[
                          const SizedBox(width: 8),
                          Icon(icon, color: Colors.white, size: 18),
                        ],
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

class ScoreBar extends StatelessWidget {
  const ScoreBar(this.percentage, {super.key, this.color, this.height = 6});
  final double percentage;
  final Color? color;
  final double height;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(99),
      child: LinearProgressIndicator(
        value: (percentage / 100).clamp(0, 1),
        minHeight: height,
        backgroundColor: AppColors.border,
        valueColor: AlwaysStoppedAnimation(color ?? scoreColor(percentage)),
      ),
    );
  }
}

// ── Charts ────────────────────────────────────────────────────────────────

/// Circular percentage ring with the value in the middle.
class ScoreRing extends StatelessWidget {
  const ScoreRing(
    this.percentage, {
    super.key,
    this.size = 72,
    this.color = AppColors.primary,
    this.trackColor = AppColors.border,
    this.textColor = AppColors.text,
    this.thickness = 7,
    this.fontSize,
  });
  final double percentage;
  final double size;
  final Color color;
  final Color trackColor;
  final Color textColor;
  final double thickness;
  final double? fontSize;

  @override
  Widget build(BuildContext context) {
    final v = percentage.clamp(0, 100).toDouble();
    final rs = context.rs;
    final size = this.size * rs;
    final thickness = this.thickness * rs;
    return SizedBox(
      width: size,
      height: size,
      child: Stack(
        alignment: Alignment.center,
        children: [
          PieChart(
            PieChartData(
              startDegreeOffset: -90,
              sectionsSpace: 0,
              centerSpaceRadius: size / 2 - thickness,
              sections: [
                PieChartSectionData(
                  value: v == 0 ? 0.001 : v,
                  color: color,
                  radius: thickness,
                  showTitle: false,
                ),
                PieChartSectionData(
                  value: 100 - v,
                  color: trackColor,
                  radius: thickness,
                  showTitle: false,
                ),
              ],
            ),
            duration: Duration.zero,
          ),
          Text(
            '${v.round()}%',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontWeight: FontWeight.w700,
              fontSize: fontSize ?? size * 0.27,
              color: textColor,
            ),
          ),
        ],
      ),
    );
  }
}

/// Score trend across attempts (results are passed newest-first).
/// [dark] draws it for ink cards; [compact] is a small axis-free sparkline.
class TrendChart extends StatelessWidget {
  const TrendChart(
    this.results, {
    super.key,
    this.color = AppColors.primary,
    this.height = 160,
    this.dark = false,
    this.compact = false,
  });
  final List<TestResult> results;
  final Color color;
  final double height;
  final bool dark;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final data = results.reversed.toList();
    final line = dark ? Colors.white : color;
    final label = AppText.small.copyWith(
      fontSize: 10.5,
      color: dark ? Colors.white60 : AppColors.textDim,
    );
    if (data.length < 2) {
      return SizedBox(
        height: height,
        child: Center(
          child: Text('Complete 2 tests to see your trend', style: label),
        ),
      );
    }
    return SizedBox(
      height: height,
      child: Padding(
        padding: EdgeInsets.only(right: compact ? 4 : 14),
        child: LineChart(
          LineChartData(
            minY: 0,
            maxY: 100,
            minX: 0,
            maxX: (data.length - 1).toDouble(),
            gridData: FlGridData(
              show: !compact,
              drawVerticalLine: false,
              horizontalInterval: 50,
              getDrawingHorizontalLine: (_) => FlLine(
                color: dark ? Colors.white12 : AppColors.border,
                strokeWidth: 1,
                dashArray: const [4, 4],
              ),
            ),
            borderData: FlBorderData(show: false),
            titlesData: FlTitlesData(
              show: !compact,
              topTitles: const AxisTitles(),
              rightTitles: const AxisTitles(),
              leftTitles: AxisTitles(
                sideTitles: SideTitles(
                  showTitles: true,
                  reservedSize: 36,
                  interval: 50,
                  getTitlesWidget: (v, meta) =>
                      Text('${v.toInt()}%', style: label),
                ),
              ),
              bottomTitles: AxisTitles(
                sideTitles: SideTitles(
                  showTitles: true,
                  reservedSize: 26,
                  interval: 1,
                  getTitlesWidget: (v, meta) {
                    final i = v.toInt();
                    if (i < 0 || i >= data.length) return const SizedBox();
                    return Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Text(
                        formatShortDate(data[i].submittedAt),
                        style: label,
                      ),
                    );
                  },
                ),
              ),
            ),
            lineTouchData: LineTouchData(
              enabled: !compact,
              touchTooltipData: LineTouchTooltipData(
                getTooltipColor: (_) => dark ? Colors.white : AppColors.ink,
                getTooltipItems: (spots) => [
                  for (final s in spots)
                    LineTooltipItem(
                      '${formatPct(s.y)}%',
                      TextStyle(
                        color: dark ? AppColors.ink : Colors.white,
                        fontFamily: AppText.heading,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                ],
              ),
            ),
            lineBarsData: [
              LineChartBarData(
                spots: [
                  for (var i = 0; i < data.length; i++)
                    FlSpot(i.toDouble(), data[i].percentage),
                ],
                isCurved: true,
                curveSmoothness: 0.28,
                preventCurveOverShooting: true,
                color: line,
                barWidth: compact ? 2.5 : 3,
                dotData: FlDotData(
                  show: !compact,
                  getDotPainter: (spot, p, bar, i) => FlDotCirclePainter(
                    radius: 4,
                    color: dark ? AppColors.ink : Colors.white,
                    strokeWidth: 2.5,
                    strokeColor: line,
                  ),
                ),
                belowBarData: BarAreaData(
                  show: true,
                  gradient: LinearGradient(
                    colors: [
                      line.withValues(alpha: dark ? 0.28 : 0.22),
                      line.withValues(alpha: 0),
                    ],
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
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

// ── Greeting header (replaces the old banner; sits on the canvas) ─────────

class GreetingBar extends StatelessWidget {
  const GreetingBar({
    super.key,
    required this.user,
    required this.onProfile,
    this.caption,
  });
  final AppUser user;
  final VoidCallback onProfile;
  final String? caption;

  @override
  Widget build(BuildContext context) {
    final first = user.name.split(' ').first;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        MediaQuery.of(context).padding.top + 16,
        16,
        18,
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${greeting()} 👋',
                  style: AppText.bodyText.copyWith(fontSize: 13.5),
                ),
                const SizedBox(height: 2),
                Text(
                  first,
                  style: AppText.h1.copyWith(fontSize: 30, height: 1.1),
                ),
                if (caption != null) ...[
                  const SizedBox(height: 4),
                  Text(caption!, style: AppText.small),
                ],
              ],
            ),
          ),
          GestureDetector(
            onTap: onProfile,
            child: Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: AppColors.primaryGradient,
              ),
              child: Container(
                padding: const EdgeInsets.all(2.5),
                decoration: const BoxDecoration(
                  color: AppColors.bg,
                  shape: BoxShape.circle,
                ),
                child: UserAvatar(user, size: 44),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// ── Floating pill navigation ──────────────────────────────────────────────

class NavItem {
  const NavItem(this.icon, this.label);
  final IconData icon;
  final String label;
}

/// Floating glass bar. Every tab shows icon + label; the active one lifts
/// into a glowing rounded tile in the role's gradient (the same tile shape
/// as the splash logo). A soft fade sits behind it so scrolling content
/// blends out instead of colliding with the bar.
class FloatNavBar extends StatelessWidget {
  const FloatNavBar({
    super.key,
    required this.items,
    required this.index,
    required this.onTap,
    required this.gradient,
    this.background = AppColors.bg,
  });
  final List<NavItem> items;
  final int index;
  final ValueChanged<int> onTap;
  final LinearGradient gradient;

  /// The page colour the bar fades into.
  final Color background;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            background.withValues(alpha: 0),
            background.withValues(alpha: 0.94),
            background,
          ],
          stops: const [0, 0.4, 1],
        ),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(22, 28, 22, 12),
          child: Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(30),
              boxShadow: [
                BoxShadow(
                  color: AppColors.primaryDeep.withValues(alpha: 0.16),
                  blurRadius: 28,
                  offset: const Offset(0, 12),
                ),
              ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(30),
              child: BackdropFilter(
                filter: ui.ImageFilter.blur(sigmaX: 14, sigmaY: 14),
                child: Container(
                  height: context.sz(74).clamp(70.0, 84.0),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Colors.white.withValues(alpha: 0.82),
                        const Color(0xFFEBF3FF).withValues(alpha: 0.78),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(30),
                    border: Border.all(
                      color: Colors.white.withValues(alpha: 0.9),
                    ),
                  ),
                  child: Row(
                    children: [
                      for (var i = 0; i < items.length; i++)
                        Expanded(
                          child: _NavButton(
                            item: items[i],
                            selected: i == index,
                            gradient: gradient,
                            onTap: () => onTap(i),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NavButton extends StatelessWidget {
  const _NavButton({
    required this.item,
    required this.selected,
    required this.gradient,
    required this.onTap,
  });
  final NavItem item;
  final bool selected;
  final LinearGradient gradient;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? Colors.white : AppColors.textDim;
    return Semantics(
      button: true,
      selected: selected,
      label: item.label,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Center(
          // A rounded tile (not a long capsule) that glows when selected.
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeOutCubic,
            width: 66,
            height: 58,
            decoration: BoxDecoration(
              gradient: selected ? gradient : null,
              borderRadius: BorderRadius.circular(20),
              boxShadow: selected
                  ? [
                      BoxShadow(
                        color: gradient.colors.first.withValues(alpha: 0.6),
                        blurRadius: 18,
                        offset: const Offset(0, 6),
                      ),
                    ]
                  : null,
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                AnimatedScale(
                  scale: selected ? 1.08 : 1,
                  duration: const Duration(milliseconds: 280),
                  curve: Curves.easeOutBack,
                  child: Icon(item.icon, size: 22, color: color),
                ),
                const SizedBox(height: 4),
                Text(
                  item.label,
                  maxLines: 1,
                  overflow: TextOverflow.clip,
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 10.5,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    color: color,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ── Empty / loading / error states ────────────────────────────────────────

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
  });
  final IconData icon;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return _StateView(
      icon: icon,
      color: AppColors.primary,
      title: title,
      message: message,
      actionLabel: actionLabel,
      onAction: onAction,
    );
  }
}

/// Something went wrong; offers a retry.
class ErrorState extends StatelessWidget {
  const ErrorState({
    super.key,
    required this.message,
    this.actionLabel = 'Try again',
    this.onAction,
  });
  final String message;
  final String actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return _StateView(
      icon: LucideIcons.cloudOff,
      color: AppColors.rose,
      title: 'Something went wrong',
      message: message,
      actionLabel: actionLabel,
      onAction: onAction,
    );
  }
}

class _StateView extends StatelessWidget {
  const _StateView({
    required this.icon,
    required this.color,
    required this.title,
    required this.message,
    this.actionLabel,
    this.onAction,
  });
  final IconData icon;
  final Color color;
  final String title;
  final String message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 40),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Soft concentric halo behind the icon.
            Container(
              width: 128,
              height: 128,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: color.withValues(alpha: 0.07),
              ),
              child: Container(
                width: 92,
                height: 92,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: color.withValues(alpha: 0.12),
                ),
                child: Container(
                  width: 62,
                  height: 62,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.white,
                    boxShadow: [
                      BoxShadow(
                        color: color.withValues(alpha: 0.25),
                        blurRadius: 18,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Icon(icon, size: 28, color: color),
                ),
              ),
            ),
            const SizedBox(height: 22),
            Text(
              title,
              style: AppText.h3.copyWith(fontSize: 19),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Text(message, style: AppText.bodyText, textAlign: TextAlign.center),
            if (actionLabel != null) ...[
              const SizedBox(height: 22),
              SizedBox(
                width: 210,
                child: GradientButton(
                  label: actionLabel!,
                  onPressed: onAction,
                  height: 48,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Branded loader: the logo tile breathing over a soft ring.
class LoadingView extends StatefulWidget {
  const LoadingView({super.key, this.message});
  final String? message;

  @override
  State<LoadingView> createState() => _LoadingViewState();
}

class _LoadingViewState extends State<LoadingView>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedBuilder(
            animation: _c,
            builder: (context, _) {
              final t = Curves.easeInOut.transform(_c.value);
              return Container(
                width: 92 + 14 * t,
                height: 92 + 14 * t,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: AppColors.primary.withValues(alpha: 0.10 - 0.04 * t),
                ),
                child: Container(
                  width: 62,
                  height: 62,
                  decoration: BoxDecoration(
                    gradient: AppColors.primaryGradient,
                    borderRadius: BorderRadius.circular(20),
                    boxShadow: AppShadows.primary,
                  ),
                  child: const Icon(
                    LucideIcons.graduationCap,
                    color: Colors.white,
                    size: 30,
                  ),
                ),
              );
            },
          ),
          if (widget.message != null) ...[
            const SizedBox(height: 22),
            Text(widget.message!, style: AppText.bodyText),
          ],
        ],
      ),
    );
  }
}

// ── Dialog ────────────────────────────────────────────────────────────────

/// Branded confirmation dialog. Returns true when confirmed.
Future<bool> showConfirm(
  BuildContext context, {
  required IconData icon,
  required Color color,
  required String title,
  required String message,
  required String confirmLabel,
  String cancelLabel = 'Cancel',
}) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 28),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 26, 22, 18),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 62,
              height: 62,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: color, size: 28),
            ),
            const SizedBox(height: 16),
            Text(title, style: AppText.h2, textAlign: TextAlign.center),
            const SizedBox(height: 8),
            Text(message, style: AppText.bodyText, textAlign: TextAlign.center),
            const SizedBox(height: 22),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(ctx, false),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: Text(cancelLabel),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton(
                    onPressed: () => Navigator.pop(ctx, true),
                    style: FilledButton.styleFrom(
                      backgroundColor: color,
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: Text(confirmLabel),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );
  return ok ?? false;
}

// ── Practice test tile (list + dashboard) ─────────────────────────────────

/// Practice test card: subject + status chips, title, details, then the
/// action (Start / Resume for open tests, score + Retake for finished ones).
class TestCard extends StatelessWidget {
  const TestCard({super.key, required this.test, required this.onTap});
  final PracticeTest test;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(test.subject);
    final pct = test.percentage ?? 0;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.xl - 4),
        border: Border.all(
          color: test.isInProgress
              ? AppColors.tint(AppColors.primary, 0.4)
              : AppColors.border,
        ),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: s.pastel,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: Text(
                      test.subject,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: s.color,
                      ),
                    ),
                  ),
                ),
              ),
              if (test.isCompleted)
                const AppBadge('Completed', color: AppColors.success)
              else if (test.isInProgress)
                const AppBadge('In Progress', color: AppColors.warning),
              if (test.classLevel != null) ...[
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.surface2,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    'Class ${test.classLevel}',
                    style: AppText.small.copyWith(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),
          Text(
            test.title,
            style: AppText.h3.copyWith(fontSize: 17, height: 1.25),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          if (test.description.isNotEmpty) ...[
            const SizedBox(height: 6),
            Text(
              test.description,
              style: AppText.bodyText.copyWith(fontSize: 13),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
          const SizedBox(height: 14),
          const Divider(height: 1, color: AppColors.border),
          const SizedBox(height: 12),
          Row(
            children: [
              MetaItem(
                LucideIcons.clock,
                '${test.durationMins} mins',
                color: AppColors.textMuted,
              ),
              const SizedBox(width: 16),
              MetaItem(
                LucideIcons.target,
                '${test.totalMarks} marks',
                color: AppColors.textMuted,
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (test.isCompleted)
            Row(
              children: [
                const Icon(
                  LucideIcons.circleCheck,
                  size: 18,
                  color: AppColors.success,
                ),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    '${test.score ?? 0}/${test.totalMarks} (${pct.toStringAsFixed(2)}%)',
                    style: const TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.success,
                    ),
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: onTap,
                  icon: const Icon(LucideIcons.rotateCcw, size: 15),
                  label: const Text('Retake'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.text,
                    minimumSize: const Size(0, 40),
                    padding: const EdgeInsets.symmetric(horizontal: 14),
                    side: const BorderSide(color: AppColors.border),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    textStyle: const TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            )
          else
            GradientButton(
              label: test.isInProgress ? 'Resume Test' : 'Start Practice Test',
              icon: LucideIcons.play,
              onPressed: onTap,
              height: 46,
            ),
        ],
      ),
    );
  }
}

/// Stat tile: icon, label, big value, and a progress bar or caption.
class StatCard extends StatelessWidget {
  const StatCard({
    super.key,
    required this.icon,
    required this.color,
    required this.label,
    required this.value,
    this.badge,
    this.caption,
    this.progress,
  });
  final IconData icon;
  final Color color;
  final String label;
  final String value;
  final String? badge;
  final String? caption;

  /// 0-100; shows a bar under the value.
  final double? progress;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, AppColors.tint(color, 0.05)],
        ),
        borderRadius: BorderRadius.circular(AppRadius.lg),
        border: Border.all(color: AppColors.tint(color, 0.12)),
        boxShadow: AppShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            child: Container(
              height: 3,
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  colors: [color, AppColors.tint(color, 0.25)],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 16, 14, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: color,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Icon(icon, size: 19, color: Colors.white),
                    ),
                    const Spacer(),
                    if (badge != null)
                      Flexible(
                        child: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: AppBadge(badge!, color: color),
                        ),
                      ),
                  ],
                ),
                const Spacer(),
                Text(
                  label,
                  style: AppText.small.copyWith(fontWeight: FontWeight.w600),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  value,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 28,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                    height: 1.15,
                  ),
                ),
                const SizedBox(height: 4),
                if (progress != null)
                  ScoreBar(progress!, color: color)
                else if (caption != null)
                  Text(
                    caption!,
                    style: AppText.small.copyWith(fontSize: 11.5),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Avatar ────────────────────────────────────────────────────────────────

class UserAvatar extends StatelessWidget {
  const UserAvatar(this.user, {super.key, this.size = 38});
  final AppUser user;
  final double size;

  @override
  Widget build(BuildContext context) {
    final s = context.sz(size);
    return Container(
      width: s,
      height: s,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        gradient: AppColors.primaryGradient,
        shape: BoxShape.circle,
      ),
      child: Text(
        user.name.characters.first.toUpperCase(),
        style: TextStyle(
          fontFamily: AppText.heading,
          fontSize: s * 0.42,
          fontWeight: FontWeight.w700,
          color: Colors.white,
        ),
      ),
    );
  }
}

/// Filter/selector pill: brand purple when selected, white otherwise.
class FilterPill extends StatelessWidget {
  const FilterPill(
    this.label, {
    super.key,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : Colors.white,
          borderRadius: BorderRadius.circular(99),
          boxShadow: selected
              ? [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.3),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ]
              : AppShadows.card,
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: AppText.heading,
            fontSize: 13,
            fontWeight: FontWeight.w600,
            color: selected ? Colors.white : AppColors.textMuted,
          ),
        ),
      ),
    );
  }
}

/// Rounded white search field with no outline.
class SearchField extends StatelessWidget {
  const SearchField({super.key, required this.hint, required this.onChanged});
  final String hint;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        boxShadow: AppShadows.card,
      ),
      child: TextField(
        onChanged: onChanged,
        decoration: InputDecoration(
          hintText: hint,
          prefixIcon: const Icon(LucideIcons.search, size: 20),
          filled: false,
          border: InputBorder.none,
          enabledBorder: InputBorder.none,
          focusedBorder: InputBorder.none,
          contentPadding: const EdgeInsets.symmetric(vertical: 15),
        ),
      ),
    );
  }
}

// ── Brand illustration (login) ────────────────────────────────────────────

/// The web app's test illustration, bobbing gently over a soft halo.
class FloatingIllustration extends StatefulWidget {
  const FloatingIllustration({
    super.key,
    this.width = 200,
    this.amplitude = 8,
    this.asset = 'assets/images/test_illustration.svg',
  });
  final double width;
  final double amplitude;
  final String asset;

  @override
  State<FloatingIllustration> createState() => _FloatingIllustrationState();
}

class _FloatingIllustrationState extends State<FloatingIllustration>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 2800),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Respect the system "reduce motion" setting.
    if (MediaQuery.disableAnimationsOf(context)) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.width,
      child: Stack(
        alignment: Alignment.center,
        children: [
          Container(
            width: widget.width * 0.85,
            height: widget.width * 0.85,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: RadialGradient(
                colors: [
                  AppColors.primary.withValues(alpha: 0.18),
                  AppColors.primary.withValues(alpha: 0),
                ],
              ),
            ),
          ),
          AnimatedBuilder(
            animation: _c,
            builder: (context, child) => Transform.translate(
              offset: Offset(
                0,
                widget.amplitude *
                    (Curves.easeInOut.transform(_c.value) * 2 - 1),
              ),
              child: child,
            ),
            child: SvgPicture.asset(widget.asset, width: widget.width),
          ),
        ],
      ),
    );
  }
}
