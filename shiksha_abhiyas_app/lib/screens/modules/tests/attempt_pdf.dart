import 'dart:typed_data';

import 'package:flutter/material.dart' show BuildContext, debugPrint;
import 'package:flutter/services.dart' show rootBundle;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import '../../../core/api_config.dart';
import '../../../models/models.dart';
import '../../../services/api_service.dart';
import '../../../services/local_database.dart';
import 'attempt_bloc/attempt_bloc.dart';
import 'attempt_card.dart';

const _ink = PdfColor.fromInt(0xFF12264A);
const _muted = PdfColor.fromInt(0xFF64748B);
const _brand = PdfColor.fromInt(0xFF4F86F7);
const _soft = PdfColor.fromInt(0xFFEAF2FF);
const _line = PdfColor.fromInt(0xFFDEE9F8);
const _good = PdfColor.fromInt(0xFF059669);
const _bad = PdfColor.fromInt(0xFFE11D48);

/// The result card of one attempt: score, subjects, answer sheet and the
/// solutions of the wrong questions. English only (the PDF fonts have no
/// Hindi), like the app's other result PDF.
Future<Uint8List> buildAttemptPdf(ExamResult r, {String? title}) async {
  pw.ThemeData theme;
  try {
    final body = pw.Font.ttf(await rootBundle.load('assets/fonts/Inter.ttf'));
    final head = pw.Font.ttf(await rootBundle.load('assets/fonts/Outfit.ttf'));
    theme = pw.ThemeData.withFont(base: body, bold: head);
  } catch (_) {
    theme = pw.ThemeData.base();
  }

  final rows = r.review;
  final correct = rows.where((x) => x.correct).length;
  final wrong = rows.where((x) => !x.skipped && !x.correct).length;
  final skipped = rows.where((x) => x.skipped).length;
  final taken = '${r.timeTakenSec ~/ 60}m ${r.timeTakenSec % 60}s';

  final subjects = <String, List<int>>{};
  for (final x in rows) {
    final s = subjects.putIfAbsent(x.subject ?? 'Other', () => [0, 0]);
    s[1]++;
    if (x.correct) s[0]++;
  }

  pw.Widget fact(String label, String value, PdfColor color) => pw.Expanded(
    child: pw.Container(
      padding: const pw.EdgeInsets.all(10),
      margin: const pw.EdgeInsets.only(right: 6),
      decoration: pw.BoxDecoration(
        color: _soft,
        borderRadius: pw.BorderRadius.circular(8),
      ),
      child: pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.Text(label, style: const pw.TextStyle(fontSize: 9, color: _muted)),
          pw.SizedBox(height: 3),
          pw.Text(
            value,
            style: pw.TextStyle(
              fontSize: 16,
              fontWeight: pw.FontWeight.bold,
              color: color,
            ),
          ),
        ],
      ),
    ),
  );

  pw.Widget heading(String text) => pw.Padding(
    padding: const pw.EdgeInsets.only(top: 16, bottom: 6),
    child: pw.Text(
      text,
      style: pw.TextStyle(
        fontSize: 13,
        fontWeight: pw.FontWeight.bold,
        color: _ink,
      ),
    ),
  );

  final wrongRows = [
    for (var i = 0; i < rows.length; i++)
      if (!rows[i].skipped && !rows[i].correct) (i + 1, rows[i]),
  ];

  final doc = pw.Document(theme: theme);
  doc.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.all(32),
      footer: (c) => pw.Align(
        alignment: pw.Alignment.centerRight,
        child: pw.Text(
          'Shiksha Abhyas · page ${c.pageNumber} of ${c.pagesCount}',
          style: const pw.TextStyle(fontSize: 8, color: _muted),
        ),
      ),
      build: (_) => [
        pw.Text(
          'Result card',
          style: pw.TextStyle(
            fontSize: 22,
            fontWeight: pw.FontWeight.bold,
            color: _brand,
          ),
        ),
        pw.SizedBox(height: 4),
        pw.Text(
          title ?? r.title ?? 'Test',
          style: pw.TextStyle(
            fontSize: 14,
            fontWeight: pw.FontWeight.bold,
            color: _ink,
          ),
        ),
        pw.SizedBox(height: 14),
        pw.Row(
          children: [
            fact('Score', '${r.percentage.round()}%', _brand),
            fact('Marks', '${r.score}/${r.outOf}', _ink),
            fact('Correct', '$correct', _good),
            fact('Wrong', '$wrong', _bad),
            fact('Skipped', '$skipped', _muted),
            fact('Time taken', taken, _ink),
          ],
        ),
        if (r.skipNote != null) ...[
          pw.SizedBox(height: 8),
          pw.Text(
            r.skipNote!,
            style: const pw.TextStyle(fontSize: 9, color: _muted),
          ),
        ],
        if (subjects.length > 1) ...[
          heading('Subject-wise result'),
          pw.TableHelper.fromTextArray(
            headers: const ['Subject', 'Correct', 'Questions'],
            data: [
              for (final e in subjects.entries)
                [e.key, '${e.value[0]}', '${e.value[1]}'],
            ],
            headerStyle: pw.TextStyle(
              fontSize: 10,
              fontWeight: pw.FontWeight.bold,
              color: PdfColors.white,
            ),
            headerDecoration: const pw.BoxDecoration(color: _brand),
            cellStyle: const pw.TextStyle(fontSize: 10, color: _ink),
            border: pw.TableBorder.all(color: _line),
            cellAlignments: {
              1: pw.Alignment.centerRight,
              2: pw.Alignment.centerRight,
            },
          ),
        ],
        heading('Answer sheet'),
        pw.Wrap(
          spacing: 6,
          runSpacing: 6,
          children: [
            for (var i = 0; i < rows.length; i++)
              pw.Container(
                width: 56,
                padding: const pw.EdgeInsets.symmetric(vertical: 4),
                decoration: pw.BoxDecoration(
                  color: rows[i].skipped
                      ? PdfColors.grey100
                      : (rows[i].correct
                            ? const PdfColor.fromInt(0xFFD1FAE5)
                            : const PdfColor.fromInt(0xFFFFE4E6)),
                  borderRadius: pw.BorderRadius.circular(4),
                ),
                child: pw.Text(
                  '${i + 1}. ${rows[i].selectedKey ?? '-'}',
                  textAlign: pw.TextAlign.center,
                  style: const pw.TextStyle(fontSize: 9, color: _ink),
                ),
              ),
          ],
        ),
        pw.SizedBox(height: 4),
        pw.Text(
          'Green: correct · Red: wrong · Grey: skipped',
          style: const pw.TextStyle(fontSize: 8, color: _muted),
        ),
        if (wrongRows.isNotEmpty) heading('Solutions of the wrong questions'),
        for (final (n, x) in wrongRows)
          pw.Container(
            margin: const pw.EdgeInsets.only(bottom: 10),
            padding: const pw.EdgeInsets.all(10),
            decoration: pw.BoxDecoration(
              border: pw.Border.all(color: _line),
              borderRadius: pw.BorderRadius.circular(8),
            ),
            child: pw.Column(
              crossAxisAlignment: pw.CrossAxisAlignment.start,
              children: [
                pw.Text(
                  'Q$n. ${x.question?.textEn ?? ''}',
                  style: pw.TextStyle(
                    fontSize: 10.5,
                    fontWeight: pw.FontWeight.bold,
                    color: _ink,
                  ),
                ),
                pw.SizedBox(height: 4),
                pw.Text(
                  'Your answer: ${x.selectedKey}   ·   Correct answer: ${x.correctKey}',
                  style: const pw.TextStyle(fontSize: 9.5, color: _muted),
                ),
                if ((x.explanationEn ?? '').isNotEmpty) ...[
                  pw.SizedBox(height: 4),
                  pw.Text(
                    x.explanationEn!,
                    style: const pw.TextStyle(fontSize: 9.5, color: _ink),
                  ),
                ],
              ],
            ),
          ),
      ],
    ),
  );
  return doc.save();
}

