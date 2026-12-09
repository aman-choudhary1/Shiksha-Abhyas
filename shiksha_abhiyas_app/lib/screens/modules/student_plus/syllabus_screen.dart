import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

/// "2026-27": the school year runs from April to March.
String _session(DateTime now) {
  final start = now.month >= 4 ? now.year : now.year - 1;
  return '$start-${((start + 1) % 100).toString().padLeft(2, '0')}';
}

/// What will be taught: subjects, their units and topics, in order.
class SyllabusScreen extends StatefulWidget {
  const SyllabusScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  State<SyllabusScreen> createState() => _SyllabusScreenState();
}

class _SyllabusScreenState extends State<SyllabusScreen> {
  int _subject = 0;
  String? _term; // null = all terms
  final Set<String> _open = {}; // unit keys that were opened by hand
  final Set<String> _closed = {}; // unit keys that were closed by hand

  String _key(SyllabusSubject s, SyllabusUnit u) => '${s.subject}|${u.number}';

  bool _isOpen(SyllabusSubject s, SyllabusUnit u, int index) {
    final k = _key(s, u);
    if (_open.contains(k)) return true;
    if (_closed.contains(k)) return false;
    return index == 0; // the first unit starts open
  }

  void _toggle(SyllabusSubject s, SyllabusUnit u, int index) {
    final k = _key(s, u);
    final now = _isOpen(s, u, index);
    setState(() {
      _open.remove(k);
      _closed.remove(k);
      (now ? _closed : _open).add(k);
    });
  }

