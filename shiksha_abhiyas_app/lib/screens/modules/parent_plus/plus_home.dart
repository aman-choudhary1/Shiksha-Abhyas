import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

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
          padding: kPagePadding.copyWith(top: 0),
          children: [
            SafeArea(
              bottom: false,
              child: _Top(user: user, goToTab: goToTab),
            ),
            const SizedBox(height: 4),
            ChildSwitcher(session: session),
            if (session.children.length > 1) const SizedBox(height: 14),
            FadeIn(
              child: _Hero(
                child: child,
                o: o,
                onTap: () => _push(
                  context,
                  AttendanceScreen(childId: child.id, childName: child.name),
                ),
              ),
            ),
            const SizedBox(height: 22),
            const _Section(
              'Academic Overview',
              LucideIcons.graduationCap,
              Color(0xFF8B5CF6),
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
                    SyllabusScreen(childId: child.id, childName: child.name),
                  ),
                ),
                _Tile(
                  LucideIcons.calendarCheck,
                  'Attendance',
                  () => _push(
                    context,
                    AttendanceScreen(childId: child.id, childName: child.name),
                  ),
                ),
                _Tile(LucideIcons.bookOpen, 'Student Diary', () => goToTab(1)),
                _Tile(
                  LucideIcons.messageSquareHeart,
                  'Learning Feedback',
                  () => _push(
                    context,
                    FeedbackScreen(childId: child.id, childName: child.name),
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
              Color(0xFF14B8A6),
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
                    ActivitiesScreen(childId: child.id, childName: child.name),
                  ),
                ),
              ]),
            ),
            const SizedBox(height: 22),
            const _Section(
              'Parent Services',
              LucideIcons.users,
              Color(0xFFF59E0B),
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
                    AttenderScreen(childId: child.id, childName: child.name),
                  ),
                ),
              ]),
            ),
            const SizedBox(height: 22),
            const _Section(
              'Other Services',
              LucideIcons.sparkles,
              Color(0xFFEC4899),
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
                  () => _push(context, SchoolContactScreen(childId: child.id)),
                ),
              ]),
            ),
            if (o.upcoming.isNotEmpty) ...[
              const SizedBox(height: 22),
              SectionHeader(
                'Coming up',
                actionLabel: 'Calendar',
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
        );
      },
    );
  }
}

class _Top extends StatelessWidget {
  const _Top({required this.user, required this.goToTab});
  final AppUser user;
  final ValueChanged<int> goToTab;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 14, 0, 6),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _greeting(),
                  style: AppText.bodyText.copyWith(
                    color: AppColors.primaryDeep,
                  ),
                ),
                Text(
                  user.name.split(' ').first,
                  style: AppText.h1.copyWith(fontSize: 28),
                ),
              ],
            ),
          ),
          BlocBuilder<ParentBloc, ParentState>(
            builder: (context, state) {
              final unread = state is ParentLoadedState ? state.unread : 0;
              return Badge(
                isLabelVisible: unread > 0,
                label: Text('$unread'),
                child: IconButton.filledTonal(
                  tooltip: 'Circulars',
                  onPressed: () => _push(
                    context,
                    const PlusPage(
                      title: 'Circulars',
                      subtitle: 'Notices from school',
                      child: NotificationsScreen(),
                    ),
                  ),
                  icon: const Icon(LucideIcons.bell),
                ),
              );
            },
          ),
          const SizedBox(width: 6),
          GestureDetector(
            onTap: () => goToTab(3),
            child: UserAvatar(user, size: 44),
          ),
        ],
      ),
    );
  }
}

