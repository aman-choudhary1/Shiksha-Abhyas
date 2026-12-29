import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/dashboard/portal_shell.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/motion.dart';

import 'attempt_bloc/attempt_bloc.dart';
import 'attempt_pdf.dart';
import 'question_report.dart';

enum _Show { all, correct, wrong, skipped }

/// A finished test: score, the numbers, a result per subject and every
/// question with the right answer and its explanation. Shown right after
/// submitting, and again when a result is opened from My Results.
class TestResultView extends StatefulWidget {
  const TestResultView({
    super.key,
    required this.title,
    required this.result,
    required this.role,
    this.lang = QuestionLang.both,
    this.reviewing = false,
  });

  final String title;
  final ExamResult result;
  final UserRole role;
  final QuestionLang lang;

  /// Opened later from My Results (no confetti, "review" wording).
  final bool reviewing;

  @override
  State<TestResultView> createState() => _TestResultViewState();
}

class _TestResultViewState extends State<TestResultView> {
  _Show _show = _Show.all;
  String? _subject; // null = all subjects
  bool _pdfBusy = false;
  final _reported = <int>{};

  List<ReviewItem> get _items => [
    for (final r in widget.result.review)
      if (r.question != null) r,
  ];

  bool _matches(ReviewItem r, _Show s) => switch (s) {
    _Show.all => true,
    _Show.correct => r.correct,
    _Show.wrong => !r.skipped && !r.correct,
    _Show.skipped => r.skipped,
  };

  bool _inSubject(ReviewItem r) => _subject == null || r.subject == _subject;

  int _count(_Show s) =>
      _items.where((r) => _inSubject(r) && _matches(r, s)).length;

  /// Correct answers per subject, in paper order (only shown for 2+).
  Map<String, List<int>> get _subjects {
    final map = <String, List<int>>{};
    for (final r in _items) {
      final s = map.putIfAbsent(r.subject ?? 'Other', () => [0, 0]);
      s[1]++;
      if (r.correct) s[0]++;
    }
    return map;
  }

