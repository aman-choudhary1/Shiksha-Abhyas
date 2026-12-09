import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

/// "Watch how it works" card on the test intro screen. Opens a short,
/// self-playing visual walkthrough of the exam screen (no video file needed).
class ExamGuideCard extends StatelessWidget {
  const ExamGuideCard({super.key});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => ExamGuide.show(context),
        child: Ink(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: AppColors.primaryGradient,
            borderRadius: BorderRadius.circular(20),
          ),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: const BoxDecoration(
                  color: Colors.white,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  LucideIcons.play,
                  color: AppColors.primaryDeep,
                  size: 22,
                ),
              ),
              const SizedBox(width: 14),
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Watch how it works',
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 16,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'A quick visual guide · about 30 seconds',
                      style: TextStyle(fontSize: 12.5, color: Colors.white),
                    ),
                  ],
                ),
              ),
              const Icon(LucideIcons.chevronRight, color: Colors.white),
            ],
          ),
        ),
      ),
    );
  }
}

class _Step {
  const _Step(this.title, this.hiTitle, this.text, this.hiText, this.tips);
  final String title;
  final String hiTitle;
  final String text;
  final String hiText;

  /// Specific how-to points: (English, Hindi).
  final List<(String, String)> tips;
}

const _steps = [
  _Step(
    'Pick your language',
    'अपनी भाषा चुनें',
    'Read the questions in the language you like.',
    'प्रश्न उसी भाषा में पढ़ें जो आपको पसंद हो।',
    [
      (
        'Tap हिंदी, English or Both at the top.',
        'ऊपर हिंदी, English या Both दबाएँ।',
      ),
      (
        'Both shows Hindi and English together.',
        'Both में हिंदी और English दोनों दिखते हैं।',
      ),
      (
        'You can change it any time. Your answers stay safe.',
        'आप कभी भी बदल सकते हैं। आपके उत्तर सुरक्षित रहते हैं।',
      ),
    ],
  ),
  _Step(
    'Choose an answer',
    'उत्तर चुनें',
    'Tap the option you think is right.',
    'जो विकल्प सही लगे उस पर दबाएँ।',
    [
      (
        'Tap A, B, C or D. It turns blue.',
        'A, B, C या D दबाएँ। वह नीला हो जाएगा।',
      ),
      (
        'Nothing to save. It saves by itself.',
        'सेव नहीं करना है। यह अपने-आप सेव होता है।',
      ),
      (
        'Tap another option to change your answer.',
        'उत्तर बदलने के लिए दूसरा विकल्प दबाएँ।',
      ),
    ],
  ),
  _Step(
    'Switch topic',
    'विषय बदलें',
    'Some tests have many topics. Move between them easily.',
    'कुछ टेस्ट में कई विषय होते हैं। उनके बीच आसानी से जाएँ।',
    [
      (
        'Tap the topic bar under the top of the screen.',
        'स्क्रीन के ऊपर वाले विषय बार को दबाएँ।',
      ),
      (
        'See how many questions you did in each topic.',
        'देखें हर विषय में आपने कितने प्रश्न किए।',
      ),
      (
        'Tap a topic to jump to its first question.',
        'किसी विषय को दबाकर उसके पहले प्रश्न पर जाएँ।',
      ),
    ],
  ),
  _Step(
    'Not sure? No problem',
    'पक्का नहीं है? कोई बात नहीं',
    'You can remove, mark or skip a question.',
    'आप प्रश्न का उत्तर हटा सकते हैं, मार्क कर सकते हैं या छोड़ सकते हैं।',
    [
      (
        'Clear choice: removes your answer.',
        'Clear choice: आपका उत्तर हटाता है।',
      ),
      (
        'Flag icon: marks the question to check later.',
        'फ़्लैग आइकन: प्रश्न को बाद में देखने के लिए मार्क करता है।',
      ),
      (
        'Skip: goes to the next question. You can come back.',
        'Skip: अगले प्रश्न पर जाता है। आप वापस आ सकते हैं।',
      ),
    ],
  ),
  _Step(
    'Go to any question',
    'किसी भी प्रश्न पर जाएँ',
    'The grid shows all your questions in one place.',
    'ग्रिड में आपके सारे प्रश्न एक जगह दिखते हैं।',
    [
      ('Tap the grid button at the bottom.', 'नीचे ग्रिड बटन दबाएँ।'),
      (
        'Blue numbers are done. White ones are not.',
        'नीले नंबर हो चुके हैं। सफ़ेद अभी बाकी हैं।',
      ),
      (
        'Tap a number to jump to that question.',
        'किसी नंबर को दबाकर उस प्रश्न पर जाएँ।',
      ),
    ],
  ),
  _Step(
    'Keep an eye on time',
    'समय पर ध्यान दें',
    'The clock at the top counts down.',
    'ऊपर की घड़ी समय गिनती रहती है।',
    [
      (
        'It keeps running even if you close the app.',
        'ऐप बंद करने पर भी घड़ी चलती रहती है।',
      ),
      (
        'To continue, open the test and tap Resume.',
        'आगे बढ़ने के लिए टेस्ट खोलें और Resume दबाएँ।',
      ),
      (
        'When time ends, the test submits by itself.',
        'समय खत्म होने पर टेस्ट अपने-आप सबमिट हो जाता है।',
      ),
    ],
  ),
  _Step(
    'Finish the test',
    'टेस्ट पूरा करें',
    'Done answering? Submit your test.',
    'उत्तर दे दिए? टेस्ट सबमिट करें।',
    [
      ('Tap Submit test at the bottom.', 'नीचे Submit test दबाएँ।'),
      ('Check the summary, then confirm.', 'सारांश देखें, फिर पुष्टि करें।'),
      (
        'After submitting, answers cannot be changed.',
        'सबमिट के बाद उत्तर बदले नहीं जा सकते।',
      ),
    ],
  ),
  _Step(
    'See your result',
    'अपना परिणाम देखें',
    'You get your score right away.',
    'आपका स्कोर तुरंत मिल जाता है।',
    [
      (
        'See your score, percentage and time taken.',
        'अपना स्कोर, प्रतिशत और लिया गया समय देखें।',
      ),
      (
        'Scroll down to see the right answer to each question.',
        'हर प्रश्न का सही उत्तर देखने के लिए नीचे स्क्रॉल करें।',
      ),
      (
        'Want to try again? Tap Retake test.',
        'दोबारा कोशिश करनी है? Retake test दबाएँ।',
      ),
    ],
  ),
];

