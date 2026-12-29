import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/api_config.dart';
import '../../../../models/models.dart';
import '../../../../services/api_service.dart';

// Events
abstract class AttemptEvent {}

/// Starts the test, or resumes the student's active attempt. Safe to send
/// again after a failure: the server hands back the same active attempt.
class StartAttemptEvent extends AttemptEvent {
  final int testId;
  StartAttemptEvent(this.testId);
}

class SaveAnswerEvent extends AttemptEvent {
  final int questionId;
  final String key;
  final int timeSpentSec;
  SaveAnswerEvent(this.questionId, this.key, this.timeSpentSec);
}

/// Removes the chosen option for a question ("Clear choice").
class ClearAnswerEvent extends AttemptEvent {
  final int questionId;
  ClearAnswerEvent(this.questionId);
}

class SubmitAttemptEvent extends AttemptEvent {}

// States
abstract class AttemptState {}

class AttemptLoadingState extends AttemptState {}

class AttemptErrorState extends AttemptState {
  final String errorMessage;
  AttemptErrorState(this.errorMessage);
}

class AttemptReadyState extends AttemptState {
  final List<Question> questions;

  /// question id -> option key already saved on the server (when resuming).
  final Map<int, String> answers;
  final int secondsLeft;
  AttemptReadyState(this.questions, this.answers, this.secondsLeft);
}

class AttemptSubmittingState extends AttemptState {}

class AttemptSubmitFailedState extends AttemptState {
  final String errorMessage;
  AttemptSubmitFailedState(this.errorMessage);
}

/// [result] is null when the server says the attempt was already submitted
/// (e.g. the first submit went through but its reply was lost).
class AttemptSubmittedState extends AttemptState {
  final ExamResult? result;
  AttemptSubmittedState(this.result);
}

/// One question's outcome after submitting, with everything needed to show
/// it again: the question, the right answer and the explanation.
class ReviewItem {
  const ReviewItem({
    required this.questionId,
    this.selectedKey,
    this.correctKey,
    this.question,
    this.subject,
    this.topic,
    this.explanationEn,
    this.explanationHi,
  });
  final int questionId;
  final String? selectedKey; // null = skipped
  final String? correctKey;
  final Question? question;
  final String? subject;
  final String? topic;
  final String? explanationEn;
  final String? explanationHi;

  bool get skipped => selectedKey == null;
  bool get correct => !skipped && selectedKey == correctKey;

  /// One row of the server's review (submit reply or review screen).
  factory ReviewItem.fromJson(Map<String, dynamic> r) {
    final id = int.parse('${r['question_id']}');
    return ReviewItem(
      questionId: id,
      selectedKey: cleanText(r['selected_key'])?.toUpperCase(),
      correctKey: cleanText(r['correct_key'])?.toUpperCase(),
      question: r['options'] is List
          ? Question.fromJson({...r, 'id': id})
          : null,
      subject: cleanText(r['subject_name']),
      topic: cleanText(r['topic']),
      explanationEn: cleanText(r['explanation_en']),
      explanationHi: cleanText(r['explanation_hi']),
    );
  }
}

class ExamResult {
  const ExamResult({
    required this.score,
    required this.totalMarks,
    required this.percentage,
    required this.timeTakenSec,
    this.review = const [],
    this.attemptId,
    this.testId,
    this.title,
    this.submittedAt,
    this.skippedSubject,
    this.countedMarks,
    this.rawPercentage,
    this.subjectName,
    this.durationMins,
    this.attemptNo,
    this.rank,
    this.takers,
    this.percentile,
    this.average,
    this.previousPercentage,
  });
  final int score;
  final int totalMarks;
  final double percentage;
  final int timeTakenSec;
  final List<ReviewItem> review;
  final int? attemptId;
  final int? testId;
  final String? title;
  final DateTime? submittedAt;
  final String? skippedSubject;
  final int? countedMarks;
  final double? rawPercentage;

  /// Only in the review reply: the test's subject and length, and how this
  /// attempt compares with everyone else's (shown on the PDF result card).
  final String? subjectName;
  final int? durationMins;
  final int? attemptNo;
  final int? rank;
  final int? takers;
  final num? percentile;
  final num? average;
  final num? previousPercentage;

  int get outOf => scoreTotal(totalMarks, skippedSubject, countedMarks);

