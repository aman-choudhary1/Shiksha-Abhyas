import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/student/student_bloc/student_bloc.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'attempt_bloc/attempt_bloc.dart';
import 'question_report.dart';
import 'test_intro_screen.dart';
import 'test_result_view.dart';

/// Timed MCQ attempt: intro -> loading -> questions -> result.
/// Start/resume the attempt, save each answer as it is chosen, then submit.
class TakeTestScreen extends StatelessWidget {
  const TakeTestScreen({super.key, required this.test, required this.role});
  final PracticeTest test;

  /// Student or teacher: they take tests through the same screen and API.
  final UserRole role;

  static bool _open = false;

  @visibleForTesting
  static void resetForTest() => _open = false;

  /// Opens the test's intro page; the attempt starts from its Start button.
  static void open(BuildContext context, PracticeTest test) {
    if (_open) return; // a double tap must not open a test twice
    final role = LocalDatabase().user?.role;
    if (role == null || !role.takesTests) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Practice tests are for students and teachers.'),
        ),
      );
      return;
    }
    _open = true;
    Navigator.of(context)
        .push(
          MaterialPageRoute<void>(
            builder: (_) => TestIntroScreen(test: test, role: role),
          ),
        )
        .whenComplete(() => _open = false);
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => AttemptBloc(role)..add(StartAttemptEvent(test.id)),
      child: _ExamView(test: test),
    );
  }
}

class _ExamView extends StatefulWidget {
  const _ExamView({required this.test});
  final PracticeTest test;

  @override
  State<_ExamView> createState() => _ExamViewState();
}

class _ExamViewState extends State<_ExamView> {
  List<Question> _questions = const [];
  final Map<int, String> _answers = {};
  final Set<int> _marked = {};
  final Set<int> _visited = {}; // question ids seen so far
  final Set<int> _reported = {}; // questions this student has reported
  QuestionLang _lang = QuestionLang.hindi;
  Timer? _timer;
  DateTime? _deadline; // when time runs out, on this phone's clock
  int _index = 0;
  DateTime _shownAt = DateTime.now(); // when the current question appeared
  late final int _totalSeconds = widget.test.durationMins * 60;
  late int _secondsLeft = _totalSeconds;
  bool _autoSubmitted = false;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _onReady(AttemptReadyState s) {
    setState(() {
      _questions = s.questions;
      _answers
        ..clear()
        ..addAll(s.answers);
      if (_questions.isNotEmpty) _visited.add(_questions.first.id);
      _secondsLeft = s.secondsLeft;
      _deadline = DateTime.now().add(Duration(seconds: s.secondsLeft));
    });
    // Which questions were reported before (for the "Reported" badge).
    loadOpenReports(context.read<AttemptBloc>().role).then((ids) {
      if (mounted) setState(() => _reported.addAll(ids));
    });
    _startTimer();
  }

  /// Counts down to the deadline (not by subtracting 1 each tick), so the
  /// time stays right after the app was in the background.
  void _startTimer() {
    _timer?.cancel();
    _tick();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
  }

  void _tick() {
    final ms = _deadline!.difference(DateTime.now()).inMilliseconds;
    final left = ms <= 0 ? 0 : (ms / 1000).ceil();
    if (mounted) setState(() => _secondsLeft = left);
    if (left == 0 && !_autoSubmitted) {
      _autoSubmitted = true;
      _timer?.cancel();
      context.read<AttemptBloc>().add(SubmitAttemptEvent());
    }
  }

  Question get _current => _questions[_index];

  /// Section (subject) a question belongs to.
  String _sectionOf(Question q) => q.subject ?? 'Other';

  /// Sections in the order they first appear in the paper.
  List<String> get _sections => [
    for (final s in {for (final q in _questions) _sectionOf(q)}) s,
  ];

  /// Each section with how many of its questions are answered.
  List<_SectionInfo> get _sectionInfo => [
    for (final s in _sections)
      _SectionInfo(
        s,
        _questions
            .where((x) => _sectionOf(x) == s && _answers.containsKey(x.id))
            .length,
        _questions.where((x) => _sectionOf(x) == s).length,
      ),
  ];

