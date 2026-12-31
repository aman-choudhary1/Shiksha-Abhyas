import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';

import '../student/student_data.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import '../tests/attempt_review_screen.dart';
import '../tests/question_report.dart';
import '../tests/take_test_screen.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';

class ResultsScreen extends StatefulWidget {
  const ResultsScreen({super.key, required this.role, required this.goToTab});

  final UserRole role;
  final ValueChanged<int> goToTab;

  @override
  State<ResultsScreen> createState() => _ResultsScreenState();
}

class _ResultsScreenState extends State<ResultsScreen> {
  UserRole get role => widget.role;
  int _filter = 0; // 0 all, 1 this week, 2 best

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

  List<TestResult> _filtered(List<TestResult> all) {
    switch (_filter) {
      case 1:
        final since = DateTime.now().subtract(const Duration(days: 7));
        return all.where((r) => r.submittedAt.isAfter(since)).toList();
      case 2:
        return all.where((r) => r.percentage >= 80).toList();
      default:
        return all;
    }
  }

  Widget _content(
    BuildContext context,
    List<PracticeTest> tests,
    List<TestResult> results,
  ) {
    if (results.isEmpty) {
      return EmptyState(
        icon: LucideIcons.target,
        art: ArtKind.trophy,
        title: 'No test attempts yet',
        message: "You haven't submitted any practice tests. Take a test to start tracking your performance.",
        actionLabel: 'Browse tests',
        onAction: () => widget.goToTab(1),
      );
    }

    final shown = _filtered(results);
    final avg =
        results.fold<double>(0, (a, r) => a + r.percentage) / results.length;
    final best = results.fold<double>(
      0,
      (a, r) => r.percentage > a ? r.percentage : a,
    );
    final secs = results.fold<int>(0, (a, r) => a + r.timeTakenSec);
    final timeLabel = secs >= 3600
        ? '${secs ~/ 3600}h ${(secs % 3600) ~/ 60}m'
        : '${secs ~/ 60}m';
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(0, 0, 0, kNavClearance),
      children: [
        ArtBanner(
          title: best >= 80
              ? 'Great work. Your best is ${best.round()}%'
              : 'Every test makes you stronger',
          subtitle: 'Review answers, retake and watch your score climb.',
          art: ArtKind.trophy,
          dark: true,
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 14),
          child: StatStrip(
            [
              StatItem(
                LucideIcons.circleCheck,
                '${results.length}',
                'Tests completed',
                AppColors.primary,
              ),
              StatItem(
                LucideIcons.target,
                '${avg.round()}%',
                'Average score',
                AppColors.warning,
              ),
              StatItem(
                LucideIcons.trophy,
                '${best.round()}%',
                'Best score',
                AppColors.success,
              ),
              StatItem(
                LucideIcons.clock,
                timeLabel,
                'Time spent',
                AppColors.student,
              ),
            ],
            columns: 2,
            inline: true,
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 0, 18, 18),
          child: Column(
            children: [
              FadeIn(child: _ProgressCard(results)),
              const SizedBox(height: 12),
              FadeIn(index: 1, child: _SubjectBreakdown(results: results)),
            ],
          ),
        ),
        const Padding(
          padding: EdgeInsets.fromLTRB(18, 0, 18, 10),
          child: Text(
            'Score History',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: AppColors.text,
            ),
          ),
        ),
        ChipRow(
          labels: const ['All', 'This week', 'Best'],
          selected: _filter,
          onChanged: (i) => setState(() => _filter = i),
        ),
        const SizedBox(height: 14),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (shown.isEmpty)
                const WhiteCard(
                  child: EmptyState(
                    icon: LucideIcons.searchX,
                    title: 'Nothing here yet',
                    message: 'Try another filter.',
                  ),
                ),
              for (var i = 0; i < shown.length; i++) ...[
                if (i == 0 || _month(shown[i]) != _month(shown[i - 1])) ...[
                  Padding(
                    padding: EdgeInsets.only(bottom: 8, top: i == 0 ? 0 : 6),
                    child: Row(
                      children: [
                        const Icon(
                          LucideIcons.calendarDays,
                          size: 14,
                          color: AppColors.textDim,
                        ),
                        const SizedBox(width: 6),
                        Text(_month(shown[i]), style: AppText.small),
                      ],
                    ),
                  ),
                ],
                FadeIn(
                  index: i.clamp(0, 4),
                  child: _ResultRow(role: role, result: shown[i], tests: tests),
                ),
                const SizedBox(height: 10),
              ],
              const SizedBox(height: 14),
              _MyReports(role: role),
            ],
          ),
        ),
      ],
    );
  }
}

