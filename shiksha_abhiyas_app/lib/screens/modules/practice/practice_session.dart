import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../widgets/motion.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/tests/question_report.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

/// The server's verdict on one practice answer (`POST practice/check`).
class _Checked {
  const _Checked({
    required this.selected,
    required this.correct,
    required this.correctKey,
    this.explanationEn,
    this.explanationHi,
  });
  final String selected;
  final bool correct;
  final String correctKey;
  final String? explanationEn;
  final String? explanationHi;
}

/// One question at a time, untimed: the answer and explanation show straight
/// after choosing an option. Ends with a short summary.
class PracticeSession extends StatefulWidget {
  const PracticeSession({
    super.key,
    required this.role,
    required this.title,
    required this.questions,
    required this.onAgain,
  });
  final UserRole role;
  final String title;
  final List<Question> questions;

  /// Starts another round of the same practice (called after this closes).
  final VoidCallback onAgain;

  @override
  State<PracticeSession> createState() => _PracticeSessionState();
}

class _PracticeSessionState extends State<PracticeSession> {
  final _done = <int, _Checked>{};
  final _scroll = ScrollController();
  int _index = 0;
  bool _finished = false;
  bool _checking = false;
  QuestionLang _lang = QuestionLang.both;

  Question get _q => widget.questions[_index];
  int get _correct => _done.values.where((d) => d.correct).length;

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _choose(String key) async {
    if (_checking || _done.containsKey(_q.id)) return;
    setState(() => _checking = true);
    try {
      final res = await ApiService().post(
        ApiConfig.practiceCheck(widget.role.apiName),
        {'question_id': _q.id, 'selected_key': key},
      );
      final d = res['data'] as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _done[_q.id] = _Checked(
          selected: key,
          correct: d['is_correct'] == true,
          correctKey: '${d['correct_key']}',
          explanationEn: cleanText(d['explanation_en']),
          explanationHi: cleanText(d['explanation_hi']),
        );
      });
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('$e'.replaceFirst('Exception: ', ''))),
      );
    } finally {
      if (mounted) setState(() => _checking = false);
    }
  }

  void _next() {
    if (_index < widget.questions.length - 1) {
      setState(() => _index++);
      if (_scroll.hasClients) _scroll.jumpTo(0);
    } else {
      setState(() => _finished = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return _finished ? Celebrate(child: _summary(context)) : _question(context);
  }

  // ── Question ──────────────────────────────────────────────────────────

  Widget _question(BuildContext context) {
    final total = widget.questions.length;
    final q = _q;
    final answer = _done[q.id];
    final hasBoth = widget.questions.any(
      (x) => (x.textHi ?? '').isNotEmpty && x.textEn.isNotEmpty,
    );
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        surfaceTintColor: Colors.transparent,
        leading: IconButton(
          icon: const Icon(LucideIcons.x),
          tooltip: 'Finish practice',
          onPressed: _done.isEmpty
              ? () => Navigator.of(context).pop()
              : () => setState(() => _finished = true),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              widget.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppText.h3,
            ),
            Text(
              '$_correct correct of ${_done.length} answered',
              style: AppText.small,
            ),
          ],
        ),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(4),
          child: LinearProgressIndicator(
            value: _done.length / total,
            minHeight: 4,
            backgroundColor: AppColors.border,
            color: AppColors.primary,
          ),
        ),
      ),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
                children: [
                  Row(
                    children: [
                      Text(
                        'Question ${_index + 1} / $total',
                        style: AppText.label,
                      ),
                      const Spacer(),
                      IconButton(
                        tooltip: 'Report a mistake',
                        icon: const Icon(LucideIcons.flag, size: 18),
                        onPressed: () => showReportSheet(
                          context,
                          role: widget.role,
                          question: q,
                        ),
                      ),
                    ],
                  ),
                  if (hasBoth) ...[_langPicker(), const SizedBox(height: 8)],
                  if ((q.subject ?? '').isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: Text(q.subject!, style: AppText.small),
                    ),
                  AppCard(
                    padding: const EdgeInsets.all(16),
                    child: _Lines(
                      languageLines(q.textEn, q.textHi, _lang),
                      first: const TextStyle(
                        fontSize: 17,
                        height: 1.4,
                        fontWeight: FontWeight.w600,
                        color: AppColors.text,
                      ),
                      rest: const TextStyle(
                        fontSize: 14,
                        height: 1.4,
                        color: AppColors.textDim,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  for (final o in q.options) ...[
                    _Option(
                      option: o,
                      lang: _lang,
                      answer: answer,
                      busy: _checking,
                      onTap: () => _choose(o.key),
                    ),
                    const SizedBox(height: 10),
                  ],
                  if (answer != null) _Feedback(answer: answer, lang: _lang),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
              child: Row(
                children: [
                  OutlinedButton(
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 46),
                    ),
                    onPressed: () => setState(() => _finished = true),
                    child: const Text('Finish'),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton.icon(
                      onPressed: _next,
                      icon: const Icon(LucideIcons.arrowRight, size: 16),
                      iconAlignment: IconAlignment.end,
                      label: Text(
                        _index == total - 1
                            ? 'See summary'
                            : answer != null
                            ? 'Next question'
                            : 'Skip',
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _langPicker() {
    const labels = {
      QuestionLang.both: 'Both',
      QuestionLang.english: 'English',
      QuestionLang.hindi: 'हिंदी',
    };
    return SegmentedButton<QuestionLang>(
      expandedInsets: EdgeInsets.zero,
      showSelectedIcon: false,
      style: const ButtonStyle(
        visualDensity: VisualDensity.compact,
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      ),
      segments: [
        for (final e in labels.entries)
          ButtonSegment(value: e.key, label: Text(e.value)),
      ],
      selected: {_lang},
      onSelectionChanged: (s) => setState(() => _lang = s.first),
    );
  }

  // ── Summary ───────────────────────────────────────────────────────────

  Widget _summary(BuildContext context) {
    final total = widget.questions.length;
    final answered = _done.length;
    final pct = answered == 0 ? 0.0 : _correct / answered * 100;
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: AppColors.bg,
        surfaceTintColor: Colors.transparent,
        automaticallyImplyLeading: false,
        title: const Text('Practice finished', style: AppText.h3),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            AppCard(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  ScoreRing(pct, size: 96, color: AppColors.success),
                  const SizedBox(width: 18),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          answered == 0
                              ? 'No questions answered.'
                              : '$_correct of $answered correct.',
                          style: AppText.h3,
                        ),
                        if (total - answered > 0)
                          Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Text(
                              '${total - answered} skipped.',
                              style: AppText.small,
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () {
                      Navigator.of(context).pop();
                      widget.onAgain();
                    },
                    icon: const Icon(LucideIcons.rotateCcw, size: 16),
                    label: const Text('Practise more'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Back to practice'),
                  ),
                ),
              ],
            ),
            if (answered > 0) ...[
              const SizedBox(height: 22),
              const Text('What you answered', style: AppText.h3),
              const SizedBox(height: 10),
              for (var i = 0; i < total; i++)
                if (_done[widget.questions[i].id] case final d?) ...[
                  _ReviewRow(
                    number: i + 1,
                    question: widget.questions[i],
                    checked: d,
                    lang: _lang,
                  ),
                  const SizedBox(height: 10),
                ],
            ],
          ],
        ),
      ),
    );
  }
}