  /// Opens the topic list; picking one jumps to its first question.
  void _showSections() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.8,
      ),
      builder: (ctx) => _SectionSheet(
        sections: _sectionInfo,
        current: _sections.indexOf(_sectionOf(_current)),
        onPick: (i) {
          Navigator.pop(ctx);
          final name = _sections[i];
          _goTo(_questions.indexWhere((x) => _sectionOf(x) == name));
        },
      ),
    );
  }

  void _goTo(int i) => setState(() {
    _index = i;
    _visited.add(_questions[i].id);
    _shownAt = DateTime.now();
  });

  void _select(String key) {
    HapticFeedback.selectionClick();
    final q = _current;
    setState(() => _answers[q.id] = key);
    context.read<AttemptBloc>().add(
      SaveAnswerEvent(q.id, key, DateTime.now().difference(_shownAt).inSeconds),
    );
  }

  Future<void> _report() async {
    final q = _current;
    final bloc = context.read<AttemptBloc>();
    final sent = await showReportSheet(
      context,
      role: bloc.role,
      question: q,
      attemptId: bloc.attemptId,
      inExam: true,
    );
    if (sent && mounted) setState(() => _reported.add(q.id));
  }

  void _clear() {
    final q = _current;
    setState(() => _answers.remove(q.id));
    context.read<AttemptBloc>().add(ClearAnswerEvent(q.id));
  }

  Future<void> _confirmSubmit() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => _SubmitDialog(
        answered: _answers.length,
        unanswered: _questions.length - _answers.length,
        marked: _marked.length,
      ),
    );
    if (ok == true && mounted) {
      context.read<AttemptBloc>().add(SubmitAttemptEvent());
    }
  }

  Future<void> _confirmExit() async {
    final ok = await showConfirm(
      context,
      icon: LucideIcons.logOut,
      color: AppColors.rose,
      title: 'Leave test?',
      message:
          'Your answers are saved, but the timer keeps running. '
          'Resume before time runs out.',
      confirmLabel: 'Leave',
    );
    if (ok && mounted) Navigator.of(context).pop();
  }

  void _showPalette() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      constraints: BoxConstraints(
        maxHeight: MediaQuery.sizeOf(context).height * 0.85,
      ),
      builder: (ctx) => _Palette(
        count: _questions.length,
        current: _index,
        isAnswered: (i) => _answers.containsKey(_questions[i].id),
        isMarked: (i) => _marked.contains(_questions[i].id),
        isSkipped: (i) =>
            i != _index &&
            _visited.contains(_questions[i].id) &&
            !_answers.containsKey(_questions[i].id),
        onPick: (i) {
          Navigator.pop(ctx);
          _goTo(i);
        },
        onSubmit: () {
          Navigator.pop(ctx);
          _confirmSubmit();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return BlocConsumer<AttemptBloc, AttemptState>(
      listener: (context, state) {
        if (state is AttemptReadyState) {
          _onReady(state);
        } else if (state is AttemptSubmittingState) {
          _timer?.cancel();
        } else if (state is AttemptSubmitFailedState) {
          ScaffoldMessenger.of(context)
              .showSnackBar(SnackBar(content: Text(state.errorMessage)));
          if (_deadline != null && !_autoSubmitted) _startTimer();
        } else if (state is AttemptSubmittedState) {
          _timer?.cancel();
          // Tests and results lists now have a new attempt.
          context.read<StudentBloc>().add(
            FetchStudentDataEvent(
              role: context.read<AttemptBloc>().role,
              silent: true,
            ),
          );
          if (state.result == null) {
            Navigator.of(context).pop();
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Your test was already submitted. See Results.'),
              ),
            );
          }
        }
      },
      builder: (context, state) {
        if (state is AttemptErrorState) {
          return Scaffold(
            body: SafeArea(
              child: Column(
                children: [
                  Expanded(
                    child: ErrorState(
                      message: state.errorMessage,
                      onAction: () => context.read<AttemptBloc>().add(
                        StartAttemptEvent(widget.test.id),
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Back to tests'),
                  ),
                  const SizedBox(height: 16),
                ],
              ),
            ),
          );
        }
        if (state is AttemptSubmittedState && state.result != null) {
          return TestResultView(
            title: widget.test.title,
            result: state.result!,
            role: context.read<AttemptBloc>().role,
            lang: _lang,
          );
        }
        if (_questions.isEmpty) {
          return const Scaffold(
            body: LoadingView(message: 'Preparing your question paper...'),
          );
        }
        return _exam(context, submitting: state is AttemptSubmittingState);
      },
    );
  }

  Widget _exam(BuildContext context, {required bool submitting}) {
    final q = _current;
    final isLast = _index == _questions.length - 1;
    final answered = _answers.containsKey(q.id);

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _confirmExit();
      },
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: Scaffold(
          extendBody: true,
          body: Column(
            children: [
              _ExamHeader(
                title: widget.test.title,
                total: _questions.length,
                answered: _answers.length,
                secondsLeft: _secondsLeft,
                status: context.read<AttemptBloc>().saveStatus,
                lang: _lang,
                submitting: submitting,
                onLang: (l) => setState(() => _lang = l),
                onClose: _confirmExit,
                onSubmit: _confirmSubmit,
              ),
              if (_sections.length > 1)
                _SectionBar(
                  sections: _sectionInfo,
                  current: _sections.indexOf(_sectionOf(_current)),
                  onTap: _showSections,
                ),
              Expanded(
                child: AnimatedSwitcher(
                  duration: const Duration(milliseconds: 260),
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: SlideTransition(
                      position: Tween(
                        begin: const Offset(0.06, 0),
                        end: Offset.zero,
                      ).animate(anim),
                      child: child,
                    ),
                  ),
                  child: ListView(
                    key: ValueKey(q.id),
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 120),
                    children: [
                      // Question card
                      Container(
                        padding: const EdgeInsets.all(20),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(AppRadius.xl - 4),
                          boxShadow: AppShadows.card,
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Wrap(
                                    spacing: 8,
                                    runSpacing: 6,
                                    crossAxisAlignment:
                                        WrapCrossAlignment.center,
                                    children: [
                                      Text(
                                        'QUESTION ${_index + 1} OF ${_questions.length}',
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          letterSpacing: 0.9,
                                          color: AppColors.primary,
                                        ),
                                      ),
                                      MiniTag(
                                        '+${q.marks} mark',
                                        color: AppColors.success,
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                _RoundAction(
                                  icon: LucideIcons.messageSquareWarning,
                                  tooltip: _reported.contains(q.id)
                                      ? "Reported"
                                      : "Report mistake",
                                  active: _reported.contains(q.id),
                                  activeColor: AppColors.rose,
                                  soft: true,
                                  onTap: _report,
                                ),
                                const SizedBox(width: 8),
                                _RoundAction(
                                  icon: LucideIcons.flag,
                                  tooltip: 'Mark for review',
                                  active: _marked.contains(q.id),
                                  activeColor: AppColors.warning,
                                  onTap: () => setState(
                                    () => _marked.contains(q.id)
                                        ? _marked.remove(q.id)
                                        : _marked.add(q.id),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 18),
                            _Lines(
                              q.lines(_lang),
                              first: AppText.h2.copyWith(
                                fontSize: 19,
                                height: 1.45,
                              ),
                              rest: AppText.bodyText.copyWith(
                                fontSize: 15.5,
                                height: 1.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),
                      for (var i = 0; i < q.options.length; i++) ...[
                        FadeIn(
                          index: i,
                          child: _OptionTile(
                            option: q.options[i],
                            lang: _lang,
                            selected: _answers[q.id] == q.options[i].key,
                            onTap: () => _select(q.options[i].key),
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if (answered)
                        Align(
                          alignment: Alignment.centerLeft,
                          child: TextButton.icon(
                            onPressed: _clear,
                            icon: const Icon(LucideIcons.eraser, size: 17),
                            label: const Text('Clear choice'),
                            style: TextButton.styleFrom(
                              foregroundColor: AppColors.textMuted,
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          bottomNavigationBar: _ControlBar(
            answered: _answers.length,
            total: _questions.length,
            canGoBack: _index > 0,
            isLast: isLast,
            isAnswered: answered,
            submitting: submitting,
            onPrev: () => _goTo(_index - 1),
            onNext: () => _goTo(_index + 1),
            onPalette: _showPalette,
            onSubmit: _confirmSubmit,
          ),
        ),
      ),
    );
  }
}

/// One section (topic) of the paper with the progress made in it.
class _SectionInfo {
  const _SectionInfo(this.name, this.done, this.total);
  final String name;
  final int done;
  final int total;
}

/// Compact bar under the header: shows the current topic and its progress.
/// Tap it to open the full list of topics.
class _SectionBar extends StatelessWidget {
  const _SectionBar({
    required this.sections,
    required this.current,
    required this.onTap,
  });
  final List<_SectionInfo> sections;
  final int current; // index into [sections]
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = sections[current];
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 6),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Ink(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                IconChip(
                  LucideIcons.layers,
                  color: AppColors.primary,
                  size: 36,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Topic ${current + 1} of ${sections.length}',
                        style: AppText.small,
                      ),
                      Text(
                        s.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: AppColors.ink,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                AppBadge('${s.done}/${s.total}', color: AppColors.primaryDeep),
                const SizedBox(width: 6),
                const Icon(
                  LucideIcons.chevronsUpDown,
                  size: 18,
                  color: AppColors.textMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Bottom sheet listing every topic with progress; tap one to jump to it.
class _SectionSheet extends StatelessWidget {
  const _SectionSheet({
    required this.sections,
    required this.current,
    required this.onPick,
  });
  final List<_SectionInfo> sections;
  final int current;
  final ValueChanged<int> onPick;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 72,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  const Positioned(
                    right: -6,
                    top: -20,
                    child: Illustration(ArtKind.book, size: 112),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(right: 110),
                    child: Row(
                      children: [
                        Container(
                          width: 38,
                          height: 38,
                          decoration: BoxDecoration(
                            color: AppColors.tealTint,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(
                            LucideIcons.layers,
                            size: 20,
                            color: AppColors.primary,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Go to a Topic', style: AppText.h2),
                              const SizedBox(height: 2),
                              Text(
                                'Tap a topic to jump to its first question.',
                                style: AppText.small.copyWith(fontSize: 11.5),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Flexible(
              child: ListView.separated(
                shrinkWrap: true,
                itemCount: sections.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (_, i) {
                  final s = sections[i];
                  final selected = i == current;
                  final complete = s.total > 0 && s.done == s.total;
                  return Material(
                    color: selected
                        ? AppColors.tint(AppColors.primary, 0.1)
                        : Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => onPick(i),
                      child: Ink(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(
                            color: selected
                                ? AppColors.primary
                                : AppColors.border,
                          ),
                        ),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 16,
                              backgroundColor: complete
                                  ? AppColors.success
                                  : AppColors.tint(AppColors.primary, 0.14),
                              child: complete
                                  ? const Icon(
                                      LucideIcons.check,
                                      size: 16,
                                      color: Colors.white,
                                    )
                                  : Text(
                                      '${i + 1}',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.primaryDeep,
                                      ),
                                    ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    s.name,
                                    style: AppText.label.copyWith(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${s.done} of ${s.total} answered',
                                    style: AppText.small,
                                  ),
                                  const SizedBox(height: 8),
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(6),
                                    child: LinearProgressIndicator(
                                      value: s.total == 0
                                          ? 0
                                          : s.done / s.total,
                                      minHeight: 6,
                                      backgroundColor: AppColors.border,
                                      valueColor: AlwaysStoppedAnimation(
                                        complete
                                            ? AppColors.success
                                            : AppColors.primary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 10),
                            if (selected)
                              const AppBadge(
                                'Current',
                                color: AppColors.primaryDeep,
                              )
                            else
                              Container(
                                width: 30,
                                height: 30,
                                decoration: BoxDecoration(
                                  color: AppColors.tealTint,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  LucideIcons.chevronRight,
                                  size: 16,
                                  color: AppColors.primary,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Question or option text: the first line is the main one; a translation (if
/// there is one) follows in a lighter style.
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

/// "Ready to Submit?" summary, shown before the final submission.
class _SubmitDialog extends StatelessWidget {
  const _SubmitDialog({
    required this.answered,
    required this.unanswered,
    required this.marked,
  });
  final int answered;
  final int unanswered;
  final int marked;

  @override
  Widget build(BuildContext context) {
    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: 24),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              height: 96,
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  const Positioned(
                    right: -14,
                    top: -22,
                    child: Illustration(ArtKind.notes, size: 112),
                  ),
                  Padding(
                    padding: const EdgeInsets.only(right: 96),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text('Ready to Submit?', style: AppText.h2),
                        const SizedBox(height: 4),
                        Container(
                          width: 44,
                          height: 3,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF5B83D),
                            borderRadius: BorderRadius.circular(9),
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          'Review your test progress before final submission:',
                          style: AppText.bodyText.copyWith(fontSize: 13),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                _SummaryBox(
                  '$answered',
                  'Answered',
                  AppColors.success,
                  LucideIcons.check,
                ),
                const SizedBox(width: 8),
                _SummaryBox(
                  '$unanswered',
                  'Unanswered',
                  AppColors.warning,
                  LucideIcons.circleHelp,
                ),
                const SizedBox(width: 8),
                _SummaryBox(
                  '$marked',
                  'Marked',
                  AppColors.student,
                  LucideIcons.bookmark,
                ),
              ],
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.surfaceSoft,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  const Icon(
                    LucideIcons.info,
                    size: 18,
                    color: AppColors.textMuted,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Once submitted, you will immediately see your score '
                      'and accuracy summary.',
                      style: AppText.small.copyWith(fontSize: 12.5),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            GradientButton(
              label: 'Confirm Submission',
              icon: LucideIcons.send,
              onPressed: () => Navigator.pop(context, true),
              height: 50,
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: () => Navigator.pop(context, false),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.text,
                  minimumSize: const Size.fromHeight(48),
                  side: const BorderSide(color: AppColors.border),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                child: const Text('Continue Test'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SummaryBox extends StatelessWidget {
  const _SummaryBox(this.value, this.label, this.color, this.icon);
  final String value;
  final String label;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14),
        decoration: BoxDecoration(
          color: AppColors.tint(color, 0.1),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: color.withValues(alpha: 0.25)),
        ),
        child: Column(
          children: [
            Container(
              width: 26,
              height: 26,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
              child: Icon(icon, size: 14, color: Colors.white),
            ),
            const SizedBox(height: 6),
            Text(
              value,
              style: TextStyle(
                fontFamily: AppText.heading,
                fontSize: 22,
                fontWeight: FontWeight.w700,
                color: color,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: AppText.small.copyWith(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Header: close, title, timer, language, submit, progress ───────────────

class _ExamHeader extends StatelessWidget {
  const _ExamHeader({
    required this.title,
    required this.total,
    required this.answered,
    required this.secondsLeft,
    required this.status,
    required this.lang,
    required this.submitting,
    required this.onLang,
    required this.onClose,
    required this.onSubmit,
  });

  final String title;
  final int total;
  final int answered;
  final int secondsLeft;
  final ValueListenable<SaveStatus> status;
  final QuestionLang lang;
  final bool submitting;
  final ValueChanged<QuestionLang> onLang;
  final VoidCallback onClose;
  final VoidCallback onSubmit;

  static String _two(int n) => n.toString().padLeft(2, '0');

  /// 1:39:57 for long tests, 19:05 for short ones.
  static String clock(int s) {
    final h = s ~/ 3600;
    final m = _two((s % 3600) ~/ 60);
    final sec = _two(s % 60);
    return h > 0 ? '$h:$m:$sec' : '$m:$sec';
  }

  @override
  Widget build(BuildContext context) {
    final color = secondsLeft < 120
        ? AppColors.rose
        : (secondsLeft < 300 ? AppColors.warning : AppColors.primary);
    return SafeArea(
      bottom: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
        child: Column(
          children: [
            Row(
              children: [
                _RoundAction(
                  icon: LucideIcons.x,
                  tooltip: 'Leave test',
                  onTap: onClose,
                  size: 42,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: AppText.h3.copyWith(fontSize: 16),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        '$answered of $total answered',
                        style: AppText.small,
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),
                // Time left: clock + time
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 9,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.tint(color, 0.1),
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: AppColors.tint(color, 0.3)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(LucideIcons.clock, size: 16, color: color),
                      const SizedBox(width: 6),
                      Text(
                        clock(secondsLeft),
                        style: TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: color,
                          fontFeatures: const [FontFeature.tabularFigures()],
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _LangToggle(selected: lang, onChanged: onLang),
                ),
                const SizedBox(width: 10),
                GestureDetector(
                  onTap: submitting ? null : onSubmit,
                  child: Container(
                    height: 40,
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    decoration: BoxDecoration(
                      color: AppColors.primary,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: submitting
                        ? const Center(
                            child: SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2.4,
                                color: Colors.white,
                              ),
                            ),
                          )
                        : const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                LucideIcons.send,
                                size: 15,
                                color: Colors.white,
                              ),
                              SizedBox(width: 7),
                              Text(
                                'Submit',
                                style: TextStyle(
                                  fontFamily: AppText.heading,
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white,
                                ),
                              ),
                            ],
                          ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            // Progress, with the autosave state beside it.
            Row(
              children: [
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(99),
                    child: LinearProgressIndicator(
                      value: total == 0 ? 0 : answered / total,
                      minHeight: 6,
                      backgroundColor: AppColors.tint(AppColors.primary, 0.12),
                      valueColor: const AlwaysStoppedAnimation(
                        AppColors.primary,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                ValueListenableBuilder<SaveStatus>(
                  valueListenable: status,
                  builder: (_, s, _) {
                    final (icon, text, c) = switch (s) {
                      SaveStatus.saved => (
                        LucideIcons.check,
                        'Saved',
                        AppColors.success,
                      ),
                      SaveStatus.saving => (
                        LucideIcons.refreshCw,
                        'Saving…',
                        AppColors.textDim,
                      ),
                      SaveStatus.failed => (
                        LucideIcons.cloudOff,
                        'Will retry',
                        AppColors.warning,
                      ),
                    };
                    return Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(icon, size: 13, color: c),
                        const SizedBox(width: 4),
                        Text(
                          text,
                          style: AppText.small.copyWith(
                            fontSize: 11.5,
                            color: c,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Both / English / हिंदी
class _LangToggle extends StatelessWidget {
  const _LangToggle({required this.selected, required this.onChanged});
  final QuestionLang selected;
  final ValueChanged<QuestionLang> onChanged;

  static const _labels = {
    QuestionLang.both: 'Both',
    QuestionLang.english: 'English',
    QuestionLang.hindi: 'हिंदी',
  };

  @override
  Widget build(BuildContext context) {
    const all = QuestionLang.values;
    final index = all.indexOf(selected);
    return Container(
      height: 40,
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: AppColors.border),
      ),
      child: Stack(
        children: [
          AnimatedAlign(
            duration: const Duration(milliseconds: 250),
            curve: Curves.easeOutCubic,
            alignment: Alignment(-1 + 2 * index / (all.length - 1), 0),
            child: FractionallySizedBox(
              widthFactor: 1 / all.length,
              heightFactor: 1,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: AppColors.primaryDeep,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: Row(
              children: [
                for (final l in all)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: l == selected,
                      label: '${_labels[l]} language',
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onChanged(l),
                        child: Center(
                          child: Text(
                            _labels[l]!,
                            style: TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: l == selected
                                  ? Colors.white
                                  : AppColors.textMuted,
                            ),
                          ),
                        ),
                      ),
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

class _RoundAction extends StatelessWidget {
  const _RoundAction({
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.active = false,
    this.activeColor = AppColors.primary,
    this.soft = false,
    this.size = 38,
  });
  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool active;
  final Color activeColor;

  /// Active look: a light tint of [activeColor] instead of a solid fill.
  final bool soft;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: size,
          height: size,
          decoration: BoxDecoration(
            color: active
                ? (soft ? AppColors.tint(activeColor, 0.14) : activeColor)
                : Colors.white,
            shape: BoxShape.circle,
            boxShadow: active ? null : AppShadows.card,
          ),
          child: Icon(
            icon,
            size: size * 0.48,
            color: active
                ? (soft ? activeColor : Colors.white)
                : AppColors.textMuted,
          ),
        ),
      ),
    );
  }
}

// ── Answer option ─────────────────────────────────────────────────────────

class _OptionTile extends StatelessWidget {
  const _OptionTile({
    required this.option,
    required this.lang,
    required this.selected,
    required this.onTap,
  });
  final QuestionOption option;
  final QuestionLang lang;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    const color = AppColors.primary;
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          // Chosen: a light teal wash with a teal outline.
          color: selected ? AppColors.tint(color, 0.08) : Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: selected ? color : AppColors.border,
            width: selected ? 1.8 : 1,
          ),
        ),
        child: Row(
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              width: 42,
              height: 42,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected ? color : AppColors.tint(color, 0.1),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Text(
                option.key,
                style: TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                  color: selected ? Colors.white : color,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: _Lines(
                option.lines(lang),
                first: TextStyle(
                  fontSize: 16,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                  color: AppColors.text,
                ),
                rest: TextStyle(fontSize: 13, color: AppColors.textDim),
              ),
            ),
            AnimatedScale(
              scale: selected ? 1 : 0,
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutBack,
              child: Container(
                width: 26,
                height: 26,
                decoration: BoxDecoration(color: color, shape: BoxShape.circle),
                child: const Icon(
                  LucideIcons.check,
                  color: Colors.white,
                  size: 16,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Floating control bar ──────────────────────────────────────────────────

class _ControlBar extends StatelessWidget {
  const _ControlBar({
    required this.answered,
    required this.total,
    required this.canGoBack,
    required this.isLast,
    required this.isAnswered,
    required this.submitting,
    required this.onPrev,
    required this.onNext,
    required this.onPalette,
    required this.onSubmit,
  });

  final int answered;
  final int total;
  final bool canGoBack;
  final bool isLast;

  /// Whether the current question has an answer ("Next" instead of "Skip").
  final bool isAnswered;
  final bool submitting;
  final VoidCallback onPrev;
  final VoidCallback onNext;
  final VoidCallback onPalette;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(32),
            border: Border.all(color: AppColors.border),
            boxShadow: [
              BoxShadow(
                color: AppColors.ink.withValues(alpha: 0.12),
                blurRadius: 24,
                offset: const Offset(0, 10),
              ),
            ],
          ),
          child: Row(
            children: [
              // Palette: shows progress and opens the question grid.
              GestureDetector(
                onTap: onPalette,
                child: Container(
                  height: 52,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: AppColors.bg,
                    borderRadius: BorderRadius.circular(26),
                  ),
                  child: Row(
                    children: [
                      const Icon(
                        LucideIcons.layoutGrid,
                        size: 18,
                        color: AppColors.primaryDeep,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '$answered/$total',
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primaryDeep,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              GestureDetector(
                onTap: canGoBack ? onPrev : null,
                child: Opacity(
                  opacity: canGoBack ? 1 : 0.35,
                  child: Container(
                    width: 52,
                    height: 52,
                    decoration: BoxDecoration(
                      color: AppColors.bg,
                      borderRadius: BorderRadius.circular(26),
                    ),
                    child: const Icon(
                      LucideIcons.arrowLeft,
                      size: 20,
                      color: AppColors.text,
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: isLast
                    ? GradientButton(
                        label: 'Submit test',
                        icon: LucideIcons.send,
                        loading: submitting,
                        onPressed: onSubmit,
                        height: 52,
                      )
                    : GradientButton(
                        label: isAnswered ? 'Next' : 'Skip',
                        icon: LucideIcons.arrowRight,
                        onPressed: onNext,
                        height: 52,
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Question palette sheet ────────────────────────────────────────────────

enum _PaletteFilter { all, unanswered, marked }

class _Palette extends StatefulWidget {
  const _Palette({
    required this.count,
    required this.current,
    required this.isAnswered,
    required this.isMarked,
    required this.isSkipped,
    required this.onPick,
    required this.onSubmit,
  });

  final int count;
  final int current;
  final bool Function(int) isAnswered;
  final bool Function(int) isMarked;
  final bool Function(int) isSkipped;
  final ValueChanged<int> onPick;
  final VoidCallback onSubmit;

  @override
  State<_Palette> createState() => _PaletteState();
}

class _PaletteState extends State<_Palette> {
  _PaletteFilter _filter = _PaletteFilter.all;

  bool _show(int i) => switch (_filter) {
    _PaletteFilter.all => true,
    _PaletteFilter.unanswered => !widget.isAnswered(i),
    _PaletteFilter.marked => widget.isMarked(i),
  };

  @override
  Widget build(BuildContext context) {
    final n = widget.count;
    final answered = [for (var i = 0; i < n; i++) i]
        .where(widget.isAnswered)
        .length;
    final marked = [for (var i = 0; i < n; i++) i]
        .where(widget.isMarked)
        .length;
    final shown = [for (var i = 0; i < n; i++) i].where(_show).toList();

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Questions', style: AppText.h2),
            const SizedBox(height: 4),
            const Text(
              'Tap a number to jump to that question',
              style: AppText.small,
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                _Count('$answered', 'Answered', AppColors.success),
                const SizedBox(width: 10),
                _Count('$marked', 'Marked', AppColors.warning),
                const SizedBox(width: 10),
                _Count('${n - answered}', 'Left', AppColors.textDim),
              ],
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              children: [
                FilterPill(
                  'All',
                  selected: _filter == _PaletteFilter.all,
                  onTap: () => setState(() => _filter = _PaletteFilter.all),
                ),
                FilterPill(
                  'Unanswered',
                  selected: _filter == _PaletteFilter.unanswered,
                  onTap: () =>
                      setState(() => _filter = _PaletteFilter.unanswered),
                ),
                FilterPill(
                  'Marked',
                  selected: _filter == _PaletteFilter.marked,
                  onTap: () => setState(() => _filter = _PaletteFilter.marked),
                ),
              ],
            ),
            const SizedBox(height: 14),
            Flexible(
              child: shown.isEmpty
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Center(
                        child: Text('No questions here.', style: AppText.small),
                      ),
                    )
                  : GridView(
                      shrinkWrap: true,
                      gridDelegate:
                          const SliverGridDelegateWithMaxCrossAxisExtent(
                            maxCrossAxisExtent: 62,
                            mainAxisSpacing: 10,
                            crossAxisSpacing: 10,
                          ),
                      padding: const EdgeInsets.only(top: 4),
                      children: [for (final i in shown) _cell(i)],
                    ),
            ),
            const SizedBox(height: 12),
            const Wrap(
              spacing: 16,
              runSpacing: 6,
              children: [
                _Legend(AppColors.primary, 'Answered'),
                _Legend(AppColors.warning, 'Marked'),
                _Legend(AppColors.rose, 'Skipped'),
                _Legend(AppColors.border, 'Not seen'),
              ],
            ),
            const SizedBox(height: 14),
            GradientButton(
              label: 'Submit test',
              icon: LucideIcons.send,
              onPressed: widget.onSubmit,
              height: 50,
            ),
          ],
        ),
      ),
    );
  }

  Widget _cell(int i) {
    final answered = widget.isAnswered(i);
    final skipped = widget.isSkipped(i);
    return GestureDetector(
      onTap: () => widget.onPick(i),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned.fill(
            child: Container(
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: answered
                    ? AppColors.tint(AppColors.primary, 0.18)
                    : (skipped
                          ? AppColors.tint(AppColors.rose, 0.12)
                          : AppColors.bg),
                borderRadius: BorderRadius.circular(14),
                border: i == widget.current
                    ? Border.all(color: AppColors.primary, width: 2)
                    : null,
              ),
              child: Text(
                '${i + 1}',
                style: TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: answered
                      ? AppColors.primaryDeep
                      : (skipped ? AppColors.rose : AppColors.textMuted),
                ),
              ),
            ),
          ),
          if (widget.isMarked(i))
            Positioned(
              right: -3,
              top: -3,
              child: Container(
                width: 16,
                height: 16,
                decoration: BoxDecoration(
                  color: AppColors.warning,
                  shape: BoxShape.circle,
                  border: Border.all(color: Colors.white, width: 2),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend(this.color, this.label);
  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 12,
          height: 12,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(4),
          ),
        ),
        const SizedBox(width: 6),
        Text(label, style: AppText.small.copyWith(fontSize: 11.5)),
      ],
    );
  }
}

class _Count extends StatelessWidget {
  const _Count(this.value, this.label, this.color);
  final String value;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          children: [
            Text(value, style: AppText.h2.copyWith(color: color)),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                style: AppText.small,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
