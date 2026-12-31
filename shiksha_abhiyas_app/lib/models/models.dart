import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../theme/app_theme.dart';

/// Portals available in the mobile app (admin tools stay on the web).
/// Student Plus is shown on sanjana_dev. Set to false to hide it.
const showStudentPlus = true;

enum UserRole {
  teacher(
    'Teacher',
    'शिक्षक',
    'Take practice tests & track progress',
    AppColors.teacher,
    LucideIcons.bookOpen,
    [Color(0xFF0F766E), Color(0xFF14877E)],
  ),
  student(
    'Student',
    'छात्र',
    'Practice tests & check your scores',
    AppColors.student,
    LucideIcons.graduationCap,
    [Color(0xFF2F6FDE), Color(0xFF4F86F0)],
  ),
  parent(
    'Parent',
    'अभिभावक',
    "Monitor your child's progress",
    AppColors.parent,
    LucideIcons.users,
    [Color(0xFFD97706), Color(0xFFE08A1E)],
  ),

  /// Separate login for guardians: attendance, diary, calendar, school chat.
  studentPlus(
    'Student Plus',
    'स्टूडेंट प्लस',
    'Attendance, diary, calendar & school chat',
    AppColors.primary,
    LucideIcons.sparkles,
    [AppColors.primary, AppColors.primaryEnd],
  );

  const UserRole(
    this.label,
    this.hindi,
    this.description,
    this.color,
    this.icon,
    this.gradientColors,
  );

  final String label;
  final String hindi;
  final String description;
  final Color color;
  final IconData icon;
  final List<Color> gradientColors;

  LinearGradient get gradient => LinearGradient(
    colors: gradientColors,
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  /// Student and Parent sign-in show "Coming soon" only when the app is built
  /// with --dart-define=SOON_ROLES=true (the production branch). In sanjana_dev
  /// every login works.
  static const _soonRoles = bool.fromEnvironment('SOON_ROLES');
  bool get comingSoon => _soonRoles && (this == student || this == parent);

  String get soonHindi => this == student
      ? 'छात्र पोर्टल जल्द आ रहा है'
      : 'अभिभावक पोर्टल जल्द आ रहा है';

  List<String> get soonPerks => this == student
      ? const [
          'Full mock tests with a real exam timer',
          'Topic-wise practice with explanations',
          'Your results and progress in one place',
        ]
      : const [
          "See your child's test results",
          'Track progress subject by subject',
          'Know which topics need more practice',
        ];

  /// The role name the backend uses (`users.role`).
  String get apiName => this == studentPlus ? 'student_plus' : name;

  /// Whether this role takes practice tests (student & teacher share the same flow).
  bool get takesTests => this == UserRole.student || this == UserRole.teacher;
}

/// `GET /api/{student|teacher}/tests` item.
class PracticeTest {
  const PracticeTest({
    required this.id,
    required this.title,
    required this.description,
    required this.subject,
    required this.durationMins,
    required this.totalMarks,
    this.classLevel,
    this.myStatus,
    this.myAttemptId,
    this.score,
    this.percentage,
    this.isPublished = true,
  });

  final int id;
  final String title;
  final String description;
  final String subject;
  final int? classLevel;
  final int durationMins;
  final int totalMarks;

  /// null / 'in_progress' / 'submitted' (from `ta.status`).
  final String? myStatus;

  /// Id of the student's latest attempt (null if never started).
  final int? myAttemptId;
  final int? score;
  final double? percentage;
  final bool isPublished;

  bool get isCompleted => myStatus == 'submitted' || myStatus == 'timed_out';
  bool get isInProgress => myStatus == 'in_progress';

  /// One row of `GET /api/student/tests`.
  factory PracticeTest.fromJson(Map<String, dynamic> j) => PracticeTest(
    id: int.parse('${j['id']}'),
    title: j['title'] as String,
    description: (j['description'] ?? '') as String,
    subject: (j['subject_name'] ?? 'General') as String,
    classLevel: j['class_level'] as int?,
    durationMins: j['duration_mins'] as int,
    totalMarks: j['total_marks'] as int,
    myStatus: j['my_status'] as String?,
    myAttemptId: j['my_attempt_id'] == null
        ? null
        : int.parse('${j['my_attempt_id']}'),
    score: j['score'] as int?,
    percentage: j['percentage'] == null
        ? null
        : double.tryParse('${j['percentage']}'),
  );
}

/// `GET /api/{student|teacher}/results` item.
class TestResult {
  const TestResult({
    required this.id,
    required this.testId,
    required this.title,
    required this.subject,
    required this.score,
    required this.totalMarks,
    required this.percentage,
    required this.timeTakenSec,
    required this.submittedAt,
    this.skippedSubject,
    this.countedMarks,
    this.rawPercentage,
    this.questionCount = 0,
    this.correctCount = 0,
    this.wrongCount = 0,
    this.attemptNo = 1,
  });

