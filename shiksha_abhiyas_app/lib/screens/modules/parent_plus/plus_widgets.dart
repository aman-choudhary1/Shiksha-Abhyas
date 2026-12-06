import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';

/// Frame for a screen opened from the portal: back button, title, content.
class PlusPage extends StatelessWidget {
  const PlusPage({
    super.key,
    required this.title,
    required this.child,
    this.subtitle,
    this.actions = const [],
    this.floating,
  });
  final String title;
  final String? subtitle;
  final Widget child;
  final List<Widget> actions;
  final Widget? floating;

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        floatingActionButton: floating,
        floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
        body: Column(
          children: [
            SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(8, 8, 12, 8),
                child: Row(
                  children: [
                    IconButton(
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).maybePop(),
                      icon: const Icon(LucideIcons.arrowLeft),
                    ),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            style: AppText.h2,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          if (subtitle != null)
                            Text(subtitle!, style: AppText.small),
                        ],
                      ),
                    ),
                    ...actions,
                  ],
                ),
              ),
            ),
            Expanded(child: child),
          ],
        ),
      ),
    );
  }
}

/// Loads data once (and again on pull-to-refresh), with loading and error
/// states. Give it a new `key` to load again, e.g. when the month changes.
class AsyncPage<T> extends StatefulWidget {
  const AsyncPage({
    super.key,
    required this.load,
    required this.builder,
    this.message = 'Loading…',
  });
  final Future<T> Function() load;

  /// Should return a scrollable (ListView) so pull-to-refresh works.
  final Widget Function(
    BuildContext context,
    T data,
    Future<void> Function() reload,
  )
  builder;
  final String message;

  @override
  State<AsyncPage<T>> createState() => _AsyncPageState<T>();
}

class _AsyncPageState<T> extends State<AsyncPage<T>> {
  T? _data;
  String? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    try {
      final data = await widget.load();
      if (!mounted) return;
      setState(() {
        _data = data;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        // Keep what is on screen when a refresh fails.
        _error = _data == null ? '$e'.replaceFirst('Exception: ', '') : null;
        _loading = false;
      });
    }
  }

  Future<void> _reload() => _fetch();

  @override
  Widget build(BuildContext context) {
    if (_loading) return LoadingView(message: widget.message);
    if (_error != null) {
      return ErrorState(
        message: _error!,
        onAction: () {
          setState(() => _loading = true);
          _fetch();
        },
      );
    }
    return RefreshIndicator(
      onRefresh: _reload,
      child: widget.builder(context, _data as T, _reload),
    );
  }
}

/// Initials in a gradient circle (children have no photo).
class ChildAvatar extends StatelessWidget {
  const ChildAvatar(this.name, {super.key, this.size = 44});
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final parts = name.trim().split(RegExp(r'\s+'));
    final initials = parts.length > 1
        ? '${parts.first[0]}${parts.last[0]}'
        : parts.first.substring(0, parts.first.length.clamp(0, 2));
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: const BoxDecoration(
        gradient: AppColors.primaryGradient,
        shape: BoxShape.circle,
      ),
      child: Text(
        initials.toUpperCase(),
        style: TextStyle(
          fontFamily: AppText.heading,
          fontWeight: FontWeight.w700,
          fontSize: size * 0.36,
          color: Colors.white,
        ),
      ),
    );
  }
}

/// Pills to switch between the guardian's children (hidden for one child).
class ChildSwitcher extends StatelessWidget {
  const ChildSwitcher({super.key, required this.session});
  final PlusSession session;

