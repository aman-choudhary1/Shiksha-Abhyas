import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'parent_bloc/parent_bloc.dart';
import 'parent_data.dart';

/// Parent view of a linked child's performance
/// (GET /api/parent/children/:studentId/report).
class ChildReportScreen extends StatelessWidget {
  const ChildReportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ParentData(
      builder: (context, d, refresh) {
        final child = d.selected;
        final report = d.report;
        if (child == null || report == null) {
          return NoChildState(onRefresh: refresh);
        }
        return RefreshIndicator(
          onRefresh: refresh,
          child: _content(context, d, child, report),
        );
      },
    );
  }

  Widget _content(
    BuildContext context,
    ParentLoadedState d,
    ChildInfo child,
    ChildReport r,
  ) {
    final details = [
      if (child.classLabel.isNotEmpty) child.classLabel,
      if (child.school.isNotEmpty) child.school,
      if (child.board != null && child.board!.isNotEmpty) child.board!,
    ].join(' · ');
    final subjects = r.subjects; // best average first
    final hasSubjects = subjects.isNotEmpty;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: kPagePadding,
      children: [
        if (d.children.length > 1) ...[
          SizedBox(
            height: 40,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: d.children.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, i) => FilterPill(
                d.children[i].name,
                selected: d.children[i].id == child.id,
                onTap: () => context.read<ParentBloc>().add(
                  SelectChildEvent(d.children[i].id),
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),
        ],
        FadeIn(
          child: InkCard(
            glow: AppColors.primary,
            child: Row(
              children: [
                ScoreRing(
                  r.avgPercentage,
                  size: 98,
                  thickness: 10,
                  color: AppColors.primary,
                  trackColor: Colors.white.withValues(alpha: 0.75),
                  textColor: AppColors.ink,
                ),
                const SizedBox(width: 18),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        child.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 20,
                          fontWeight: FontWeight.w700,
                          color: AppColors.ink,
                        ),
                      ),
                      if (details.isNotEmpty)
                        Text(
                          details,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textMuted,
                          ),
                        ),
                      if (child.rollNumber != null)
                        Text(
                          'Roll no ${child.rollNumber}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.textMuted,
                          ),
                        ),
                      const SizedBox(height: 12),
                      Wrap(
                        spacing: 20,
                        runSpacing: 6,
                        children: [
                          _InkStat('${r.completed}', 'Tests'),
                          _InkStat('${r.bestPercentage.round()}%', 'Best'),
                          _InkStat('${r.totalScore}', 'Total score'),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (!hasSubjects) ...[
          const SizedBox(height: 16),
          EmptyState(
            icon: LucideIcons.target,
            title: 'No tests taken yet',
            message:
                "${child.name.split(' ').first}'s subject scores will appear here after the first practice test.",
          ),
        ] else ...[
          if (subjects.length > 1) ...[
            const SizedBox(height: 14),
            FadeIn(
              index: 1,
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: _Insight(
                        'Strongest',
                        subjects.first,
                        AppColors.success,
                        LucideIcons.trendingUp,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: _Insight(
                        'Room to grow',
                        subjects.last,
                        AppColors.primary,
                        LucideIcons.sprout,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
          const SizedBox(height: 22),
          FadeIn(
            index: 2,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SectionHeader(
                  'Subject performance',
                  subtitle: 'Average score per subject',
                ),
                AppCard(
                  padding: const EdgeInsets.fromLTRB(8, 20, 16, 8),
                  child: _SubjectBars(subjects),
                ),
                const SizedBox(height: 12),
                AppCard(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 6,
                  ),
                  child: Column(
                    children: [
                      for (var i = 0; i < subjects.length; i++) ...[
                        if (i > 0) const Divider(height: 1),
                        _SubjectRow(subjects[i]),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
        if (r.recent.isNotEmpty) ...[
          const SizedBox(height: 22),
          const SectionHeader('Recent test attempts'),
          for (final t in r.recent) ...[
            _RecentRow(t),
            const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

class _InkStat extends StatelessWidget {
  const _InkStat(this.value, this.label);
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          style: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 21,
            fontWeight: FontWeight.w700,
            color: AppColors.ink,
          ),
        ),
        Text(
          label,
          style: const TextStyle(fontSize: 12, color: AppColors.textMuted),
        ),
      ],
    );
  }
}

class _Insight extends StatelessWidget {
  const _Insight(this.label, this.stat, this.color, this.icon);
  final String label;
  final SubjectStat stat;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Color.alphaBlend(color.withValues(alpha: 0.12), Colors.white),
        borderRadius: BorderRadius.circular(AppRadius.lg),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 15, color: color),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  label,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.small.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            stat.subject,
            style: AppText.h3.copyWith(fontSize: 15.5),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          Text('${formatPct(stat.avgPct)}% average', style: AppText.small),
        ],
      ),
    );
  }
}

class _SubjectRow extends StatelessWidget {
  const _SubjectRow(this.stat);
  final SubjectStat stat;

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(stat.subject);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: s.pastel,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(s.icon, size: 18, color: s.color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(stat.subject, style: AppText.h3.copyWith(fontSize: 14.5)),
                Text(
                  '${stat.attempts} attempt${stat.attempts == 1 ? '' : 's'} · best ${formatPct(stat.bestPct)}%',
                  style: AppText.small,
                ),
              ],
            ),
          ),
          Text(
            '${formatPct(stat.avgPct)}%',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: scoreColor(stat.avgPct),
            ),
          ),
        ],
      ),
    );
  }
}

