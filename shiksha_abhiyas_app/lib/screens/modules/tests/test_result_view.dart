import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/dashboard/portal_shell.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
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
  final _reviewKey = GlobalKey();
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
      return GestureDetector(
        onTap: onTap,
        child: Container(
          height: 50,
          decoration: BoxDecoration(
            color: primary ? AppColors.primary : Colors.white,
            borderRadius: BorderRadius.circular(99),
            border: primary
                ? null
                : Border.all(color: AppColors.primary, width: 1.4),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (busy)
                SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: primary ? Colors.white : AppColors.primary,
                  ),
                )
              else
                Icon(
                  icon,
                  size: 16,
                  color: primary ? Colors.white : AppColors.text,
                ),
              const SizedBox(width: 8),
              Text(
                label,
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 14,
                  color: primary ? Colors.white : AppColors.text,
                ),
              ),
            ],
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
                        SizedBox(
                          width: double.infinity,
                          child: Stack(
                            clipBehavior: Clip.none,
                            children: [
                              const Positioned(
                                right: -18,
                                top: -22,
                                child: Illustration(ArtKind.trophy, size: 132),
                              ),
                              Padding(
                                padding: const EdgeInsets.only(right: 110),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Eyebrow(
                                      widget.reviewing
                                          ? 'Test review'
                                          : 'Result',
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      widget.title,
                                      style: const TextStyle(
                                        fontFamily: AppText.heading,
                                        fontSize: 26,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.text,
                                        height: 1.2,
                                      ),
                                    ),
                                    const SizedBox(height: 22),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        // 1. The score: the one thing to read first.
                        Container(
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            gradient: const LinearGradient(
                              begin: Alignment.topLeft,
                              end: Alignment.bottomRight,
                              colors: [Color(0xFF0F766E), Color(0xFF0B4A47)],
                            ),
                            borderRadius: BorderRadius.circular(28),
                            boxShadow: [
                              BoxShadow(
                                color: AppColors.primaryDeep.withValues(
                                  alpha: 0.25,
                                ),
                                blurRadius: 20,
                                offset: const Offset(0, 10),
                              ),
                            ],
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  ScoreRing(
                                    res.percentage,
                                    size: 92,
                                    thickness: 10,
                                    color: AppColors.primaryEnd,
                                    trackColor: const Color(0x33FFFFFF),
                                    textColor: Colors.white,
                                  ),
                                  const SizedBox(width: 16),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          headline,
                                          style: const TextStyle(
                                            fontFamily: AppText.heading,
                                            fontSize: 19,
                                            fontWeight: FontWeight.w700,
                                            color: Colors.white,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          '${res.score} of ${res.outOf} marks. $blurb',
                                          style: const TextStyle(
                                            fontSize: 12.5,
                                            fontWeight: FontWeight.w600,
                                            color: Color(0xCCFFFFFF),
                                            height: 1.4,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              Row(
                                children: [
                                  _Chip(
                                    LucideIcons.clipboardList,
                                    '${res.score}/${res.outOf}',
                                    'marks',
                                  ),
                                  const SizedBox(width: 10),
                                  _Chip(
                                    LucideIcons.clock,
                                    formatTaken(res.timeTakenSec),
                                    'time taken',
                                  ),
                                ],
                              ),
                              if (res.skipNote != null) ...[
                                const SizedBox(height: 12),
                                Text(
                                  res.skipNote!,
                                  style: AppText.small.copyWith(
                                    fontSize: 11.5,
                                    color: const Color(0xB3FFFFFF),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                        // 2. Your answers at a glance.
                        _AnswerSplit(
                          correct: allItems.where((r) => r.correct).length,
                          wrong: wrongTotal,
                          skipped: allItems.where((r) => r.skipped).length,
                        ),
                        const SizedBox(height: 14),
                        // 3. What to do next.
                        Row(
                          children: [
                            Expanded(
                              flex: 3,
                              child: action(
                                'Review answers',
                                LucideIcons.listChecks,
                                () {
                                  final c = _reviewKey.currentContext;
                                  if (c != null) {
                                    Scrollable.ensureVisible(
                                      c,
                                      duration: const Duration(
                                        milliseconds: 400,
                                      ),
                                      curve: Curves.easeOutCubic,
                                    );
                                  }
                                },
                                primary: true,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              flex: 2,
                              child: action(
                                'PDF',
                                LucideIcons.fileDown,
                                _pdfBusy ? null : _pdf,
                                busy: _pdfBusy,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                          children: [
                            if (practiceOpen)
                              _Link(
                                'Practise wrong questions',
                                () => showPortalTab(context, 'Practice'),
                                LucideIcons.rotateCcw,
                              ),
                            _Link(
                              'More tests',
                              () => showPortalTab(context, 'Tests'),
                              LucideIcons.play,
                            ),
                            _Link(
                              'All results',
                              () => showPortalTab(context, 'Results'),
                              LucideIcons.chartColumn,
                            ),
                          ],
                        ),
                        if (subjects.length > 1) ...[
                          const SizedBox(height: 14),
                          _SubjectResult(subjects),
                        ],
                        if (_items.isNotEmpty) ...[
                          const SizedBox(height: 22),
                          SectionHeader(
                            key: _reviewKey,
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
    return WhiteCard(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Row(
            children: [
              Icon(LucideIcons.layers, size: 18, color: AppColors.primary),
              SizedBox(width: 8),
              Text(
                'Subject-wise result',
                style: TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: AppColors.text,
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          for (final e in subjects.entries)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          e.key,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: AppColors.text,
                          ),
                        ),
                      ),
                      Text(
                        '${e.value[0]}/${e.value[1]}',
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.text,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  GradientBar(
                    e.value[1] == 0 ? 0 : e.value[0] / e.value[1] * 100,
                    subjectLook(e.key).color,
                    height: 7,
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _Link extends StatelessWidget {
  const _Link(this.text, this.onTap, this.icon);
  final IconData icon;
  final String text;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Flexible(
      child: TextButton.icon(
        onPressed: onTap,
        icon: Icon(icon, size: 14),
        label: FittedBox(fit: BoxFit.scaleDown, child: Text(text)),
        style: TextButton.styleFrom(
          foregroundColor: AppColors.primaryDeep,
          textStyle: const TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

/// A small pill: icon, value and what it is.
class _Chip extends StatelessWidget {
  const _Chip(this.icon, this.value, this.label);
  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          children: [
            Icon(icon, size: 16, color: AppColors.primaryEnd),
            const SizedBox(width: 8),
            Expanded(
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    Text(
                      value,
                      style: const TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 5),
                    Text(
                      label,
                      style: AppText.small.copyWith(
                        fontSize: 11,
                        color: const Color(0xB3FFFFFF),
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

/// Correct / wrong / skipped as one bar with a count under each part.
class _AnswerSplit extends StatelessWidget {
  const _AnswerSplit({
    required this.correct,
    required this.wrong,
    required this.skipped,
  });
  final int correct;
  final int wrong;
  final int skipped;

  @override
  Widget build(BuildContext context) {
    Widget legend(Color color, IconData icon, int n, String label) => Expanded(
      child: Column(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 18, color: color),
          ),
          const SizedBox(height: 8),
          Text(
            '$n',
            style: const TextStyle(
              fontFamily: AppText.heading,
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: AppColors.text,
              height: 1,
            ),
          ),
          const SizedBox(height: 2),
          Text(label, style: AppText.small.copyWith(fontSize: 11.5)),
        ],
      ),
    );
    Widget gap() => Container(width: 1, height: 56, color: AppColors.border);
    return WhiteCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Your answers', style: AppText.h3.copyWith(fontSize: 15)),
          const SizedBox(height: 14),
          Row(
            children: [
              legend(AppColors.success, LucideIcons.check, correct, 'Correct'),
              gap(),
              legend(AppColors.rose, LucideIcons.x, wrong, 'Wrong'),
              gap(),
              legend(
                AppColors.warning,
                LucideIcons.chevronsRight,
                skipped,
                'Skipped',
              ),
            ],
          ),
        ],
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
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.card,
      ),
      clipBehavior: Clip.antiAlias,
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          'QUESTION $number',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                            letterSpacing: 0.9,
                            color: AppColors.primary,
                          ),
                        ),
                        const SizedBox(width: 8),
                        MiniTag(label, color: color),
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
                          color: const Color(0xFFFCF0DC),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: AppColors.warning.withValues(alpha: 0.25),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'EXPLANATION',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                                letterSpacing: 0.8,
                                color: Color(0xFFB45309),
                              ),
                            ),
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
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
      decoration: BoxDecoration(
        color: color == null ? Colors.white : AppColors.tint(color, 0.09),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: color == null ? AppColors.border : AppColors.tint(color, 0.55),
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color ?? AppColors.tealTint,
              borderRadius: BorderRadius.circular(9),
            ),
            child: Text(
              option.key,
              style: TextStyle(
                fontFamily: AppText.heading,
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: color == null ? AppColors.textMuted : Colors.white,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (var i = 0; i < lines.length; i++)
                  Text(
                    lines[i],
                    style: TextStyle(
                      fontSize: i == 0 ? 14 : 12.5,
                      fontWeight: i == 0 ? FontWeight.w600 : FontWeight.w400,
                      color: i == 0 ? AppColors.text : AppColors.textDim,
                    ),
                  ),
              ],
            ),
          ),
          if (color != null) ...[
            const SizedBox(width: 8),
            MiniTag(isCorrect ? 'Correct answer' : 'Your answer', color: color),
          ],
        ],
      ),
    );
  }
}