/// Attendance hero: ring, days and today's status.
class _Hero extends StatelessWidget {
  const _Hero({required this.child, required this.o, required this.onTap});
  final ChildInfo child;
  final PlusOverview o;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final pct = o.overall.percentage;
    final today = o.today;
    final first = child.name.split(' ').first;
    final message = today == null
        ? 'Today is not marked yet'
        : today == AttendanceStatus.present
        ? '$first is in school today'
        : '$first is marked ${today.label.toLowerCase()} today';
    return GestureDetector(
      onTap: onTap,
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFDCE9FF), Color(0xFFEBE5FF)],
          ),
          border: Border.all(color: const Color(0xFFD9E5FB)),
          borderRadius: BorderRadius.circular(28),
          boxShadow: [
            BoxShadow(
              color: AppColors.primary.withValues(alpha: 0.12),
              blurRadius: 22,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Stack(
          children: [
            Padding(
              padding: const EdgeInsets.all(18),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            ChildAvatar(child.name, size: 40),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    "$first's attendance",
                                    maxLines: 2,
                                    style: const TextStyle(
                                      fontFamily: AppText.heading,
                                      fontSize: 15.5,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.ink,
                                    ),
                                  ),
                                  if (child.classLabel.isNotEmpty)
                                    Text(
                                      child.classLabel,
                                      style: AppText.small,
                                    ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        Text(
                          message,
                          style: const TextStyle(
                            color: AppColors.ink,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          o.overall.workingDays == 0
                              ? 'Not marked yet'
                              : '${o.overall.presentDays} of ${o.overall.workingDays} days present',
                          style: AppText.small,
                        ),
                        const SizedBox(height: 12),
                        Wrap(
                          spacing: 8,
                          runSpacing: 8,
                          children: [
                            _Chip(
                              today?.icon ?? LucideIcons.clock,
                              today == null ? 'Not marked' : today.label,
                              today?.color ?? AppColors.textDim,
                            ),
                            if (o.streak >= 3)
                              _Chip(
                                LucideIcons.flame,
                                '${o.streak}-day streak',
                                const Color(0xFFF97316),
                              ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        GestureDetector(
                          onTap: () => _push(context, const CalendarScreen()),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Flexible(
                                child: Text(
                                  'View School Calendar',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: AppText.label.copyWith(
                                    color: AppColors.primaryDeep,
                                    fontSize: 12.5,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 4),
                              const Icon(
                                LucideIcons.arrowRight,
                                size: 15,
                                color: AppColors.primaryDeep,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.primary.withValues(alpha: 0.18),
                              blurRadius: 16,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: ScoreRing(
                          pct ?? 0,
                          size: 84,
                          thickness: 9,
                          color: pct == null
                              ? AppColors.border
                              : AppColors.success,
                          fontSize: 16,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// White pill with a coloured icon, e.g. "Present" or "12-day streak".
class _Chip extends StatelessWidget {
  const _Chip(this.icon, this.label, this.color);
  final IconData icon;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(20),
      boxShadow: [
        BoxShadow(
          color: color.withValues(alpha: 0.18),
          blurRadius: 8,
          offset: const Offset(0, 3),
        ),
      ],
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 6),
        Text(
          label,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: color,
          ),
        ),
      ],
    ),
  );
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

/// A 3-column grid of feature tiles.
class _Grid extends StatelessWidget {
  const _Grid(this.tiles);
  final List<_Tile> tiles;

  @override
  Widget build(BuildContext context) {
    // As many columns as fit: 2 on small phones, 3 on most, more on tablets.
    // Taller tiles when the system text is larger.
    final tileHeight = 82 + 42 * MediaQuery.textScalerOf(context).scale(1.0);
    return GridView(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 140,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        mainAxisExtent: tileHeight,
      ),
      children: tiles,
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile(this.icon, this.label, this.onTap);
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = plusAccent(label);
    return TintCard(
      color: color,
      onTap: onTap,
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
      radius: 24,
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          IconBubble(icon, color, size: 48),
          const SizedBox(height: 9),
          Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 3,
            overflow: TextOverflow.ellipsis,
            style: AppText.label.copyWith(
              color: AppColors.ink,
              fontSize: 11.5,
              height: 1.2,
            ),
          ),
        ],
      ),
    );
  }
}

/// Section heading with a small coloured icon.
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
            width: 30,
            height: 30,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 17, color: color),
          ),
          const SizedBox(width: 10),
          Text(title, style: AppText.h2.copyWith(fontSize: 19)),
        ],
      ),
    );
  }
}
