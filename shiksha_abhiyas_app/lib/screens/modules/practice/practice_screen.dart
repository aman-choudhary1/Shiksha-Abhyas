import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'practice_session.dart';

/// One topic of a subject (`GET /<role>/practice/overview`).
class PracticeTopic {
  const PracticeTopic(this.name, this.total);
  final String name;
  final int total;
}

class PracticeSubject {
  const PracticeSubject({
    required this.id,
    required this.name,
    required this.total,
    required this.attempted,
    required this.wrong,
    required this.topics,
  });
  final int id;
  final String name;
  final int total;
  final int attempted;
  final int wrong;
  final List<PracticeTopic> topics;

  factory PracticeSubject.fromJson(Map<String, dynamic> j) => PracticeSubject(
    id: int.parse('${j['subject_id']}'),
    name: '${j['subject']}',
    total: int.tryParse('${j['total']}') ?? 0,
    attempted: int.tryParse('${j['attempted']}') ?? 0,
    wrong: int.tryParse('${j['wrong']}') ?? 0,
    topics: [
      for (final t in (j['topics'] as List? ?? const []))
        PracticeTopic('${t['topic']}', int.tryParse('${t['total']}') ?? 0),
    ],
  );
}

/// Practice tab: no timer, every answer is checked at once, with an
/// explanation. Pick a subject or topic, or revise the wrong questions.
class PracticeScreen extends StatefulWidget {
  const PracticeScreen({super.key, required this.role});
  final UserRole role;

  @override
  State<PracticeScreen> createState() => _PracticeScreenState();
}

class _PracticeScreenState extends State<PracticeScreen> {
  static const _sizes = [10, 20, 30];

  List<PracticeSubject> _subjects = const [];
  int _wrongTotal = 0;
  bool _loading = true;
  String? _error;
  int _size = 10;
  String _query = '';
  String _starting = '';
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await ApiService().get(
        ApiConfig.practiceOverview(widget.role.apiName),
      );
      final data = res['data'] as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _subjects = [
          for (final s in data['subjects'] as List)
            PracticeSubject.fromJson(s as Map<String, dynamic>),
        ];
        _wrongTotal = int.tryParse('${data['wrongTotal']}') ?? 0;
        _error = null;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e'.replaceFirst('Exception: ', '');
        _loading = false;
      });
    }
  }

  /// Loads a set of questions and opens the practice session.
  Future<void> _start(
    String id,
    String title,
    Map<String, String> query,
  ) async {
    if (_starting.isNotEmpty) return;
    setState(() => _starting = id);
    try {
      final params = Uri(queryParameters: {'limit': '$_size', ...query}).query;
      final res = await ApiService().get(
        '${ApiConfig.practiceQuestions(widget.role.apiName)}?$params',
      );
      final questions = [
        for (final q in res['data']['questions'] as List)
          Question.fromJson(q as Map<String, dynamic>),
      ];
      if (!mounted) return;
      if (questions.isEmpty) {
        _toast('No questions available here right now.');
        return;
      }
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => PracticeSession(
            role: widget.role,
            title: title,
            questions: questions,
            onAgain: () => _start(id, title, query),
          ),
        ),
      );
      if (mounted) _load();
    } catch (e) {
      if (mounted) _toast('$e'.replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _starting = '');
    }
  }

  void _toast(String text) =>
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));

  List<PracticeSubject> get _visible {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return _subjects;
    return _subjects
        .where(
          (s) =>
              s.name.toLowerCase().contains(q) ||
              s.topics.any((t) => t.name.toLowerCase().contains(q)),
        )
        .toList();
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const LoadingView();
    if (_error != null) {
      return ErrorState(
        message: _error!,
        onAction: () {
          setState(() => _loading = true);
          _load();
        },
      );
    }
    final visible = _visible;
    final q = _query.trim().toLowerCase();
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(18, 4, 18, kNavClearance),
        children: [
          const ArtBanner(
            title: 'A little practice every day',
            subtitle:
                'No timer pressure. Get instant results with answer review.',
            art: ArtKind.target,
            dark: true,
            chips: ['Practice', 'Instant Score', 'Detailed Review'],
            padding: EdgeInsets.only(bottom: 16),
          ),
          SegmentedTabs(
            labels: ['By Topic', 'Wrong Questions · $_wrongTotal'],
            selected: _tab,
            onChanged: (i) => setState(() => _tab = i),
          ),
          const SizedBox(height: 18),
          if (_tab == 1) ...[
            _WrongCard(
              count: _wrongTotal,
              size: _size,
              loading: _starting == 'wrong',
              onStart: () => _start('wrong', 'Revising wrong questions', {
                'mode': 'wrong',
              }),
            ),
            const SizedBox(height: 16),
          ],
          const Text(
            'Questions per round',
            style: TextStyle(
              fontFamily: AppText.heading,
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: AppColors.text,
            ),
          ),
          const SizedBox(height: 10),
          SegmentedTabs(
            labels: [for (final n in _sizes) '$n'],
            selected: _sizes.indexOf(_size),
            onChanged: (i) => setState(() => _size = _sizes[i]),
          ),
          if (_tab == 0) ...[
            const SizedBox(height: 14),
            SearchField(
              hint: 'Search subject or topic',
              onChanged: (v) => setState(() => _query = v),
            ),
            const SizedBox(height: 16),
            if (_subjects.isEmpty)
              const EmptyState(
                icon: LucideIcons.bookOpenCheck,
                title: 'No questions yet',
                message: 'Practice opens as soon as questions are added.',
              )
            else if (visible.isEmpty)
              const EmptyState(
                icon: LucideIcons.searchX,
                title: 'No match',
                message: 'Try a different search.',
              )
            else
              for (final s in visible) ...[
                _SubjectCard(
                  subject: s,
                  // Searching a topic narrows the chips to the matching ones.
                  topics: q.isNotEmpty && !s.name.toLowerCase().contains(q)
                      ? s.topics
                            .where((t) => t.name.toLowerCase().contains(q))
                            .toList()
                      : s.topics,
                  starting: _starting,
                  onStart: _start,
                ),
                const SizedBox(height: 14),
              ],
          ],
        ],
      ),
    );
  }
}

