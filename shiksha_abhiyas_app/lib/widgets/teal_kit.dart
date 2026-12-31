import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../models/models.dart';
import '../theme/app_theme.dart';
import 'motion.dart';

/// Building blocks of the Teal Calm design (see design/directions).
/// Small uppercase teal label above a screen title.
class Eyebrow extends StatelessWidget {
  const Eyebrow(this.text, {super.key, this.color = AppColors.primary});
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Text(
    text.toUpperCase(),
    style: TextStyle(
      fontSize: 11,
      fontWeight: FontWeight.w700,
      letterSpacing: 1,
      color: color,
    ),
  );
}

/// Eyebrow + big title on the left, optional buttons on the right.
class ScreenHeader extends StatelessWidget {
  const ScreenHeader({
    super.key,
    required this.eyebrow,
    required this.title,
    this.blurb,
    this.icon,
    this.trailing = const [],
    this.top = true,
  });
  final String eyebrow;
  final String title;
  final String? blurb;
  final IconData? icon;
  final List<Widget> trailing;
  final bool top;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        18,
        top ? MediaQuery.paddingOf(context).top + 14 : 8,
        18,
        10,
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.tealTint,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (icon != null) ...[
                        Icon(icon, size: 13, color: AppColors.primary),
                        const SizedBox(width: 5),
                      ],
                      Text(
                        eyebrow,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primaryDeep,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 27,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                    height: 1.15,
                    letterSpacing: -0.2,
                  ),
                ),
                if (blurb != null) ...[
                  const SizedBox(height: 3),
                  Text(
                    blurb!,
                    maxLines: 2,
                    style: const TextStyle(
                      fontSize: 12.5,
                      height: 1.35,
                      color: AppColors.textMuted,
                    ),
                  ),
                ],
              ],
            ),
          ),
          for (final w in trailing) ...[const SizedBox(width: 10), w],
        ],
      ),
    );
  }
}

/// White rounded-square icon button (bell, back, close).
class SoftIconButton extends StatelessWidget {
  const SoftIconButton(
    this.icon, {
    super.key,
    required this.onTap,
    this.size = 42,
    this.tooltip,
  });
  final IconData icon;
  final VoidCallback? onTap;
  final double size;
  final String? tooltip;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: tooltip,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(size * 0.36),
            border: Border.all(color: AppColors.border),
          ),
          child: Icon(icon, size: size * 0.46, color: AppColors.text),
        ),
      ),
    );
  }
}

/// Rounded-square avatar with the first letter, as in the design.
class SquareAvatar extends StatelessWidget {
  const SquareAvatar(this.name, {super.key, this.size = 42, this.onTap});
  final String name;
  final double size;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(size * 0.36),
        ),
        child: Text(
          name.trim().isEmpty
              ? '?'
              : name.trim().characters.first.toUpperCase(),
          style: TextStyle(
            fontFamily: AppText.heading,
            fontSize: size * 0.4,
            fontWeight: FontWeight.w800,
            color: Colors.white,
          ),
        ),
      ),
    );
  }
}

/// White card with a thin border and a soft shadow.
class WhiteCard extends StatelessWidget {
  const WhiteCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(14),
    this.onTap,
    this.color = Colors.white,
    this.borderColor = AppColors.border,
    this.radius = 22,
  });
  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color color;
  final Color borderColor;
  final double radius;

  @override
  Widget build(BuildContext context) {
    return Bouncy(
      enabled: onTap != null,
      child: Container(
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(color: borderColor),
          boxShadow: AppShadows.card,
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(radius),
            onTap: onTap,
            child: Padding(padding: padding, child: child),
          ),
        ),
      ),
    );
  }
}

/// Subject look: 2-letter tile with a pastel colour.
class SubjectLook {
  const SubjectLook(this.letters, this.color);
  final String letters;
  final Color color;
}

SubjectLook subjectLook(String subject) {
  final s = subject.toLowerCase();
  if (s.contains('math') || s.contains('गणित')) {
    return const SubjectLook('Ma', Color(0xFF6366F1));
  }
  if (s.contains('social')) {
    return const SubjectLook('SS', Color(0xFF0EA5E9));
  }
  if (s.contains('science') || s.contains('विज्ञान')) {
    return const SubjectLook('Sc', Color(0xFF10B981));
  }
  if (s.contains('hindi') || s.contains('हिंदी') || s.contains('हिन्दी')) {
    return const SubjectLook('हि', Color(0xFFF97316));
  }
  if (s.contains('english') || s.contains('tense') || s.contains('grammar')) {
    return const SubjectLook('En', Color(0xFFEC4899));
  }
  final t = subject.trim();
  return SubjectLook(
    t.isEmpty ? '?' : (t.length > 2 ? t.substring(0, 2) : t),
    AppColors.primary,
  );
}

