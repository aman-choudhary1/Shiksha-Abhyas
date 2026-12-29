import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../../../models/models.dart';
import 'attempt_bloc/attempt_bloc.dart';

/// The result card PDF, the same design as the web app's "Download result".
///
/// The pdf package cannot shape Hindi, so every block of the card (header,
/// score, tables, each question) is drawn here with Flutter's own text engine
/// and placed into the PDF as a picture. That is fast, works the same on every
/// phone and keeps the Hindi correct.

const _ink = Color(0xFF1E293B);
const _muted = Color(0xFF64748B);
const _faint = Color(0xFF94A3B8);
const _line = Color(0xFFE2E8F0);
const _brand = Color(0xFF3F3D8F);
const _accent = Color(0xFF5F63EA);
const _good = Color(0xFF047857);
const _bad = Color(0xFFBE123C);
const _width = 560.0; // logical pixels of one page's content

/// Most wrong + skipped questions listed with solutions in one PDF. A whole
/// paper of hundreds of skipped questions would be a 70 page file.
const _maxListed = 60;

const _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', //
];

String _date(DateTime? d) {
  if (d == null) return '—';
  final h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  final m = d.minute.toString().padLeft(2, '0');
  return '${d.day} ${_months[d.month - 1]} ${d.year}, $h:$m ${d.hour < 12 ? 'am' : 'pm'}';
}

String _duration(int sec) {
  final s = sec < 0 ? 0 : sec;
  final h = s ~/ 3600;
  final m = (s % 3600) ~/ 60;
  if (h > 0) return '${h}h ${m}m';
  return m > 0 ? '${m}m ${s % 60}s' : '${s % 60}s';
}

String _status(ReviewItem r) =>
    r.skipped ? 'skipped' : (r.correct ? 'correct' : 'wrong');

const _statusText = {
  'correct': 'Correct',
  'wrong': 'Wrong',
  'skipped': 'Skipped',
};

class _Tally {
  _Tally(this.name, [this.subject = '']);
  final String name, subject;
  int total = 0, correct = 0, wrong = 0, skipped = 0;
  int get pct => total == 0 ? 0 : (correct / total * 100).round();

  void add(String status) {
    total++;
    if (status == 'correct') correct++;
    if (status == 'wrong') wrong++;
    if (status == 'skipped') skipped++;
  }
}

(String, String, Color) _grade(int pct) {
  if (pct >= 80) return ('Excellent', 'उत्कृष्ट', _good);
  if (pct >= 60) return ('Good', 'अच्छा', _good);
  if (pct >= 40) return ('Average', 'औसत', _brand);
  return ('Needs practice', 'और अभ्यास करें', _bad);
}

/// ---- small building blocks -------------------------------------------------

TextStyle _t(
  double size, {
  Color color = _ink,
  FontWeight weight = FontWeight.w400,
  double? spacing,
}) => TextStyle(
  fontSize: size,
  color: color,
  fontWeight: weight,
  letterSpacing: spacing,
  height: 1.5,
);

/// English line with the Hindi line under it, like the web card.
Widget _both(String? en, String? hi, {FontWeight weight = FontWeight.w400}) {
  final hasEn = en != null && en.isNotEmpty;
  final hasHi = hi != null && hi.isNotEmpty;
  return Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (hasEn) Text(en, style: _t(12.5, weight: weight)),
      if (hasHi)
        Padding(
          padding: EdgeInsets.only(top: hasEn ? 2 : 0),
          child: Text(
            hi,
            style: _t(12.5, weight: weight, color: const Color(0xFF475569)),
          ),
        ),
    ],
  );
}

Widget _heading(String text) => Padding(
  padding: const EdgeInsets.only(top: 22, bottom: 8),
  child: Row(
    children: [
      Flexible(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            text,
            maxLines: 1,
            style: _t(14, color: _brand, weight: FontWeight.w700),
          ),
        ),
      ),
      const SizedBox(width: 8),
      const Expanded(child: Divider(height: 1, color: _line)),
    ],
  ),
);

Widget _box(String value, String label, double w) => Container(
  width: w,
  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
  decoration: BoxDecoration(
    border: Border.all(color: _line),
    borderRadius: BorderRadius.circular(10),
  ),
  child: Column(
    children: [
      Text(value, style: _t(16, weight: FontWeight.w700)),
      Text(label.toUpperCase(), style: _t(10.5, color: _muted, spacing: .5)),
    ],
  ),
);