class _SubjectBars extends StatelessWidget {
  const _SubjectBars(this.subjects);
  final List<SubjectStat> subjects;

  /// First word only, so labels fit under each bar.
  String _short(String s) {
    final w = s.split(' ').first;
    if (w.startsWith('Math')) return 'Maths';
    return w.length > 9 ? '${w.substring(0, 8)}.' : w;
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 200,
      child: BarChart(
        BarChartData(
          maxY: 100,
          alignment: BarChartAlignment.spaceAround,
          borderData: FlBorderData(show: false),
          gridData: FlGridData(
            drawVerticalLine: false,
            horizontalInterval: 50,
            getDrawingHorizontalLine: (_) => const FlLine(
              color: AppColors.border,
              strokeWidth: 1,
              dashArray: [4, 4],
            ),
          ),
          titlesData: FlTitlesData(
            topTitles: const AxisTitles(),
            rightTitles: const AxisTitles(),
            leftTitles: AxisTitles(
              sideTitles: SideTitles(
                showTitles: true,
                reservedSize: 36,
                interval: 50,
                getTitlesWidget: (v, _) => Text(
                  '${v.toInt()}%',
                  style: AppText.small.copyWith(fontSize: 10.5),
                ),
              ),
            ),
            bottomTitles: AxisTitles(
              sideTitles: SideTitles(
                showTitles: true,
                reservedSize: 44,
                getTitlesWidget: (v, _) {
                  final s = subjects[v.toInt()];
                  final style = subjectStyle(s.subject);
                  return Padding(
                    padding: const EdgeInsets.only(top: 8),
                    child: Column(
                      children: [
                        Icon(style.icon, size: 15, color: style.color),
                        const SizedBox(height: 3),
                        Text(
                          _short(s.subject),
                          style: AppText.small.copyWith(fontSize: 10.5),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ),
          ),
          barTouchData: BarTouchData(
            touchTooltipData: BarTouchTooltipData(
              getTooltipColor: (_) => AppColors.ink,
              getTooltipItem: (group, gi, rod, ri) => BarTooltipItem(
                '${formatPct(rod.toY)}%',
                const TextStyle(
                  color: Colors.white,
                  fontFamily: AppText.heading,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
          barGroups: [
            for (var i = 0; i < subjects.length; i++)
              BarChartGroupData(
                x: i,
                barRods: [
                  BarChartRodData(
                    toY: subjects[i].avgPct,
                    width: 26,
                    borderRadius: BorderRadius.circular(9),
                    color: subjectStyle(subjects[i].subject).color,
                    backDrawRodData: BackgroundBarChartRodData(
                      show: true,
                      toY: 100,
                      color: AppColors.bg,
                    ),
                  ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

class _RecentRow extends StatelessWidget {
  const _RecentRow(this.t);
  final TestResult t;

  @override
  Widget build(BuildContext context) {
    final s = subjectStyle(t.subject);
    return AppCard(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: s.pastel,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(s.icon, size: 21, color: s.color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t.title,
                  style: AppText.h3.copyWith(fontSize: 14.5),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  '${t.score}/${t.totalMarks} marks · ${formatShortDate(t.submittedAt)}',
                  style: AppText.small,
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          ScoreRing(
            t.percentage,
            size: 46,
            thickness: 5,
            color: scoreColor(t.percentage),
            fontSize: 11,
          ),
        ],
      ),
    );
  }
}
