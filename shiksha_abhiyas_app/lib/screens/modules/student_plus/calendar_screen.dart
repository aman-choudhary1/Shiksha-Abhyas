import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

/// School calendar: holidays, exams, meetings and events for each month.
class CalendarScreen extends StatefulWidget {
  const CalendarScreen({super.key});

  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  late DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);

  void _move(int by) =>
      setState(() => _month = DateTime(_month.year, _month.month + by));

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'School calendar',
      subtitle: 'Holidays, exams and events',
      child: AsyncPage<List<CalEvent>>(
        key: ValueKey(monthKey(_month)),
        message: 'Loading calendar…',
        load: () => PlusApi.calendar(monthKey(_month)),
        builder: (context, events, reload) {
          // Several things can fall on one day; the special ones win the colour.
          final marks = <String, Color>{};
          for (final e in events) {
            final isWeekly =
                e.title == 'Sunday' || e.title == 'Second Saturday';
            if (!marks.containsKey(e.date) || !isWeekly) {
              marks[e.date] = e.color;
            }
          }
          // One row per day, "Sunday" etc. only when nothing else is on.
          final byDay = <String, List<CalEvent>>{};
          for (final e in events) {
            byDay.putIfAbsent(e.date, () => []).add(e);
          }
          final rows = <CalEvent>[
            for (final list in byDay.values)
              ...list.where(
                (e) =>
                    list.length == 1 ||
                    !(e.title == 'Sunday' || e.title == 'Second Saturday'),
              ),
          ];
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              FadeIn(
                child: AppCard(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      MonthHeader(
                        month: _month,
                        onPrev: () => _move(-1),
                        onNext: () => _move(1),
                      ),
                      const SizedBox(height: 16),
                      MonthCalendar(month: _month, marks: marks),
                      const SizedBox(height: 14),
                      const Wrap(
                        spacing: 14,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        children: [
                          LegendDot(Color(0xFFF59E0B), 'Holiday'),
                          LegendDot(AppColors.primary, 'Event'),
                          LegendDot(AppColors.danger, 'Exam'),
                          LegendDot(Color(0xFF7C3AED), 'Meeting'),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              SectionHeader('${monthNames[_month.month - 1]} schedule'),
              if (rows.isEmpty)
                const EmptyState(
                  icon: LucideIcons.calendarDays,
                  title: 'A quiet month',
                  message: 'Nothing is scheduled for this month.',
                )
              else
                for (var i = 0; i < rows.length; i++) ...[
                  FadeIn(index: i.clamp(0, 5), child: _EventRow(rows[i])),
                  const SizedBox(height: 10),
                ],
            ],
          );
        },
      ),
    );
  }
}

class _EventRow extends StatelessWidget {
  const _EventRow(this.e);
  final CalEvent e;

  @override
  Widget build(BuildContext context) {
    final d = e.day;
    return TintCard(
      color: e.color,
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            width: 56,
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: BoxDecoration(
              color: e.color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              children: [
                Text(
                  d.day.toString().padLeft(2, '0'),
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 20,
                    fontWeight: FontWeight.w700,
                    color: e.color,
                  ),
                ),
                Text(
                  monthNames[d.month - 1].substring(0, 3),
                  style: AppText.small.copyWith(color: e.color),
                ),
              ],
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(e.title, style: AppText.h3.copyWith(fontSize: 15)),
                const SizedBox(height: 2),
                Text(weekdayShort[d.weekday - 1], style: AppText.small),
              ],
            ),
          ),
          AppBadge(e.kindLabel, color: e.color, icon: e.icon),
        ],
      ),
    );
  }
}
