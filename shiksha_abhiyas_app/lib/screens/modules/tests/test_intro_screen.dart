import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'exam_guide.dart';
import 'take_test_screen.dart';

/// First screen after tapping a test: what it is and the rules, then Start.
/// The attempt (and its timer) only begins when Start is pressed.
class TestIntroScreen extends StatefulWidget {
  const TestIntroScreen({super.key, required this.test, required this.role});
  final PracticeTest test;
  final UserRole role;

  @override
  State<TestIntroScreen> createState() => _TestIntroScreenState();
}

class _TestIntroScreenState extends State<TestIntroScreen> {
  bool _starting = false;

  void _start() {
    if (_starting) return; // a double tap must not start the test twice
    _starting = true;
    // Replace this page, so Back from the exam returns to the test list.
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (_) => TakeTestScreen(test: widget.test, role: widget.role),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.test;
    final retake = t.isCompleted;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 10, 18, 6),
                child: Row(
                  children: [
                    SoftIconButton(
                      LucideIcons.chevronLeft,
                      tooltip: 'Back',
                      onTap: () => Navigator.of(context).pop(),
                    ),
                    const Expanded(
                      child: Text(
                        'Test details',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: AppColors.text,
                        ),
                      ),
                    ),
                    const SizedBox(width: 42),
                  ],
                ),
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(18, 10, 18, 16),
                  children: [
                    FadeIn(
                      child: WhiteCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                LetterTile(t.subject, size: 52),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        t.title,
                                        style: const TextStyle(
                                          fontFamily: AppText.heading,
                                          fontSize: 18,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.text,
                                          height: 1.25,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${t.subject} · Practice test',
                                        style: AppText.small,
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                            if (t.description.isNotEmpty) ...[
                              const SizedBox(height: 12),
                              Text(t.description, style: AppText.bodyText),
                            ],
                            const SizedBox(height: 16),
                            Row(
                              children: [
                                _Fact('${t.durationMins}', 'Minutes'),
                                _Fact('${t.totalMarks}', 'Marks'),
                                if (t.classLevel != null)
                                  _Fact('${t.classLevel}', 'Class'),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const FadeIn(index: 1, child: ExamGuideCard()),
                    const SizedBox(height: 20),
                    const Text(
                      'Before you start',
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 17,
                        fontWeight: FontWeight.w700,
                        color: AppColors.text,
                      ),
                    ),
                    const SizedBox(height: 10),
                    const FadeIn(
                      index: 1,
                      child: WhiteCard(
                        padding: EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 6,
                        ),
                        child: Column(
                          children: [
                            _Rule(
                              LucideIcons.clock,
                              'The timer starts when you press Start and keeps '
                              'running even if you close the app.',
                            ),
                            _Rule(
                              LucideIcons.save,
                              'Every answer is saved automatically. The test '
                              'submits itself when time is over.',
                            ),
                            _Rule(
                              LucideIcons.flag,
                              'Use "Mark for review" to come back to a '
                              'question later.',
                            ),
                            _Rule(
                              LucideIcons.languages,
                              'You can read questions in English, Hindi, or '
                              'both.',
                              last: true,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.fromLTRB(18, 12, 18, 14),
                decoration: const BoxDecoration(
                  color: AppColors.bg,
                  border: Border(top: BorderSide(color: AppColors.border)),
                ),
                child: GradientButton(
                  label: t.isInProgress
                      ? 'Resume test'
                      : (retake ? 'Retake test' : 'Start test'),
                  icon: t.isInProgress
                      ? LucideIcons.rotateCcw
                      : LucideIcons.play,
                  onPressed: _start,
                  height: 54,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// "30 / Minutes" stat inside the details card.
class _Fact extends StatelessWidget {
  const _Fact(this.value, this.label);
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            style: const TextStyle(
              fontFamily: AppText.heading,
              fontSize: 24,
              fontWeight: FontWeight.w800,
              color: AppColors.text,
              height: 1.1,
            ),
          ),
          Text(label, style: AppText.small),
        ],
      ),
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule(this.icon, this.text, {this.last = false});
  final IconData icon;
  final String text;
  final bool last;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 13),
      decoration: BoxDecoration(
        border: last
            ? null
            : const Border(bottom: BorderSide(color: AppColors.border)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: AppColors.text,
                height: 1.4,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