/// The walkthrough sheet: steps play one after another; tap to pause or jump.
class ExamGuide extends StatefulWidget {
  const ExamGuide({super.key});

  static Future<void> show(BuildContext context) {
    return showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const ExamGuide(),
    );
  }

  @override
  State<ExamGuide> createState() => _ExamGuideState();
}

class _ExamGuideState extends State<ExamGuide>
    with SingleTickerProviderStateMixin {
  static const _perStep = Duration(seconds: 6);
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: _perStep * _steps.length,
  )..forward();

  int get _index =>
      (_c.value * _steps.length).floor().clamp(0, _steps.length - 1);

  void _jump(int i) {
    final target = i.clamp(0, _steps.length - 1);
    _c.value = target / _steps.length;
    if (!_c.isAnimating) _c.forward();
  }

  void _toggle() {
    if (_c.isAnimating) {
      _c.stop();
    } else {
      if (_c.isCompleted) _c.value = 0;
      _c.forward();
    }
    setState(() {});
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.94,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      padding: EdgeInsets.fromLTRB(
        20,
        12,
        20,
        16 + MediaQuery.of(context).padding.bottom,
      ),
      child: SingleChildScrollView(
        child: AnimatedBuilder(
          animation: _c,
          builder: (context, _) {
            final i = _index;
            final t = (_c.value * _steps.length - i).clamp(0.0, 1.0);
            final step = _steps[i];
            return Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: AppColors.border,
                    borderRadius: BorderRadius.circular(4),
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: Text('How the test works', style: AppText.h2),
                    ),
                    IconButton(
                      onPressed: () => Navigator.of(context).pop(),
                      icon: const Icon(LucideIcons.x, size: 20),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                // The "screen": a light stage that shows the current step.
                Container(
                  height: (MediaQuery.of(context).size.height * 0.32).clamp(
                    190.0,
                    270.0,
                  ),
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.tint(AppColors.primary, 0.06),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 250),
                    child: FittedBox(
                      key: ValueKey(i),
                      fit: BoxFit.scaleDown,
                      child: SizedBox(
                        width: 310,
                        child: Builder(
                          builder: (_) => switch (i) {
                            0 => _LanguageDemo(t),
                            1 => _AnswerDemo(t),
                            2 => _TopicDemo(t),
                            3 => _ControlsDemo(t),
                            4 => _PaletteDemo(t),
                            5 => _TimerDemo(t),
                            6 => _SubmitDemo(t),
                            _ => _ResultDemo(t),
                          },
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    for (var s = 0; s < _steps.length; s++)
                      Expanded(
                        child: GestureDetector(
                          onTap: () => _jump(s),
                          behavior: HitTestBehavior.opaque,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 2,
                              vertical: 6,
                            ),
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(4),
                              child: LinearProgressIndicator(
                                minHeight: 4,
                                value: s < i ? 1 : (s == i ? t : 0),
                                backgroundColor: AppColors.border,
                                valueColor: const AlwaysStoppedAnimation(
                                  AppColors.primary,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    'Step ${i + 1} of ${_steps.length}',
                    style: AppText.small.copyWith(color: AppColors.primaryDeep),
                  ),
                ),
                const SizedBox(height: 4),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(step.title, style: AppText.h3),
                ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    step.hiTitle,
                    style: AppText.h3.copyWith(
                      fontSize: 14,
                      color: AppColors.primaryDeep,
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    step.text,
                    style: AppText.bodyText.copyWith(height: 1.4),
                  ),
                ),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    step.hiText,
                    style: AppText.small.copyWith(height: 1.4),
                  ),
                ),
                const SizedBox(height: 10),
                for (final tip in step.tips)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(top: 3),
                          child: Icon(
                            LucideIcons.circleCheck,
                            size: 15,
                            color: AppColors.primary,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                tip.$1,
                                style: AppText.bodyText.copyWith(
                                  fontSize: 13.5,
                                  height: 1.35,
                                  color: AppColors.ink,
                                ),
                              ),
                              Text(
                                tip.$2,
                                style: AppText.small.copyWith(height: 1.35),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    IconButton(
                      onPressed: i == 0 ? null : () => _jump(i - 1),
                      icon: const Icon(LucideIcons.skipBack, size: 20),
                    ),
                    Expanded(
                      child: Center(
                        child: GestureDetector(
                          onTap: _toggle,
                          child: Container(
                            width: 54,
                            height: 54,
                            decoration: const BoxDecoration(
                              gradient: AppColors.primaryGradient,
                              shape: BoxShape.circle,
                            ),
                            child: Icon(
                              _c.isAnimating
                                  ? LucideIcons.pause
                                  : (_c.isCompleted
                                        ? LucideIcons.rotateCcw
                                        : LucideIcons.play),
                              color: Colors.white,
                              size: 22,
                            ),
                          ),
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: i == _steps.length - 1
                          ? null
                          : () => _jump(i + 1),
                      icon: const Icon(LucideIcons.skipForward, size: 20),
                    ),
                  ],
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Mini mock-ups. Each gets [t] = progress through its own step (0..1).
// ---------------------------------------------------------------------------

class _MockCard extends StatelessWidget {
  const _MockCard({required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(12),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: AppColors.border),
    ),
    child: child,
  );
}

/// A pill that glows when [on].
class _Pill extends StatelessWidget {
  const _Pill(this.label, {this.on = false});
  final String label;
  final bool on;

  @override
  Widget build(BuildContext context) => AnimatedContainer(
    duration: const Duration(milliseconds: 250),
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
    decoration: BoxDecoration(
      color: on ? AppColors.primary : Colors.white,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: on ? AppColors.primary : AppColors.border),
    ),
    child: Text(
      label,
      style: TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: on ? Colors.white : AppColors.ink,
      ),
    ),
  );
}

/// A tap marker that appears on top of the thing being pressed.
class _Tap extends StatelessWidget {
  const _Tap({required this.show});
  final bool show;

  @override
  Widget build(BuildContext context) => AnimatedOpacity(
    duration: const Duration(milliseconds: 200),
    opacity: show ? 1 : 0,
    child: Container(
      width: 26,
      height: 26,
      decoration: BoxDecoration(
        color: AppColors.tint(AppColors.primaryDeep, 0.25),
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.primaryDeep, width: 2),
      ),
    ),
  );
}

class _LanguageDemo extends StatelessWidget {
  const _LanguageDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    // हिंदी -> English -> Both
    final sel = t < 0.34 ? 0 : (t < 0.67 ? 1 : 2);
    const labels = ['हिंदी', 'English', 'Both'];
    const hi = 'भारत की राजधानी क्या है?';
    const en = 'What is the capital of India?';
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var k = 0; k < 3; k++) ...[
              Stack(
                alignment: Alignment.bottomRight,
                children: [
                  _Pill(labels[k], on: sel == k),
                  Positioned(
                    right: -4,
                    bottom: -8,
                    child: _Tap(show: sel == k),
                  ),
                ],
              ),
              if (k < 2) const SizedBox(width: 8),
            ],
          ],
        ),
        const SizedBox(height: 16),
        _MockCard(
          child: AnimatedSize(
            duration: const Duration(milliseconds: 250),
            alignment: Alignment.topCenter,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (sel != 1) const Text(hi, style: AppText.h3),
                if (sel == 2) const SizedBox(height: 6),
                if (sel != 0)
                  Text(en, style: sel == 2 ? AppText.small : AppText.h3),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _AnswerDemo extends StatelessWidget {
  const _AnswerDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    final picked = t > 0.4;
    const options = ['Mumbai', 'New Delhi', 'Kolkata', 'Chennai'];
    return _MockCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('What is the capital of India?', style: AppText.h3),
          const SizedBox(height: 10),
          for (var k = 0; k < options.length; k++)
            Padding(
              padding: const EdgeInsets.only(bottom: 5),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: picked && k == 1
                      ? AppColors.tint(AppColors.primary, 0.12)
                      : Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: picked && k == 1
                        ? AppColors.primary
                        : AppColors.border,
                  ),
                ),
                child: Row(
                  children: [
                    Text(
                      String.fromCharCode(65 + k),
                      style: const TextStyle(fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(width: 10),
                    Expanded(child: Text(options[k])),
                    if (k == 1) _Tap(show: !picked && t > 0.2),
                    if (picked && k == 1)
                      const Icon(
                        LucideIcons.circleCheck,
                        size: 16,
                        color: AppColors.primaryDeep,
                      ),
                  ],
                ),
              ),
            ),
          Align(
            alignment: Alignment.centerRight,
            child: AnimatedOpacity(
              duration: const Duration(milliseconds: 250),
              opacity: picked ? 1 : 0,
              child: Text(
                '✓ Saved',
                style: AppText.small.copyWith(color: AppColors.primaryDeep),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ControlsDemo extends StatelessWidget {
  const _ControlsDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    // Highlights Clear -> Mark -> Skip in turn.
    final hot = t < 0.34 ? 0 : (t < 0.67 ? 1 : 2);
    const items = [
      (LucideIcons.eraser, 'Clear choice', 'Removes your answer'),
      (LucideIcons.flag, 'Mark for review', 'Come back to it later'),
      (LucideIcons.skipForward, 'Skip', 'Move on, answer later'),
    ];
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (var k = 0; k < items.length; k++)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: hot == k
                    ? AppColors.tint(AppColors.primary, 0.12)
                    : Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: hot == k ? AppColors.primary : AppColors.border,
                ),
              ),
              child: Row(
                children: [
                  Icon(items[k].$1, size: 18, color: AppColors.primaryDeep),
                  const SizedBox(width: 10),
                  Text(
                    items[k].$2,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      items[k].$3,
                      style: AppText.small,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  _Tap(show: hot == k),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

class _PaletteDemo extends StatelessWidget {
  const _PaletteDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    // Numbers fill in as the step plays: answered / marked / skipped.
    final revealed = (t * 16).floor();
    Color colorFor(int n) {
      if (n >= revealed) return Colors.white;
      if (n % 5 == 3) return AppColors.tint(AppColors.primary, 0.12);
      return AppColors.primary;
    }

    return _MockCard(
      child: Column(
        children: [
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var n = 0; n < 16; n++)
                AnimatedContainer(
                  duration: const Duration(milliseconds: 250),
                  width: 34,
                  height: 34,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: colorFor(n),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: n == 7 && t > 0.7
                          ? AppColors.primaryDeep
                          : AppColors.border,
                      width: n == 7 && t > 0.7 ? 2 : 1,
                    ),
                  ),
                  child: Text(
                    '${n + 1}',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: colorFor(n) == AppColors.primary
                          ? Colors.white
                          : AppColors.ink,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              _Legend(AppColors.primary, 'Answered'),
              const SizedBox(width: 14),
              _Legend(AppColors.tint(AppColors.primary, 0.12), 'Marked'),
              const SizedBox(width: 14),
              _Legend(Colors.white, 'Not seen'),
            ],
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
  Widget build(BuildContext context) => Row(
    children: [
      Container(
        width: 12,
        height: 12,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(4),
          border: Border.all(color: AppColors.border),
        ),
      ),
      const SizedBox(width: 5),
      Text(label, style: AppText.small),
    ],
  );
}

class _SubmitDemo extends StatelessWidget {
  const _SubmitDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    final pressed = t > 0.45;
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        _MockCard(
          child: AnimatedCrossFade(
            duration: const Duration(milliseconds: 300),
            crossFadeState: pressed
                ? CrossFadeState.showSecond
                : CrossFadeState.showFirst,
            firstChild: const Row(
              children: [
                Icon(LucideIcons.clock, size: 18, color: AppColors.primary),
                SizedBox(width: 10),
                Text('12 of 16 answered', style: AppText.label),
              ],
            ),
            secondChild: const Row(
              children: [
                Icon(
                  LucideIcons.circleCheck,
                  size: 18,
                  color: AppColors.primaryDeep,
                ),
                SizedBox(width: 10),
                Text('Test submitted — see your result!', style: AppText.label),
              ],
            ),
          ),
        ),
        const SizedBox(height: 18),
        Stack(
          alignment: Alignment.center,
          children: [
            AnimatedScale(
              duration: const Duration(milliseconds: 200),
              scale: pressed ? 0.95 : 1,
              child: Container(
                width: 190,
                padding: const EdgeInsets.symmetric(vertical: 14),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  gradient: AppColors.primaryGradient,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Text(
                  'Submit test',
                  style: TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                    fontSize: 15,
                  ),
                ),
              ),
            ),
            Positioned(right: 36, bottom: 2, child: _Tap(show: t > 0.25)),
          ],
        ),
      ],
    );
  }
}

class _TimerDemo extends StatelessWidget {
  const _TimerDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    // Counts down from 10:00 to 9:30 while the step plays.
    final left = 600 - (t * 30).floor();
    final mm = (left ~/ 60).toString().padLeft(2, '0');
    final ss = (left % 60).toString().padLeft(2, '0');
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        _MockCard(
          child: Row(
            children: [
              const Icon(LucideIcons.clock, size: 20, color: AppColors.primary),
              const SizedBox(width: 10),
              Text(
                '$mm:$ss',
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  color: AppColors.ink,
                ),
              ),
              const Spacer(),
              Text(
                t > 0.5 ? '✓ Saved' : 'Saving…',
                style: AppText.small.copyWith(color: AppColors.primaryDeep),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ClipRRect(
          borderRadius: BorderRadius.circular(6),
          child: LinearProgressIndicator(
            value: 1 - (30 * t) / 600,
            minHeight: 8,
            backgroundColor: AppColors.border,
            valueColor: const AlwaysStoppedAnimation(AppColors.primary),
          ),
        ),
        const SizedBox(height: 14),
        const Text(
          'Time is over → test submits itself',
          style: AppText.small,
          textAlign: TextAlign.center,
        ),
      ],
    );
  }
}

class _ResultDemo extends StatelessWidget {
  const _ResultDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    final score = (t * 8 / 0.5).clamp(0, 8).floor();
    return _MockCard(
      child: Column(
        children: [
          Row(
            children: [
              Text(
                '$score/10',
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 30,
                  fontWeight: FontWeight.w700,
                  color: AppColors.primaryDeep,
                ),
              ),
              const SizedBox(width: 12),
              const Expanded(
                child: Text('Excellent effort!', style: AppText.h3),
              ),
            ],
          ),
          const SizedBox(height: 10),
          for (var k = 0; k < 3; k++)
            AnimatedOpacity(
              duration: const Duration(milliseconds: 300),
              opacity: t > 0.5 + k * 0.15 ? 1 : 0,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    Icon(
                      k == 1 ? LucideIcons.circleX : LucideIcons.circleCheck,
                      size: 16,
                      color: k == 1 ? AppColors.rose : AppColors.success,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      k == 1 ? 'Q2 · correct answer: C' : 'Q${k + 1} · correct',
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// Topic bar, then the topic list opening and a topic being picked.
class _TopicDemo extends StatelessWidget {
  const _TopicDemo(this.t);
  final double t;

  @override
  Widget build(BuildContext context) {
    const names = ['Biology', 'Chemistry', 'Physics'];
    const done = ['3/4', '1/4', '0/4'];
    final open = t > 0.25;
    final picked = t > 0.7;
    final current = picked ? 1 : 0;
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        // The topic bar.
        _MockCard(
          child: Row(
            children: [
              const Icon(
                LucideIcons.layers,
                size: 18,
                color: AppColors.primary,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Topic ${current + 1} of 3', style: AppText.small),
                    Text(
                      names[current],
                      style: const TextStyle(
                        fontWeight: FontWeight.w700,
                        color: AppColors.ink,
                      ),
                    ),
                  ],
                ),
              ),
              Text(
                done[current],
                style: AppText.small.copyWith(
                  color: AppColors.primaryDeep,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(width: 6),
              Stack(
                clipBehavior: Clip.none,
                children: [
                  const Icon(
                    LucideIcons.chevronsUpDown,
                    size: 18,
                    color: AppColors.textMuted,
                  ),
                  Positioned(
                    right: -6,
                    bottom: -10,
                    child: _Tap(show: !open && t > 0.1),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        // The topic list.
        AnimatedOpacity(
          duration: const Duration(milliseconds: 250),
          opacity: open ? 1 : 0,
          child: Column(
            children: [
              for (var k = 0; k < names.length; k++)
                Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 250),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: k == current
                          ? AppColors.tint(AppColors.primary, 0.12)
                          : Colors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: k == current
                            ? AppColors.primary
                            : AppColors.border,
                      ),
                    ),
                    child: Row(
                      children: [
                        Text(
                          '${k + 1}',
                          style: const TextStyle(
                            fontWeight: FontWeight.w700,
                            color: AppColors.primaryDeep,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(child: Text(names[k])),
                        Text(done[k], style: AppText.small),
                        const SizedBox(width: 8),
                        _Tap(show: k == 1 && open && !picked),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }
}
