import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

/// What can be wrong with a question: (id the server expects, English, Hindi).
const reportIssues = [
  ('wrong_answer', 'Correct answer is different', 'सही उत्तर कुछ और है'),
  ('question_error', 'Mistake in the question', 'प्रश्न में गलती है'),
  ('option_error', 'Mistake in the options', 'विकल्पों में गलती है'),
  (
    'translation',
    'Hindi and English do not match',
    'हिंदी-अंग्रेज़ी मेल नहीं खाते',
  ),
  ('other', 'Something else', 'कुछ और'),
];

/// Question ids this user has an open report for (`GET /<role>/reports`).
/// Returns an empty set if the call fails: it is only used for a badge.
Future<Set<int>> loadOpenReports(UserRole role) async {
  try {
    final res = await ApiService().get(ApiConfig.reports(role.name));
    final rows = (res['data']?['reports'] as List?) ?? const [];
    return {
      for (final r in rows)
        if ('${r['status']}' == 'open') int.parse('${r['question_id']}'),
    };
  } catch (_) {
    return {};
  }
}

/// Opens the "Report a mistake" sheet. Returns true when the report was sent.
Future<bool> showReportSheet(
  BuildContext context, {
  required UserRole role,
  required Question question,
  int? attemptId,
  bool inExam = false,
}) async {
  final sent = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    backgroundColor: Colors.white,
    constraints: BoxConstraints(
      maxHeight: MediaQuery.sizeOf(context).height * 0.92,
    ),
    builder: (_) => _ReportSheet(
      role: role,
      question: question,
      attemptId: attemptId,
      inExam: inExam,
    ),
  );
  if (sent == true && context.mounted) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Thank you! The admin will check this question.'),
      ),
    );
  }
  return sent == true;
}

class _ReportSheet extends StatefulWidget {
  const _ReportSheet({
    required this.role,
    required this.question,
    required this.attemptId,
    required this.inExam,
  });
  final UserRole role;
  final Question question;
  final int? attemptId;
  final bool inExam;

  @override
  State<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<_ReportSheet> {
  String? _issue;
  String? _key;
  final _comment = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_sending) return;
    final comment = _comment.text.trim();
    // Same rules as the server, so the message appears before sending.
    if (_issue == null) {
      setState(() => _error = 'Choose what is wrong / क्या गलत है, चुनें');
      return;
    }
    final ok = _issue == 'wrong_answer'
        ? (_key != null || comment.isNotEmpty)
        : comment.isNotEmpty;
    if (!ok) {
      setState(
        () => _error = _issue == 'wrong_answer'
            ? 'Pick the correct option or write a few words'
            : 'Please add a short description / थोड़ा विवरण लिखें',
      );
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await ApiService().post(ApiConfig.reports(widget.role.name), {
        'question_id': widget.question.id,
        'issue_type': _issue,
        'suggested_key': _issue == 'wrong_answer' ? _key : null,
        'comment': comment.isEmpty ? null : comment,
        'attempt_id': widget.attemptId,
      });
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        setState(() {
          _sending = false;
          _error = '$e'.replaceFirst('Exception: ', '');
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final needsComment = _issue != null && _issue != 'wrong_answer';
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  IconChip(
                    LucideIcons.messageSquareWarning,
                    color: AppColors.primary,
                    size: 42,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Report a mistake', style: AppText.h2),
                        Text('इस प्रश्न में गलती बताएं', style: AppText.small),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Text('What is wrong?  क्या गलत है?', style: AppText.label),
              const SizedBox(height: 10),
              for (final i in reportIssues) ...[
                _IssueTile(
                  en: i.$2,
                  hi: i.$3,
                  selected: _issue == i.$1,
                  onTap: () => setState(() {
                    _issue = i.$1;
                    _error = null;
                  }),
                ),
                const SizedBox(height: 8),
              ],
              AnimatedSize(
                duration: const Duration(milliseconds: 220),
                alignment: Alignment.topCenter,
                child: _issue == 'wrong_answer'
                    ? Padding(
                        padding: const EdgeInsets.only(top: 8, bottom: 4),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Which option is correct?  सही विकल्प कौन सा है?',
                              style: AppText.label,
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                for (final o in widget.question.options) ...[
                                  _KeyChip(
                                    o.key,
                                    selected: _key == o.key,
                                    onTap: () => setState(
                                      () => _key = _key == o.key ? null : o.key,
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                ],
                              ],
                            ),
                          ],
                        ),
                      )
                    : const SizedBox(width: double.infinity),
              ),
              const SizedBox(height: 12),
              Text(
                'Details ${needsComment ? '' : '(optional) '} विवरण',
                style: AppText.label,
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _comment,
                maxLines: 3,
                maxLength: 1000,
                onChanged: (_) {
                  if (_error != null) setState(() => _error = null);
                },
                decoration: InputDecoration(
                  hintText: 'e.g. The answer should be B as per NCERT page 42 / उत्तर B होना चाहिए…',
                  filled: true,
                  fillColor: AppColors.bg,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(16),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: 4),
                Text(
                  _error!,
                  style: AppText.small.copyWith(color: AppColors.danger),
                ),
              ],
              if (widget.inExam) ...[
                const SizedBox(height: 6),
                Text(
                  'The timer keeps running while this form is open.',
                  style: AppText.small,
                ),
              ],
              const SizedBox(height: 16),
              Row(
                children: [
                  OutlinedButton(
                    onPressed: _sending
                        ? null
                        : () => Navigator.of(context).pop(false),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 54),
                      padding: const EdgeInsets.symmetric(horizontal: 22),
                      side: const BorderSide(color: AppColors.border),
                      foregroundColor: AppColors.text,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: const Text('Cancel'),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: GradientButton(
                      label: _sending ? 'Sending…' : 'Send report',
                      icon: LucideIcons.send,
                      loading: _sending,
                      onPressed: _send,
                      height: 54,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _IssueTile extends StatelessWidget {
  const _IssueTile({
    required this.en,
    required this.hi,
    required this.selected,
    required this.onTap,
  });
  final String en;
  final String hi;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.tint(AppColors.primary, 0.1)
              : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.border,
            width: selected ? 1.6 : 1,
          ),
        ),
        child: Row(
          children: [
            Icon(
              selected ? LucideIcons.circleCheck : LucideIcons.circle,
              size: 20,
              color: selected ? AppColors.primary : AppColors.hint,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    en,
                    style: AppText.label.copyWith(fontWeight: FontWeight.w600),
                  ),
                  Text(hi, style: AppText.small),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _KeyChip extends StatelessWidget {
  const _KeyChip(this.label, {required this.selected, required this.onTap});
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        width: 52,
        height: 52,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          gradient: selected ? AppColors.primaryGradient : null,
          color: selected ? null : AppColors.bg,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontFamily: AppText.heading,
            fontSize: 18,
            fontWeight: FontWeight.w700,
            color: selected ? Colors.white : AppColors.primaryDeep,
          ),
        ),
      ),
    );
  }
}
