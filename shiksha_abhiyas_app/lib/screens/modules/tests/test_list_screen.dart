import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';

import '../student/student_data.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'take_test_screen.dart';

class TestListScreen extends StatefulWidget {
  const TestListScreen({super.key, required this.role});
  final UserRole role;

  @override
  State<TestListScreen> createState() => _TestListScreenState();
}

class _TestListScreenState extends State<TestListScreen> {
  String _query = '';

  /// null = every subject.
  String? _subject;

  /// 0 all, 1 new, 2 in progress, 3 completed.
  int _status = 0;

  List<PracticeTest> _visible(List<PracticeTest> all) {
    final q = _query.toLowerCase();
    return all.where((t) {
      if (_subject != null && t.subject != _subject) return false;
      if (_status == 1 && (t.isCompleted || t.isInProgress)) return false;
      if (_status == 2 && !t.isInProgress) return false;
      if (_status == 3 && !t.isCompleted) return false;
      if (q.isNotEmpty &&
          !t.title.toLowerCase().contains(q) &&
          !t.subject.toLowerCase().contains(q)) {
        return false;
      }
      return true;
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
    final subjects = <String>[];
    for (final t in all) {
      if (!subjects.contains(t.subject)) subjects.add(t.subject);
    }
    final labels = ['All', ...subjects];
    final ready = all.where((t) => !t.isCompleted && !t.isInProgress).length;
    final going = all.where((t) => t.isInProgress).length;
    final done = all.where((t) => t.isCompleted).length;
    final selected = _subject == null ? 0 : subjects.indexOf(_subject!) + 1;
    return Column(
      children: [
        ArtBanner(
          title: all.isEmpty
              ? 'Mock tests will appear here'
              : '${all.length - done} ${all.length - done == 1 ? 'test is' : 'tests are'} waiting for you',
          subtitle: 'Timed tests with instant scores and a full review.',
          art: ArtKind.exam,
          dark: true,
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 2, 18, 0),
          child: SearchField(
            hint: 'Search tests',
            onChanged: (v) => setState(() => _query = v),
          ),
        ),
        const SizedBox(height: 12),
        ChipRow(
          labels: [
            'All · ${all.length}',
            'Ready · $ready',
            'In progress · $going',
            'Completed · $done',
          ],
          selected: _status,
          onChanged: (i) => setState(() => _status = i),
        ),
        if (subjects.length > 1) ...[
          const SizedBox(height: 8),
          ChipRow(
            labels: labels,
            selected: selected < 0 ? 0 : selected,
            onChanged: (i) =>
                setState(() => _subject = i == 0 ? null : subjects[i - 1]),
          ),
        ],
        const SizedBox(height: 12),
        Expanded(
          child: tests.isEmpty
              ? EmptyState(
                  icon: LucideIcons.searchX,
                  title: 'No practice tests found',
                  message: _query.isNotEmpty || _subject != null
                      ? 'Try clearing your search or choosing another subject.'
                      : 'Please check back once new tests are published.',
                )
              : RefreshIndicator(
                  onRefresh: refresh,
                  child: ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(
                      18,
                      0,
                      18,
                      kNavClearance,
                    ),
                    itemCount: tests.length + 1,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, i) => i == tests.length
                        ? const _EndNote()
                        : FadeIn(
                            index: i.clamp(0, 4),
                            child: TestRow(
                              test: tests[i],
                              onTap: () =>
                                  TakeTestScreen.open(context, tests[i]),
                            ),
                          ),
                  ),
                ),
        ),
      ],
    );
  }
}

/// Friendly note under the list.
class _EndNote extends StatelessWidget {
  const _EndNote();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.only(top: 14),
      child: Column(
        children: [
          Illustration(ArtKind.books, size: 170),
          SizedBox(height: 6),
          Text(
            'No more tests right now',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: AppColors.text,
            ),
          ),
          SizedBox(height: 3),
          Text(
            'New tests will be added soon. Stay tuned!',
            style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
          ),
        ],
      ),
    );
  }
}
