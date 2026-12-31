import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/dashboard/dashboard_screens.dart'
    show HeroDecor;
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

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
    final subjects = r.subjects; // best average first
    final hasSubjects = subjects.isNotEmpty;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(18, 0, 18, kNavClearance),
      children: [
        if (d.children.length > 1) ...[
          ChipRow(
            padding: EdgeInsets.zero,
            labels: [for (final c in d.children) c.name],
            selected: d.children
                .indexWhere((c) => c.id == child.id)
                .clamp(0, d.children.length - 1),
            onChanged: (i) => context.read<ParentBloc>().add(
              SelectChildEvent(d.children[i].id),
            ),
          ),
          const SizedBox(height: 14),
        ],
        FadeIn(
          child: _ReportHero(child: child, r: r),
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
          const SizedBox(height: 22),
          const _SectionTitle('By Subject', LucideIcons.chartColumn),
          const SizedBox(height: 10),
          FadeIn(
            index: 1,
            child: WhiteCard(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
              child: Column(
                children: [
                  for (final s in subjects)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(
                        children: [
                          Container(
                            width: 34,
                            height: 34,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: AppColors.tealTint,
                              borderRadius: BorderRadius.circular(11),
                            ),
                            child: const Icon(
                              LucideIcons.bookOpen,
                              size: 17,
                              color: AppColors.primary,
                            ),
                          ),
                          const SizedBox(width: 10),
                          SizedBox(
                            width: 86,
                            child: Text(
                              s.subject,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: AppText.heading,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.text,
                              ),
                            ),
                          ),
                          Expanded(
                            child: GradientBar(
                              s.avgPct,
                              subjectLook(s.subject).color,
                              height: 7,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 9,
                              vertical: 5,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.tealTint,
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Text(
                              '${formatPct(s.avgPct)}%',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.primaryDeep,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          if (subjects.length > 1) ...[
            const SizedBox(height: 12),
            FadeIn(
              index: 2,
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.tealTint,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Icon(
                      LucideIcons.sprout,
                      size: 20,
                      color: AppColors.primary,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Room to grow',
                            style: TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.text,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'A little practice in ${subjects.last.subject} '
                            'will lift the overall score. '
                            'Strongest so far: ${subjects.first.subject}.',
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.textMuted,
                              height: 1.4,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
        if (r.recent.isNotEmpty) ...[
          const SizedBox(height: 22),
          const _SectionTitle('Recent Test Attempts', LucideIcons.fileText),
          const SizedBox(height: 10),
          for (final t in r.recent) ...[
            _RecentRow(t),
            const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

class _RecentRow extends StatelessWidget {
  const _RecentRow(this.t);
  final TestResult t;

  @override
  Widget build(BuildContext context) {
    return WhiteCard(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          LetterTile(t.subject),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t.title,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.text,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  '${t.score}/${t.totalMarks} marks · ${formatShortDate(t.submittedAt)}',
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: AppColors.textMuted,
                  ),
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
            trackColor: AppColors.surface2,
            fontSize: 11,
          ),
        ],
      ),
    );
  }
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(this.text, this.icon);
  final String text;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Container(
          width: 28,
          height: 28,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.tealTint,
            borderRadius: BorderRadius.circular(9),
          ),
          child: Icon(icon, size: 16, color: AppColors.primary),
        ),
        const SizedBox(width: 9),
        Text(
          text,
          style: const TextStyle(
            fontFamily: AppText.heading,
            fontSize: 17,
            fontWeight: FontWeight.w800,
            color: AppColors.text,
          ),
        ),
      ],
    );
  }
}

/// Deep-teal summary: who the child is, average and best score.
class _ReportHero extends StatelessWidget {
  const _ReportHero({required this.child, required this.r});
  final ChildInfo child;
  final ChildReport r;

  @override
  Widget build(BuildContext context) {
    const soft = Color(0xCCFFFFFF);
    final board = child.board;
    final school = [
      if (child.school.isNotEmpty) child.school,
      if (board != null && board.isNotEmpty) board,
    ].join(' · ');
    Widget stat(IconData icon, Color color, Widget text) => Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Row(
        children: [
          Icon(icon, size: 15, color: color),
          const SizedBox(width: 6),
          Expanded(child: text),
        ],
      ),
    );
    TextStyle small([FontWeight w = FontWeight.w600]) =>
        TextStyle(fontSize: 12, fontWeight: w, color: soft);

    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        border: Border.all(
          color: const Color(0xFF7FE8D6).withValues(alpha: 0.45),
          width: 1.5,
        ),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0F766E), Color(0xFF0B4A47)],
        ),
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.28),
            blurRadius: 22,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Stack(
        children: [
          const Positioned.fill(child: CustomPaint(painter: HeroDecor())),
          LayoutBuilder(
            builder: (context, box) {
              final art =
                  box.maxWidth >= 330 &&
                  MediaQuery.textScalerOf(context).scale(10) < 12;
              return Stack(
                children: [
                  if (art)
                    const Positioned(
                      right: 6,
                      bottom: 6,
                      child: Illustration(
                        ArtKind.cap,
                        size: 104,
                        onDark: true,
                        blob: Color(0x1FFFFFFF),
                      ),
                    ),
                  Padding(
                    padding: EdgeInsets.fromLTRB(18, 18, art ? 112 : 18, 18),
                    child: IntrinsicHeight(
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Expanded(
                            flex: 11,
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  child.name,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontFamily: AppText.heading,
                                    fontSize: 18,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                    height: 1.2,
                                  ),
                                ),
                                if (child.classLabel.isNotEmpty) ...[
                                  const SizedBox(height: 4),
                                  Text(child.classLabel, style: small()),
                                ],
                                if (school.isNotEmpty) ...[
                                  const SizedBox(height: 8),
                                  Text(
                                    school,
                                    maxLines: 3,
                                    overflow: TextOverflow.ellipsis,
                                    style: small(FontWeight.w500),
                                  ),
                                ],
                              ],
                            ),
                          ),
                          Container(
                            width: 1,
                            margin: const EdgeInsets.symmetric(horizontal: 12),
                            color: const Color(0x33FFFFFF),
                          ),
                          Expanded(
                            flex: 10,
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('Average Score', style: small()),
                                Text(
                                  '${r.avgPercentage.round()}%',
                                  style: const TextStyle(
                                    fontFamily: AppText.heading,
                                    fontSize: 38,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                    height: 1.1,
                                  ),
                                ),
                                stat(
                                  LucideIcons.clipboardCheck,
                                  const Color(0xFF7FE8D6),
                                  Text(
                                    '${r.completed} Tests Done',
                                    style: small(),
                                  ),
                                ),
                                stat(
                                  LucideIcons.trophy,
                                  const Color(0xFFFFD84D),
                                  Text(
                                    'Best Score ${r.bestPercentage.round()}%',
                                    style: small(),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}