class LetterTile extends StatelessWidget {
  const LetterTile(this.subject, {super.key, this.size = 46, this.fontSize});
  final String subject;
  final double size;
  final double? fontSize;

  @override
  Widget build(BuildContext context) {
    final look = subjectLook(subject);
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: look.color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(size * 0.34),
      ),
      child: Text(
        look.letters,
        style: TextStyle(
          fontFamily: AppText.heading,
          fontSize: fontSize ?? size * 0.36,
          fontWeight: FontWeight.w800,
          color: look.color,
        ),
      ),
    );
  }
}

/// Round teal-tint chevron button at the end of a row.
class RoundGo extends StatelessWidget {
  const RoundGo({super.key, this.icon = LucideIcons.chevronRight});
  final IconData icon;

  @override
  Widget build(BuildContext context) => Container(
    width: 32,
    height: 32,
    decoration: const BoxDecoration(
      color: AppColors.tealTint,
      shape: BoxShape.circle,
    ),
    child: Icon(icon, size: 17, color: AppColors.primary),
  );
}

/// Small pill label (status, difficulty).
class MiniTag extends StatelessWidget {
  const MiniTag(this.text, {super.key, required this.color});
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.14),
      borderRadius: BorderRadius.circular(99),
    ),
    child: Text(
      text,
      style: TextStyle(
        fontSize: 10.5,
        fontWeight: FontWeight.w800,
        color: color,
      ),
    ),
  );
}

/// Segmented control: teal-tint track, white selected segment.
class SegmentedTabs extends StatelessWidget {
  const SegmentedTabs({
    super.key,
    required this.labels,
    required this.selected,
    required this.onChanged,
  });
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: AppColors.tealTint,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          for (var i = 0; i < labels.length; i++)
            Expanded(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => onChanged(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  padding: const EdgeInsets.symmetric(vertical: 10),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: i == selected ? Colors.white : Colors.transparent,
                    borderRadius: BorderRadius.circular(13),
                    boxShadow: i == selected ? AppShadows.card : null,
                  ),
                  child: Text(
                    labels[i],
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: i == selected
                          ? AppColors.text
                          : AppColors.textMuted,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// One test in a list: subject tile, title, meta, status tag, chevron.
class TestRow extends StatelessWidget {
  const TestRow({super.key, required this.test, required this.onTap});
  final PracticeTest test;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final done = test.isCompleted;
    final open = test.isInProgress;
    final tag = done
        ? MiniTag(
            'Done · ${(test.percentage ?? 0).round()}%',
            color: AppColors.success,
          )
        : open
        ? const MiniTag('In progress', color: AppColors.warning)
        : const MiniTag('New', color: AppColors.primary);
    return WhiteCard(
      onTap: onTap,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          LetterTile(test.subject),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  test.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                    height: 1.25,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '${test.totalMarks} marks · ${test.durationMins} min'
                  '${test.classLevel != null ? ' · Class ${test.classLevel}' : ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textMuted,
                  ),
                ),
                const SizedBox(height: 6),
                tag,
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            width: 40,
            height: 40,
            decoration: const BoxDecoration(
              color: AppColors.primaryDeep,
              shape: BoxShape.circle,
            ),
            child: const Icon(LucideIcons.play, size: 16, color: Colors.white),
          ),
        ],
      ),
    );
  }
}