  @override
  Widget build(BuildContext context) {
    if (session.children.length < 2) return const SizedBox.shrink();
    return SizedBox(
      height: 52,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: session.children.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (_, i) {
          final c = session.children[i];
          final on = c.id == session.selectedId;
          return GestureDetector(
            onTap: () {
              HapticFeedback.selectionClick();
              session.select(c.id);
            },
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              padding: const EdgeInsets.fromLTRB(6, 6, 16, 6),
              decoration: BoxDecoration(
                color: on
                    ? AppColors.tint(AppColors.primary, 0.12)
                    : Colors.white,
                borderRadius: BorderRadius.circular(30),
                border: Border.all(
                  color: on ? AppColors.primary : AppColors.border,
                  width: on ? 1.6 : 1,
                ),
              ),
              child: Row(
                children: [
                  ChildAvatar(c.name, size: 38),
                  const SizedBox(width: 10),
                  Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        c.name.split(' ').first,
                        style: AppText.label.copyWith(color: AppColors.ink),
                      ),
                      if (c.classLabel.isNotEmpty)
                        Text(c.classLabel, style: AppText.small),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// "‹  December, 2026  ›"
class MonthHeader extends StatelessWidget {
  const MonthHeader({
    super.key,
    required this.month,
    required this.onPrev,
    required this.onNext,
  });
  final DateTime month;
  final VoidCallback? onPrev; // null = disabled
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    Widget arrow(IconData icon, VoidCallback? onTap) => IconButton(
      onPressed: onTap,
      style: IconButton.styleFrom(
        side: BorderSide(
          color: onTap == null ? AppColors.border : AppColors.hint,
        ),
        minimumSize: const Size(40, 40),
      ),
      icon: Icon(icon, size: 18),
    );
    return Row(
      children: [
        arrow(LucideIcons.chevronLeft, onPrev),
        Expanded(
          child: Text(
            '${monthNames[month.month - 1]}, ${month.year}',
            textAlign: TextAlign.center,
            style: AppText.h3,
          ),
        ),
        arrow(LucideIcons.chevronRight, onNext),
      ],
    );
  }
}

/// Sunday-first month grid. [marks] colours days by 'YYYY-MM-DD'.
class MonthCalendar extends StatelessWidget {
  const MonthCalendar({
    super.key,
    required this.month,
    required this.marks,
    this.onDay,
  });
  final DateTime month;
  final Map<String, Color> marks;
  final ValueChanged<DateTime>? onDay;

  @override
  Widget build(BuildContext context) {
    final first = DateTime(month.year, month.month, 1);
    final daysIn = DateTime(month.year, month.month + 1, 0).day;
    final lead = first.weekday % 7; // Sunday = 0
    final today = dayKey(DateTime.now());
    const heads = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return Column(
      children: [
        Row(
          children: [
            for (final h in heads)
              Expanded(
                child: Center(
                  child: Text(
                    h,
                    style: AppText.small.copyWith(color: AppColors.hint),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 8),
        GridView.count(
          crossAxisCount: 7,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          mainAxisSpacing: 6,
          crossAxisSpacing: 6,
          children: [
            for (var i = 0; i < lead; i++) const SizedBox.shrink(),
            for (var d = 1; d <= daysIn; d++)
              _DayCell(
                day: d,
                color: marks[dayKey(DateTime(month.year, month.month, d))],
                isToday: dayKey(DateTime(month.year, month.month, d)) == today,
                onTap: onDay == null
                    ? null
                    : () => onDay!(DateTime(month.year, month.month, d)),
              ),
          ],
        ),
      ],
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.day,
    required this.color,
    required this.isToday,
    required this.onTap,
  });
  final int day;
  final Color? color;
  final bool isToday;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: color?.withValues(alpha: 0.2),
          shape: BoxShape.circle,
          border: isToday
              ? Border.all(color: AppColors.primary, width: 2)
              : (color != null
                    ? Border.all(color: color!.withValues(alpha: 0.55))
                    : null),
        ),
        child: Text(
          '$day',
          style: TextStyle(
            fontFamily: AppText.heading,
            fontSize: 13.5,
            fontWeight: color != null || isToday
                ? FontWeight.w700
                : FontWeight.w500,
            color: AppColors.ink,
          ),
        ),
      ),
    );
  }
}

/// A coloured dot + label for calendar legends.
class LegendDot extends StatelessWidget {
  const LegendDot(this.color, this.label, {super.key});
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [
      Container(
        width: 11,
        height: 11,
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.3),
          shape: BoxShape.circle,
          border: Border.all(color: color),
        ),
      ),
      const SizedBox(width: 6),
      Text(label, style: AppText.small),
    ],
  );
}

/// Status chip: Active / Resolved / Closed / Pending / Approved / Rejected.
class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final String status;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (status) {
      'active' => ('Active', AppColors.primaryDeep),
      'resolved' => ('Resolved', AppColors.success),
      'closed' => ('Closed', AppColors.textDim),
      'approved' => ('Approved', AppColors.success),
      'rejected' => ('Declined', AppColors.danger),
      _ => ('Pending', AppColors.warning),
    };
    return AppBadge(label, color: color);
  }
}

