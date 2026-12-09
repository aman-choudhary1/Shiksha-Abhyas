import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/materials/materials_screen.dart';
import 'package:shiksha_abhiyas_app/screens/modules/notifications/notifications_screen.dart';
import 'package:shiksha_abhiyas_app/screens/modules/parent/parent_bloc/parent_bloc.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'achievements_screen.dart';
import 'attendance_screen.dart';
import 'attender_screen.dart';
import 'calendar_screen.dart';
import 'leave_screen.dart';
import 'marks_screen.dart';
import 'more_screens.dart';
import 'plus_api.dart';
import 'plus_profile.dart';
import 'plus_widgets.dart';
import 'syllabus_screen.dart';
import 'requests_screen.dart' show NewRequestForm;

void _push(BuildContext context, Widget page) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));

String _greeting() {
  final h = DateTime.now().hour;
  return h < 12
      ? 'Good morning'
      : h < 17
      ? 'Good afternoon'
      : 'Good evening';
}

/// Home tab: today at a glance for the selected child, plus every feature.
class PlusHome extends StatelessWidget {
  const PlusHome({
    super.key,
    required this.user,
    required this.session,
    required this.goToTab,
  });
  final AppUser user;
  final PlusSession session;
  final ValueChanged<int> goToTab;

  @override
  Widget build(BuildContext context) {
    final child = session.selected!;
    return AsyncPage<PlusOverview>(
      key: ValueKey('home-${child.id}'),
      message: 'Getting ${child.name.split(' ').first}\'s day ready…',
      load: () => PlusApi.overview(child.id),
      builder: (context, o, reload) {
        return ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.only(bottom: kNavClearance),
          children: [
            PlusBand(
              bottom: 18,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const _Top(),
                  const SizedBox(height: 14),
                  _StudentCard(child),
                  const SizedBox(height: 16),
                  FadeIn(
                    child: _Hero(
                      child: child,
                      o: o,
                      onTap: () => _push(
                        context,
                        AttendanceScreen(
                          childId: child.id,
                          childName: child.name,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ChildSwitcher(session: session),
                  if (session.children.length > 1) const SizedBox(height: 12),
                  const SizedBox(height: 8),
                  const _Section(
                    'Academic Overview',
                    LucideIcons.graduationCap,
                    Color(0xFF5B5BE6),
                  ),
                  FadeIn(
                    index: 2,
                    child: _Grid([
                      _Tile(
                        LucideIcons.trophy,
                        'Achievements',
                        () => _push(
                          context,
                          AchievementsScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.bookOpenText,
                        'Syllabus',
                        () => _push(
                          context,
                          SyllabusScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.calendarCheck,
                        'Attendance',
                        () => _push(
                          context,
                          AttendanceScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.bookOpen,
                        'Student Diary',
                        () => goToTab(1),
                      ),
                      _Tile(
                        LucideIcons.messageSquareHeart,
                        'Learning Feedback',
                        () => _push(
                          context,
                          FeedbackScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.chartColumn,
                        'Academic Performance',
                        () => _push(
                          context,
                          MarksScreen(childId: child.id, childName: child.name),
                        ),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 22),
                  const _Section(
                    'Student Services',
                    LucideIcons.backpack,
                    Color(0xFF0E9F8E),
                  ),
                  FadeIn(
                    index: 3,
                    child: _Grid([
                      _Tile(
                        LucideIcons.calendarPlus,
                        'Apply Leave',
                        () => _push(context, LeaveScreen(session: session)),
                      ),
                      _Tile(
                        LucideIcons.megaphone,
                        'Circular / Announcement',
                        () => _push(
                          context,
                          const PlusPage(
                            title: 'Circular / Announcement',
                            subtitle: 'Notices from school',
                            child: NotificationsScreen(),
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.library,
                        'Student Support Material',
                        () => _push(
                          context,
                          const PlusPage(
                            title: 'Student Support Material',
                            subtitle: 'Notes and guides',
                            child: MaterialsScreen(),
                          ),
                        ),
                      ),
                      _Tile(
                        LucideIcons.medal,
                        'Co-Curricular Activities',
                        () => _push(
                          context,
                          ActivitiesScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 22),
                  const _Section(
                    'Parent Services',
                    LucideIcons.users,
                    Color(0xFFF08A00),
                  ),
                  FadeIn(
                    index: 4,
                    child: _Grid([
                      _Tile(LucideIcons.messageSquarePlus, 'Request', () async {
                        final sent = await showPlusSheet<bool>(
                          context,
                          (_) => NewRequestForm(
                            children: session.children,
                            initialChildId: session.selectedId,
                          ),
                        );
                        if (sent == true) goToTab(2);
                      }),
                      _Tile(
                        LucideIcons.messagesSquare,
                        'School Communication',
                        () => goToTab(2),
                      ),
                      _Tile(
                        LucideIcons.shieldCheck,
                        'Attender',
                        () => _push(
                          context,
                          AttenderScreen(
                            childId: child.id,
                            childName: child.name,
                          ),
                        ),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 22),
                  const _Section(
                    'Other Services',
                    LucideIcons.sparkles,
                    Color(0xFFD6479A),
                  ),
                  FadeIn(
                    index: 5,
                    child: _Grid([
                      _Tile(
                        LucideIcons.images,
                        'Gallery',
                        () => _push(context, GalleryScreen(childId: child.id)),
                      ),
                      _Tile(
                        LucideIcons.school,
                        'School Contact',
                        () => _push(
                          context,
                          SchoolContactScreen(childId: child.id),
                        ),
                      ),
                    ]),
                  ),
                  if (o.upcoming.isNotEmpty) ...[
                    const SizedBox(height: 22),
                    SectionHeader(
                      'Coming up',
                      actionLabel: 'View all',
                      onAction: () => _push(context, const CalendarScreen()),
                    ),
                    for (var i = 0; i < o.upcoming.length; i++) ...[
                      FadeIn(
                        index: i.clamp(0, 5),
                        child: _UpcomingRow(o.upcoming[i]),
                      ),
                      const SizedBox(height: 8),
                    ],
                  ],
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}

class _Top extends StatelessWidget {
  const _Top();

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        const Expanded(
          child: Text(
            'Dashboard',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 26,
              fontWeight: FontWeight.w700,
              color: AppColors.ink,
            ),
          ),
        ),
        BlocBuilder<ParentBloc, ParentState>(
          builder: (context, state) {
            final unread = state is ParentLoadedState ? state.unread : 0;
            return Badge(
              isLabelVisible: unread > 0,
              label: Text('$unread'),
              child: Container(
                decoration: BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.primary.withValues(alpha: 0.18),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: IconButton(
                  tooltip: 'Circulars',
                  onPressed: () => _push(
                    context,
                    const PlusPage(
                      title: 'Circulars',
                      subtitle: 'Notices from school',
                      child: NotificationsScreen(),
                    ),
                  ),
                  icon: const Icon(
                    LucideIcons.bell,
                    color: AppColors.primaryDeep,
                  ),
                ),
              ),
            );
          },
        ),
      ],
    );
  }
}

class _StudentCard extends StatelessWidget {
  const _StudentCard(this.child);
  final ChildInfo child;

  @override
  Widget build(BuildContext context) {
    final section = child.section;
    final cls = child.classLevel == null
        ? ''
        : 'Class ${child.classLevel}${section == null || section.isEmpty ? '' : ' [$section]'}';
    Widget line(IconData icon, String text, Color color) => Padding(
      padding: const EdgeInsets.only(top: 5),
      child: Row(
        children: [
          Icon(icon, size: 15, color: color),
          const SizedBox(width: 7),
          Expanded(
            child: Text(
              text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppText.bodyText.copyWith(
                fontSize: 13,
                color: AppColors.textMuted,
              ),
            ),
          ),
        ],
      ),
    );

    return Row(
      children: [
        Container(
          width: context.sz(66),
          height: context.sz(66),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            gradient: plusBandGradient,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: AppColors.primary.withValues(alpha: 0.35),
                blurRadius: 16,
                offset: const Offset(0, 7),
              ),
            ],
          ),
          child: Text(
            _initials(child.name),
            style: const TextStyle(
              fontFamily: AppText.heading,
              fontSize: 24,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _greeting(),
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: AppColors.primaryDeep,
                ),
              ),
              Text(
                child.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 22,
                  fontWeight: FontWeight.w700,
                  color: AppColors.ink,
                  height: 1.2,
                ),
              ),
              if (cls.isNotEmpty)
                line(LucideIcons.graduationCap, cls, const Color(0xFF7C5CE0)),
              if (child.school.isNotEmpty)
                line(LucideIcons.school, child.school, const Color(0xFFE8662E)),
            ],
          ),
        ),
      ],
    );
  }
}

String _initials(String name) {
  final parts = name.trim().split(RegExp(r'\s+'));
  final s = parts.length > 1
      ? '${parts.first[0]}${parts.last[0]}'
      : parts.first.substring(0, parts.first.length.clamp(0, 2));
  return s.toUpperCase();
}

class _Hero extends StatelessWidget {
  const _Hero({required this.child, required this.o, required this.onTap});
  final ChildInfo child;
  final PlusOverview o;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final pct = o.overall.percentage;
    final today = o.today;
    final days = o.overall.workingDays;
    final present = o.overall.presentDays;
    final absent = days - present;

    // One figure: small label, big coloured number.
    Widget metric(Color color, String label, String value) => Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            maxLines: 1,
            softWrap: false,
            overflow: TextOverflow.fade,
            style: AppText.small.copyWith(fontSize: 11.5),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 26,
              fontWeight: FontWeight.w700,
              color: color,
              height: 1.05,
            ),
          ),
        ],
      ),
    );

    // Thin divider between figures.
    Widget divider() => Container(
      width: 1,
      height: 38,
      margin: const EdgeInsets.only(right: 12),
      color: AppColors.border,
    );

    // Frosted glass over the soft sky gradient, like the login chips.
    return ClipRRect(
      borderRadius: BorderRadius.circular(24),
      child: BackdropFilter(
        filter: ui.ImageFilter.blur(sigmaX: 14, sigmaY: 14),
        child: Container(
          padding: const EdgeInsets.all(14),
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
            border: Border.all(color: Colors.white, width: 1.4),
            boxShadow: [
              BoxShadow(
                color: AppColors.primary.withValues(alpha: 0.16),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  IconBubble(
                    LucideIcons.calendarCheck,
                    const Color(0xFF2FA86A),
                    size: 34,
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'Attendance Summary',
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                        color: AppColors.ink,
                      ),
                    ),
                  ),
                  Text(
                    'As on ${formatShortDate(DateTime.now())}',
                    style: AppText.small,
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  ScoreRing(
                    pct ?? 0,
                    size: 62,
                    thickness: 9,
                    color: pct == null ? AppColors.border : AppColors.primary,
                    trackColor: const Color(0xFFDDE8FA),
                    fontSize: 15,
                  ),
                  const SizedBox(width: 12),
                  metric(
                    const Color(0xFF3B5BDB),
                    'Total days',
                    days == 0 ? '—' : '$days',
                  ),
                  divider(),
                  metric(
                    const Color(0xFF1E9E5A),
                    'Present',
                    days == 0 ? '—' : '$present',
                  ),
                  divider(),
                  metric(
                    absent > 0
                        ? const Color(0xFFD93A50)
                        : const Color(0xFF8A94A6),
                    'Absent',
                    days == 0 ? '—' : '$absent',
                  ),
                ],
              ),
              const SizedBox(height: 14),
              _TodayChip(today),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: _ThemeButton(
                      label: 'View details',
                      icon: LucideIcons.chartNoAxesColumn,
                      filled: true,
                      onTap: onTap,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _ThemeButton(
                      label: 'Calendar',
                      icon: LucideIcons.calendarDays,
                      onTap: () => _push(context, const CalendarScreen()),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The login's button style: blue gradient, or a white outline.
class _ThemeButton extends StatelessWidget {
  const _ThemeButton({
    required this.label,
    required this.icon,
    required this.onTap,
    this.filled = false,
  });
  final String label;
  final IconData icon;
  final VoidCallback onTap;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final fg = filled ? Colors.white : AppColors.primaryDeep;
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        decoration: BoxDecoration(
          gradient: filled ? AppColors.primaryGradient : null,
          color: filled ? null : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: filled
              ? null
              : Border.all(color: AppColors.border, width: 1.3),
          boxShadow: filled
              ? [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.35),
                    blurRadius: 12,
                    offset: const Offset(0, 5),
                  ),
                ]
              : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: fg),
            const SizedBox(width: 7),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppText.label.copyWith(color: fg, fontSize: 13),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// "Today: Present" in the colour of the status.
class _TodayChip extends StatelessWidget {
  const _TodayChip(this.today);
  final AttendanceStatus? today;

  @override
  Widget build(BuildContext context) {
    final color = today?.color ?? AppColors.textDim;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 8),
          Flexible(
            child: Text(
              today == null
                  ? 'Today: not marked yet'
                  : 'Today: ${today!.label}',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _UpcomingRow extends StatelessWidget {
  const _UpcomingRow(this.e);
  final CalEvent e;

  @override
  Widget build(BuildContext context) {
    return TintCard(
      color: e.color,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            width: 46,
            padding: const EdgeInsets.symmetric(vertical: 6),
            decoration: BoxDecoration(
              color: e.color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Column(
              children: [
                Text(
                  '${e.day.day}',
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: e.color,
                  ),
                ),
                Text(
                  monthNames[e.day.month - 1].substring(0, 3),
                  style: AppText.small.copyWith(color: e.color, fontSize: 10.5),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(e.title, style: AppText.h3.copyWith(fontSize: 14.5)),
          ),
          AppBadge(e.kindLabel, color: e.color),
        ],
      ),
    );
  }
}

/// Feature tiles that size themselves from the screen: three columns on
/// phones (four on tablets), with icon, text and height following the tile's
/// width and the system text size.
class _Grid extends StatelessWidget {
  const _Grid(this.tiles);
  final List<_Tile> tiles;

  @override
  Widget build(BuildContext context) {
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);
    return LayoutBuilder(
      builder: (context, box) {
        const gap = 10.0;
        final cols = box.maxWidth >= 640 ? 4 : 3;
        final tileW = (box.maxWidth - gap * (cols - 1)) / cols;
        final icon = (tileW * 0.44).clamp(38.0, 58.0);
        final font = tileW < 96 ? 10.5 : (tileW * 0.115).clamp(11.5, 14.0);
        // Narrow tiles get room for a third line of text.
        final lines = tileW < 96 ? 3 : 2;
        final height = icon + 34 + lines * font * 1.2 * textScale + 6;
        return GridView(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: cols,
            mainAxisSpacing: gap,
            crossAxisSpacing: gap,
            mainAxisExtent: height,
          ),
          children: [
            for (final t in tiles)
              t.sized(icon: icon, font: font, lines: lines),
          ],
        );
      },
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile(
    this.icon,
    this.label,
    this.onTap, {
    this.iconSize = 42,
    this.fontSize = 12,
    this.lines = 2,
  });
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final double iconSize;
  final double fontSize;
  final int lines;

  /// The same tile at a size chosen by the grid.
  _Tile sized({
    required double icon,
    required double font,
    required int lines,
  }) => _Tile(
    this.icon,
    label,
    onTap,
    iconSize: icon,
    fontSize: font,
    lines: lines,
  );

  @override
  Widget build(BuildContext context) {
    final color = plusAccent(label);
    // Opaque pastels (a tint of the colour over white), so they stay clean.
    final light = Color.alphaBlend(color.withValues(alpha: 0.07), Colors.white);
    final deeper = Color.alphaBlend(
      color.withValues(alpha: 0.16),
      Colors.white,
    );
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Ink(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [light, deeper],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: color.withValues(alpha: 0.15)),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconBubble(
                icon,
                color,
                size: iconSize / context.rs,
              ), // the chip scales itself
              const SizedBox(height: 8),
              Text(
                label,
                textAlign: TextAlign.center,
                maxLines: lines,
                overflow: TextOverflow.ellipsis,
                style: AppText.label.copyWith(
                  color: AppColors.ink,
                  fontSize: fontSize,
                  height: 1.2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section(this.title, this.icon, this.color);
  final String title;
  final IconData icon;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Container(
            width: 4,
            height: 20,
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 10),
          Text(title, style: AppText.h2.copyWith(fontSize: 18)),
        ],
      ),
    );
  }
}