  Future<void> _pdf() async {
    setState(() => _pdfBusy = true);
    try {
      await shareAttemptPdf(
        context,
        widget.result,
        title: widget.title,
        role: widget.role,
      );
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Could not make the PDF. Try again.')),
        );
      }
    } finally {
      if (mounted) setState(() => _pdfBusy = false);
    }
  }

  Future<void> _report(ReviewItem item) async {
    final sent = await showReportSheet(
      context,
      role: widget.role,
      question: item.question!,
      attemptId: widget.result.attemptId,
    );
    if (sent && mounted) setState(() => _reported.add(item.questionId));
  }

  /// The same words as the web app.
  (String, String) _verdict(int pct) {
    if (pct >= 80) {
      return ('Outstanding!', 'You have a strong command of this paper.');
    }
    if (pct >= 60) {
      return ('Great work!', 'A little more revision and you will master it.');
    }
    if (pct >= 40) {
      return ('Good attempt', 'Review the wrong answers below and try again.');
    }
    return (
      'Keep practising',
      'Go through the answers below. The next attempt will be better.',
    );
  }

  @override
  Widget build(BuildContext context) {
    final res = widget.result;
    final pct = res.percentage.round();
    final (headline, blurb) = _verdict(pct);
    final subjects = _subjects;
    final shown = [
      for (final r in _items)
        if (_inSubject(r) && _matches(r, _show)) r,
    ];
    final allItems = _items;
    final wrongTotal = allItems.where((r) => !r.skipped && !r.correct).length;
    final practiceOpen = widget.role == UserRole.teacher && wrongTotal > 0;

    Widget action(
      String label,
      IconData icon,
      VoidCallback? onTap, {
      bool primary = false,
      bool busy = false,
    }) {
      final style = ButtonStyle(
        minimumSize: const WidgetStatePropertyAll(Size(0, 40)),
        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: 12),
        ),
        shape: WidgetStatePropertyAll(
          RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      );
      final child = busy
          ? const SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : Icon(icon, size: 15);
      return primary
          ? FilledButton.icon(
              onPressed: onTap,
              icon: child,
              label: Text(label),
              style: style,
            )
          : OutlinedButton.icon(
              onPressed: onTap,
              icon: child,
              label: Text(label),
              style: style.copyWith(
                foregroundColor: const WidgetStatePropertyAll(
                  AppColors.primaryDeep,
                ),
              ),
            );
    }

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        appBar: widget.reviewing
            ? AppBar(
                title: const Text('Test review'),
                backgroundColor: Colors.transparent,
                elevation: 0,
              )
            : null,
        body: Celebrate(
          when: pct >= 60 && !widget.reviewing,
          child: SafeArea(
            child: CustomScrollView(
              slivers: [
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                  sliver: SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        InkCard(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          '${widget.reviewing ? 'TEST REVIEW' : 'TEST SUBMITTED'} · ${widget.title.toUpperCase()}',
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: AppText.small.copyWith(
                                            fontSize: 10.5,
                                            fontWeight: FontWeight.w700,
                                            letterSpacing: 0.6,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        Text(
                                          headline,
                                          style: AppText.h1.copyWith(
                                            fontSize: 25,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          blurb,
                                          style: AppText.bodyText.copyWith(
                                            fontSize: 13,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 14),
                                  ScoreRing(
                                    res.percentage,
                                    size: 92,
                                    thickness: 10,
                                    color: AppColors.primary,
                                    trackColor: Colors.white.withValues(
                                      alpha: 0.75,
                                    ),
                                    textColor: AppColors.ink,
                                  ),
                                ],
                              ),
                              if (res.skipNote != null) ...[
                                const SizedBox(height: 10),
                                Text(
                                  res.skipNote!,
                                  style: AppText.small.copyWith(
                                    fontSize: 11.5,
                                    color: AppColors.ink,
                                  ),
                                ),
                              ],
                              const SizedBox(height: 14),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  if (practiceOpen)
                                    action(
                                      'Practise wrong questions',
                                      LucideIcons.rotateCcw,
                                      () => showPortalTab(context, 'Practice'),
                                      primary: true,
                                    ),
                                  action(
                                    'Download result PDF',
                                    LucideIcons.fileDown,
                                    _pdfBusy ? null : _pdf,
                                    busy: _pdfBusy,
                                  ),
                                  action(
                                    'More tests',
                                    LucideIcons.clipboardList,
                                    () => showPortalTab(context, 'Tests'),
                                  ),
                                  action(
                                    'All results',
                                    LucideIcons.chartNoAxesColumn,
                                    () => showPortalTab(context, 'Results'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            _Stat(
                              LucideIcons.target,
                              '${res.score}/${res.outOf}',
                              'Marks',
                              AppColors.primary,
                            ),
                            const SizedBox(width: 10),
                            _Stat(
                              LucideIcons.clock,
                              formatTaken(res.timeTakenSec),
                              'Time taken',
                              const Color(0xFF0EA5E9),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            _Stat(
                              LucideIcons.check,
                              '${allItems.where((r) => r.correct).length}',
                              'Correct',
                              AppColors.success,
                            ),
                            const SizedBox(width: 10),
                            _Stat(
                              LucideIcons.x,
                              '$wrongTotal',
                              'Wrong',
                              AppColors.rose,
                            ),
                            const SizedBox(width: 10),
                            _Stat(
                              LucideIcons.circleMinus,
                              '${allItems.where((r) => r.skipped).length}',
                              'Skipped',
                              AppColors.textDim,
                            ),
                          ],
                        ),
                        if (subjects.length > 1) ...[
                          const SizedBox(height: 14),
                          _SubjectResult(subjects),
                        ],
                        if (_items.isNotEmpty) ...[
                          const SizedBox(height: 22),
                          const SectionHeader(
                            'Answer review',
                            subtitle:
                                'See the correct answer for every question',
                          ),
                          if (subjects.length > 1) ...[
                            DropdownButtonFormField<String?>(
                              initialValue: _subject,
                              isExpanded: true,
                              decoration: const InputDecoration(
                                contentPadding: EdgeInsets.symmetric(
                                  horizontal: 14,
                                  vertical: 10,
                                ),
                              ),
                              items: [
                                const DropdownMenuItem(
                                  value: null,
                                  child: Text('All subjects'),
                                ),
                                for (final s in subjects.keys)
                                  DropdownMenuItem(
                                    value: s,
                                    child: Text(
                                      s,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                              ],
                              onChanged: (v) => setState(() => _subject = v),
                            ),
                            const SizedBox(height: 10),
                          ],
                          SizedBox(
                            height: 44,
                            child: ListView(
                              scrollDirection: Axis.horizontal,
                              children: [
                                for (final s in _Show.values) ...[
                                  FilterPill(
                                    '${s.name[0].toUpperCase()}${s.name.substring(1)} · ${_count(s)}',
                                    selected: _show == s,
                                    onTap: () => setState(() => _show = s),
                                  ),
                                  const SizedBox(width: 8),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                        ],
                      ],
                    ),
                  ),
                ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
                  sliver: SliverList.separated(
                    itemCount: shown.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 12),
                    itemBuilder: (_, i) {
                      final item = shown[i];
                      return _ReviewCard(
                        number: allItems.indexOf(item) + 1,
                        item: item,
                        lang: widget.lang,
                        reported: _reported.contains(item.questionId),
                        onReport: () => _report(item),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Correct answers in each subject, as on the web result page.
class _SubjectResult extends StatelessWidget {
  const _SubjectResult(this.subjects);
  final Map<String, List<int>> subjects;

  @override
  Widget build(BuildContext context) {
    return AppCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Subject-wise result', style: AppText.h3.copyWith(fontSize: 15)),
          const Text('Correct answers in each subject', style: AppText.small),
          const SizedBox(height: 12),
          for (final e in subjects.entries) ...[
            Row(
              children: [
                Expanded(
                  child: Text(
                    e.key,
                    style: AppText.label,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Text('${e.value[0]}/${e.value[1]}', style: AppText.small),
              ],
            ),
            const SizedBox(height: 5),
            ScoreBar(
              e.value[1] == 0 ? 0 : e.value[0] / e.value[1] * 100,
              height: 7,
            ),
            const SizedBox(height: 10),
          ],
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.icon, this.value, this.label, this.color);
  final IconData icon;
  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: AppCard(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
        child: Column(
          children: [
            IconChip(icon, color: color, size: 32),
            const SizedBox(height: 8),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                value,
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 19,
                  fontWeight: FontWeight.w700,
                  color: AppColors.ink,
                ),
              ),
            ),
            Text(label, style: AppText.small),
          ],
        ),
      ),
    );
  }
}

/// One question: what was asked, what was picked, what was right, why, and
/// a way to tell the admin if the question itself is wrong.
class _ReviewCard extends StatelessWidget {
  const _ReviewCard({
    required this.number,
    required this.item,
    required this.lang,
    required this.reported,
    required this.onReport,
  });

  final int number;
  final ReviewItem item;
  final QuestionLang lang;
  final bool reported;
  final VoidCallback onReport;

  @override
  Widget build(BuildContext context) {
    final question = item.question!;
    final (label, color) = item.skipped
        ? ('Skipped', AppColors.textDim)
        : (item.correct
              ? ('Correct', AppColors.success)
              : ('Wrong', AppColors.rose));
    final lines = question.lines(lang);
    final explanation = languageLines(
      item.explanationEn ?? '',
      item.explanationHi,
      lang,
    ).where((l) => l.trim().isNotEmpty).toList();

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(AppRadius.lg),
        boxShadow: AppShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(width: 4, color: color),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text('Q$number', style: AppText.h3),
                        const SizedBox(width: 8),
                        AppBadge(label, color: color),
                        if (item.subject != null) ...[
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              item.subject!,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.end,
                              style: AppText.small,
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 10),
                    for (var i = 0; i < lines.length; i++) ...[
                      if (i > 0) const SizedBox(height: 6),
                      Text(
                        lines[i],
                        style: i == 0
                            ? AppText.h3.copyWith(fontSize: 15, height: 1.4)
                            : AppText.bodyText.copyWith(fontSize: 13.5),
                      ),
                    ],
                    const SizedBox(height: 12),
                    for (final o in question.options) ...[
                      _ReviewOption(
                        option: o,
                        lang: lang,
                        isCorrect: o.key == item.correctKey,
                        isYours: o.key == item.selectedKey,
                      ),
                      const SizedBox(height: 8),
                    ],
                    if (explanation.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.tint(AppColors.primary, 0.07),
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Explanation', style: AppText.label),
                            const SizedBox(height: 4),
                            for (var i = 0; i < explanation.length; i++)
                              Text(
                                explanation[i],
                                style: TextStyle(
                                  fontSize: i == 0 ? 13.5 : 12.5,
                                  height: 1.45,
                                  color: i == 0
                                      ? AppColors.text
                                      : AppColors.textDim,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton.icon(
                        onPressed: reported ? null : onReport,
                        icon: Icon(
                          reported ? LucideIcons.check : LucideIcons.flag,
                          size: 14,
                        ),
                        label: Text(reported ? 'Reported' : 'Report mistake'),
                        style: TextButton.styleFrom(
                          foregroundColor: AppColors.textDim,
                          minimumSize: const Size(0, 34),
                          textStyle: const TextStyle(fontSize: 12.5),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ReviewOption extends StatelessWidget {
  const _ReviewOption({
    required this.option,
    required this.lang,
    required this.isCorrect,
    required this.isYours,
  });

  final QuestionOption option;
  final QuestionLang lang;
  final bool isCorrect;
  final bool isYours;

  @override
  Widget build(BuildContext context) {
    // Right answer: green. Picked but wrong: red. Anything else: plain.
    final Color? color = isCorrect
        ? AppColors.success
        : (isYours ? AppColors.rose : null);
    final lines = option.lines(lang);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: color == null
            ? AppColors.surfaceSoft
            : AppColors.tint(color, 0.1),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: color == null ? AppColors.border : AppColors.tint(color, 0.5),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                option.key,
                style: TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: color ?? AppColors.textMuted,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (var i = 0; i < lines.length; i++)
                      Text(
                        lines[i],
                        style: TextStyle(
                          fontSize: i == 0 ? 14 : 12.5,
                          color: i == 0 ? AppColors.text : AppColors.textDim,
                        ),
                      ),
                  ],
                ),
              ),
            ],
          ),
          if (color != null) ...[
            const SizedBox(height: 6),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  isCorrect ? LucideIcons.check : LucideIcons.x,
                  size: 13,
                  color: color,
                ),
                const SizedBox(width: 4),
                Text(
                  isCorrect ? 'Correct answer' : 'Your answer',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