/// Builds the result card and opens the phone's share / save sheet.
///
/// The card is the web app's design, with Hindi (see attempt_card.dart). If
/// that cannot be drawn it falls back to the plain English PDF above. [role]
/// lets a fresh result fetch its rank and average.
Future<void> shareAttemptPdf(
  BuildContext context,
  ExamResult r, {
  String? title,
  UserRole? role,
}) async {
  final filename = 'Result_${r.attemptId ?? 'test'}.pdf';

  // 1. The server makes the PDF (small, sharp, fast on the phone).
  if (role != null && r.attemptId != null) {
    try {
      final file = await ApiService()
          .getBytes(ApiConfig.attemptReportPdf(role.name, r.attemptId!))
          .timeout(const Duration(seconds: 25));
      if (file.length > 1000) {
        await Printing.sharePdf(bytes: file, filename: filename);
        return;
      }
    } catch (e) {
      // Offline or an older server: make the card on the phone instead.
      debugPrint('Server PDF not available, making it on the phone: $e');
    }
  }

  // 2. Fallback: build the card on the phone.
  var full = r;
  if (r.attemptNo == null && role != null && r.attemptId != null) {
    try {
      final res = await ApiService()
          .get(ApiConfig.attemptReview(role.name, r.attemptId!))
          .timeout(const Duration(seconds: 8));
      full = ExamResult.fromReview(res['data'] as Map<String, dynamic>);
    } catch (_) {
      // Offline or an older server: the card is made from what we have.
    }
  }

  Uint8List bytes;
  try {
    bytes = await buildAttemptCardPdf(
      full,
      title: title,
      name: LocalDatabase().user?.name,
    );
  } catch (e, st) {
    debugPrint('Result card failed, using the plain PDF: $e\n$st');
    bytes = await buildAttemptPdf(full, title: title);
  }
  await Printing.sharePdf(bytes: bytes, filename: filename);
}