  String? get skipNote =>
      fairScoreNote(skippedSubject, outOf, rawPercentage ?? percentage);

  /// The reply to submitting a test (camelCase).
  factory ExamResult.fromSubmit(Map<String, dynamic> d, {int? testId}) =>
      ExamResult(
        score: d['score'] as int,
        totalMarks: d['totalMarks'] as int,
        percentage: (d['percentage'] as num).toDouble(),
        timeTakenSec: d['timeTakenSec'] as int,
        attemptId: int.tryParse('${d['attemptId']}'),
        testId: testId,
        skippedSubject: cleanText(d['skippedSubject']),
        countedMarks: int.tryParse('${d['countedMarks']}'),
        rawPercentage: double.tryParse('${d['rawPercentage']}'),
        review: [
          for (final r in (d['review'] as List? ?? const []))
            ReviewItem.fromJson(r as Map<String, dynamic>),
        ],
      );

  /// `GET /<role>/attempts/:id/review` (snake_case, attempt and review).
  factory ExamResult.fromReview(Map<String, dynamic> d) {
    final a = d['attempt'] as Map<String, dynamic>;
    final c = (d['comparison'] as Map?)?.cast<String, dynamic>() ?? const {};
    return ExamResult(
      score: int.tryParse('${a['score']}') ?? 0,
      totalMarks: int.tryParse('${a['total_marks']}') ?? 0,
      percentage: double.tryParse('${a['percentage']}') ?? 0,
      timeTakenSec: int.tryParse('${a['time_taken_sec']}') ?? 0,
      attemptId: int.tryParse('${a['id']}'),
      testId: int.tryParse('${a['test_id']}'),
      title: cleanText(a['title']),
      submittedAt: DateTime.tryParse('${a['submitted_at']}')?.toLocal(),
      skippedSubject: cleanText(a['skipped_subject']),
      countedMarks: int.tryParse('${a['counted_marks']}'),
      rawPercentage: double.tryParse('${a['raw_percentage']}'),
      subjectName: cleanText(a['subject_name']),
      durationMins: int.tryParse('${a['duration_mins']}'),
      attemptNo: int.tryParse('${c['attempt_no']}'),
      rank: int.tryParse('${c['rank']}'),
      takers: int.tryParse('${c['takers']}'),
      percentile: num.tryParse('${c['percentile']}'),
      average: num.tryParse('${c['average']}'),
      previousPercentage: num.tryParse('${c['previous_percentage']}'),
      review: [
        for (final r in (d['review'] as List? ?? const []))
          ReviewItem.fromJson(r as Map<String, dynamic>),
      ],
    );
  }
}

/// Whether the latest answers are safely on the server.
enum SaveStatus { saved, saving, failed }

class AttemptBloc extends Bloc<AttemptEvent, AttemptState> {
  /// [role] picks the endpoints: students and teachers use the same ones
  /// under /student/... and /teacher/...
  AttemptBloc(this.role) : super(AttemptLoadingState()) {
    on<StartAttemptEvent>(startAttempt);
    on<SaveAnswerEvent>(saveAnswer);
    on<ClearAnswerEvent>(clearAnswer);
    on<SubmitAttemptEvent>(submitAttempt);
  }

  final UserRole role;
  int? _attemptId;
  int? _testId;

  /// The running attempt (sent along with a question report).
  int? get attemptId => _attemptId;
  bool _starting = false;
  bool _submitting = false;

  /// Answers the server has not confirmed yet (a save that failed). They are
  /// sent again before submitting, because the server scores what it has.
  final Map<int, String> _unsaved = {};

  /// Cleared answers the server still has (a clear that failed).
  final Set<int> _uncleared = {};

  int _inFlight = 0;

  /// Shown as "Saved" / "Saving…" in the exam header.
  final saveStatus = ValueNotifier<SaveStatus>(SaveStatus.saved);

  void _refreshStatus() {
    saveStatus.value = _inFlight > 0
        ? SaveStatus.saving
        : (_unsaved.isEmpty && _uncleared.isEmpty
              ? SaveStatus.saved
              : SaveStatus.failed);
  }

  @override
  Future<void> close() {
    saveStatus.dispose();
    return super.close();
  }

