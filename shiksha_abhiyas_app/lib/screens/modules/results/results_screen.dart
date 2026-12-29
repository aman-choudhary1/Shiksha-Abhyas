import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';

import '../student/student_data.dart';

import 'package:shiksha_abhiyas_app/core/responsive.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';

import '../tests/attempt_review_screen.dart';
import '../tests/question_report.dart';
import '../tests/take_test_screen.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';

const _monthNames = [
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

class ResultsScreen extends StatelessWidget {
  const ResultsScreen({super.key, required this.role, required this.goToTab});

  final UserRole role;
  final ValueChanged<int> goToTab;

  @override
  Widget build(BuildContext context) {
    return StudentData(
      role: role,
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
    if (results.isEmpty) {
      return EmptyState(
        icon: LucideIcons.target,
        title: 'No test attempts yet',
        message: "You haven't submitted any practice tests. Take a test to start tracking your performance.",
        actionLabel: 'Browse tests',
        onAction: () => goToTab(1),
      );
    }

    final avg =
        results.map((r) => r.percentage).reduce((a, b) => a + b) /
        results.length;
    final best = results
        .map((r) => r.percentage)
        .reduce((a, b) => a > b ? a : b);

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: kPagePadding,
      children: [
        FadeIn(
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
                icon: LucideIcons.circleCheck,
                color: const Color(0xFF6366F1),
                label: 'Completed',
                value: '${results.length}',
                caption: 'Total attempts',
              ),
              StatCard(
                icon: LucideIcons.target,
                color: const Color(0xFFF59E0B),
                label: 'Average',
                value: '${avg.round()}%',
                progress: avg,
              ),
              StatCard(
                icon: LucideIcons.trophy,
                color: const Color(0xFF10B981),
                label: 'Best score',
                value: '${best.round()}%',
                progress: best,
              ),
              StatCard(
                icon: LucideIcons.clock,
                color: const Color(0xFF0EA5E9),
                label: 'Time spent',
                value: _duration(
                  results.fold<int>(0, (a, r) => a + r.timeTakenSec),
                ),
                caption: 'Total time in tests',
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        FadeIn(
          index: 1,
          child: AppCard(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const GemIcon(
                      LucideIcons.trendingUp,
                      Color(0xFF6366F1),
                      size: 38,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Score trend',
                            style: AppText.h3.copyWith(fontSize: 15),
                          ),
                          Text(
                            'Your last ${results.length > 8 ? 8 : results.length} tests',
                            style: AppText.small,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TrendChart(results.take(8).toList(), height: 150),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        FadeIn(index: 2, child: _SubjectBreakdown(results: results)),
        const SizedBox(height: 22),
        const SectionHeader('Score history'),
        for (var i = 0; i < results.length; i++) ...[
          if (i == 0 ||
              results[i].submittedAt.month != results[i - 1].submittedAt.month)
            Padding(
              padding: EdgeInsets.only(top: i == 0 ? 0 : 10, bottom: 10),
              child: Text(
                '${_monthNames[results[i].submittedAt.month - 1]} ${results[i].submittedAt.year}',
                style: AppText.label.copyWith(
                  letterSpacing: 0.4,
                  color: AppColors.textDim,
                ),
              ),
            ),
          FadeIn(
            index: i.clamp(0, 4),
            child: _ResultRow(role: role, result: results[i], tests: tests),
          ),
          const SizedBox(height: 10),
        ],
        const SizedBox(height: 14),
        _MyReports(role: role),
      ],
    );
  }
}

/// "3h 20m" / "45m" for a number of seconds.
String _duration(int sec) {
  final h = sec ~/ 3600;
  final m = (sec % 3600) ~/ 60;
  return h > 0 ? '${h}h ${m}m' : '${m}m';
}

/// Average score per subject, weakest first, with a hint on what to practise.
class _SubjectBreakdown extends StatelessWidget {
  const _SubjectBreakdown({required this.results});
  final List<TestResult> results;

  @override
  Widget build(BuildContext context) {
    final bySubject = <String, List<double>>{};
    for (final r in results) {
      bySubject.putIfAbsent(r.subject, () => []).add(r.percentage);
    }
    final rows = [
      for (final e in bySubject.entries)
        (
          subject: e.key,
          avg: e.value.reduce((a, b) => a + b) / e.value.length,
          count: e.value.length,
        ),
    ]..sort((a, b) => a.avg.compareTo(b.avg));
    final weakest = rows.first;

    return AppCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('By subject', style: AppText.h3.copyWith(fontSize: 15)),
          const SizedBox(height: 14),
          for (final r in rows) ...[
            Row(
              children: [
                Icon(
                  subjectStyle(r.subject).icon,
                  size: 15,
                  color: subjectStyle(r.subject).color,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    r.subject,
                    style: AppText.label,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Text(
                  '${r.avg.round()}%  ·  ${r.count} ${r.count == 1 ? 'test' : 'tests'}',
                  style: AppText.small,
                ),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: (r.avg / 100).clamp(0.0, 1.0),
                minHeight: 7,
                backgroundColor: AppColors.tint(scoreColor(r.avg), 0.14),
                valueColor: AlwaysStoppedAnimation(scoreColor(r.avg)),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (rows.length > 1 && weakest.avg < 80)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.tint(AppColors.primary, 0.08),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Row(
                children: [
                  const Icon(
                    LucideIcons.lightbulb,
                    size: 18,
                    color: AppColors.primaryDeep,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Next up: ${weakest.subject} — a great chance to grow your score.',
                      style: AppText.small.copyWith(color: AppColors.ink),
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

class _ResultRow extends StatefulWidget {
  const _ResultRow({
    required this.role,
    required this.result,
    required this.tests,
  });
  final UserRole role;
  final TestResult result;
  final List<PracticeTest> tests;

  @override
  State<_ResultRow> createState() => _ResultRowState();
}

class _ResultRowState extends State<_ResultRow> {
  bool _pdfBusy = false;

  TestResult get result => widget.result;

  Future<void> _pdf() async {
    setState(() => _pdfBusy = true);
    await AttemptReviewScreen.sharePdf(
      context,
      role: widget.role,
      attemptId: result.id,
      title: result.title,
    );
    if (mounted) setState(() => _pdfBusy = false);
  }

  void _retake() {
    final test = widget.tests.where((t) => t.id == result.testId).firstOrNull;
    if (test != null) TakeTestScreen.open(context, test);
  }

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(result.subject);
    final good = result.percentage >= 50;
    final tone = good ? AppColors.success : AppColors.warning;
    ButtonStyle small(Color fg, {bool filled = false}) =>
        OutlinedButton.styleFrom(
          foregroundColor: filled ? Colors.white : fg,
          backgroundColor: filled ? AppColors.primary : null,
          minimumSize: const Size(0, 38),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          side: BorderSide(
            color: filled
                ? AppColors.primary
                : AppColors.primary.withValues(alpha: 0.35),
          ),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        );
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.card,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(width: 5, color: tone),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          ScoreRing(
                            result.percentage,
                            size: 58,
                            thickness: 6,
                            color: tone,
                            fontSize: 13,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  result.title,
                                  style: AppText.h3.copyWith(fontSize: 15),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                const SizedBox(height: 6),
                                Wrap(
                                  spacing: 6,
                                  runSpacing: 6,
                                  children: [
                                    SoftChip(
                                      good ? 'Great work' : 'Needs practice',
                                      color: tone,
                                    ),
                                    SoftChip(
                                      result.subject,
                                      icon: s.icon,
                                      color: s.color,
                                    ),
                                    if (result.attemptNo > 1)
                                      SoftChip('Attempt ${result.attemptNo}'),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 12,
                        runSpacing: 4,
                        children: [
                          MetaItem(
                            LucideIcons.target,
                            '${result.score}/${result.outOf} marks',
                          ),
                          MetaItem(
                            LucideIcons.clock,
                            formatTaken(result.timeTakenSec),
                          ),
                          MetaItem(
                            LucideIcons.calendar,
                            formatShortDate(result.submittedAt),
                          ),
                        ],
                      ),
                      if (result.questionCount > 0) ...[
                        const SizedBox(height: 8),
                        Wrap(
                          spacing: 12,
                          children: [
                            Text(
                              '${result.correctCount} correct',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.success,
                              ),
                            ),
                            Text(
                              '${result.wrongCount} wrong',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.rose,
                              ),
                            ),
                            Text(
                              '${result.skippedCount} skipped',
                              style: AppText.small,
                            ),
                          ],
                        ),
                      ],
                      if (result.skipNote != null) ...[
                        const SizedBox(height: 6),
                        Text(
                          result.skipNote!,
                          style: AppText.small.copyWith(fontSize: 11.5),
                        ),
                      ],
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () => AttemptReviewScreen.open(
                              context,
                              role: widget.role,
                              attemptId: result.id,
                              title: result.title,
                            ),
                            icon: const Icon(LucideIcons.eye, size: 14),
                            label: const Text('Review'),
                            style: small(AppColors.primaryDeep, filled: true),
                          ),
                          OutlinedButton.icon(
                            onPressed: _pdfBusy ? null : _pdf,
                            icon: _pdfBusy
                                ? const SizedBox(
                                    width: 14,
                                    height: 14,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Icon(LucideIcons.fileDown, size: 14),
                            label: const Text('PDF'),
                            style: small(AppColors.primaryDeep),
                          ),
                          OutlinedButton.icon(
                            onPressed: _retake,
                            icon: const Icon(LucideIcons.rotateCcw, size: 14),
                            label: const Text('Retake'),
                            style: small(AppColors.primaryDeep),
                          ),
                        ],
                      ),
                    ],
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

/// "Questions you reported": mistakes the user told the admin about, and
/// what the admin decided (same as the web My Results).
class _MyReports extends StatefulWidget {
  const _MyReports({required this.role});
  final UserRole role;

  @override
  State<_MyReports> createState() => _MyReportsState();
}

class _MyReportsState extends State<_MyReports> {
  List<Map<String, dynamic>> _rows = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiService().get(ApiConfig.reports(widget.role.name));
      final rows = (res['data']?['reports'] as List?) ?? const [];
      if (mounted) {
        setState(
          () => _rows = [for (final r in rows) r as Map<String, dynamic>],
        );
      }
    } catch (_) {
      // Only an extra list; the rest of the page does not need it.
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_rows.isEmpty) return const SizedBox.shrink();
    const status = {
      'open': ('Reported · under review', AppColors.warning),
      'fixed': ('Corrected by admin', AppColors.success),
      'rejected': ('Checked · no change', AppColors.textDim),
    };
    return AppCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const GemIcon(
                LucideIcons.messageSquareWarning,
                Color(0xFFF59E0B),
                size: 38,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Questions you reported',
                      style: AppText.h3.copyWith(fontSize: 15),
                    ),
                    const Text(
                      'Mistakes you told us about, and what the admin decided',
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
            ],
          ),
          for (final r in _rows.take(20)) ...[
            const Divider(height: 24),
            Text(
              cleanText(r['question_text_en']) ?? 'Question',
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
              style: AppText.label,
            ),
            const SizedBox(height: 4),
            Text(
              [
                reportIssues
                    .where((i) => i.$1 == '${r['issue_type']}')
                    .map((i) => i.$2)
                    .firstOrNull,
                if (cleanText(r['suggested_key']) != null)
                  'You suggested ${r['suggested_key']}',
              ].whereType<String>().join(' · '),
              style: AppText.small,
            ),
            const SizedBox(height: 6),
            SoftChip(
              (status['${r['status']}'] ?? status['open']!).$1,
              color: (status['${r['status']}'] ?? status['open']!).$2,
            ),
            if (cleanText(r['admin_note']) != null) ...[
              const SizedBox(height: 4),
              Text(
                'Admin: ${r['admin_note']}',
                style: AppText.small.copyWith(fontStyle: FontStyle.italic),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
