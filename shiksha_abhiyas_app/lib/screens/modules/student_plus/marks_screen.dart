import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';
import 'result_pdf.dart';

String _classLabel(int c) => c == 0 ? 'Earlier results' : 'Class $c';

String _fmt(double v) =>
    v == v.roundToDouble() ? '${v.round()}' : v.toStringAsFixed(1);

/// Builds the result PDF and opens the share sheet (save, send, print).
Future<void> downloadResult(
  BuildContext context, {
  required int childId,
  required String childName,
  required ExamMarks exam,
}) async {
  try {
    final profile = await PlusApi.profile(childId);
    final bytes = await buildResultPdf(
      school: profile.school?.name ?? 'School',
      student: childName,
      classLabel: exam.classLevel == 0
          ? profile.student.classLabel
          : 'Class ${exam.classLevel}',
      admissionNo: profile.student.admissionNo,
      exam: exam,
    );
    await shareResultPdf(bytes, resultFileName(childName, exam));
  } catch (e) {
    if (context.mounted) {
      plusSnack(
        context,
        'Could not prepare the result. ${'$e'.replaceFirst('Exception: ', '')}',
      );
    }
  }
}

/// Pick a class, see its results, open one or download it as a PDF.
class MarksScreen extends StatefulWidget {
  const MarksScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  State<MarksScreen> createState() => _MarksScreenState();
}

class _MarksScreenState extends State<MarksScreen> {
  int? _class;
  String? _busy; // "class|exam" being prepared

  Future<void> _download(ExamMarks e) async {
    if (_busy != null) return;
    setState(() => _busy = '${e.classLevel}|${e.name}');
    await downloadResult(
      context,
      childId: widget.childId,
      childName: widget.childName,
      exam: e,
    );
    if (mounted) setState(() => _busy = null);
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Academic Performance',
      subtitle: widget.childName,
      child: AsyncPage<List<ExamMarks>>(
        message: 'Loading results…',
        load: () => PlusApi.marks(widget.childId),
        builder: (context, exams, reload) {
          if (exams.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 40),
                EmptyState(
                  icon: LucideIcons.chartColumn,
                  title: 'No results yet',
                  message: 'Exam results will appear here once the school adds them.',
                ),
              ],
            );
          }
          final classes = ({for (final e in exams) e.classLevel}.toList()
            ..sort((a, b) => b.compareTo(a)));
          final selected = classes.contains(_class) ? _class! : classes.first;
          final shown = exams.where((e) => e.classLevel == selected).toList();
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              _ClassPicker(
                classes: classes,
                selected: selected,
                onChanged: (c) => setState(() => _class = c),
              ),
              const SizedBox(height: 18),
              SectionHeader(
                'Marks & Grades',
                subtitle:
                    '${shown.length} ${shown.length == 1 ? 'result' : 'results'} in ${_classLabel(selected)}',
              ),
              for (var i = 0; i < shown.length; i++) ...[
                FadeIn(
                  index: i.clamp(0, 5),
                  child: _ResultCard(
                    exam: shown[i],
                    busy: _busy == '${shown[i].classLevel}|${shown[i].name}',
                    onOpen: () => Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => ResultDetailScreen(
                          childId: widget.childId,
                          childName: widget.childName,
                          exam: shown[i],
                        ),
                      ),
                    ),
                    onDownload: () => _download(shown[i]),
                  ),
                ),
                const SizedBox(height: 10),
              ],
            ],
          );
        },
      ),
    );
  }
}

/// The "Class 10 ⌄" box; tapping it lists the classes with results.
class _ClassPicker extends StatelessWidget {
  const _ClassPicker({
    required this.classes,
    required this.selected,
    required this.onChanged,
  });
  final List<int> classes;
  final int selected;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<int>(
      tooltip: 'Choose class',
      onSelected: onChanged,
      position: PopupMenuPosition.under,
      color: Colors.white,
      surfaceTintColor: Colors.transparent,
      elevation: 6,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      constraints: BoxConstraints(
        minWidth: MediaQuery.sizeOf(context).width - 32,
      ),
      itemBuilder: (_) => [
        for (final c in classes)
          PopupMenuItem<int>(
            value: c,
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    _classLabel(c),
                    style: AppText.h3.copyWith(
                      fontSize: 15,
                      color: c == selected
                          ? AppColors.primaryDeep
                          : AppColors.ink,
                    ),
                  ),
                ),
                if (c == classes.first)
                  const AppBadge('Current', color: AppColors.success),
                if (c == selected) ...[
                  const SizedBox(width: 8),
                  const Icon(
                    LucideIcons.check,
                    size: 18,
                    color: AppColors.primaryDeep,
                  ),
                ],
              ],
            ),
          ),
      ],
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            const Icon(
              LucideIcons.graduationCap,
              size: 20,
              color: AppColors.primary,
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(_classLabel(selected), style: AppText.h3)),
            const Icon(
              LucideIcons.chevronDown,
              size: 20,
              color: AppColors.textDim,
            ),
          ],
        ),
      ),
    );
  }
}

