import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';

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

/// Frame for a screen opened from the portal: blue band with a back button
/// and title, then the content.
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
        backgroundColor: plusBg,
        floatingActionButton: floating,
        floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
        body: DecoratedBox(
          decoration: const BoxDecoration(gradient: plusPageGradient),
          child: Column(
            children: [
              PlusBand(
                bottom: 16,
                horizontal: 6,
                child: Row(
                  children: [
                    IconButton(
                      tooltip: 'Back',
                      onPressed: () => Navigator.of(context).maybePop(),
                      icon: const Icon(
                        LucideIcons.arrowLeft,
                        color: AppColors.ink,
                      ),
                    ),
                    const SizedBox(width: 2),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                              color: AppColors.ink,
                            ),
                          ),
                          if (subtitle != null)
                            Text(
                              subtitle!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 12.5,
                                color: AppColors.textMuted,
                              ),
                            ),
                        ],
                      ),
                    ),
                    IconButtonTheme(
                      data: IconButtonThemeData(
                        style: IconButton.styleFrom(
                          foregroundColor: AppColors.primaryDeep,
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: actions,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              Expanded(child: child),
            ],
          ),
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
    final s = context.sz(size);
    final parts = name.trim().split(RegExp(r'\s+'));
    final initials = parts.length > 1
        ? '${parts.first[0]}${parts.last[0]}'
        : parts.first.substring(0, parts.first.length.clamp(0, 2));
    return Container(
      width: s,
      height: s,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        gradient: plusBandGradient,
        borderRadius: BorderRadius.circular(s * 0.28),
      ),
      child: Text(
        initials.toUpperCase(),
        style: TextStyle(
          fontFamily: AppText.heading,
          fontWeight: FontWeight.w700,
          fontSize: s * 0.36,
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

/// Standard text field look used in the Student Plus forms.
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

/// Colour families per home section (related hues inside each), plus the
/// request categories. Looked up by feature name (not case sensitive).
Color plusAccent(String key) => switch (key.toLowerCase()) {
  // Academic Overview: blue to violet
  'achievements' => const Color(0xFF3F6FE8),
  'syllabus' => const Color(0xFF5B5BE6),
  'attendance' => const Color(0xFF2E8AE6),
  'student diary' => const Color(0xFF7C5CE0),
  'learning feedback' => const Color(0xFFA855D8),
  'academic performance' => const Color(0xFF4F6FE8),
  'personal info' => const Color(0xFF3B6FE0),
  'calendar' => const Color(0xFF2E8AE6),
  // Student Services: teal to green
  'apply leave' => const Color(0xFF0E9F8E),
  'circular / announcement' => const Color(0xFF1AA3CC),
  'student support material' => const Color(0xFF2FA86A),
  'co-curricular activities' => const Color(0xFF5BAA2F),
  // Parent Services: amber to rose
  'request' => const Color(0xFFEE8A0C),
  'school communication' => const Color(0xFFE8662E),
  'attender' => const Color(0xFFE0455B),
  'add child' => const Color(0xFFEE8A0C),
  // Other Services: pink to purple
  'gallery' => const Color(0xFFD9489A),
  'school contact' => const Color(0xFF8E5CE0),
  // Request categories
  'general' => const Color(0xFF3B6FE0),
  'academic' => const Color(0xFF7C5CE0),
  'fee' => const Color(0xFFF08A00),
  'transport' => const Color(0xFF0E9F8E),
  'health' => const Color(0xFFE0455B),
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

/// Plain white card with a thin border and a soft shadow, for headers and
/// summaries.
class SoftCard extends StatelessWidget {
  const SoftCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
  });
  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.card,
      ),
      child: child,
    );
  }
}