  final int id;
  final int testId;
  final String title;
  final String subject;
  final int score;
  final int totalMarks;
  final double percentage;
  final int timeTakenSec;
  final DateTime submittedAt;

  /// Set when a subject was left out: the score is out of [countedMarks].
  final String? skippedSubject;
  final int? countedMarks;
  final double? rawPercentage;
  final int questionCount;
  final int correctCount;
  final int wrongCount;
  final int attemptNo;

  int get skippedCount =>
      (questionCount - correctCount - wrongCount).clamp(0, 1 << 30);

  /// The marks the score is out of.
  int get outOf => scoreTotal(totalMarks, skippedSubject, countedMarks);

  String? get skipNote =>
      fairScoreNote(skippedSubject, outOf, rawPercentage ?? percentage);

  bool get passed => percentage >= 50;

  /// One item of `GET /api/student/results`.
  factory TestResult.fromJson(Map<String, dynamic> j) => TestResult(
    id: int.parse('${j['id']}'),
    testId: int.parse('${j['test_id']}'),
    title: j['title'] as String,
    subject: (j['subject_name'] ?? 'General') as String,
    score: j['score'] as int? ?? 0,
    totalMarks: j['total_marks'] as int,
    percentage: double.tryParse('${j['percentage']}') ?? 0,
    timeTakenSec: j['time_taken_sec'] as int? ?? 0,
    submittedAt: DateTime.parse(j['submitted_at'] as String).toLocal(),
    skippedSubject: cleanText(j['skipped_subject']),
    countedMarks: int.tryParse('${j['counted_marks']}'),
    rawPercentage: double.tryParse('${j['raw_percentage']}'),
    questionCount: int.tryParse('${j['question_count']}') ?? 0,
    correctCount: int.tryParse('${j['correct_count']}') ?? 0,
    wrongCount: int.tryParse('${j['wrong_count']}') ?? 0,
    attemptNo: int.tryParse('${j['attempt_no']}') ?? 1,
  );
}

/// When a teacher leaves out one subject, the server scores only the
/// subjects they took. The marks the percentage is out of:
int scoreTotal(int totalMarks, String? skippedSubject, int? countedMarks) =>
    skippedSubject == null ? totalMarks : (countedMarks ?? totalMarks);

/// One line explaining that (the same words as the web app), or null.
String? fairScoreNote(String? skippedSubject, int outOf, double wholePaper) =>
    skippedSubject == null
    ? null
    : '$skippedSubject not attempted, so it is not counted. '
          'Score is out of $outOf marks (whole paper: ${wholePaper.round()}%).';

/// Text from the API, or null when it is really missing. Some rows have no
/// Hindi at all and the data can hold blanks or the word "null"; none of that
/// should ever reach the screen.
String? cleanText(Object? v) {
  if (v == null) return null;
  final s = '$v'.trim();
  return s.isEmpty || s.toLowerCase() == 'null' ? null : s;
}

/// Which language(s) to read questions in.
enum QuestionLang { hindi, english, both }

/// The lines to show for one text in the chosen language. A missing
/// translation is simply left out: no empty line, no placeholder.
List<String> languageLines(String en, String? hi, QuestionLang lang) {
  final hasHi = hi != null && hi.isNotEmpty && hi != en;
  if (en.isEmpty) return [if (hi != null && hi.isNotEmpty) hi];
  switch (lang) {
    case QuestionLang.english:
      return [en];
    case QuestionLang.hindi:
      return [hasHi ? hi : en];
    case QuestionLang.both:
      return [en, if (hasHi) hi];
  }
}

/// Bilingual question as returned by `GET /attempts/:id/questions`.
class Question {
  const Question({
    required this.id,
    required this.textEn,
    this.textHi,
    required this.options,
    this.marks = 1,
    this.subject,
  });

  final int id;
  final String textEn;
  final String? textHi;
  final int marks;
  final List<QuestionOption> options;

  /// Section / topic name, shown as a tab in the exam (`subject_name`).
  final String? subject;

  List<String> lines(QuestionLang lang) => languageLines(textEn, textHi, lang);

  /// One item of `GET /api/student/attempts/:id/questions`.
  factory Question.fromJson(Map<String, dynamic> j) => Question(
    id: int.parse('${j['id']}'),
    textEn: cleanText(j['question_text_en']) ?? '',
    textHi: cleanText(j['question_text_hi']),
    marks: (num.tryParse('${j['marks']}') ?? 1).round(),
    subject: cleanText(j['subject_name']),
    options: [
      for (final o in j['options'] as List)
        QuestionOption(
          '${o['key']}',
          cleanText(o['text_en']) ?? '',
          cleanText(o['text_hi']),
        ),
    ],
  );
}

class QuestionOption {
  const QuestionOption(this.key, this.textEn, [this.textHi]);
  final String key; // A-D
  final String textEn;
  final String? textHi;

