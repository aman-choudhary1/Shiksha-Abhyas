import 'package:flutter/material.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'attempt_bloc/attempt_bloc.dart';
import 'attempt_pdf.dart';
import 'test_result_view.dart';

/// A submitted test opened again from My Results.
class AttemptReviewScreen extends StatefulWidget {
  const AttemptReviewScreen({
    super.key,
    required this.role,
    required this.attemptId,
    required this.title,
  });
  final UserRole role;
  final int attemptId;
  final String title;

  static Future<void> open(
    BuildContext context, {
    required UserRole role,
    required int attemptId,
    required String title,
  }) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) =>
          AttemptReviewScreen(role: role, attemptId: attemptId, title: title),
    ),
  );

  /// Makes the PDF result card of a past attempt and opens the share sheet.
  static Future<void> sharePdf(
    BuildContext context, {
    required UserRole role,
    required int attemptId,
    required String title,
  }) async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final res = await ApiService().get(
        ApiConfig.attemptReview(role.name, attemptId),
      );
      if (!context.mounted) return;
      await shareAttemptPdf(
        context,
        ExamResult.fromReview(res['data'] as Map<String, dynamic>),
        title: title,
        role: role,
      );
    } catch (_) {
      messenger.showSnackBar(
        const SnackBar(content: Text('Could not make the PDF. Try again.')),
      );
    }
  }

  @override
  State<AttemptReviewScreen> createState() => _AttemptReviewScreenState();
}

class _AttemptReviewScreenState extends State<AttemptReviewScreen> {
  ExamResult? _result;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _error = null);
    try {
      final res = await ApiService().get(
        ApiConfig.attemptReview(widget.role.name, widget.attemptId),
      );
      if (!mounted) return;
      setState(
        () => _result = ExamResult.fromReview(
          res['data'] as Map<String, dynamic>,
        ),
      );
    } catch (e) {
      if (mounted) {
        setState(() => _error = '$e'.replaceFirst('Exception: ', ''));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final result = _result;
    if (result != null) {
      return TestResultView(
        title: result.title ?? widget.title,
        result: result,
        role: widget.role,
        reviewing: true,
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Test review')),
      body: _error != null
          ? ErrorState(message: _error!, onAction: _load)
          : const LoadingView(message: 'Opening your test…'),
    );
  }
}
