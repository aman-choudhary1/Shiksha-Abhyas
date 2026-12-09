import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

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
    final style = subjectStyle(t.subject);
    final retake = t.isCompleted;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                  children: [
                    FadeIn(
                      child: InkCard(
                        padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const AppBadge(
                                  'Practice test',
                                  color: AppColors.primaryDeep,
                                ),
                                const SizedBox(width: 8),
                                AppBadge(t.subject, color: style.color),
                              ],
                            ),
                            const SizedBox(height: 14),
                            Text(t.title, style: AppText.h1),
                            if (t.description.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(t.description, style: AppText.bodyText),
                            ],
                            const SizedBox(height: 18),
                            Row(
                              children: [
                                _Fact(
                                  LucideIcons.clock,
                                  '${t.durationMins}',
                                  'minutes',
                                ),
                                const SizedBox(width: 10),
                                _Fact(
                                  LucideIcons.target,
                                  '${t.totalMarks}',
                                  'total marks',
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    const FadeIn(index: 1, child: ExamGuideCard()),
                    const SizedBox(height: 22),
                    const SectionHeader('Before you begin'),
                    FadeIn(
                      index: 1,
                      child: AppCard(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 16,
                          vertical: 6,
                        ),
                        child: const Column(
                          children: [
                            _Rule(
                              LucideIcons.clock,
                              'The timer starts when you press Start and keeps '
                              'running even if you close the app.',
                            ),
                            Divider(height: 1),
                            _Rule(
                              LucideIcons.save,
                              'Every answer is saved automatically. The test '
                              'submits itself when time is over.',
                            ),
                            Divider(height: 1),
                            _Rule(
                              LucideIcons.flag,
                              'Use "Mark for review" to come back to a '
                              'question later.',
                            ),
                            Divider(height: 1),
                            _Rule(
                              LucideIcons.languages,
                              'You can read questions in English, Hindi, or '
                              'both.',
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
                child: Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(LucideIcons.arrowLeft, size: 18),
                      label: const Text('Back'),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.text,
                        minimumSize: const Size(0, 54),
                        padding: const EdgeInsets.symmetric(horizontal: 18),
                        side: const BorderSide(color: AppColors.border),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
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
            ],
          ),
        ),
      ),
    );
  }
}

/// "100 minutes" / "100 total marks" chip.
class _Fact extends StatelessWidget {
  const _Fact(this.icon, this.value, this.label);
  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 8),
          Text(
            value,
            style: const TextStyle(
              fontFamily: AppText.heading,
              fontSize: 20,
              fontWeight: FontWeight.w700,
              color: AppColors.ink,
            ),
          ),
          const SizedBox(width: 5),
          Text(label, style: AppText.small),
        ],
      ),
    );
  }
}

class _Rule extends StatelessWidget {
  const _Rule(this.icon, this.text);
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconChip(icon, color: AppColors.primary, size: 36),
          const SizedBox(width: 14),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(text, style: AppText.bodyText.copyWith(height: 1.45)),
            ),
          ),
        ],
      ),
    );
  }
}
