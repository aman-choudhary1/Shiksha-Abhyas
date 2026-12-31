import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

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
    final avg = _average(results);
    final inProgress = tests.where((t) => t.isInProgress).toList();
    final upcoming = tests.where((t) => !t.isCompleted).toList();
    final subjects = <String>[];
    for (final t in tests) {
      if (!subjects.contains(t.subject)) subjects.add(t.subject);
    }
    final first = user.name.split(' ').first;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: EdgeInsets.fromLTRB(
        18,
        MediaQuery.paddingOf(context).top + 14,
        18,
        kNavClearance,
      ),
      children: [
        FadeIn(
          child: Row(
            children: [
              Container(
                width: 38,
                height: 38,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'SA',
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'Shiksha Abhyas',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: AppColors.ink,
                  ),
                ),
              ),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  SoftIconButton(
                    LucideIcons.bell,
                    tooltip: 'Notices',
                    onTap: () {},
                  ),
                  Positioned(
                    right: 2,
                    top: 2,
                    child: Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        color: AppColors.rose,
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 1.5),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(width: 10),
              SquareAvatar(user.name, onTap: onProfile),
            ],
          ),
        ),
        const SizedBox(height: 10),
        FadeIn(
          index: 1,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 96),
            child: Stack(
              clipBehavior: Clip.none,
              children: [
                const Positioned(
                  right: -6,
                  top: -8,
                  child: Illustration(ArtKind.books, size: 128),
                ),
                Padding(
                  padding: const EdgeInsets.only(right: 120),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        greeting(),
                        style: const TextStyle(
                          fontSize: 13.5,
                          color: AppColors.textMuted,
                        ),
                      ),
                      Text(
                        first,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 30,
                          fontWeight: FontWeight.w800,
                          color: AppColors.text,
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 2),
                      const Text(
                        'Keep learning, keep improving!',
                        style: TextStyle(
                          fontSize: 12.5,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        FadeIn(
          index: 1,
          child: _Hero(
            resume: inProgress.isEmpty ? null : inProgress.first,
            fallback: upcoming.isNotEmpty
                ? upcoming.first
                : (tests.isEmpty ? null : tests.first),
            average: avg,
            onOpen: (t) => TakeTestScreen.open(context, t),
            onBrowse: () => goToTab(1),
          ),
        ),
        const SizedBox(height: 12),
        FadeIn(
          index: 2,
          child: StatStrip([
            StatItem(
              LucideIcons.check,
              '${results.length}',
              'Tests Done',
              AppColors.success,
            ),
            StatItem(
              LucideIcons.chartNoAxesColumn,
              '${avg.round()}%',
              'Average',
              AppColors.primary,
            ),
            StatItem(
              LucideIcons.trophy,
              '${_best(results).round()}%',
              'Best Score',
              AppColors.warning,
            ),
          ], inline: true),
        ),
        if (results.isNotEmpty) ...[
          const SizedBox(height: 22),
          FadeIn(
            index: 3,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _SecRow(
                  'Your Progress',
                  'All Results →',
                  () => goToTab(3),
                  icon: LucideIcons.chartNoAxesColumn,
                ),
                _ProgressChart(results),
              ],
            ),
          ),
        ],
        if (subjects.isNotEmpty) ...[
          const SizedBox(height: 22),
          FadeIn(
            index: 3,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _SecRow('Subjects', 'See all', () => goToTab(1)),
                SizedBox(
                  height: 92,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: subjects.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 10),
                    itemBuilder: (_, i) {
                      final st = subjectStyle(subjects[i]);
                      return GestureDetector(
                        onTap: () => goToTab(1),
                        child: Container(
                          width: 78,
                          decoration: BoxDecoration(
                            color: AppColors.tint(st.color, 0.12),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: AppColors.tint(st.color, 0.2),
                            ),
                          ),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(st.icon, size: 26, color: st.color),
                              const SizedBox(height: 8),
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                ),
                                child: Text(
                                  subjects[i],
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.text,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 22),
        FadeIn(
          index: 4,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _SecRow(
                'Recommended tests',
                'See all (${tests.length})',
                () => goToTab(1),
              ),
              if (upcoming.isEmpty)
                const WhiteCard(
                  child: EmptyState(
                    icon: LucideIcons.clipboardList,
                    title: 'No practice tests available',
                    message:
                        'Check back soon when new mock tests are published.',
                  ),
                )
              else
                for (final t in upcoming.take(3)) ...[
                  TestRow(
                    test: t,
                    onTap: () => TakeTestScreen.open(context, t),
                  ),
                  const SizedBox(height: 10),
                ],
            ],
          ),
        ),
      ],
    );
  }
}