  List<String> lines(QuestionLang lang) => languageLines(textEn, textHi, lang);
}

/// The database sends numbers as text (`"50.00"`) or null; read both.
double _num(Object? v) => double.tryParse('$v') ?? 0;

/// `GET /api/parent/materials` item.
class StudyMaterial {
  const StudyMaterial({
    required this.id,
    required this.title,
    required this.description,
    required this.subject,
    required this.fileType,
    required this.sizeBytes,
    required this.downloads,
    this.classLevel,
  });

  final int id;
  final String title;
  final String description;
  final String subject;
  final int? classLevel;
  final String fileType;
  final int sizeBytes;
  final int downloads;

  factory StudyMaterial.fromJson(Map<String, dynamic> j) => StudyMaterial(
    id: int.parse('${j['id']}'),
    title: j['title'] as String,
    description: (j['description'] ?? '') as String,
    subject: (j['subject_name'] ?? 'General') as String,
    classLevel: int.tryParse('${j['class_level']}'),
    // "pdf" or "application/pdf" -> "pdf"
    fileType: '${j['file_type'] ?? 'pdf'}'.split('/').last,
    sizeBytes: _num(j['file_size_bytes']).round(),
    downloads: _num(j['download_count']).round(),
  );
}

/// `GET /api/parent/notifications` item.
class AppNotice {
  const AppNotice({
    required this.id,
    required this.title,
    required this.body,
    required this.createdAt,
    this.isImportant = false,
    this.isRead = false,
  });

  final int id;
  final String title;
  final String body;
  final DateTime createdAt;
  final bool isImportant;
  final bool isRead;

  factory AppNotice.fromJson(Map<String, dynamic> j) => AppNotice(
    id: int.parse('${j['id']}'),
    title: j['title'] as String,
    body: (j['body'] ?? '') as String,
    createdAt: DateTime.parse('${j['created_at']}').toLocal(),
    isImportant: j['is_important'] == true,
    isRead: j['read_at'] != null,
  );

  AppNotice markedRead() => AppNotice(
    id: id,
    title: title,
    body: body,
    createdAt: createdAt,
    isImportant: isImportant,
    isRead: true,
  );
}

/// A linked child: one row of `GET /api/parent/children`.
class ChildInfo {
  const ChildInfo({
    required this.id,
    required this.name,
    required this.school,
    this.classLevel,
    this.section,
    this.board,
    this.rollNumber,
  });

  final int id;
  final String name;
  final String school;
  final int? classLevel;
  final String? section;
  final String? board;
  final String? rollNumber;

  /// "Class 10-A", or "" when the school has not filled it in.
  String get classLabel => classLevel == null
      ? ''
      : 'Class $classLevel${section == null || section!.isEmpty ? '' : '-$section'}';

  factory ChildInfo.fromJson(Map<String, dynamic> j) => ChildInfo(
    id: int.parse('${j['id']}'),
    name: j['full_name'] as String,
    school: (j['school_name'] ?? '') as String,
    classLevel: int.tryParse('${j['class_level']}'),
    section: j['section'] as String?,
    board: j['board'] as String?,
    rollNumber: j['roll_number'] == null ? null : '${j['roll_number']}',
  );
}

/// `GET /api/parent/children/:id/report`.
class ChildReport {
  const ChildReport({
    required this.completed,
    required this.avgPercentage,
    required this.bestPercentage,
    required this.totalScore,
    required this.subjects,
    required this.recent,
  });

  final int completed;
  final double avgPercentage;
  final double bestPercentage;
  final int totalScore;
  final List<SubjectStat> subjects; // best average first
  final List<TestResult> recent; // newest first

  factory ChildReport.fromJson(Map<String, dynamic> j) {
    final o = j['overall'] as Map<String, dynamic>;
    return ChildReport(
      completed: _num(o['completed']).round(),
      avgPercentage: _num(o['avg_percentage']),
      bestPercentage: _num(o['best_percentage']),
      totalScore: _num(o['total_score_earned']).round(),
      subjects: [
        for (final s in j['subjectBreakdown'] as List)
          SubjectStat(
            (s['subject'] ?? 'General') as String,
            _num(s['attempts']).round(),
            _num(s['avg_pct']),
            _num(s['best_pct']),
          ),
      ],
      recent: [
        for (final r in j['recentTests'] as List)
          TestResult(
            id: int.parse('${r['id']}'),
            testId: 0, // the report does not say which test
            title: r['title'] as String,
            subject: (r['subject'] ?? 'General') as String,
            score: _num(r['score']).round(),
            totalMarks: _num(r['total_marks']).round(),
            percentage: _num(r['percentage']),
            timeTakenSec: 0,
            submittedAt: DateTime.parse('${r['submitted_at']}').toLocal(),
          ),
      ],
    );
  }
}

class SubjectStat {
  const SubjectStat(this.subject, this.attempts, this.avgPct, this.bestPct);
  final String subject;
  final int attempts;
  final double avgPct;
  final double bestPct;
}

/// Signed-in user (`POST /api/auth/login` -> data.user).
class AppUser {
  const AppUser({required this.name, required this.role, required this.email});
  final String name;
  final UserRole role;
  final String email;
}