  Future<void> startAttempt(
    StartAttemptEvent event,
    Emitter<AttemptState> emit,
  ) async {
    if (_starting || _attemptId != null) return; // never start twice
    _starting = true;
    _testId = event.testId;
    emit(AttemptLoadingState());
    try {
      final api = ApiService();
      final started = await api.post(ApiConfig.attemptStart(role.name), {
        'test_id': event.testId,
      });
      final id = int.parse('${started['data']['attemptId']}');
      final durationMins = started['data']['test']['duration_mins'] as int;

      final res = await api.get(ApiConfig.attemptQuestions(role.name, id));
      final attempt = res['data']['attempt'] as Map<String, dynamic>;
      if (attempt['status'] != 'in_progress') {
        emit(AttemptErrorState('This test has already been submitted.'));
        return;
      }
      final rows = res['data']['questions'] as List;
      final questions = [
        for (final r in rows) Question.fromJson(r as Map<String, dynamic>),
      ];
      final answers = {
        for (final r in rows)
          if (r['selected_key'] != null)
            int.parse('${r['id']}'): r['selected_key'] as String,
      };

      // The clock runs from the server's start time, so a resumed test
      // continues where it was instead of starting over.
      final startedAt = DateTime.parse(attempt['started_at'] as String);
      final elapsed = api.serverNow().difference(startedAt).inSeconds;
      final left = (durationMins * 60 - elapsed).clamp(0, durationMins * 60);

      _attemptId = id;
      emit(AttemptReadyState(questions, answers, left));
    } catch (e) {
      emit(AttemptErrorState('$e'.replaceFirst('Exception: ', '')));
    } finally {
      _starting = false;
    }
  }

  Future<void> saveAnswer(
    SaveAnswerEvent event,
    Emitter<AttemptState> emit,
  ) async {
    final id = _attemptId;
    if (id == null) return;
    _unsaved[event.questionId] = event.key;
    _uncleared.remove(event.questionId);
    _inFlight++;
    _refreshStatus();
    try {
      await _postAnswer(id, event.questionId, event.key, event.timeSpentSec);
      if (_unsaved[event.questionId] == event.key) {
        _unsaved.remove(event.questionId);
      }
    } catch (_) {
      // Kept in _unsaved; retried when the student submits.
    }
    _inFlight--;
    _refreshStatus();
  }

  Future<void> clearAnswer(
    ClearAnswerEvent event,
    Emitter<AttemptState> emit,
  ) async {
    final id = _attemptId;
    if (id == null) return;
    _unsaved.remove(event.questionId);
    _uncleared.add(event.questionId);
    _inFlight++;
    _refreshStatus();
    try {
      await ApiService().delete(
        ApiConfig.attemptClear(role.name, id, event.questionId),
      );
      _uncleared.remove(event.questionId);
    } catch (_) {
      // Kept in _uncleared; retried when the student submits.
    }
    _inFlight--;
    _refreshStatus();
  }

  Future<void> submitAttempt(
    SubmitAttemptEvent event,
    Emitter<AttemptState> emit,
  ) async {
    final id = _attemptId;
    if (id == null || _submitting) return; // ignore double taps
    _submitting = true;
    emit(AttemptSubmittingState());
    try {
      for (final e in Map.of(_unsaved).entries) {
        await _postAnswer(id, e.key, e.value, 0);
        _unsaved.remove(e.key);
      }
      for (final q in Set.of(_uncleared)) {
        await ApiService().delete(ApiConfig.attemptClear(role.name, id, q));
        _uncleared.remove(q);
      }
      final res = await ApiService().post(
        ApiConfig.attemptSubmit(role.name, id),
        {},
      );
      final d = res['data'];
      emit(
        AttemptSubmittedState(
          ExamResult.fromSubmit(d as Map<String, dynamic>, testId: _testId),
        ),
      );
    } catch (e) {
      final message = '$e'.replaceFirst('Exception: ', '');
      if (message.toLowerCase().contains('already submitted')) {
        emit(AttemptSubmittedState(null));
      } else {
        emit(AttemptSubmitFailedState(message));
      }
    } finally {
      _submitting = false;
    }
  }

  Future<void> _postAnswer(int id, int questionId, String key, int spent) =>
      ApiService().post(ApiConfig.attemptAnswer(role.name, id), {
        'question_id': questionId,
        'selected_key': key,
        if (spent > 0) 'time_spent_sec': spent,
      });
}