class _SecRow extends StatelessWidget {
  const _SecRow(this.title, this.action, this.onTap, {this.icon});
  final IconData? icon;
  final String title;
  final String action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 18, color: AppColors.primary),
            const SizedBox(width: 6),
          ],
          Expanded(
            child: Text(
              title,
              style: const TextStyle(
                fontFamily: AppText.heading,
                fontSize: 17,
                fontWeight: FontWeight.w700,
                color: AppColors.text,
              ),
            ),
          ),
          GestureDetector(
            onTap: onTap,
            child: Text(
              action,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.primary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Dark navy hero: continue a started test, or start the next one.
class _Hero extends StatelessWidget {
  const _Hero({
    required this.resume,
    required this.fallback,
    required this.average,
    required this.onOpen,
    required this.onBrowse,
  });
  final PracticeTest? resume;
  final PracticeTest? fallback;
  final double average;
  final ValueChanged<PracticeTest> onOpen;
  final VoidCallback onBrowse;

  @override
  Widget build(BuildContext context) {
    final t = resume ?? fallback;
    final resuming = resume != null;
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        border: Border.all(
          color: const Color(0xFF7FE8D6).withValues(alpha: 0.45),
          width: 1.5,
        ),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0F766E), Color(0xFF0B4A47)],
        ),
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.28),
            blurRadius: 22,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Stack(
        children: [
          const Positioned.fill(child: CustomPaint(painter: HeroDecor())),
          Padding(
            padding: const EdgeInsets.all(18),
            child: LayoutBuilder(
              builder: (context, box) {
                // Narrow phones: skip the picture so nothing is squeezed.
                final art =
                    box.maxWidth >= 280 &&
                    MediaQuery.textScalerOf(context).scale(10) < 12;
                return Stack(
                  children: [
                    if (art)
                      const Positioned(
                        right: 4,
                        bottom: 4,
                        child: Illustration(
                          ArtKind.notes,
                          size: 112,
                          onDark: true,
                          blob: Color(0x1FFFFFFF),
                        ),
                      ),
                    Padding(
                      padding: EdgeInsets.only(right: art ? 124 : 0),
                      child: _heroText(t, resuming),
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  Widget _heroText(PracticeTest? t, bool resuming) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t == null ? 'Practise timed mock exams' : t.title,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 24,
            fontWeight: FontWeight.w800,
            color: Colors.white,
            height: 1.2,
          ),
        ),
        const SizedBox(height: 10),
        if (t == null)
          const Text(
            'Tests appear here as soon as they are published.',
            style: TextStyle(fontSize: 12.5, color: Color(0xCCFFFFFF)),
          )
        else
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Row(
              children: [
                _HeroMeta(LucideIcons.bookOpen, t.subject),
                const _MetaDivider(),
                _HeroMeta(LucideIcons.fileText, '${t.totalMarks} Marks'),
                const _MetaDivider(),
                _HeroMeta(LucideIcons.clock, '${t.durationMins} Min'),
              ],
            ),
          ),
        const SizedBox(height: 18),
        Row(
          children: [
            const Expanded(
              child: Text(
                'Average score',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFFBFF3EA),
                ),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(99),
              ),
              child: Text(
                '${average.round()}%',
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(9),
          child: SizedBox(
            height: 6,
            child: LinearProgressIndicator(
              value: (average / 100).clamp(0.02, 1.0),
              backgroundColor: const Color(0x33FFFFFF),
              valueColor: const AlwaysStoppedAnimation(AppColors.primaryEnd),
            ),
          ),
        ),
        const SizedBox(height: 14),
        GestureDetector(
          onTap: t == null ? onBrowse : () => onOpen(t),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(99),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.18),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    resuming
                        ? 'Resume'
                        : (t == null
                              ? 'Browse tests'
                              : (t.isCompleted ? 'Retake test' : 'Start now')),
                    style: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 13,
                      color: AppColors.ink,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 7),
                const Icon(
                  LucideIcons.arrowRight,
                  size: 16,
                  color: AppColors.ink,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _HeroMeta extends StatelessWidget {
  const _HeroMeta(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 14, color: const Color(0xFFBFF3EA)),
        const SizedBox(width: 5),
        Text(
          text,
          style: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: Colors.white,
          ),
        ),
      ],
    );
  }
}

class _MetaDivider extends StatelessWidget {
  const _MetaDivider();
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.symmetric(horizontal: 9),
    width: 1,
    height: 16,
    color: const Color(0x40FFFFFF),
  );
}

/// Quiet backdrop for the hero: a dot grid and a soft wave with a yellow line.
/// Dot grid, soft wave and gold curve drawn over a deep-teal hero card.
class HeroDecor extends CustomPainter {
  const HeroDecor();
  @override
  void paint(Canvas canvas, Size size) {
    final dot = Paint()
      ..color = const Color(0xFF7FE8D6).withValues(alpha: 0.35);
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 5; c++) {
        canvas.drawCircle(
          Offset(size.width - 22 - c * 11.0, 18 + r * 11.0),
          1.6,
          dot,
        );
      }
    }
    final h = size.height, w = size.width;
    final wave = Path()
      ..moveTo(0, h * 0.9)
      ..quadraticBezierTo(w * 0.35, h * 0.78, w * 0.62, h * 0.9)
      ..quadraticBezierTo(w * 0.85, h * 1.0, w, h * 0.86)
      ..lineTo(w, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(
      wave,
      Paint()..color = Colors.white.withValues(alpha: 0.06),
    );
    final line = Path()
      ..moveTo(w * 0.3, h)
      ..quadraticBezierTo(w * 0.55, h * 0.88, w * 0.9, h * 0.92);
    canvas.drawPath(
      line,
      Paint()
        ..color = const Color(0xFFFFD84D).withValues(alpha: 0.8)
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 1.6,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

/// Last scores as a simple list: one row per test with a coloured bar.
class _ProgressChart extends StatelessWidget {
  const _ProgressChart(this.results);
  final List<TestResult> results;

  @override
  Widget build(BuildContext context) {
    final rows = results.take(3).toList();
    final latest = rows.first.percentage;
    final diff = rows.length > 1 ? latest - rows[1].percentage : null;
    return WhiteCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [AppColors.primary, AppColors.primaryEnd],
                  ),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: const Icon(
                  LucideIcons.trendingUp,
                  size: 19,
                  color: Colors.white,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Latest Score',
                      style: AppText.h3.copyWith(fontSize: 15.5),
                    ),
                    Text(
                      diff == null
                          ? 'Your most recent test'
                          : (diff >= 0
                                ? '${diff.round()}% higher than your previous test'
                                : '${diff.abs().round()}% lower than your previous test'),
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
              if (diff != null)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.tealTint,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        diff >= 0
                            ? LucideIcons.trendingUp
                            : LucideIcons.trendingDown,
                        size: 13,
                        color: AppColors.primaryDeep,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        '${diff >= 0 ? '+' : '-'}${diff.abs().round()}%',
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w800,
                          color: AppColors.primaryDeep,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          for (final r in rows) ...[
            Row(
              children: [
                const Icon(
                  LucideIcons.fileText,
                  size: 16,
                  color: AppColors.textDim,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    r.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.text,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  formatShortDate(r.submittedAt),
                  style: AppText.small.copyWith(fontSize: 11),
                ),
                const SizedBox(width: 10),
                Container(
                  width: 46,
                  padding: const EdgeInsets.symmetric(vertical: 3),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.tint(_tier(r.percentage), 0.16),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    '${r.percentage.round()}%',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      color: _tier(r.percentage),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 7),
            Padding(
              padding: const EdgeInsets.only(left: 26),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: LinearProgressIndicator(
                  value: (r.percentage / 100).clamp(0.03, 1.0),
                  minHeight: 6,
                  backgroundColor: AppColors.tint(_tier(r.percentage), 0.14),
                  valueColor: AlwaysStoppedAnimation(_tier(r.percentage)),
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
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
          child: InkCard(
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
                          color: AppColors.ink,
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
                      trackColor: Colors.white,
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

Color _tier(double pct) => pct >= 75
    ? AppColors.success
    : (pct >= 50 ? AppColors.primary : AppColors.warning);