class _WrongCard extends StatelessWidget {
  const _WrongCard({
    required this.count,
    required this.size,
    required this.loading,
    required this.onStart,
  });
  final int count;
  final int size;
  final bool loading;
  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) {
    final has = count > 0;
    return WhiteCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: has ? const Color(0xFFFDE4E7) : AppColors.tealTint,
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  has ? LucideIcons.target : LucideIcons.circleCheck,
                  size: 21,
                  color: has ? AppColors.rose : AppColors.primary,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Revise your wrong questions',
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: AppColors.text,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      has
                          ? '$count question${count > 1 ? 's' : ''} to fix. Answer one correctly and it leaves this list.'
                          : 'Nothing to revise. Questions you get wrong will appear here.',
                      style: const TextStyle(
                        fontSize: 12,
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
          if (has) ...[
            const SizedBox(height: 14),
            GradientButton(
              label: loading
                  ? 'Loading…'
                  : 'Revise ${count < size ? count : size}',
              icon: LucideIcons.play,
              onPressed: loading ? null : onStart,
              height: 48,
            ),
          ],
        ],
      ),
    );
  }
}

class _SubjectCard extends StatelessWidget {
  const _SubjectCard({
    required this.subject,
    required this.topics,
    required this.starting,
    required this.onStart,
  });
  final PracticeSubject subject;
  final List<PracticeTopic> topics;
  final String starting;
  final Future<void> Function(String id, String title, Map<String, String> q)
  onStart;

  @override
  Widget build(BuildContext context) {
    final s = subject;
    final id = 's${s.id}';
    final busy = starting.isNotEmpty;
    final progress = s.total == 0 ? 0.0 : s.attempted / s.total;
    final style = subjectStyle(s.name);
    return WhiteCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 50,
                height: 50,
                decoration: BoxDecoration(
                  color: AppColors.tint(style.color, 0.14),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Icon(style.icon, size: 24, color: style.color),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(s.name, style: AppText.h3.copyWith(fontSize: 15.5)),
                    const SizedBox(height: 3),
                    Wrap(
                      spacing: 12,
                      runSpacing: 2,
                      children: [
                        _Stat(LucideIcons.fileText, '${s.total} Questions'),
                        _Stat(
                          LucideIcons.circleCheck,
                          '${s.attempted} Attempted',
                          color: AppColors.success,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: AppColors.tealTint,
                  borderRadius: BorderRadius.circular(99),
                ),
                child: Text(
                  '${(progress * 100).round()}%',
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: AppColors.primaryDeep,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          GradientBar(progress * 100, style.color),
          if (topics.isNotEmpty) ...[
            const SizedBox(height: 12),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final t in topics)
                  ActionChip(
                    onPressed: busy
                        ? null
                        : () => onStart('$id:${t.name}', t.name, {
                            'mode': 'topic',
                            'subject_id': '${s.id}',
                            'topic': t.name,
                          }),
                    label: Text('${t.name} · ${t.total}'),
                    backgroundColor: Colors.white,
                    side: const BorderSide(color: AppColors.border),
                    shape: const StadiumBorder(),
                    visualDensity: VisualDensity.compact,
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    labelStyle: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primaryDeep,
                    ),
                  ),
              ],
            ),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: GradientButton(
                  label: starting == id ? 'Loading…' : 'Practise',
                  icon: LucideIcons.play,
                  height: 42,
                  onPressed: busy
                      ? null
                      : () => onStart(id, s.name, {
                          'mode': 'topic',
                          'subject_id': '${s.id}',
                        }),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: s.wrong > 0
                    ? OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 42),
                          padding: const EdgeInsets.symmetric(horizontal: 10),
                          shape: const StadiumBorder(),
                          side: const BorderSide(color: AppColors.border),
                        ),
                        onPressed: busy
                            ? null
                            : () => onStart(
                                'w${s.id}',
                                'Wrong questions · ${s.name}',
                                {'mode': 'wrong', 'subject_id': '${s.id}'},
                              ),
                        icon: const Icon(LucideIcons.rotateCcw, size: 14),
                        label: FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text('Review Wrong (${s.wrong})', maxLines: 1),
                        ),
                      )
                    : Container(
                        height: 42,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: AppColors.tealTint,
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              LucideIcons.circleCheck,
                              size: 14,
                              color: AppColors.primary,
                            ),
                            SizedBox(width: 6),
                            Text(
                              'No mistakes yet!',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.primaryDeep,
                              ),
                            ),
                          ],
                        ),
                      ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat(this.icon, this.text, {this.color = AppColors.textDim});
  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12, color: color),
        const SizedBox(width: 4),
        Text(text, style: AppText.small.copyWith(fontSize: 11.5)),
      ],
    );
  }
}