Widget _cell(
  String text,
  int flex, {
  Color color = _ink,
  FontWeight weight = FontWeight.w400,
  double size = 12.5,
  TextAlign align = TextAlign.left,
}) => Expanded(
  flex: flex,
  child: Text(
    text,
    textAlign: align,
    style: _t(size, color: color, weight: weight),
  ),
);

/// ---- the card ---------------------------------------------------------------

/// Every block of the card, top to bottom. Each is drawn on its own so the PDF
/// can break pages between them, never through a question.
List<Widget> buildCardBlocks(
  ExamResult r, {
  String? title,
  String? name,
  DateTime? now,
}) {
  final rows = r.review;
  final testTitle = title ?? r.title ?? 'Test';
  final pct = r.percentage.round();
  final (gLabel, gHi, gColor) = _grade(pct);

  final subjects = <String, _Tally>{};
  final topics = <String, _Tally>{};
  var correct = 0, wrong = 0, skipped = 0;
  for (final x in rows) {
    final st = _status(x);
    if (st == 'correct') correct++;
    if (st == 'wrong') wrong++;
    if (st == 'skipped') skipped++;
    final sName = x.subject ?? 'Other';
    subjects.putIfAbsent(sName, () => _Tally(sName)).add(st);
    if (x.topic != null) {
      topics
          .putIfAbsent('$sName::${x.topic}', () => _Tally(x.topic!, sName))
          .add(st);
    }
  }
  final attempted = correct + wrong;
  final accuracy = attempted == 0 ? 0 : (correct / attempted * 100).round();

  final list = topics.values.toList();
  final weak = list.where((t) => t.total >= 2 && t.pct < 50).toList()
    ..sort((a, b) => a.pct != b.pct ? a.pct - b.pct : b.total - a.total);
  final strong = list.where((t) => t.total >= 2 && t.pct >= 75).toList()
    ..sort((a, b) => a.pct != b.pct ? b.pct - a.pct : b.total - a.total);

  final change = r.previousPercentage == null
      ? null
      : pct - r.previousPercentage!.round();
  final boxes = <(String, String)>[
    ('Marks', '${r.score} / ${r.outOf}'),
    ('Correct', '$correct'),
    ('Wrong', '$wrong'),
    ('Skipped', '$skipped'),
    ('Accuracy', '$accuracy%'),
    ('Time taken', _duration(r.timeTakenSec)),
    if ((r.takers ?? 0) > 1) ('Rank', '${r.rank} of ${r.takers}'),
    if (r.percentile != null) ('Better than', '${r.percentile}%'),
    if (r.average != null && (r.takers ?? 0) > 1)
      ('Average score', '${r.average!.round()}%'),
    if (change != null) ('Vs last attempt', '${change > 0 ? '+' : ''}$change%'),
  ];
  const boxW = (_width - 4 * 8) / 5;

  Widget info(String k, String v) => Expanded(
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 92,
          child: Text(k, style: _t(12.5, color: _muted)),
        ),
        Expanded(
          child: Text(v, style: _t(12.5, weight: FontWeight.w600)),
        ),
      ],
    ),
  );
  Widget infoRow(String k1, String v1, String k2, String v2) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [info(k1, v1), const SizedBox(width: 24), info(k2, v2)],
    ),
  );

  final note = r.skipNote;
  final blocks = <Widget>[];

  // Header, info, score and the stat boxes are one block (the first page top).
  blocks.add(
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          padding: const EdgeInsets.only(bottom: 14),
          decoration: const BoxDecoration(
            border: Border(bottom: BorderSide(color: _accent, width: 3)),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'RESULT CARD',
                      style: _t(
                        11,
                        color: _muted,
                        weight: FontWeight.w600,
                        spacing: 1.3,
                      ),
                    ),
                    Text(
                      'Shiksha Abhyas',
                      style: _t(20, color: _brand, weight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
              Text(
                'Generated\n${_date(now ?? DateTime.now())}',
                textAlign: TextAlign.right,
                style: _t(11, color: _muted),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        infoRow('Name', name ?? '—', 'Test', testTitle),
        infoRow(
          'Subject',
          r.subjectName ?? 'Mixed subjects',
          'Submitted',
          _date(r.submittedAt),
        ),
        infoRow(
          'Attempt',
          r.attemptNo != null ? '#${r.attemptNo}' : '—',
          'Questions',
          '${rows.length}${r.durationMins != null ? ' · ${r.durationMins} min test' : ''}',
        ),
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
          decoration: BoxDecoration(
            gradient: LinearGradient(
              colors: switch (gColor) {
                _good => const [Color(0xFFDCFCE7), Color(0xFFE0F7F4)],
                _bad => const [Color(0xFFFFE4E6), Color(0xFFFFF1EC)],
                _ => const [Color(0xFFEEF0FF), Color(0xFFF5F0FF)],
              },
            ),
            border: Border.all(
              color: switch (gColor) {
                _good => const Color(0xFFBBF7D0),
                _bad => const Color(0xFFFECDD3),
                _ => const Color(0xFFD9DEFA),
              },
            ),
            borderRadius: BorderRadius.circular(14),
          ),
          child: Row(
            children: [
              Text(
                '$pct%',
                style: TextStyle(
                  fontSize: 42,
                  height: 1,
                  fontWeight: FontWeight.w800,
                  color: gColor,
                ),
              ),
              const SizedBox(width: 22),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$gLabel · $gHi',
                      style: _t(18, weight: FontWeight.w700),
                    ),
                    Text(
                      'You scored ${r.score} out of ${r.outOf} marks, '
                      'answering $attempted of ${rows.length} questions.',
                      style: _t(12.5, color: const Color(0xFF475569)),
                    ),
                    if (note != null)
                      Text(
                        note,
                        style: _t(12.5, color: const Color(0xFF475569)),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [for (final b in boxes) _box(b.$2, b.$1, boxW)],
        ),
      ],
    ),
  );

  // Subject-wise result
  Widget head(List<(String, int)> cols) => Container(
    color: const Color(0xFFF8FAFC),
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
    child: Row(
      children: [
        for (final c in cols)
          Expanded(
            flex: c.$2,
            child: Padding(
              padding: const EdgeInsets.only(right: 8),
              child: FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
                child: Text(
                  c.$1.toUpperCase(),
                  maxLines: 1,
                  style: _t(9, color: _muted),
                ),
              ),
            ),
          ),
      ],
    ),
  );
  blocks.add(
    Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _heading('Subject-wise result'),
        head(const [
          ('Subject', 5),
          ('Questions', 3),
          ('Correct', 2),
          ('Wrong', 2),
          ('Skipped', 2),
          ('Score', 4),
        ]),
        for (final s in subjects.values)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
            decoration: const BoxDecoration(
              border: Border(bottom: BorderSide(color: _line)),
            ),
            child: Row(
              children: [
                _cell(s.name, 5),
                _cell('${s.total}', 3),
                _cell('${s.correct}', 2, color: _good, weight: FontWeight.w700),
                _cell('${s.wrong}', 2, color: _bad, weight: FontWeight.w700),
                _cell('${s.skipped}', 2),
                Expanded(
                  flex: 4,
                  child: Row(
                    children: [
                      Expanded(
                        child: Container(
                          height: 7,
                          decoration: BoxDecoration(
                            color: _line,
                            borderRadius: BorderRadius.circular(9),
                          ),
                          alignment: Alignment.centerLeft,
                          child: FractionallySizedBox(
                            widthFactor: s.pct / 100,
                            child: Container(
                              decoration: BoxDecoration(
                                color: _accent,
                                borderRadius: BorderRadius.circular(9),
                              ),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        '${s.pct}%',
                        style: _t(12.5, weight: FontWeight.w700),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
      ],
    ),
  );

  // Topics
  if (topics.isNotEmpty) {
    Widget topicBox(
      String title,
      Color color,
      List<_Tally> items,
      String empty,
    ) => Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          border: Border.all(color: _line),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              title,
              style: _t(12, color: color, weight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            if (items.isEmpty) Text(empty, style: _t(12.5, color: _faint)),
            for (final t in items.take(8))
              Container(
                padding: const EdgeInsets.symmetric(vertical: 3),
                decoration: const BoxDecoration(
                  border: Border(bottom: BorderSide(color: _line)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t.name, style: _t(12.5)),
                          Text(t.subject, style: _t(10, color: _faint)),
                        ],
                      ),
                    ),
                    Text(
                      '${t.correct}/${t.total}',
                      style: _t(12.5, weight: FontWeight.w700),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
    blocks.add(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _heading('Topics'),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              topicBox(
                'Needs more practice',
                _bad,
                weak,
                'No weak topic. Well done!',
              ),
              const SizedBox(width: 12),
              topicBox(
                'Strong topics',
                _good,
                strong,
                'Keep practising to build strong topics.',
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Answer sheet: three columns side by side, cut into short blocks
  const chunk = 20;
  final perCol = (rows.length / 3).ceil().clamp(1, 1 << 20);
  Widget sheetCol(int from, int to) {
    final end = to.clamp(0, rows.length);
    return Expanded(
      child: Column(
        children: [
          head(const [('Q', 2), ('Yours', 4), ('Correct', 5), ('Result', 5)]),
          for (var i = from; i < end; i++)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
              decoration: const BoxDecoration(
                border: Border(bottom: BorderSide(color: _line)),
              ),
              child: Row(
                children: [
                  _cell('${i + 1}', 2, size: 11, align: TextAlign.center),
                  _cell(
                    rows[i].selectedKey ?? '—',
                    4,
                    size: 11,
                    align: TextAlign.center,
                  ),
                  _cell(
                    rows[i].correctKey ?? '—',
                    5,
                    size: 11,
                    align: TextAlign.center,
                  ),
                  _cell(
                    _statusText[_status(rows[i])]!,
                    5,
                    size: 11,
                    align: TextAlign.center,
                    weight: _status(rows[i]) == 'skipped'
                        ? FontWeight.w400
                        : FontWeight.w700,
                    color: switch (_status(rows[i])) {
                      'correct' => _good,
                      'wrong' => _bad,
                      _ => _faint,
                    },
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  for (var start = 0; start < perCol; start += chunk) {
    blocks.add(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (start == 0) _heading('Answer sheet'),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var k = 0; k < 3; k++)
                if (k * perCol + start < rows.length) ...[
                  if (k > 0) const SizedBox(width: 10),
                  sheetCol(
                    k * perCol + start,
                    (k * perCol + start + chunk).clamp(0, (k + 1) * perCol),
                  ),
                ],
            ],
          ),
        ],
      ),
    );
  }

  // Solutions: the wrong ones, and the skipped ones when there are not too
  // many of them.
  final notRight = rows.where((x) => _status(x) != 'correct').length;
  final withSkipped = notRight <= _maxListed;
  final solutions = [
    for (var i = 0; i < rows.length; i++)
      if (withSkipped
          ? _status(rows[i]) != 'correct'
          : _status(rows[i]) == 'wrong')
        (i + 1, rows[i]),
  ];

  for (var s = 0; s < solutions.length; s++) {
    final (n, x) = solutions[s];
    blocks.add(
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (s == 0)
            _heading(
              withSkipped
                  ? 'Wrong and skipped questions with solutions'
                  : 'Wrong questions with solutions',
            ),
          _solutionCard(n, x),
        ],
      ),
    );
  }

  blocks.add(
    Container(
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.only(top: 10),
      decoration: const BoxDecoration(
        border: Border(top: BorderSide(color: _line)),
      ),
      width: double.infinity,
      child: Text(
        'Shiksha Abhyas · Practice test result · '
        'This is a computer-generated report.',
        textAlign: TextAlign.center,
        style: _t(10.5, color: _faint),
      ),
    ),
  );
  return blocks;
}

Widget _solutionCard(int n, ReviewItem x) {
  final st = _status(x);
  final stripe = switch (st) {
    'wrong' => const Color(0xFFE11D48),
    'correct' => const Color(0xFF059669),
    _ => const Color(0xFFCBD5E1),
  };
  final q = x.question;
  final where = [x.subject, x.topic].whereType<String>().join(' · ');
  final options = q?.options ?? const [];

  Widget option(QuestionOption? o) {
    if (o == null) return const Expanded(child: SizedBox());
    final isRight = o.key == x.correctKey;
    final isMine = o.key == x.selectedKey && !isRight;
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
        decoration: BoxDecoration(
          color: isRight
              ? const Color(0xFFECFDF5)
              : (isMine ? const Color(0xFFFFF1F2) : Colors.white),
          border: Border.all(
            color: isRight
                ? const Color(0xFFA7F3D0)
                : (isMine ? const Color(0xFFFECDD3) : const Color(0xFFF1F5F9)),
          ),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(o.key, style: _t(12.5, weight: FontWeight.w700)),
            const SizedBox(width: 6),
            Expanded(child: _both(o.textEn, o.textHi)),
            if (isRight || isMine)
              Padding(
                padding: const EdgeInsets.only(left: 4),
                child: Text(
                  isRight ? '✓ Correct' : '✗ Your answer',
                  style: _t(
                    10,
                    color: isRight ? _good : _bad,
                    weight: FontWeight.w700,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  final hasExpl =
      (x.explanationEn ?? '').isNotEmpty || (x.explanationHi ?? '').isNotEmpty;

  return Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Container(width: 4, color: stripe),
            Expanded(
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 12,
                  vertical: 10,
                ),
                decoration: const BoxDecoration(
                  border: Border(
                    top: BorderSide(color: _line),
                    right: BorderSide(color: _line),
                    bottom: BorderSide(color: _line),
                  ),
                  borderRadius: BorderRadius.only(
                    topRight: Radius.circular(10),
                    bottomRight: Radius.circular(10),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text('Q$n', style: _t(12.5, weight: FontWeight.w700)),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 1,
                          ),
                          decoration: BoxDecoration(
                            color: switch (st) {
                              'wrong' => const Color(0xFFFFE4E6),
                              'correct' => const Color(0xFFDCFCE7),
                              _ => const Color(0xFFF1F5F9),
                            },
                            borderRadius: BorderRadius.circular(99),
                          ),
                          child: Text(
                            _statusText[st]!,
                            style: _t(
                              10,
                              weight: FontWeight.w700,
                              color: switch (st) {
                                'wrong' => _bad,
                                'correct' => _good,
                                _ => const Color(0xFF475569),
                              },
                            ),
                          ),
                        ),
                        const Spacer(),
                        if (where.isNotEmpty)
                          Flexible(
                            child: Text(
                              where,
                              textAlign: TextAlign.right,
                              style: _t(11, color: _faint),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    _both(q?.textEn, q?.textHi, weight: FontWeight.w600),
                    const SizedBox(height: 6),
                    for (var i = 0; i < options.length; i += 2)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 4),
                        child: IntrinsicHeight(
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              option(options[i]),
                              const SizedBox(width: 10),
                              option(
                                i + 1 < options.length ? options[i + 1] : null,
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (hasExpl)
                      Container(
                        width: double.infinity,
                        margin: const EdgeInsets.only(top: 2),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          border: Border.all(color: const Color(0xFFFDE68A)),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Explanation',
                              style: _t(
                                11,
                                color: const Color(0xFF92400E),
                                weight: FontWeight.w700,
                              ),
                            ),
                            _both(x.explanationEn, x.explanationHi),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

/// ---- drawing the blocks into a PDF -----------------------------------------

/// Draws [child] off screen and returns it as a PNG.
///
/// It lives in its own small render tree, so it does not need the app's
/// screen, an overlay or a frame to be scheduled: build, layout, paint, done.
Future<pw.RawImage> _capture(Widget child) async {
  final boundary = RenderRepaintBoundary();
  final view = ui.PlatformDispatcher.instance.views.first;
  final renderView = RenderView(
    view: view,
    configuration: ViewConfiguration(
      logicalConstraints: const BoxConstraints(
        minWidth: _width,
        maxWidth: _width,
        maxHeight: 30000,
      ),
      devicePixelRatio: 1,
    ),
    child: RenderPositionedBox(alignment: Alignment.topLeft, child: boundary),
  );
  final pipeline = PipelineOwner()..rootNode = renderView;
  renderView.prepareInitialFrame();
  final owner = BuildOwner(focusManager: FocusManager());
  final root = RenderObjectToWidgetAdapter<RenderBox>(
    container: boundary,
    child: Directionality(
      textDirection: TextDirection.ltr,
      child: MediaQuery(
        data: const MediaQueryData(),
        child: DefaultTextStyle(
          style: _t(12.5),
          child: ColoredBox(
            color: Colors.white,
            child: UnconstrainedBox(
              constrainedAxis: Axis.horizontal,
              alignment: Alignment.topLeft,
              child: SizedBox(width: _width, child: child),
            ),
          ),
        ),
      ),
    ),
  ).attachToRenderTree(owner);
  owner.buildScope(root);
  owner.finalizeTree();
  pipeline
    ..flushLayout()
    ..flushCompositingBits()
    ..flushPaint();

  // Raw pixels, not a PNG: the pdf package would have to decode a PNG again
  // in Dart, which is the slow part.
  final image = await boundary.toImage(pixelRatio: 2.5);
  final data = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
  final raw = pw.RawImage(
    bytes: data!.buffer.asUint8List(),
    width: image.width,
    height: image.height,
  );
  image.dispose();
  return raw;
}

/// The finished result card as PDF bytes.
Future<Uint8List> buildAttemptCardPdf(
  ExamResult r, {
  String? title,
  String? name,
}) async {
  final pictures = <pw.RawImage>[];
  for (final block in buildCardBlocks(r, title: title, name: name)) {
    pictures.add(await _capture(block));
  }

  final doc = pw.Document();
  doc.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.fromLTRB(36, 34, 36, 34),
      build: (_) => [
        for (final picture in pictures)
          pw.Image(picture, width: PdfPageFormat.a4.width - 72),
      ],
    ),
  );
  return doc.save();
}