/// Shows a message at the bottom (errors and confirmations).
void plusSnack(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

/// Opens [builder] as a rounded bottom sheet that moves up with the keyboard.
Future<T?> showPlusSheet<T>(BuildContext context, WidgetBuilder builder) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: Colors.white,
    constraints: BoxConstraints(
      maxHeight: MediaQuery.sizeOf(context).height * 0.92,
    ),
    builder: (ctx) => Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(ctx).bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: builder(ctx),
        ),
      ),
    ),
  );
}

/// Standard text field look used in the Parent Plus forms.
InputDecoration plusField(String hint, {IconData? icon}) => InputDecoration(
  hintText: hint,
  prefixIcon: icon == null
      ? null
      : Icon(icon, size: 19, color: AppColors.textDim),
  filled: true,
  fillColor: AppColors.bg,
  border: OutlineInputBorder(
    borderRadius: BorderRadius.circular(16),
    borderSide: BorderSide.none,
  ),
  contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
);

/// Pick which child a form is for (only shown when there is more than one).
class ChildPicker extends StatelessWidget {
  const ChildPicker({
    super.key,
    required this.children,
    required this.selectedId,
    required this.onChanged,
  });
  final List<ChildInfo> children;
  final int? selectedId;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    if (children.length < 2) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final c in children)
            FilterPill(
              c.name.split(' ').first,
              selected: c.id == selectedId,
              onTap: () => onChanged(c.id),
            ),
        ],
      ),
    );
  }
}

/// Soft accent colours that give each feature its own personality while the
/// brand blue stays the main colour. Looked up by feature or category name
/// (not case sensitive).
Color plusAccent(String key) => switch (key.toLowerCase()) {
  'achievements' => const Color(0xFFEAB308),
  'syllabus' => const Color(0xFF14B8A6),
  'attendance' => const Color(0xFF22C55E),
  'student diary' => const Color(0xFF4F86F7),
  'learning feedback' => const Color(0xFFEC4899),
  'academic performance' => const Color(0xFF8B5CF6),
  'apply leave' => const Color(0xFFF43F5E),
  'circular / announcement' => const Color(0xFF14B8A6),
  'student support material' => const Color(0xFFF97316),
  'co-curricular activities' => const Color(0xFF22C55E),
  'request' => const Color(0xFFF59E0B),
  'school communication' => const Color(0xFF6366F1),
  'attender' => const Color(0xFF06B6D4),
  'gallery' => const Color(0xFFEC4899),
  'school contact' => const Color(0xFF0EA5E9),
  'calendar' => const Color(0xFFF59E0B),
  'personal info' => const Color(0xFF4F86F7),
  'add child' => const Color(0xFF22C55E),
  // Request categories
  'general' => const Color(0xFF6366F1),
  'academic' => const Color(0xFF8B5CF6),
  'fee' => const Color(0xFFF59E0B),
  'transport' => const Color(0xFF06B6D4),
  'health' => const Color(0xFFF43F5E),
  _ => AppColors.primary,
};

/// A card with a soft solid tint of [color] and a thin matching border.
/// Clean and flat: colour comes from the fill, not from decoration.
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

/// White rounded icon bubble that sits on a [TintCard].
class IconBubble extends StatelessWidget {
  const IconBubble(this.icon, this.color, {super.key, this.size = 44});
  final IconData icon;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(size * 0.36),
      ),
      child: Icon(icon, size: size * 0.5, color: color),
    );
  }
}