class _Lines extends StatelessWidget {
  const _Lines(this.lines, {required this.first, required this.rest});
  final List<String> lines;
  final TextStyle first;
  final TextStyle rest;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < lines.length; i++) ...[
          if (i > 0) const SizedBox(height: 8),
          Text(lines[i], style: i == 0 ? first : rest),
        ],
      ],
    );
  }
}

/// An option that turns green when it is the right answer and red when it is
/// the wrong one the teacher picked.
class _Option extends StatelessWidget {
  const _Option({
    required this.option,
    required this.lang,
    required this.answer,
    required this.busy,
    required this.onTap,
  });
  final QuestionOption option;
  final QuestionLang lang;
  final _Checked? answer;
  final bool busy;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isCorrect = answer != null && option.key == answer!.correctKey;
    final isWrong =
        answer != null && option.key == answer!.selected && !answer!.correct;
    final color = isCorrect
        ? AppColors.success
        : isWrong
        ? AppColors.danger
        : AppColors.primary;
    final marked = isCorrect || isWrong;
    return Material(
      color: marked ? AppColors.tint(color, 0.08) : Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: answer != null || busy ? null : onTap,
        child: Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: marked ? color : AppColors.border,
              width: marked ? 1.6 : 1,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: AppColors.tint(color, 0.14),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  option.key,
                  style: TextStyle(fontWeight: FontWeight.w700, color: color),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _Lines(
                  option.lines(lang),
                  first: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: AppColors.text,
                  ),
                  rest: const TextStyle(fontSize: 13, color: AppColors.textDim),
                ),
              ),
              if (marked)
                Icon(
                  isCorrect ? LucideIcons.check : LucideIcons.x,
                  color: color,
                  size: 20,
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "Correct!" / "Not quite…" plus the explanation when there is one.
class _Feedback extends StatelessWidget {
  const _Feedback({required this.answer, required this.lang});
  final _Checked answer;
  final QuestionLang lang;

  @override
  Widget build(BuildContext context) {
    final good = answer.correct;
    final color = good ? AppColors.success : AppColors.danger;
    final explanation = languageLines(
      answer.explanationEn ?? '',
      answer.explanationHi,
      lang,
    ).where((l) => l.trim().isNotEmpty).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppColors.tint(color, 0.1),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Text(
            good
                ? 'Correct!'
                : 'Not quite. The correct answer is ${answer.correctKey}.',
            style: TextStyle(fontWeight: FontWeight.w700, color: color),
          ),
        ),
        if (explanation.isNotEmpty) ...[
          const SizedBox(height: 10),
          AppCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Explanation', style: AppText.label),
                const SizedBox(height: 6),
                _Lines(
                  explanation,
                  first: const TextStyle(
                    fontSize: 14,
                    height: 1.45,
                    color: AppColors.text,
                  ),
                  rest: const TextStyle(
                    fontSize: 13,
                    height: 1.45,
                    color: AppColors.textDim,
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _ReviewRow extends StatelessWidget {
  const _ReviewRow({
    required this.number,
    required this.question,
    required this.checked,
    required this.lang,
  });
  final int number;
  final Question question;
  final _Checked checked;
  final QuestionLang lang;

  @override
  Widget build(BuildContext context) {
    final color = checked.correct ? AppColors.success : AppColors.danger;
    return AppCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                checked.correct ? LucideIcons.circleCheck : LucideIcons.circleX,
                color: color,
                size: 18,
              ),
              const SizedBox(width: 8),
              Text('Question $number', style: AppText.label),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            languageLines(question.textEn, question.textHi, lang).first,
            style: const TextStyle(fontSize: 14, color: AppColors.text),
          ),
          const SizedBox(height: 8),
          Text(
            checked.correct
                ? 'Your answer: ${checked.selected}'
                : 'Your answer: ${checked.selected}   ·   Correct: ${checked.correctKey}',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: color,
            ),
          ),
        ],
      ),
    );
  }
}
