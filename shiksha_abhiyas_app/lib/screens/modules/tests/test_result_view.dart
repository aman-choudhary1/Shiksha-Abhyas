import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../widgets/motion.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'attempt_bloc/attempt_bloc.dart';

enum _Show { all, correct, wrong, skipped }

/// Shown right after submitting: score, a few numbers, and every question
/// with the right answer. [questions] are the ones the student just saw.
class TestResultView extends StatefulWidget {
  const TestResultView({
    super.key,
    required this.test,
    required this.result,
    required this.questions,
    required this.lang,
  });

  final PracticeTest test;
  final ExamResult result;
  final List<Question> questions;
  final QuestionLang lang;

  @override
  State<TestResultView> createState() => _TestResultViewState();
}

class _TestResultViewState extends State<TestResultView> {
  _Show _show = _Show.all;

  /// Review rows that match a question on this phone, in paper order.
  late final List<ReviewItem> _items = [
    for (final r in widget.result.review)
      if (widget.questions.any((q) => q.id == r.questionId)) r,
  ];

  bool _matches(ReviewItem r, _Show s) => switch (s) {
    _Show.all => true,
    _Show.correct => r.correct,
    _Show.wrong => !r.skipped && !r.correct,
    _Show.skipped => r.skipped,
  };

  int _count(_Show s) => _items.where((r) => _matches(r, s)).length;

  @override
  Widget build(BuildContext context) {
    final res = widget.result;
    final passed = res.percentage >= 50;
    final shown = _items.where((r) => _matches(r, _show)).toList();

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: Celebrate(
          when: passed,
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
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'TEST SUBMITTED · ${widget.test.title.toUpperCase()}',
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
                                      passed
                                          ? 'Excellent effort!'
                                          : 'Keep practising',
                                      style: AppText.h1.copyWith(fontSize: 25),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      passed
                                          ? 'Go through the answers below to '
                                                'make it even better.'
                                          : 'Go through the answers below. '
                                                'The next attempt will be better.',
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
                        ),
                        const SizedBox(height: 12),
                        Row(
                          children: [
                            _Stat(
                              LucideIcons.target,
                              '${res.score}/${res.totalMarks}',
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
                              '${_count(_Show.correct)}',
                              'Correct',
                              AppColors.success,
                            ),
                            const SizedBox(width: 10),
                            _Stat(
                              LucideIcons.x,
                              '${_count(_Show.wrong)}',
                              'Wrong',
                              AppColors.rose,
                            ),
                            const SizedBox(width: 10),
                            _Stat(
                              LucideIcons.circleMinus,
                              '${_count(_Show.skipped)}',
                              'Skipped',
                              AppColors.textDim,
                            ),
                          ],
                        ),
                        const SizedBox(height: 14),
                        SizedBox(
                          width: double.infinity,
                          child: GradientButton(
                            label: 'Back to tests',
                            icon: LucideIcons.clipboardList,
                            onPressed: () => Navigator.of(context).pop(),
                            height: 52,
                          ),
                        ),
                        if (_items.isNotEmpty) ...[
                          const SizedBox(height: 22),
                          const SectionHeader(
                            'Answer review',
                            subtitle:
                                'See the correct answer for every question',
                          ),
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
                      final n = widget.questions.indexWhere(
                        (q) => q.id == item.questionId,
                      );
                      return _ReviewCard(
                        number: n + 1,
                        item: item,
                        question: widget.questions[n],
                        lang: widget.lang,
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

/// One question: what was asked, what the student picked, what was right.
class _ReviewCard extends StatelessWidget {
  const _ReviewCard({
    required this.number,
    required this.item,
    required this.question,
    required this.lang,
  });

  final int number;
  final ReviewItem item;
  final Question question;
  final QuestionLang lang;

  @override
  Widget build(BuildContext context) {
    final (label, color) = item.skipped
        ? ('Skipped', AppColors.textDim)
        : (item.correct
              ? ('Correct', AppColors.success)
              : ('Wrong', AppColors.rose));
    final lines = question.lines(lang);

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