class _ResultCard extends StatelessWidget {
  const _ResultCard({
    required this.exam,
    required this.busy,
    required this.onOpen,
    required this.onDownload,
  });
  final ExamMarks exam;
  final bool busy;
  final VoidCallback onOpen;
  final VoidCallback onDownload;

  @override
  Widget build(BuildContext context) {
    final color = plusAccent('Academic Performance');
    return TintCard(
      color: color,
      onTap: onOpen,
      padding: const EdgeInsets.fromLTRB(12, 12, 6, 12),
      child: Row(
        children: [
          IconBubble(LucideIcons.table, color, size: 46),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(exam.name, style: AppText.h3.copyWith(fontSize: 15.5)),
                Text(
                  [
                    'Marks & Grades',
                    if (exam.date != null) prettyDate(exam.date!),
                  ].join(' · '),
                  style: AppText.small,
                ),
                const SizedBox(height: 6),
                AppBadge(
                  '${exam.percentage.round()}%',
                  color: scoreColor(exam.percentage),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Download result',
            onPressed: busy ? null : onDownload,
            icon: busy
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2.4),
                  )
                : Icon(LucideIcons.download, size: 21, color: color),
          ),
          Container(
            width: 30,
            height: 30,
            decoration: const BoxDecoration(
              color: AppColors.danger,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              LucideIcons.chevronRight,
              size: 17,
              color: Colors.white,
            ),
          ),
          const SizedBox(width: 6),
        ],
      ),
    );
  }
}

/// One result: total, every subject, and a Download result button.
class ResultDetailScreen extends StatefulWidget {
  const ResultDetailScreen({
    super.key,
    required this.childId,
    required this.childName,
    required this.exam,
  });
  final int childId;
  final String childName;
  final ExamMarks exam;

  @override
  State<ResultDetailScreen> createState() => _ResultDetailScreenState();
}

class _ResultDetailScreenState extends State<ResultDetailScreen> {
  bool _busy = false;

  Future<void> _download() async {
    if (_busy) return;
    setState(() => _busy = true);
    await downloadResult(
      context,
      childId: widget.childId,
      childName: widget.childName,
      exam: widget.exam,
    );
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final e = widget.exam;
    final sorted = [...e.subjects]
      ..sort((a, b) => b.percentage.compareTo(a.percentage));
    return PlusPage(
      title: e.name,
      subtitle: '${_classLabel(e.classLevel)} · ${widget.childName}',
      child: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
              children: [
                FadeIn(
                  child: SoftCard(
                    padding: const EdgeInsets.all(18),
                    child: Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Total marks', style: AppText.small),
                              const SizedBox(height: 4),
                              Text(
                                '${_fmt(e.obtained)} / ${_fmt(e.max)}',
                                style: AppText.h1.copyWith(fontSize: 26),
                              ),
                              if (e.date != null) ...[
                                const SizedBox(height: 4),
                                Text(prettyDate(e.date!), style: AppText.small),
                              ],
                            ],
                          ),
                        ),
                        ScoreRing(
                          e.percentage,
                          size: 86,
                          thickness: 8,
                          color: scoreColor(e.percentage),
                          fontSize: 16,
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                if (sorted.length > 1)
                  FadeIn(
                    index: 1,
                    child: TintCard(
                      color: AppColors.primary,
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          const Icon(
                            LucideIcons.sparkles,
                            size: 18,
                            color: AppColors.primaryDeep,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Shining in ${sorted.first.subject} (${sorted.first.percentage.round()}%).',
                              style: AppText.small.copyWith(
                                color: AppColors.ink,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                const SizedBox(height: 16),
                const SectionHeader('Subjects'),
                for (var i = 0; i < e.subjects.length; i++) ...[
                  FadeIn(
                    index: i.clamp(0, 5),
                    child: _SubjectRow(e.subjects[i]),
                  ),
                  const SizedBox(height: 10),
                ],
              ],
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              8,
              16,
              14 + MediaQuery.paddingOf(context).bottom,
            ),
            child: GradientButton(
              label: _busy ? 'Preparing…' : 'Download result',
              icon: LucideIcons.download,
              loading: _busy,
              onPressed: _download,
            ),
          ),
        ],
      ),
    );
  }
}

class _SubjectRow extends StatelessWidget {
  const _SubjectRow(this.s);
  final SubjectMark s;

  @override
  Widget build(BuildContext context) {
    final style = subjectStyle(s.subject);
    final color = scoreColor(s.percentage);
    return TintCard(
      color: style.color,
      padding: const EdgeInsets.all(14),
      child: Column(
        children: [
          Row(
            children: [
              IconBubble(style.icon, style.color, size: 38),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  s.subject,
                  style: AppText.h3.copyWith(fontSize: 15),
                ),
              ),
              Text(
                '${_fmt(s.obtained)}/${_fmt(s.max)}',
                style: AppText.label.copyWith(color: AppColors.ink),
              ),
              if (s.grade != null) ...[
                const SizedBox(width: 8),
                AppBadge(s.grade!, color: color),
              ],
            ],
          ),
          const SizedBox(height: 10),
          ScoreBar(s.percentage, color: color, height: 7),
        ],
      ),
    );
  }
}
