import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'parent_bloc/parent_bloc.dart';

/// Gives the parent screens their data: loading, error with retry, then the
/// real lists. [refresh] completes when a pull-to-refresh has finished.
class ParentData extends StatelessWidget {
  const ParentData({super.key, required this.builder});

  final Widget Function(
    BuildContext context,
    ParentLoadedState data,
    Future<void> Function() refresh,
  )
  builder;

  @override
  Widget build(BuildContext context) {
    final bloc = context.read<ParentBloc>();
    return BlocBuilder<ParentBloc, ParentState>(
      builder: (context, state) {
        if (state is ParentErrorState) {
          return ErrorState(
            message: state.errorMessage,
            onAction: () => bloc.add(FetchParentDataEvent()),
          );
        }
        if (state is ParentLoadedState) {
          return builder(context, state, () async {
            bloc.add(FetchParentDataEvent(silent: true));
            // Wait until the refresh has produced a new state.
            await bloc.stream.firstWhere((s) => s is! ParentLoadingState);
          });
        }
        return const LoadingView(message: 'Loading your family portal…');
      },
    );
  }
}

/// Shown on Home / Report when the account has no linked child yet.
class NoChildState extends StatelessWidget {
  const NoChildState({super.key, required this.onRefresh});
  final Future<void> Function() onRefresh;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: const [
          SizedBox(height: 80),
          EmptyState(
            icon: LucideIcons.users,
            title: 'No child linked yet',
            message: "Your child's account will appear here once the school links it to yours.",
          ),
        ],
      ),
    );
  }
}
