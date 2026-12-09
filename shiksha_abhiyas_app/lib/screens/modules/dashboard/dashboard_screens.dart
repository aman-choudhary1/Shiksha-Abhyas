import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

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
    final avg = _average(results);
    final inProgress = tests.where((t) => t.isInProgress).toList();
    final upcoming = tests.where((t) => !t.isCompleted).toList();
    final accent = role.gradientColors.first;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.only(bottom: kNavClearance),
      children: [
        GreetingBar(
          user: user,
          caption: role == UserRole.teacher
              ? 'Teacher · Skill Portal'
              : 'Student · Learning Hub',
          onProfile: onProfile,
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              FadeIn(
                child: _Hero(role: role, onStart: () => goToTab(1)),
              ),
              if (inProgress.isNotEmpty) ...[
                const SizedBox(height: 16),
                FadeIn(index: 1, child: _ContinueCard(test: inProgress.first)),
              ],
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
                  mainAxisExtent: context.fit(112, 36),
                  children: [
                    StatCard(
                      icon: LucideIcons.clipboardList,
                      color: accent,
                      label: 'Tests Available',
                      value: '${tests.length}',
                      badge: 'Ready',
                    ),
                    StatCard(
                      icon: LucideIcons.circleCheck,
                      color: AppColors.success,
                      label: 'Tests Completed',
                      value: '${results.length}',
                      badge: 'Attempted',
                    ),
                    StatCard(
                      icon: LucideIcons.trendingUp,
                      color: AppColors.primaryDeep,
                      label: 'Average Score',
                      value: '${avg.round()}%',
                      progress: avg,
                    ),
                    StatCard(
                      icon: LucideIcons.trophy,
                      color: AppColors.warning,
                      label: 'Highest Score',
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
                      role == UserRole.teacher
                          ? 'Recommended Skill Tests'
                          : 'Active Practice Tests',
                      subtitle: role == UserRole.teacher
                          ? 'Jump into your latest assigned assessments'
                          : 'Pick a mock test and start right away',
                      actionLabel: 'Browse all (${tests.length})',
                      onAction: () => goToTab(1),
                    ),
                    if (upcoming.isEmpty)
                      const AppCard(
                        child: EmptyState(
                          icon: LucideIcons.clipboardList,
                          title: 'No practice tests available',
                          message: 'Check back soon when new mock tests are published.',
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
          ),
        ),
      ],
    );
  }
}

/// Light welcome card with the main call to action.
class _Hero extends StatelessWidget {
  const _Hero({required this.role, required this.onStart});
  final UserRole role;
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white, Color(0xFFE8F1FF)],
        ),
        borderRadius: BorderRadius.circular(AppRadius.xl - 4),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const AppBadge('DAILY EXAM PRACTICE', icon: LucideIcons.sparkles),
          const SizedBox(height: 12),
          const Text(
            'My Learning Dashboard',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 23,
              fontWeight: FontWeight.w700,
              color: AppColors.text,
              height: 1.2,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            'Practice timed mock exams, watch your accuracy and build '
            'confidence for the boards.',
            style: AppText.bodyText.copyWith(fontSize: 13.5),
          ),
          const SizedBox(height: 16),
          GradientButton(
            label: 'Start Practicing',
            icon: LucideIcons.arrowRight,
            onPressed: onStart,
            gradient: LinearGradient(colors: role.gradientColors),
            height: 48,
          ),
        ],
      ),
    );
  }
}

class _ContinueCard extends StatelessWidget {
  const _ContinueCard({required this.test});
  final PracticeTest test;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFFFFB347), Color(0xFFFF7A45)],
        ),
        borderRadius: BorderRadius.circular(AppRadius.lg),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFFFF7A45).withValues(alpha: 0.35),
            blurRadius: 20,
            offset: const Offset(0, 10),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.lg),
          onTap: () => TakeTestScreen.open(context, test),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 50,
                  height: 50,
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    LucideIcons.play,
                    color: Color(0xFFFF7A45),
                    size: 22,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Continue where you left off',
                        style: AppText.small.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        test.title,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                const Icon(LucideIcons.chevronRight, color: Colors.white),
              ],
            ),
          ),
        ),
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
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              FadeIn(
                child: InkCard(
                  glow: AppColors.primary,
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
                                    padding: const EdgeInsets.symmetric(
                                      vertical: 4,
                                    ),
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
                                            color: subjectStyle(s.subject)
                                                .color,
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
              const SizedBox(height: 16),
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
    return Container(
      decoration: BoxDecoration(
        color: Color.alphaBlend(color.withValues(alpha: 0.13), Colors.white),
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(AppRadius.lg),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: Column(
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      width: 46,
                      height: 46,
                      decoration: BoxDecoration(
                        color: color,
                        borderRadius: BorderRadius.circular(15),
                      ),
                      child: Icon(icon, size: 22, color: Colors.white),
                    ),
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
                            color: AppColors.ink,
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
          ),
        ),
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
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: s.pastel,
              borderRadius: BorderRadius.circular(14),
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
