import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';

import '../parent/parent_bloc/parent_bloc.dart';
import '../parent/parent_data.dart';
import '../student/student_data.dart';
import '../tests/take_test_screen.dart';

double _average(List<TestResult> r) => r.isEmpty
    ? 0
    : r.map((e) => e.percentage).reduce((a, b) => a + b) / r.length;

double _best(List<TestResult> r) =>
    r.isEmpty ? 0 : r.map((e) => e.percentage).reduce((a, b) => a > b ? a : b);

class TestTakerDashboard extends StatelessWidget {
  const TestTakerDashboard({
    super.key,
    required this.user,
    required this.goToTab,
    required this.onProfile,
  });

  final AppUser user;
  final ValueChanged<int> goToTab;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    return StudentData(
      role: user.role,
      builder: (context, tests, results, refresh) => RefreshIndicator(
        onRefresh: refresh,
        child: _content(context, tests, results),
      ),
    );
  }

  Widget _content(
    BuildContext context,
    List<PracticeTest> tests,
    List<TestResult> results,
  ) {
    final role = user.role;
    final isTeacher = role == UserRole.teacher;
    final avg = _average(results);
    final inProgress = tests.where((t) => t.isInProgress).toList();
    final upcoming = tests.where((t) => !t.isCompleted).toList();
    // Teachers have a Practice tab between Tests and Results.
    final resultsTab = isTeacher ? 3 : 2;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        16,
        MediaQuery.paddingOf(context).top + 14,
        16,
        kNavClearance,
      ),
      children: [
        FadeIn(
          child: _Hero(
            user: user,
            average: avg,
            onStart: () => goToTab(1),
            onProfile: onProfile,
          ),
        ),
        if (inProgress.isNotEmpty) ...[
          const SizedBox(height: 16),
          FadeIn(index: 1, child: _ContinueCard(test: inProgress.first)),
        ],
        const SizedBox(height: 16),
        FadeIn(
          index: 1,
          child: Row(
            children: [
              Expanded(
                child: _QuickTile(
                  LucideIcons.clipboardList,
                  'Tests',
                  const Color(0xFF6366F1),
                  () => goToTab(1),
                ),
              ),
              if (isTeacher) ...[
                const SizedBox(width: 12),
                Expanded(
                  child: _QuickTile(
                    LucideIcons.bookOpenCheck,
                    'Practice',
                    const Color(0xFF10B981),
                    () => goToTab(2),
                  ),
                ),
              ],
              const SizedBox(width: 12),
              Expanded(
                child: _QuickTile(
                  LucideIcons.trophy,
                  'Results',
                  const Color(0xFFF59E0B),
                  () => goToTab(resultsTab),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        FadeIn(
          index: 2,
          child: GridView.count(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: EdgeInsets.zero,
            crossAxisCount: 2,
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            mainAxisExtent: context.fit(108, 30),
            children: [
              StatCard(
                icon: LucideIcons.clipboardList,
                color: const Color(0xFF10B981),
                label: 'To take',
                value: '${tests.length}',
                caption: 'available now',
              ),
              StatCard(
                icon: LucideIcons.circleCheck,
                color: const Color(0xFF0EA5E9),
                label: 'Completed',
                value: '${results.length}',
                caption: 'attempts submitted',
              ),
              StatCard(
                icon: LucideIcons.trendingUp,
                color: const Color(0xFF6366F1),
                label: 'Average',
                value: '${avg.round()}%',
                progress: avg,
              ),
              StatCard(
                icon: LucideIcons.trophy,
                color: const Color(0xFFF59E0B),
                label: 'Best score',
                value: '${_best(results).round()}%',
                progress: _best(results),
              ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        FadeIn(
          index: 3,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SectionHeader(
                isTeacher ? 'Recommended tests' : 'Active practice tests',
                subtitle: isTeacher
                    ? 'Jump into your latest assessments'
                    : 'Pick a mock test and start right away',
                actionLabel: 'See all (${tests.length})',
                onAction: () => goToTab(1),
              ),
              if (upcoming.isEmpty)
                const AppCard(
                  child: EmptyState(
                    icon: LucideIcons.clipboardList,
                    title: 'No practice tests available',
                    message:
                        'Check back soon when new mock tests are published.',
                  ),
                )
              else
                for (final t in upcoming.take(3)) ...[
                  TestCard(
                    test: t,
                    onTap: () => TakeTestScreen.open(context, t),
                  ),
                  const SizedBox(height: 14),
                ],
            ],
          ),
        ),
      ],
    );
  }
}

const _weekdays = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
const _monthsFull = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/// Welcome card in the role's colour: date, greeting, call to action and the
/// average-score ring.
class _Hero extends StatelessWidget {
  const _Hero({
    required this.user,
    required this.average,
    required this.onStart,
    required this.onProfile,
  });
  final AppUser user;
  final double average;
  final VoidCallback onStart;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    final role = user.role;
    final accent = role.gradientColors.first;
    final dark = Color.lerp(accent, const Color(0xFF0B2A22), 0.55)!;
    final now = DateTime.now();
    final date =
        '${_weekdays[now.weekday - 1]}, ${now.day} ${_monthsFull[now.month - 1]}';
    final first = user.name.split(' ').first;
    final copy = role == UserRole.teacher
        ? 'Practise CTET / TET papers, track your accuracy and sharpen your preparation.'
        : 'Practise timed mock exams, watch your accuracy and build confidence.';
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(28),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color.alphaBlend(accent.withValues(alpha: 0.20), Colors.white),
            Color.alphaBlend(accent.withValues(alpha: 0.07), Colors.white),
          ],
        ),
        border: Border.all(color: accent.withValues(alpha: 0.28)),
        boxShadow: [
          BoxShadow(
            color: accent.withValues(alpha: 0.16),
            blurRadius: 22,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(28),
        child: CustomPaint(
          painter: _DotsPainter(accent),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    GestureDetector(
                      onTap: onProfile,
                      child: Container(
                        padding: const EdgeInsets.all(3),
                        decoration: const BoxDecoration(
                          shape: BoxShape.circle,
                          color: Colors.white,
                        ),
                        child: UserAvatar(user, size: 50),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${greeting()}, $first',
                            style: TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              color: dark,
                              height: 1.2,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(date, style: AppText.small),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Text(copy, style: AppText.bodyText.copyWith(fontSize: 13.5)),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: GradientButton(
                        label: 'Start practising',
                        icon: LucideIcons.play,
                        onPressed: onStart,
                        gradient: LinearGradient(colors: role.gradientColors),
                        height: 50,
                      ),
                    ),
                    const SizedBox(width: 16),
                    Column(
                      children: [
                        ScoreRing(
                          average,
                          size: 66,
                          thickness: 7,
                          color: accent,
                          trackColor: Colors.white,
                          textColor: dark,
                        ),
                        const SizedBox(height: 2),
                        Text('Average', style: AppText.small),
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Faint dot grid on the right of the hero card.
class _DotsPainter extends CustomPainter {
  const _DotsPainter(this.color);
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = color.withValues(alpha: 0.16);
    for (var x = size.width * 0.45; x < size.width; x += 14) {
      for (var y = 8.0; y < size.height; y += 14) {
        canvas.drawCircle(Offset(x, y), 1.2, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _DotsPainter old) => old.color != color;
}

class _ContinueCard extends StatelessWidget {
  const _ContinueCard({required this.test});
  final PracticeTest test;

  @override
  Widget build(BuildContext context) {
    const color = Color(0xFFF59E0B);
    return GlowCard(
      color: color,
      radius: 22,
      onTap: () => TakeTestScreen.open(context, test),
      child: Row(
        children: [
          const GemIcon(LucideIcons.play, color, size: 48),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Continue where you left off',
                  style: AppText.small.copyWith(
                    color: const Color(0xFFB45309),
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  test.title,
                  style: AppText.h3.copyWith(fontSize: 15.5),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          const Icon(LucideIcons.chevronRight, color: color),
        ],
      ),
    );
  }
}

// ── Parent ────────────────────────────────────────────────────────────────

class ParentDashboard extends StatelessWidget {
  const ParentDashboard({
    super.key,
    required this.user,
    required this.goToTab,
    required this.onProfile,
  });

  final AppUser user;
  final ValueChanged<int> goToTab;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    return ParentData(
      builder: (context, d, refresh) {
        final child = d.selected;
        final report = d.report;
        if (child == null || report == null) {
          return NoChildState(onRefresh: refresh);
        }
        return RefreshIndicator(
          onRefresh: refresh,
          child: _content(context, d, child, report),
        );
      },
    );
  }

  Widget _content(
    BuildContext context,
    ParentLoadedState d,
    ChildInfo child,
    ChildReport report,
  ) {
    final notices = d.notices;
    final unread = d.unread;
    final first = child.name.split(' ').first;
    final subjects = [...report.subjects]
      ..sort((a, b) => b.avgPct.compareTo(a.avgPct));
    final details = [
      if (child.classLabel.isNotEmpty) child.classLabel,
      if (child.school.isNotEmpty) child.school,
    ].join(' · ');

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: kNavClearance),
      children: [
        GreetingBar(
          user: user,
          caption: 'Parent · Family Portal',
          onProfile: onProfile,
          child: GlowCard(
            color: AppColors.primary,
            radius: 26,
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 46,
                      height: 46,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(
                        color: AppColors.primary,
                        shape: BoxShape.circle,
                      ),
                      child: Text(
                        first.characters.first,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 20,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            child.name,
                            style: const TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                              color: AppColors.ink,
                            ),
                          ),
                          if (details.isNotEmpty)
                            Text(
                              details,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.textMuted,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    ScoreRing(
                      report.avgPercentage,
                      size: 92,
                      thickness: 9,
                      color: AppColors.primary,
                      trackColor: Colors.white.withValues(alpha: 0.75),
                      textColor: AppColors.ink,
                    ),
                    const SizedBox(width: 18),
                    // Top subjects as slim bars.
                    Expanded(
                      child: Column(
                        children: [
                          for (final s in subjects.take(3))
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 4),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 74,
                                    child: Text(
                                      s.subject.split(' ').first,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        color: AppColors.textMuted,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  Expanded(
                                    child: ScoreBar(
                                      s.avgPct,
                                      color: subjectStyle(s.subject).color,
                                      height: 7,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 2),
              FadeIn(
                index: 1,
                child: Row(
                  children: [
                    Expanded(
                      child: _QuickTile(
                        LucideIcons.chartNoAxesColumn,
                        'Report',
                        AppColors.primary,
                        () => goToTab(1),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _QuickTile(
                        LucideIcons.bookOpen,
                        'Materials',
                        AppColors.success,
                        () => goToTab(2),
                        count: d.materials.length,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _QuickTile(
                        LucideIcons.bell,
                        'Notices',
                        AppColors.rose,
                        () => goToTab(3),
                        count: unread,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 22),
              FadeIn(
                index: 2,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SectionHeader(
                      "$first's recent tests",
                      actionLabel: 'Full report',
                      onAction: () => goToTab(1),
                    ),
                    if (report.recent.isEmpty)
                      Text(
                        '$first has not taken a test yet.',
                        style: AppText.bodyText,
                      ),
                    for (final r in report.recent.take(3)) ...[
                      _RecentRow(result: r),
                      const SizedBox(height: 10),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 12),
              FadeIn(
                index: 3,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    SectionHeader(
                      'Latest notices',
                      actionLabel: 'See all',
                      onAction: () => goToTab(3),
                    ),
                    for (final n in notices.take(2)) ...[
                      AppCard(
                        onTap: () => goToTab(3),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            IconChip(
                              n.isImportant
                                  ? LucideIcons.bellRing
                                  : LucideIcons.bell,
                              color: n.isImportant
                                  ? AppColors.rose
                                  : AppColors.primary,
                              size: 38,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    n.title,
                                    style: AppText.h3.copyWith(fontSize: 14.5),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    formatDate(n.createdAt),
                                    style: AppText.small,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// Pastel shortcut tile with an optional count badge.
class _QuickTile extends StatelessWidget {
  const _QuickTile(this.icon, this.label, this.color, this.onTap, {this.count});
  final IconData icon;
  final String label;
  final Color color;
  final int? count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GlowCard(
      color: color,
      radius: 22,
      onTap: onTap,
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Column(
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              GemIcon(icon, color, size: 46),
              if (count != null && count! > 0)
                Positioned(
                  right: -7,
                  top: -7,
                  child: Container(
                    constraints: const BoxConstraints(minWidth: 20),
                    height: 20,
                    padding: const EdgeInsets.symmetric(horizontal: 5),
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: color,
                      borderRadius: BorderRadius.circular(99),
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                    child: Text(
                      '$count',
                      style: const TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 10),
          Text(label, style: AppText.h3.copyWith(fontSize: 13.5)),
        ],
      ),
    );
  }
}

class _RecentRow extends StatelessWidget {
  const _RecentRow({required this.result});
  final TestResult result;

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(result.subject);
    return AppCard(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: s.pastel,
              borderRadius: BorderRadius.circular(15),
            ),
            child: Icon(s.icon, size: 21, color: s.color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  result.title,
                  style: AppText.h3.copyWith(fontSize: 14.5),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  '${result.subject} · ${formatShortDate(result.submittedAt)}',
                  style: AppText.small,
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          ScoreRing(
            result.percentage,
            size: 46,
            thickness: 5,
            color: scoreColor(result.percentage),
            fontSize: 11,
          ),
        ],
      ),
    );
  }
}