/// Subject chips row (All / Science / Maths ...).
class ChipRow extends StatelessWidget {
  const ChipRow({
    super.key,
    required this.labels,
    required this.selected,
    required this.onChanged,
    this.padding = const EdgeInsets.symmetric(horizontal: 18),
  });
  final List<String> labels;
  final int selected;
  final ValueChanged<int> onChanged;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 40,
      child: ListView.separated(
        padding: padding,
        scrollDirection: Axis.horizontal,
        itemCount: labels.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final on = i == selected;
          return GestureDetector(
            onTap: () => onChanged(i),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              alignment: Alignment.center,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: on ? AppColors.primary : Colors.white,
                borderRadius: BorderRadius.circular(99),
                border: Border.all(
                  color: on ? AppColors.primary : AppColors.border,
                ),
              ),
              child: Text(
                labels[i],
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: on ? Colors.white : AppColors.textMuted,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Gradient stat tile: solid icon tile, big number, and a bar or a note.
class StatTile extends StatelessWidget {
  const StatTile(
    this.value,
    this.label,
    this.icon,
    this.color, {
    this.note,
    this.progress,
    super.key,
  });
  final String value;
  final String label;
  final IconData icon;
  final Color color;
  final String? note;

  /// 0 to 1; shows a thin bar when set.
  final double? progress;

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppColors.tint(color, 0.16), Colors.white],
        ),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.tint(color, 0.22)),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.10),
            blurRadius: 14,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: Stack(
        children: [
          Positioned(
            right: -16,
            top: -16,
            child: Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: color.withValues(alpha: 0.10),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: color,
                    borderRadius: BorderRadius.circular(11),
                    boxShadow: [
                      BoxShadow(
                        color: color.withValues(alpha: 0.30),
                        blurRadius: 8,
                        offset: const Offset(0, 3),
                      ),
                    ],
                  ),
                  child: Icon(icon, size: 17, color: Colors.white),
                ),
                const SizedBox(height: 12),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: Alignment.centerLeft,
                  child: Text(
                    value,
                    style: const TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 24,
                      fontWeight: FontWeight.w800,
                      color: AppColors.text,
                      height: 1.1,
                    ),
                  ),
                ),
                const SizedBox(height: 2),
                Text(label, style: AppText.small, maxLines: 1),
                const SizedBox(height: 8),
                if (progress != null)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(5),
                    child: LinearProgressIndicator(
                      value: progress!.clamp(0.04, 1.0),
                      minHeight: 5,
                      backgroundColor: AppColors.tint(color, 0.16),
                      valueColor: AlwaysStoppedAnimation(color),
                    ),
                  )
                else
                  Text(
                    note ?? '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                      color: color,
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// One item of a [StatStrip].
class StatItem {
  const StatItem(this.icon, this.value, this.label, this.color);
  final IconData icon;
  final String value;
  final String label;
  final Color color;
}

/// Several numbers in one white card, evenly spaced with thin dividers.
class StatStrip extends StatelessWidget {
  const StatStrip(
    this.items, {
    super.key,
    this.columns = 3,
    this.inline = false,
  });
  final List<StatItem> items;
  final int columns;

  /// Icon on the left, number and label on the right.
  final bool inline;

  @override
  Widget build(BuildContext context) {
    final rows = <List<StatItem>>[
      for (var i = 0; i < items.length; i += columns)
        items.sublist(
          i,
          i + columns > items.length ? items.length : i + columns,
        ),
    ];
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.08),
            blurRadius: 18,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        children: [
          for (var r = 0; r < rows.length; r++) ...[
            if (r > 0) const Divider(height: 1, color: AppColors.border),
            IntrinsicHeight(
              child: Row(
                children: [
                  for (var c = 0; c < columns; c++) ...[
                    if (c > 0)
                      const VerticalDivider(width: 1, color: AppColors.border),
                    Expanded(
                      child: c < rows[r].length
                          ? _StatCell(
                              rows[r][c],
                              inline: inline,
                              pad: columns > 2 ? 8 : 16,
                            )
                          : const SizedBox(),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _StatCell extends StatelessWidget {
  const _StatCell(this.item, {this.inline = false, this.pad = 16});
  final double pad;
  final StatItem item;
  final bool inline;

  @override
  Widget build(BuildContext context) {
    if (inline) {
      return Padding(
        padding: EdgeInsets.symmetric(vertical: 14, horizontal: pad),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.start,
          children: [
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: AppColors.tint(item.color, 0.14),
                shape: BoxShape.circle,
              ),
              child: Icon(item.icon, size: 17, color: item.color),
            ),
            const SizedBox(width: 8),
            Flexible(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  FittedBox(
                    alignment: Alignment.centerLeft,
                    fit: BoxFit.scaleDown,
                    child: Text(
                      item.value,
                      style: const TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 19,
                        fontWeight: FontWeight.w800,
                        color: AppColors.text,
                        height: 1.1,
                      ),
                    ),
                  ),
                  FittedBox(
                    alignment: Alignment.centerLeft,
                    fit: BoxFit.scaleDown,
                    child: Text(
                      item.label,
                      maxLines: 1,
                      style: AppText.small.copyWith(fontSize: 10.5),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 6),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: AppColors.tint(item.color, 0.14),
              shape: BoxShape.circle,
            ),
            child: Icon(item.icon, size: 18, color: item.color),
          ),
          const SizedBox(height: 10),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              item.value,
              style: const TextStyle(
                fontFamily: AppText.heading,
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: AppColors.text,
                height: 1.1,
              ),
            ),
          ),
          const SizedBox(height: 3),
          Text(
            item.label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: AppText.small.copyWith(fontSize: 11.5),
          ),
        ],
      ),
    );
  }
}
