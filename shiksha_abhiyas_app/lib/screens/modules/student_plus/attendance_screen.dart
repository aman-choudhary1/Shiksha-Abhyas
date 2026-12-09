import 'package:flutter/material.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

const _holidayColor = Color(0xFFF59E0B);

/// Overall attendance, a month calendar and a tile per attendance type.
class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  late DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);

  void _move(int by) =>
      setState(() => _month = DateTime(_month.year, _month.month + by));

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final isThisMonth = _month.year == now.year && _month.month == now.month;
    return PlusPage(
      title: 'Attendance',
      subtitle: widget.childName,
      child: AsyncPage<MonthAttendance>(
        key: ValueKey('${widget.childId}-${monthKey(_month)}'),
        message: 'Loading attendance…',
        load: () => PlusApi.attendance(widget.childId, monthKey(_month)),
        builder: (context, data, reload) {
          final canPrev =
              data.firstMonth != null &&
              monthKey(_month).compareTo(data.firstMonth!) > 0;
          final marks = <String, Color>{
            for (final h in data.holidays.keys) h: _holidayColor,
            for (final d in data.days.entries) d.key: d.value.color,
          };
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              FadeIn(child: _OverallCard(data.overall)),
              const SizedBox(height: 20),
              const SectionHeader('Monthly attendance'),
              FadeIn(
                index: 1,
                child: AppCard(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      MonthHeader(
                        month: _month,
                        onPrev: canPrev ? () => _move(-1) : null,
                        onNext: isThisMonth ? null : () => _move(1),
                      ),
                      const SizedBox(height: 16),
                      MonthCalendar(
                        month: _month,
                        marks: marks,
                        onDay: (d) {
                          final key = dayKey(d);
                          final status = data.days[key];
                          final holiday = data.holidays[key];
                          plusSnack(
                            context,
                            status != null
                                ? '${prettyDate(d)}: ${status.label}'
                                : holiday != null
                                ? '${prettyDate(d)}: $holiday (holiday)'
                                : '${prettyDate(d)}: not marked',
                          );
                        },
                      ),
                      const SizedBox(height: 14),
                      Wrap(
                        spacing: 14,
                        runSpacing: 6,
                        alignment: WrapAlignment.center,
                        children: [
                          LegendDot(AttendanceStatus.present.color, 'Present'),
                          LegendDot(AttendanceStatus.absent.color, 'Absent'),
                          const LegendDot(_holidayColor, 'Holiday'),
                          LegendDot(AttendanceStatus.leave.color, 'Leave'),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              SectionHeader('${monthNames[_month.month - 1]} at a glance'),
              _StatGrid(summary: data.summary, holidays: data.holidays.length),
            ],
          );
        },
      ),
    );
  }
}

class _OverallCard extends StatelessWidget {
  const _OverallCard(this.s);
  final AttendanceSummary s;

  @override
  Widget build(BuildContext context) {
    final pct = s.percentage;
    return SoftCard(
      padding: const EdgeInsets.all(18),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Overall attendance', style: AppText.small),
                const SizedBox(height: 4),
                Text(
                  s.workingDays == 0
                      ? 'No days marked yet'
                      : '${s.presentDays}/${s.workingDays} days',
                  style: AppText.h1.copyWith(fontSize: 24),
                ),
                const SizedBox(height: 6),
                Text(
                  pct == null
                      ? 'Attendance will appear here once the school marks it.'
                      : pct >= 90
                      ? 'Wonderful regularity. Keep it up!'
                      : pct >= 75
                      ? 'Good going. Every day in class counts.'
                      : 'Let us aim for a few more school days.',
                  style: AppText.small,
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          ScoreRing(
            pct ?? 0,
            size: 84,
            thickness: 8,
            color: pct == null ? AppColors.border : AppColors.success,
            fontSize: 16,
          ),
        ],
      ),
    );
  }
}

class _StatGrid extends StatelessWidget {
  const _StatGrid({required this.summary, required this.holidays});
  final AttendanceSummary summary;
  final int holidays;

  @override
  Widget build(BuildContext context) {
    final total = summary.workingDays;
    final tiles = <Widget>[
      for (final st in AttendanceStatus.values)
        _StatTile(
          color: st.color,
          label: st.label,
          value: total == 0
              ? '—'
              : '${(summary.count(st) / total * 100).round()}%',
          caption: st.countedAs.isEmpty
              ? '${summary.count(st)} days'
              : '${summary.count(st)} days · ${st.countedAs}',
          pct: total == 0 ? 0 : summary.count(st) / total * 100,
        ),
      _StatTile(
        color: _holidayColor,
        label: 'Holidays',
        value: '$holidays days',
        caption: 'Incl. Sundays',
        pct: 100,
      ),
    ];
    return GridView(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: EdgeInsets.zero,
      gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(
        maxCrossAxisExtent: 230,
        mainAxisSpacing: 10,
        crossAxisSpacing: 10,
        mainAxisExtent: 76 + 24 * MediaQuery.textScalerOf(context).scale(1.0),
      ),
      children: [
        for (var i = 0; i < tiles.length; i++)
          FadeIn(index: i.clamp(0, 5), child: tiles[i]),
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile({
    required this.color,
    required this.label,
    required this.value,
    required this.caption,
    required this.pct,
  });
  final Color color;
  final String label;
  final String value;
  final String caption;
  final double pct;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.09),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 42,
            height: 42,
            child: CircularProgressIndicator(
              value: (pct / 100).clamp(0.0, 1.0),
              strokeWidth: 5,
              backgroundColor: color.withValues(alpha: 0.18),
              valueColor: AlwaysStoppedAnimation(color),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.label.copyWith(
                    color: AppColors.ink,
                    fontSize: 12.5,
                  ),
                ),
                Text(
                  value,
                  style: TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                    color: color,
                  ),
                ),
                Text(
                  caption,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.small.copyWith(fontSize: 10.5),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