String _month(TestResult r) {
  const m = [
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
  return '${m[r.submittedAt.month - 1]} ${r.submittedAt.year}';
}

/// Plain-language progress: the latest score, how it compares with the one
/// before, and a bar for each of the last few tests.
class _ProgressCard extends StatelessWidget {
  const _ProgressCard(this.results);
  final List<TestResult> results; // newest first

  @override
  Widget build(BuildContext context) {
    final recent = results.take(6).toList().reversed.toList();
    final latest = results.first.percentage;
    final diff = results.length > 1 ? latest - results[1].percentage : null;
    final best = recent
        .map((r) => r.percentage)
        .reduce((a, b) => a > b ? a : b);
    final avg =
        recent.map((r) => r.percentage).reduce((a, b) => a + b) / recent.length;
    final scale = best < 10 ? 10.0 : best;
    const barArea = 92.0;

    String note;
    if (diff == null) {
      note = 'Take more tests to see how you are improving.';
    } else if (diff > 0.5) {
      note = 'Up ${diff.round()} points from your last test';
    } else if (diff < -0.5) {
      note =
          'Last test was ${results[1].percentage.round()}%. Keep practising, you can beat it';
    } else {
      note = 'Same as your last test. Keep going';
    }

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
                  color: AppColors.tint(AppColors.student, 0.14),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: const Icon(
                  LucideIcons.trendingUp,
                  size: 19,
                  color: AppColors.student,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Your progress',
                      style: AppText.h3.copyWith(fontSize: 15.5),
                    ),
                    Text(
                      'Your last ${recent.length} ${recent.length == 1 ? 'test' : 'tests'}',
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(
                '${latest.round()}%',
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 34,
                  fontWeight: FontWeight.w800,
                  color: AppColors.text,
                  height: 1,
                ),
              ),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text('latest score', style: AppText.small),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            decoration: BoxDecoration(
              color: AppColors.tealTint,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Icon(
                  diff != null && diff > 0.5
                      ? LucideIcons.trendingUp
                      : LucideIcons.sparkles,
                  size: 15,
                  color: AppColors.primaryDeep,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    note,
                    style: AppText.small.copyWith(
                      color: AppColors.primaryDeep,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            height: barArea + 44,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (var i = 0; i < recent.length; i++)
                  Expanded(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text(
                          '${recent[i].percentage.round()}%',
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
                            color: i == recent.length - 1
                                ? AppColors.primaryDeep
                                : AppColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Container(
                          width: 22,
                          height: (recent[i].percentage / scale * barArea)
                              .clamp(5.0, barArea),
                          decoration: BoxDecoration(
                            color: i == recent.length - 1
                                ? AppColors.primary
                                : AppColors.tint(AppColors.primary, 0.28),
                            borderRadius: BorderRadius.circular(8),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          formatShortDate(recent[i].submittedAt),
                          maxLines: 1,
                          style: AppText.small.copyWith(fontSize: 10),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(
            'Best: ${best.round()}%  ·  Average: ${avg.round()}%',
            style: AppText.small.copyWith(fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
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

    return WhiteCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Average score by subject',
            style: AppText.h3.copyWith(fontSize: 15),
          ),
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
                  '${r.avg.round()}% average · ${r.count} ${r.count == 1 ? 'test' : 'tests'}',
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
    final tone = result.percentage >= 75
        ? AppColors.success
        : (result.percentage >= 50 ? AppColors.warning : AppColors.rose);
    return WhiteCard(
      padding: const EdgeInsets.all(12),
      onTap: () => AttemptReviewScreen.open(
        context,
        role: widget.role,
        attemptId: result.id,
        title: result.title,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              ScoreRing(
                result.percentage,
                size: 54,
                thickness: 6,
                color: tone,
                trackColor: AppColors.surface2,
                fontSize: 12,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      result.title,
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
                    Wrap(
                      spacing: 10,
                      runSpacing: 3,
                      children: [
                        _Meta(LucideIcons.bookOpen, result.subject),
                        _Meta(
                          LucideIcons.calendar,
                          formatShortDate(result.submittedAt),
                        ),
                        _Meta(
                          LucideIcons.clock,
                          formatTaken(result.timeTakenSec),
                        ),
                        if (result.attemptNo > 1)
                          _Meta(
                            LucideIcons.rotateCcw,
                            'Attempt ${result.attemptNo}',
                          ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              const RoundGo(),
            ],
          ),
          if (result.questionCount > 0) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                _Count(
                  LucideIcons.check,
                  '${result.correctCount} Correct',
                  AppColors.success,
                ),
                const SizedBox(width: 6),
                _Count(
                  LucideIcons.x,
                  '${result.wrongCount} Wrong',
                  AppColors.rose,
                ),
                const SizedBox(width: 6),
                _Count(
                  LucideIcons.skipForward,
                  '${result.skippedCount} Skipped',
                  AppColors.textMuted,
                ),
              ],
            ),
          ],
          if (result.skipNote != null) ...[
            const SizedBox(height: 10),
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF1F5F7),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    LucideIcons.info,
                    size: 14,
                    color: AppColors.textDim,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      result.skipNote!,
                      style: AppText.small.copyWith(fontSize: 11),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 12),
          Container(
            decoration: BoxDecoration(
              color: AppColors.tealTint,
              borderRadius: BorderRadius.circular(99),
            ),
            child: Row(
              children: [
                Expanded(
                  child: _MiniLink(
                    _pdfBusy ? 'Making PDF…' : 'PDF',
                    LucideIcons.fileDown,
                    _pdfBusy ? null : _pdf,
                  ),
                ),
                Container(width: 1, height: 18, color: const Color(0xFF9BD4C9)),
                Expanded(
                  child: _MiniLink('Retake', LucideIcons.rotateCcw, _retake),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Meta extends StatelessWidget {
  const _Meta(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12, color: AppColors.textDim),
        const SizedBox(width: 4),
        Flexible(
          child: Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w500,
              color: AppColors.textMuted,
            ),
          ),
        ),
      ],
    );
  }
}

class _Count extends StatelessWidget {
  const _Count(this.icon, this.label, this.color);
  final IconData icon;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
        decoration: BoxDecoration(
          color: AppColors.tint(color, 0.12),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 13, color: color),
            const SizedBox(width: 4),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w700,
                  color: color,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniLink extends StatelessWidget {
  const _MiniLink(this.label, this.icon, this.onTap);
  final String label;
  final IconData icon;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 11),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 15, color: AppColors.primaryDeep),
            const SizedBox(width: 6),
            Text(
              label,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: AppColors.primaryDeep,
              ),
            ),
          ],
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
