import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/mock_data.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'student_bloc/student_bloc.dart';

/// Gives the dashboard / tests / results screens their data: loading, error
/// with retry, then the real lists. [refresh] completes when a pull-to-refresh
/// has finished. The parent portal still uses sample data for now.
class StudentData extends StatelessWidget {
  const StudentData({super.key, required this.role, required this.builder});

  final UserRole role;
  final Widget Function(
    BuildContext context,
    List<PracticeTest> tests,
    List<TestResult> results,
    Future<void> Function() refresh,
  )
  builder;

  @override
  Widget build(BuildContext context) {
    if (!role.takesTests) {
      return builder(context, MockData.tests, MockData.results, () async {});
    }
    final bloc = context.read<StudentBloc>();
    return BlocBuilder<StudentBloc, StudentState>(
      builder: (context, state) {
        if (state is StudentErrorState) {
          return ErrorState(
            message: state.errorMessage,
            onAction: () => bloc.add(FetchStudentDataEvent(role: role)),
          );
        }
        if (state is StudentLoadedState) {
          return builder(context, state.tests, state.results, () async {
            bloc.add(FetchStudentDataEvent(role: role, silent: true));
            // Wait until the refresh has produced a new state.
            await bloc.stream.firstWhere((s) => s is! StudentLoadingState);
          });
        }
        return const LoadingView(message: 'Loading your tests…');
      },
    );
  }
}