  void _setAll(SyllabusSubject s, List<SyllabusUnit> units, bool open) {
    setState(() {
      for (final u in units) {
        final k = _key(s, u);
        _open.remove(k);
        _closed.remove(k);
        (open ? _open : _closed).add(k);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Syllabus',
      subtitle: widget.childName,
      child: AsyncPage<SyllabusData>(
        message: 'Loading syllabus…',
        load: () => PlusApi.syllabus(widget.childId),
        builder: (context, data, reload) {
          if (data.subjects.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 40),
                EmptyState(
                  icon: LucideIcons.bookOpenText,
                  title: 'Syllabus is on its way',
                  message: 'The school has not added the syllabus for this class yet.',
                ),
              ],
            );
          }
          final subjects = data.subjects;
          final s = subjects[_subject.clamp(0, subjects.length - 1)];
          final style = subjectStyle(s.subject);
          final terms = ({
            for (final u in s.units)
              if (u.term != null) u.term!,
          }.toList()..sort());
          final term = terms.contains(_term) ? _term : null;
          final units = [
            for (final u in s.units)
              if (term == null || u.term == term) u,
          ];
          final allOpen =
              units.isNotEmpty &&
              [for (var i = 0; i < units.length; i++) _isOpen(s, units[i], i)]
                  .every((o) => o);

          final totalUnits = subjects.fold<int>(
            0,
            (a, e) => a + e.units.length,
          );
          final totalTopics = subjects.fold<int>(
            0,
            (a, e) => a + e.units.fold<int>(0, (b, u) => b + u.topics.length),
          );

          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              // Where we are: class, session and how much there is.
              FadeIn(
                child: TintCard(
                  color: AppColors.primary,
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            data.classLevel == null
                                ? 'Syllabus'
                                : 'Class ${data.classLevel}',
                            style: AppText.h2,
                          ),
                          const SizedBox(width: 8),
                          Text('·', style: AppText.h2),
                          const SizedBox(width: 8),
                          Text(_session(DateTime.now()), style: AppText.h2),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          _Stat(
                            LucideIcons.bookCopy,
                            '${subjects.length}',
                            'Subjects',
                          ),
                          _Stat(LucideIcons.layers, '$totalUnits', 'Units'),
                          _Stat(
                            LucideIcons.listChecks,
                            '$totalTopics',
                            'Topics',
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 18),
              Text('Subject', style: AppText.label),
              const SizedBox(height: 10),
              SizedBox(
                height: 96,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  clipBehavior: Clip.none,
                  itemCount: subjects.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 10),
                  itemBuilder: (_, i) => _SubjectChip(
                    subject: subjects[i],
                    selected: i == _subject,
                    onTap: () => setState(() {
                      _subject = i;
                      _term = null;
                    }),
                  ),
                ),
              ),
              if (terms.length > 1) ...[
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    FilterPill(
                      'All terms',
                      selected: term == null,
                      onTap: () => setState(() => _term = null),
                    ),
                    for (final t in terms)
                      FilterPill(
                        t,
                        selected: term == t,
                        onTap: () => setState(() => _term = t),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 18),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      '${s.subject} · ${units.length} ${units.length == 1 ? 'unit' : 'units'}',
                      style: AppText.h3,
                    ),
                  ),
                  TextButton.icon(
                    onPressed: () => _setAll(s, units, !allOpen),
                    icon: Icon(
                      allOpen
                          ? LucideIcons.chevronsDownUp
                          : LucideIcons.chevronsUpDown,
                      size: 17,
                    ),
                    label: Text(allOpen ? 'Collapse all' : 'Expand all'),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              for (var i = 0; i < units.length; i++)
                FadeIn(
                  index: i.clamp(0, 5),
                  child: _UnitRow(
                    key: ValueKey('${s.subject}-${units[i].number}'),
                    unit: units[i],
                    color: style.color,
                    first: i == 0,
                    last: i == units.length - 1,
                    open: _isOpen(s, units[i], i),
                    onToggle: () => _toggle(s, units[i], i),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.icon, this.value, this.label);
  final IconData icon;
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Row(
        children: [
          IconBubble(icon, AppColors.primaryDeep, size: 34),
          const SizedBox(width: 8),
          Flexible(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: AppText.h3.copyWith(fontSize: 17, height: 1.1),
                ),
                Text(
                  label,
                  style: AppText.small.copyWith(fontSize: 11),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _SubjectChip extends StatelessWidget {
  const _SubjectChip({
    required this.subject,
    required this.selected,
    required this.onTap,
  });
  final SyllabusSubject subject;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final style = subjectStyle(subject.subject);
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        width: 118,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: selected
              ? Color.alphaBlend(
                  style.color.withValues(alpha: 0.16),
                  Colors.white,
                )
              : Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: selected ? style.color : AppColors.border,
            width: selected ? 1.8 : 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Icon(style.icon, size: 22, color: style.color),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  subject.subject,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppText.label.copyWith(
                    color: AppColors.ink,
                    fontSize: 13,
                  ),
                ),
                Text(
                  '${subject.units.length} ${subject.units.length == 1 ? 'unit' : 'units'}',
                  style: AppText.small.copyWith(fontSize: 11),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// One unit on a vertical timeline: number, title, term and its topics.
class _UnitRow extends StatelessWidget {
  const _UnitRow({
    super.key,
    required this.unit,
    required this.color,
    required this.first,
    required this.last,
    required this.open,
    required this.onToggle,
  });
  final SyllabusUnit unit;
  final Color color;
  final bool first;
  final bool last;
  final bool open;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Timeline: a numbered circle with a line to the next unit.
          SizedBox(
            width: 38,
            child: Column(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: color,
                    shape: BoxShape.circle,
                  ),
                  child: Text(
                    '${unit.number}',
                    style: const TextStyle(
                      fontFamily: AppText.heading,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
                  ),
                ),
                if (!last)
                  Expanded(
                    child: Container(
                      width: 2,
                      color: color.withValues(alpha: 0.25),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(bottom: last ? 0 : 12),
              child: TintCard(
                color: color,
                onTap: onToggle,
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            unit.title,
                            style: AppText.h3.copyWith(fontSize: 15),
                          ),
                        ),
                        AnimatedRotation(
                          turns: open ? 0.5 : 0,
                          duration: const Duration(milliseconds: 200),
                          child: Icon(
                            LucideIcons.chevronDown,
                            size: 20,
                            color: color,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        if (unit.term != null)
                          AppBadge(unit.term!, color: color),
                        AppBadge(
                          '${unit.topics.length} ${unit.topics.length == 1 ? 'topic' : 'topics'}',
                          color: AppColors.textMuted,
                        ),
                      ],
                    ),
                    AnimatedSize(
                      duration: const Duration(milliseconds: 220),
                      alignment: Alignment.topCenter,
                      curve: Curves.easeOut,
                      child: open && unit.topics.isNotEmpty
                          ? Padding(
                              padding: const EdgeInsets.only(top: 12),
                              child: Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    for (var i = 0; i < unit.topics.length; i++)
                                      Padding(
                                        padding: EdgeInsets.only(
                                          bottom: i == unit.topics.length - 1
                                              ? 0
                                              : 10,
                                        ),
                                        child: Row(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            SizedBox(
                                              width: 24,
                                              child: Text(
                                                '${i + 1}.',
                                                style: AppText.small.copyWith(
                                                  color: color,
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 13,
                                                ),
                                              ),
                                            ),
                                            Expanded(
                                              child: Text(
                                                unit.topics[i],
                                                style: AppText.bodyText
                                                    .copyWith(
                                                      color: AppColors.ink,
                                                      fontSize: 14,
                                                    ),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            )
                          : const SizedBox(width: double.infinity),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
