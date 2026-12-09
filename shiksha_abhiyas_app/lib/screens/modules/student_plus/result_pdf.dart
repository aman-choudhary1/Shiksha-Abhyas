import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import 'package:printing/printing.dart';

import 'plus_api.dart';

String _num(double v) =>
    v == v.roundToDouble() ? '${v.round()}' : v.toStringAsFixed(1);

/// Builds the one-page result card (A4) for one exam.
Future<Uint8List> buildResultPdf({
  required String school,
  required String student,
  required String classLabel,
  required ExamMarks exam,
  String? admissionNo,
}) async {
  // Same typefaces as the app; falls back to the built-in font if needed.
  pw.ThemeData theme;
  try {
    final body = pw.Font.ttf(await rootBundle.load('assets/fonts/Inter.ttf'));
    final heading = pw.Font.ttf(
      await rootBundle.load('assets/fonts/Outfit.ttf'),
    );
    theme = pw.ThemeData.withFont(base: body, bold: heading);
  } catch (_) {
    theme = pw.ThemeData.base();
  }

  const ink = PdfColor.fromInt(0xFF12264A);
  const muted = PdfColor.fromInt(0xFF64748B);
  const brand = PdfColor.fromInt(0xFF4F86F7);
  const soft = PdfColor.fromInt(0xFFEAF2FF);
  const line = PdfColor.fromInt(0xFFDEE9F8);

  pw.Widget cell(
    String text, {
    bool head = false,
    pw.TextAlign align = pw.TextAlign.left,
  }) => pw.Padding(
    padding: const pw.EdgeInsets.symmetric(horizontal: 10, vertical: 8),
    child: pw.Text(
      text,
      textAlign: align,
      style: pw.TextStyle(
        fontSize: head ? 10 : 11,
        fontWeight: head ? pw.FontWeight.bold : pw.FontWeight.normal,
        color: head ? PdfColors.white : ink,
      ),
    ),
  );

  pw.Widget fact(String label, String value) => pw.Expanded(
    child: pw.Column(
      crossAxisAlignment: pw.CrossAxisAlignment.start,
      children: [
        pw.Text(label, style: const pw.TextStyle(fontSize: 9, color: muted)),
        pw.SizedBox(height: 2),
        pw.Text(
          value,
          style: pw.TextStyle(
            fontSize: 12,
            color: ink,
            fontWeight: pw.FontWeight.bold,
          ),
        ),
      ],
    ),
  );

  final doc = pw.Document(theme: theme, title: 'Result - ${exam.name}');
  doc.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.all(36),
      build: (context) => [
        pw.Container(
          padding: const pw.EdgeInsets.all(18),
          decoration: pw.BoxDecoration(
            color: soft,
            borderRadius: pw.BorderRadius.circular(14),
          ),
          child: pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text(
                school,
                style: pw.TextStyle(
                  fontSize: 18,
                  color: ink,
                  fontWeight: pw.FontWeight.bold,
                ),
              ),
              pw.SizedBox(height: 4),
              pw.Text(
                'Result card · ${exam.name}',
                style: const pw.TextStyle(fontSize: 12, color: brand),
              ),
            ],
          ),
        ),
        pw.SizedBox(height: 18),
        pw.Row(
          children: [
            fact('Student', student),
            fact('Class', classLabel),
            fact('Student ID', admissionNo ?? '-'),
            fact('Exam date', exam.date == null ? '-' : prettyDate(exam.date!)),
          ],
        ),
        pw.SizedBox(height: 20),
        pw.Table(
          border: pw.TableBorder.symmetric(
            inside: const pw.BorderSide(color: line),
            outside: const pw.BorderSide(color: line),
          ),
          columnWidths: const {
            0: pw.FlexColumnWidth(3),
            1: pw.FlexColumnWidth(1.2),
            2: pw.FlexColumnWidth(1.2),
            3: pw.FlexColumnWidth(1.2),
            4: pw.FlexColumnWidth(1),
          },
          children: [
            pw.TableRow(
              decoration: const pw.BoxDecoration(color: brand),
              children: [
                cell('Subject', head: true),
                cell('Max', head: true, align: pw.TextAlign.right),
                cell('Obtained', head: true, align: pw.TextAlign.right),
                cell('Percent', head: true, align: pw.TextAlign.right),
                cell('Grade', head: true, align: pw.TextAlign.center),
              ],
            ),
            for (final s in exam.subjects)
              pw.TableRow(
                children: [
                  cell(s.subject),
                  cell(_num(s.max), align: pw.TextAlign.right),
                  cell(_num(s.obtained), align: pw.TextAlign.right),
                  cell('${s.percentage.round()}%', align: pw.TextAlign.right),
                  cell(s.grade ?? '-', align: pw.TextAlign.center),
                ],
              ),
            pw.TableRow(
              decoration: const pw.BoxDecoration(color: soft),
              children: [
                cell('Total', head: false),
                cell(_num(exam.max), align: pw.TextAlign.right),
                cell(_num(exam.obtained), align: pw.TextAlign.right),
                cell(
                  '${exam.percentage.toStringAsFixed(1)}%',
                  align: pw.TextAlign.right,
                ),
                cell(''),
              ],
            ),
          ],
        ),
        pw.SizedBox(height: 24),
        pw.Text(
          'Generated from the Shiksha Abhyas app on ${prettyDate(DateTime.now())}.',
          style: const pw.TextStyle(fontSize: 9, color: muted),
        ),
      ],
    ),
  );
  return doc.save();
}

/// A safe file name such as "Result-Rahul-Half-Yearly-Class-10.pdf".
String resultFileName(String student, ExamMarks exam) {
  String clean(String s) => s.trim().replaceAll(RegExp(r'[^A-Za-z0-9]+'), '-');
  final cls = exam.classLevel == 0 ? '' : '-Class-${exam.classLevel}';
  return 'Result-${clean(student.split(' ').first)}-${clean(exam.name)}$cls.pdf';
}

/// Opens the phone's share sheet so the PDF can be saved or sent.
Future<void> shareResultPdf(Uint8List bytes, String filename) =>
    Printing.sharePdf(bytes: bytes, filename: filename);
