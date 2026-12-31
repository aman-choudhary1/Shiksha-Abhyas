import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

const _filters = [
  (null, 'All'),
  ('homework', 'Homework'),
  ('indiscipline', 'Indiscipline Activity'),
  ('low_attendance', 'Low Attendance'),
  ('notice', 'Notices'),
  ('activity', 'Activities'),
];

/// Student Diary: homework, indiscipline activity, low attendance, notices
/// and activities.
/// Used as a tab, so it has no back button of its own.
class DiaryView extends StatefulWidget {
  const DiaryView({super.key, required this.childId});
  final int childId;

  @override
  State<DiaryView> createState() => _DiaryViewState();
}

class _DiaryViewState extends State<DiaryView> {
  String? _category;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 48,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: _filters.length,
            separatorBuilder: (_, _) => const SizedBox(width: 8),
            itemBuilder: (_, i) => Center(
              child: FilterPill(
                _filters[i].$2,
                selected: _category == _filters[i].$1,
                onTap: () => setState(() => _category = _filters[i].$1),
              ),
            ),
          ),
        ),
        Expanded(
          child: AsyncPage<List<DiaryEntry>>(
            key: ValueKey('${widget.childId}-$_category'),
            message: 'Opening the diary…',
            load: () => PlusApi.diary(widget.childId, _category),
            builder: (context, entries, reload) {
              if (entries.isEmpty) {
                return ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: const [
                    SizedBox(height: 40),
                    EmptyState(
                      icon: LucideIcons.bookOpen,
                      title: 'Nothing in the diary yet',
                      message: 'Homework, notices and updates from school will show up here.',
                    ),
                  ],
                );
              }
              final now = DateTime.now();
              String heading(DateTime d) {
                final today = DateTime(now.year, now.month, now.day);
                final diff = today
                    .difference(DateTime(d.year, d.month, d.day))
                    .inDays;
                if (diff == 0) return 'Today';
                if (diff == 1) return 'Yesterday';
                return '${weekdayShort[d.weekday - 1]}, ${prettyDate(d)}';
              }

              final children = <Widget>[];
              String? last;
              var n = 0;
              for (final e in entries) {
                final h = heading(e.date);
                if (h != last) {
                  children.add(
                    Padding(
                      padding: EdgeInsets.only(
                        top: last == null ? 0 : 12,
                        bottom: 10,
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            LucideIcons.calendarDays,
                            size: 15,
                            color: AppColors.primary,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            h,
                            style: AppText.label.copyWith(
                              color: AppColors.textMuted,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                  last = h;
                }
                children.add(
                  FadeIn(index: (n++).clamp(0, 5), child: _DiaryCard(e)),
                );
                children.add(const SizedBox(height: 10));
              }
              return ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: kPagePadding,
                children: children,
              );
            },
          ),
        ),
      ],
    );
  }
}

class _DiaryCard extends StatelessWidget {
  const _DiaryCard(this.e);
  final DiaryEntry e;

  @override
  Widget build(BuildContext context) {
    return WhiteCard(
      radius: 20,
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: e.color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(e.icon, size: 22, color: e.color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    AppBadge(e.categoryLabel, color: e.color),
                    if (e.subject != null)
                      AppBadge(e.subject!, color: AppColors.textMuted),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  e.title,
                  style: AppText.h3.copyWith(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (e.body != null) ...[
                  const SizedBox(height: 4),
                  Text(e.body!, style: AppText.bodyText.copyWith(height: 1.45)),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
