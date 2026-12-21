import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';

import '../student/student_data.dart';

import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'take_test_screen.dart';

enum _Filter {
  all('All Tests'),
  ready('Ready to Start'),
  inProgress('In Progress'),
  completed('Completed');

  const _Filter(this.label);
  final String label;
}

class TestListScreen extends StatefulWidget {
  const TestListScreen({super.key, required this.role});
  final UserRole role;

  @override
  State<TestListScreen> createState() => _TestListScreenState();
}

class _TestListScreenState extends State<TestListScreen> {
  String _query = '';
  _Filter _filter = _Filter.all;

  bool _matches(PracticeTest t, _Filter f) {
    switch (f) {
      case _Filter.all:
        return true;
      case _Filter.ready:
        return t.myStatus == null;
      case _Filter.inProgress:
        return t.isInProgress;
      case _Filter.completed:
        return t.isCompleted;
    }
  }

  List<PracticeTest> _visible(List<PracticeTest> all) {
    final q = _query.toLowerCase();
    return all.where((t) {
      if (q.isNotEmpty &&
          !t.title.toLowerCase().contains(q) &&
          !t.subject.toLowerCase().contains(q)) {
        return false;
      }
      return _matches(t, _filter);
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    return StudentData(
      role: widget.role,
      builder: (context, all, results, refresh) =>
          _content(context, all, refresh),
    );
  }

  Widget _content(
    BuildContext context,
    List<PracticeTest> all,
    Future<void> Function() refresh,
  ) {
    final tests = _visible(all);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: SearchField(
            hint: 'Search by title or subject',
            onChanged: (v) => setState(() => _query = v),
          ),
        ),
        SizedBox(
          height: 64,
          child: ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
            scrollDirection: Axis.horizontal,
            itemCount: _Filter.values.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) {
              final f = _Filter.values[i];
              final count = all.where((t) => _matches(t, f)).length;
              return FilterPill(
                '${f.label} · $count',
                selected: _filter == f,
                onTap: () => setState(() => _filter = f),
              );
            },
          ),
        ),
        Expanded(
          child: tests.isEmpty
              ? EmptyState(
                  icon: LucideIcons.searchX,
                  title: 'No practice tests found',
                  message: _query.isNotEmpty || _filter != _Filter.all
                      ? 'Try clearing your search or switching the filter.'
                      : 'Please check back once new tests are published.',
                )
              : RefreshIndicator(
                  onRefresh: refresh,
                  child: ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(
                      16,
                      4,
                      16,
                      kNavClearance,
                    ),
                    itemCount: tests.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 14),
                    itemBuilder: (_, i) => FadeIn(
                      index: i.clamp(0, 4),
                      child: TestCard(
                        test: tests[i],
                        onTap: () => TakeTestScreen.open(context, tests[i]),
                      ),
                    ),
                  ),
                ),
        ),
      ],
    );
  }
}
