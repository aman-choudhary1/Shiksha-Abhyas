import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/api_config.dart';
import '../../../../models/models.dart';
import '../../../../services/api_service.dart';

// Events
abstract class StudentEvent {}

/// Loads the signed-in student's or teacher's tests and results (same shapes,
/// different endpoints). [silent] is for pull-to-refresh: the current data
/// stays on screen while the new data loads.
class FetchStudentDataEvent extends StudentEvent {
  final UserRole role;
  final bool silent;
  FetchStudentDataEvent({required this.role, this.silent = false});
}

// States
abstract class StudentState {}

class StudentInitial extends StudentState {}

class StudentLoadingState extends StudentState {}

class StudentLoadedState extends StudentState {
  final List<PracticeTest> tests;
  final List<TestResult> results; // newest first
  StudentLoadedState(this.tests, this.results);
}

class StudentErrorState extends StudentState {
  final String errorMessage;
  StudentErrorState(this.errorMessage);
}

class StudentBloc extends Bloc<StudentEvent, StudentState> {
  StudentBloc() : super(StudentInitial()) {
    on<FetchStudentDataEvent>(fetchData);
  }

  Future<void> fetchData(
    FetchStudentDataEvent event,
    Emitter<StudentState> emit,
  ) async {
    if (!(event.silent && state is StudentLoadedState)) {
      emit(StudentLoadingState());
    }
    final previous = state;
    try {
      final responses = await Future.wait([
        ApiService().get(ApiConfig.tests(event.role.name)),
        ApiService().get(ApiConfig.results(event.role.name)),
      ]);
      final testRows = responses[0]['data']['tests'] as List;
      final resultRows = responses[1]['data']['results'] as List;
      emit(
        StudentLoadedState(
          oneCardPerTest(testRows),
          resultRows
              .map((r) => TestResult.fromJson(r as Map<String, dynamic>))
              .toList(),
        ),
      );
    } catch (e) {
      // A failed pull-to-refresh keeps the old data on screen.
      if (event.silent && previous is StudentLoadedState) {
        emit(previous);
      } else {
        emit(StudentErrorState('$e'.replaceFirst('Exception: ', '')));
      }
    }
  }

  /// The API returns one row per attempt, so a test taken 4 times comes back
  /// 4 times. Show each test once: an in-progress attempt wins, otherwise the
  /// latest attempt.
  static List<PracticeTest> oneCardPerTest(List rows) {
    final byTest = <int, PracticeTest>{};
    for (final row in rows) {
      final t = PracticeTest.fromJson(row as Map<String, dynamic>);
      final current = byTest[t.id];
      if (current == null || _better(t, current)) byTest[t.id] = t;
    }
    return byTest.values.toList();
  }

  static bool _better(PracticeTest a, PracticeTest b) {
    if (b.isInProgress) return false;
    if (a.isInProgress) return true;
    return (a.myAttemptId ?? 0) > (b.myAttemptId ?? 0);
  }
}
