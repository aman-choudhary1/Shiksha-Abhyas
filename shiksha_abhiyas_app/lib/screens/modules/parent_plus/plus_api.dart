import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';

// ─────────────────────────────────────────────────────────────────────────
// Models for the Parent Plus portal (GET/POST /api/parent-plus/...).
// ─────────────────────────────────────────────────────────────────────────

double _n(Object? v) => double.tryParse('$v') ?? 0;
int _i(Object? v) => int.tryParse('$v') ?? 0;
String? _s(Object? v) => cleanText(v);

/// 'YYYY-MM-DD' from the server -> a local date.
DateTime parseDay(String s) => DateTime.parse(s);

String dayKey(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

String monthKey(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}';

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const weekdayShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

String prettyDate(DateTime d) =>
    '${d.day} ${monthNames[d.month - 1].substring(0, 3)} ${d.year}';

/// "5 min ago", "Yesterday", "12 Nov".
String timeAgo(DateTime t) {
  final diff = DateTime.now().difference(t);
  if (diff.inMinutes < 1) return 'Just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes} min ago';
  if (diff.inHours < 24) return '${diff.inHours} h ago';
  if (diff.inDays == 1) return 'Yesterday';
  if (diff.inDays < 7) return '${diff.inDays} days ago';
  return '${t.day} ${monthNames[t.month - 1].substring(0, 3)}';
}

// ── Attendance ───────────────────────────────────────────────────────────

enum AttendanceStatus {
  present('Present', 'present', AppColors.success, LucideIcons.check),
  absent('Absent', 'absent', AppColors.danger, LucideIcons.x),
  leave('Leave', 'leave', Color(0xFF0D9488), LucideIcons.calendarX),
  medicalLeave(
    'Medical Leave',
    'medical_leave',
    Color(0xFFDB2777),
    LucideIcons.heartPulse,
  ),
  onDuty('On Duty (OD)', 'on_duty', Color(0xFF7C3AED), LucideIcons.briefcase),
  permittedLeave(
    'Permitted Leave',
    'permitted_leave',
    Color(0xFF0891B2),
    LucideIcons.badgeCheck,
  );

  const AttendanceStatus(this.label, this.api, this.color, this.icon);
  final String label;
  final String api;
  final Color color;
  final IconData icon;

  /// Leave counts as absent; the others count as present (school rule).
  String get countedAs => switch (this) {
    leave => 'Counted as Absent',
    medicalLeave || onDuty || permittedLeave => 'Counted as Present',
    _ => '',
  };

  static AttendanceStatus? parse(Object? v) =>
      AttendanceStatus.values.where((s) => s.api == '$v').firstOrNull;
}

class AttendanceSummary {
  const AttendanceSummary({
    required this.workingDays,
    required this.presentDays,
    required this.percentage,
    required this.counts,
  });
  final int workingDays;
  final int presentDays;
  final double? percentage; // null when no day is marked yet
  final Map<AttendanceStatus, int> counts;

  int count(AttendanceStatus s) => counts[s] ?? 0;

  factory AttendanceSummary.fromJson(Map<String, dynamic> j) =>
      AttendanceSummary(
        workingDays: _i(j['working_days']),
        presentDays: _i(j['present_days']),
        percentage: j['percentage'] == null ? null : _n(j['percentage']),
        counts: {
          for (final e in (j['counts'] as Map? ?? const {}).entries)
            if (AttendanceStatus.parse(e.key) != null)
              AttendanceStatus.parse(e.key)!: _i(e.value),
        },
      );
}

class MonthAttendance {
  const MonthAttendance({
    required this.month,
    required this.firstMonth,
    required this.overall,
    required this.summary,
    required this.days,
    required this.holidays,
  });
  final String month; // 2026-12
  final String? firstMonth; // earliest month with data
  final AttendanceSummary overall;
  final AttendanceSummary summary;

  /// 'YYYY-MM-DD' -> status.
  final Map<String, AttendanceStatus> days;

  /// 'YYYY-MM-DD' -> holiday name.
  final Map<String, String> holidays;

  factory MonthAttendance.fromJson(Map<String, dynamic> j) => MonthAttendance(
    month: '${j['month']}',
    firstMonth: _s(j['first_month']),
    overall: AttendanceSummary.fromJson(j['overall'] as Map<String, dynamic>),
    summary: AttendanceSummary.fromJson(j['summary'] as Map<String, dynamic>),
    days: {
      for (final d in j['days'] as List)
        if (AttendanceStatus.parse(d['status']) != null)
          '${d['date']}': AttendanceStatus.parse(d['status'])!,
    },
    holidays: {
      for (final h in j['holidays'] as List) '${h['date']}': '${h['title']}',
    },
  );
}

// ── Calendar ─────────────────────────────────────────────────────────────

class CalEvent {
  const CalEvent(this.date, this.title, this.kind);
  final String date;
  final String title;
  final String kind; // holiday | event | exam | meeting

  DateTime get day => parseDay(date);

  Color get color => switch (kind) {
    'holiday' => const Color(0xFFF59E0B),
    'exam' => AppColors.danger,
    'meeting' => const Color(0xFF7C3AED),
    _ => AppColors.primary,
  };

  IconData get icon => switch (kind) {
    'holiday' => LucideIcons.partyPopper,
    'exam' => LucideIcons.pencilLine,
    'meeting' => LucideIcons.users,
    _ => LucideIcons.calendarDays,
  };

  String get kindLabel => switch (kind) {
    'holiday' => 'Holiday',
    'exam' => 'Exam',
    'meeting' => 'Meeting',
    _ => 'Event',
  };

  factory CalEvent.fromJson(Map<String, dynamic> j) =>
      CalEvent('${j['date']}', '${j['title']}', '${j['kind']}');
}

// ── Diary ────────────────────────────────────────────────────────────────

class DiaryEntry {
  const DiaryEntry({
    required this.id,
    required this.category,
    required this.title,
    required this.date,
    this.subject,
    this.body,
    this.personal = false,
  });
  final int id;
  final String
  category; // homework | indiscipline | low_attendance | notice | activity
  final String title;
  final String? subject;
  final String? body;
  final DateTime date;
  final bool personal;

  String get categoryLabel => switch (category) {
    'homework' => 'Homework',
    'indiscipline' => 'Indiscipline Activity',
    'low_attendance' => 'Low Attendance',
    'activity' => 'Activity',
    _ => 'Notice',
  };

  IconData get icon => switch (category) {
    'homework' => LucideIcons.bookOpenCheck,
    'indiscipline' => LucideIcons.triangleAlert,
    'low_attendance' => LucideIcons.calendarX,
    'activity' => LucideIcons.palette,
    _ => LucideIcons.megaphone,
  };

  Color get color => switch (category) {
    'homework' => AppColors.primary,
    'indiscipline' => const Color(0xFFF43F5E),
    'low_attendance' => const Color(0xFFF59E0B),
    'activity' => const Color(0xFFF59E0B),
    _ => const Color(0xFF0D9488),
  };

  factory DiaryEntry.fromJson(Map<String, dynamic> j) => DiaryEntry(
    id: _i(j['id']),
    category: '${j['category']}',
    title: '${j['title']}',
    subject: _s(j['subject']),
    body: _s(j['body']),
    date: parseDay('${j['entry_date']}'),
    personal: j['personal'] == true,
  );
}

// ── Marks ────────────────────────────────────────────────────────────────

class SubjectMark {
  const SubjectMark(this.subject, this.obtained, this.max, this.grade);
  final String subject;
  final double obtained;
  final double max;
  final String? grade;
  double get percentage => max == 0 ? 0 : obtained / max * 100;
}

class ExamMarks {
  const ExamMarks({
    required this.classLevel,
    required this.name,
    required this.date,
    required this.obtained,
    required this.max,
    required this.percentage,
    required this.subjects,
  });
  final int classLevel; // 0 when the school did not say
  final String name;
  final DateTime? date;
  final double obtained;
  final double max;
  final double percentage;
  final List<SubjectMark> subjects;

  factory ExamMarks.fromJson(Map<String, dynamic> j) => ExamMarks(
    classLevel: _i(j['class_level']),
    name: '${j['exam_name']}',
    date: _s(j['exam_date']) == null ? null : parseDay('${j['exam_date']}'),
    obtained: _n(j['total_obtained']),
    max: _n(j['total_max']),
    percentage: _n(j['percentage']),
    subjects: [
      for (final s in j['subjects'] as List)
        SubjectMark(
          '${s['subject']}',
          _n(s['marks_obtained']),
          _n(s['max_marks']),
          _s(s['grade']),
        ),
    ],
  );
}

// ── Overview (home) ──────────────────────────────────────────────────────

class PlusOverview {
  const PlusOverview({
    required this.overall,
    required this.today,
    required this.diary,
    required this.upcoming,
    required this.streak,
    required this.openRequests,
    required this.pendingLeaves,
    required this.latestExamName,
    required this.latestExamPercent,
  });
  final AttendanceSummary overall;
  final AttendanceStatus? today;
  final List<DiaryEntry> diary;
  final List<CalEvent> upcoming;
  final int streak; // present days in a row
  final int openRequests;
  final int pendingLeaves;
  final String? latestExamName;
  final double? latestExamPercent;

  factory PlusOverview.fromJson(Map<String, dynamic> j) {
    final att = j['attendance'] as Map<String, dynamic>;
    final exam = j['latest_exam'] as Map<String, dynamic>?;
    return PlusOverview(
      overall: AttendanceSummary.fromJson(
        att['overall'] as Map<String, dynamic>,
      ),
      today: AttendanceStatus.parse(att['today']),
      diary: [
        for (final d in j['diary'] as List)
          DiaryEntry.fromJson(d as Map<String, dynamic>),
      ],
      upcoming: [
        for (final e in j['upcoming'] as List)
          CalEvent.fromJson(e as Map<String, dynamic>),
      ],
      streak: _i(att['streak']),
      openRequests: _i(j['open_requests']),
      pendingLeaves: _i(j['pending_leaves']),
      latestExamName: exam == null ? null : '${exam['name']}',
      latestExamPercent: exam == null ? null : _n(exam['percentage']),
    );
  }
}

// ── Profile & school ─────────────────────────────────────────────────────

class StudentProfile {
  const StudentProfile({
    required this.name,
    required this.classLabel,
    this.admissionNo,
    this.dob,
    this.gender,
    this.bloodGroup,
    this.motherTongue,
    this.permanentAddress,
    this.correspondenceAddress,
    this.classTeacher,
    this.classTeacherPhone,
    this.board,
    this.rollNumber,
  });
  final String name;
  final String classLabel;
  final String? admissionNo;
  final DateTime? dob;
  final String? gender;
  final String? bloodGroup;
  final String? motherTongue;
  final String? permanentAddress;
  final String? correspondenceAddress;
  final String? classTeacher;
  final String? classTeacherPhone;
  final String? board;
  final String? rollNumber;

  factory StudentProfile.fromJson(Map<String, dynamic> j) {
    final level = int.tryParse('${j['class_level']}');
    final section = _s(j['section']);
    return StudentProfile(
      name: '${j['full_name']}',
      classLabel: level == null
          ? ''
          : 'Class $level${section == null ? '' : '-$section'}',
      admissionNo: _s(j['admission_no']),
      dob: _s(j['dob']) == null ? null : parseDay('${j['dob']}'),
      gender: _s(j['gender']),
      bloodGroup: _s(j['blood_group']),
      motherTongue: _s(j['mother_tongue']),
      permanentAddress: _s(j['permanent_address']),
      correspondenceAddress: _s(j['correspondence_address']),
      classTeacher: _s(j['class_teacher_name']),
      classTeacherPhone: _s(j['class_teacher_phone']),
      board: _s(j['board']),
      rollNumber: _s(j['roll_number']),
    );
  }
}

class SchoolInfo {
  const SchoolInfo({
    required this.name,
    this.region,
    this.phone,
    this.email,
    this.website,
    this.address,
    this.udise,
    this.board,
    this.established,
  });
  final String name;
  final String? region;
  final String? phone;
  final String? email;
  final String? website;
  final String? address;
  final String? udise;
  final String? board;
  final String? established;

  factory SchoolInfo.fromJson(Map<String, dynamic> j) => SchoolInfo(
    name: '${j['name']}',
    region: _s(j['region']),
    phone: _s(j['phone']),
    email: _s(j['email']),
    website: _s(j['website']),
    address: _s(j['address']),
    udise: _s(j['udise_code']),
    board: _s(j['board_affiliation']),
    established: _s(j['established']),
  );
}

class ProfileData {
  const ProfileData(this.student, this.school);
  final StudentProfile student;
  final SchoolInfo? school;
}

// ── Achievements, pick-up persons ────────────────────────────────────────

class Achievement {
  const Achievement(
    this.id,
    this.title,
    this.description,
    this.category,
    this.date,
  );
  final int id;
  final String title;
  final String? description;
  final String category;
  final DateTime date;

  IconData get icon => switch (category) {
    'sports' => LucideIcons.trophy,
    'arts' => LucideIcons.palette,
    'discipline' => LucideIcons.shieldCheck,
    'other' => LucideIcons.star,
    _ => LucideIcons.graduationCap,
  };

  factory Achievement.fromJson(Map<String, dynamic> j) => Achievement(
    _i(j['id']),
    '${j['title']}',
    _s(j['description']),
    '${j['category']}',
    parseDay('${j['awarded_on']}'),
  );
}

class AuthorizedPerson {
  const AuthorizedPerson(
    this.id,
    this.name,
    this.relation,
    this.phone,
    this.address,
  );
  final int id;
  final String name;
  final String relation;
  final String? phone;
  final String? address;

  factory AuthorizedPerson.fromJson(Map<String, dynamic> j) => AuthorizedPerson(
    _i(j['id']),
    '${j['name']}',
    '${j['relation']}',
    _s(j['phone']),
    _s(j['address']),
  );
}

// ── Syllabus ─────────────────────────────────────────────────────────────

class SyllabusUnit {
  const SyllabusUnit(this.number, this.title, this.topics, this.term);
  final int number;
  final String title;
  final List<String> topics;
  final String? term;
}

class SyllabusSubject {
  const SyllabusSubject(this.subject, this.units);
  final String subject;
  final List<SyllabusUnit> units;

  factory SyllabusSubject.fromJson(Map<String, dynamic> j) =>
      SyllabusSubject('${j['subject']}', [
        for (final u in j['units'] as List)
          SyllabusUnit(_i(u['unit_no']), '${u['title']}', [
            for (final t in (u['topics'] as List? ?? const [])) '$t',
          ], _s(u['term'])),
      ]);
}

/// The syllabus of the child's class: every subject with its units.
class SyllabusData {
  const SyllabusData(this.classLevel, this.subjects);
  final int? classLevel;
  final List<SyllabusSubject> subjects;
}

// ── Learning feedback ────────────────────────────────────────────────────

class FeedbackItem {
  const FeedbackItem({
    required this.subject,
    required this.rating,
    required this.date,
    this.teacher,
    this.strengths,
    this.nextSteps,
    this.term,
  });
  final String subject;
  final int rating; // 1-5
  final DateTime date;
  final String? teacher;
  final String? strengths;
  final String? nextSteps;
  final String? term;

  factory FeedbackItem.fromJson(Map<String, dynamic> j) => FeedbackItem(
    subject: '${j['subject']}',
    rating: _i(j['rating']).clamp(1, 5),
    date: parseDay('${j['feedback_date']}'),
    teacher: _s(j['teacher_name']),
    strengths: _s(j['strengths']),
    nextSteps: _s(j['next_steps']),
    term: _s(j['term']),
  );
}

// ── Co-curricular activities ─────────────────────────────────────────────

class ActivityItem {
  const ActivityItem({
    required this.name,
    required this.category,
    required this.date,
    this.role,
    this.description,
  });
  final String name;
  final String category; // sports | arts | club | community | other
  final DateTime date;
  final String? role;
  final String? description;

  IconData get icon => switch (category) {
    'sports' => LucideIcons.medal,
    'arts' => LucideIcons.palette,
    'club' => LucideIcons.users,
    'community' => LucideIcons.heartHandshake,
    _ => LucideIcons.sparkles,
  };

  Color get color => switch (category) {
    'sports' => const Color(0xFF22C55E),
    'arts' => const Color(0xFFEC4899),
    'club' => const Color(0xFF6366F1),
    'community' => const Color(0xFF14B8A6),
    _ => const Color(0xFFF59E0B),
  };

  String get categoryLabel => switch (category) {
    'sports' => 'Sports',
    'arts' => 'Arts',
    'club' => 'Club',
    'community' => 'Community',
    _ => 'Activity',
  };

  factory ActivityItem.fromJson(Map<String, dynamic> j) => ActivityItem(
    name: '${j['name']}',
    category: '${j['category']}',
    date: parseDay('${j['activity_date']}'),
    role: _s(j['role_or_level']),
    description: _s(j['description']),
  );
}

// ── Gallery ──────────────────────────────────────────────────────────────

class GalleryPhoto {
  const GalleryPhoto(this.title, this.caption, this.imageUrl, this.date);
  final String title;
  final String? caption;
  final String imageUrl;
  final DateTime date;

  factory GalleryPhoto.fromJson(Map<String, dynamic> j) => GalleryPhoto(
    '${j['title']}',
    _s(j['caption']),
    '${j['image_url']}',
    parseDay('${j['event_date']}'),
  );
}

// ── Requests (school communication) & leaves ─────────────────────────────

const requestCategories = [
  ('general', 'General', LucideIcons.messageCircle),
  ('academic', 'Academic', LucideIcons.graduationCap),
  ('fee', 'Fees', LucideIcons.wallet),
  ('transport', 'Transport', LucideIcons.bus),
  ('health', 'Health', LucideIcons.heartPulse),
  ('other', 'Other', LucideIcons.ellipsis),
];

String requestCategoryLabel(String c) =>
    requestCategories.where((e) => e.$1 == c).firstOrNull?.$2 ?? 'General';

class SchoolRequest {
  const SchoolRequest({
    required this.id,
    required this.category,
    required this.subject,
    required this.status,
    required this.studentName,
    required this.updatedAt,
    this.lastMessage,
    this.lastSender,
  });
  final int id;
  final String category;
  final String subject;
  final String status; // active | resolved | closed
  final String studentName;
  final DateTime updatedAt;
  final String? lastMessage;
  final String? lastSender; // parent | school

  bool get closed => status == 'closed';

  factory SchoolRequest.fromJson(Map<String, dynamic> j) => SchoolRequest(
    id: _i(j['id']),
    category: '${j['category']}',
    subject: '${j['subject']}',
    status: '${j['status']}',
    studentName: '${j['student_name']}',
    updatedAt: DateTime.parse('${j['updated_at']}').toLocal(),
    lastMessage: _s(j['last_message']),
    lastSender: _s(j['last_sender']),
  );
}

class RequestMessage {
  const RequestMessage(this.fromSchool, this.text, this.at);
  final bool fromSchool;
  final String text;
  final DateTime at;

  factory RequestMessage.fromJson(Map<String, dynamic> j) => RequestMessage(
    '${j['sender']}' == 'school',
    '${j['message']}',
    DateTime.parse('${j['created_at']}').toLocal(),
  );
}

class RequestThread {
  const RequestThread(this.request, this.messages);
  final SchoolRequest request;
  final List<RequestMessage> messages;
}

class LeaveApplication {
  const LeaveApplication({
    required this.id,
    required this.studentName,
    required this.from,
    required this.to,
    required this.reason,
    required this.status,
    this.note,
  });
  final int id;
  final String studentName;
  final DateTime from;
  final DateTime to;
  final String reason;
  final String status; // pending | approved | rejected
  final String? note;

  int get days => to.difference(from).inDays + 1;

  factory LeaveApplication.fromJson(Map<String, dynamic> j) => LeaveApplication(
    id: _i(j['id']),
    studentName: '${j['student_name']}',
    from: parseDay('${j['from_date']}'),
    to: parseDay('${j['to_date']}'),
    reason: '${j['reason']}',
    status: '${j['status']}',
    note: _s(j['school_note']),
  );
}

// ─────────────────────────────────────────────────────────────────────────
// API calls. Every method returns parsed models or throws Exception(message).
// ─────────────────────────────────────────────────────────────────────────

class PlusApi {
  PlusApi._();
  static final _api = ApiService();

  static Map<String, dynamic> _data(dynamic res) =>
      (res['data'] ?? const {}) as Map<String, dynamic>;

  static Future<PlusOverview> overview(int child) async =>
      PlusOverview.fromJson(
        _data(await _api.get(ApiConfig.plusOverview(child))),
      );

  static Future<MonthAttendance> attendance(int child, String month) async =>
      MonthAttendance.fromJson(
        _data(await _api.get(ApiConfig.plusAttendance(child, month))),
      );

  static Future<List<CalEvent>> calendar(String month) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusCalendar(month)))['events']
            as List)
      CalEvent.fromJson(e as Map<String, dynamic>),
  ];

  static Future<List<DiaryEntry>> diary(int child, [String? category]) async =>
      [
        for (final e
            in _data(
                  await _api.get(ApiConfig.plusDiary(child, category)),
                )['entries']
                as List)
          DiaryEntry.fromJson(e as Map<String, dynamic>),
      ];

  static Future<List<ExamMarks>> marks(int child) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusMarks(child)))['exams'] as List)
      ExamMarks.fromJson(e as Map<String, dynamic>),
  ];

  static Future<ProfileData> profile(int child) async {
    final d = _data(await _api.get(ApiConfig.plusProfile(child)));
    return ProfileData(
      StudentProfile.fromJson(d['student'] as Map<String, dynamic>),
      d['school'] == null
          ? null
          : SchoolInfo.fromJson(d['school'] as Map<String, dynamic>),
    );
  }

  static Future<List<Achievement>> achievements(int child) async => [
    for (final e
        in _data(
              await _api.get(ApiConfig.plusAchievements(child)),
            )['achievements']
            as List)
      Achievement.fromJson(e as Map<String, dynamic>),
  ];

  static Future<List<AuthorizedPerson>> persons(int child) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusPersons(child)))['persons']
            as List)
      AuthorizedPerson.fromJson(e as Map<String, dynamic>),
  ];

  static Future<void> addPerson(
    int child, {
    required String name,
    required String relation,
    String? phone,
    String? address,
  }) => _api.post(ApiConfig.plusPersons(child), {
    'name': name,
    'relation': relation,
    'phone': phone,
    'address': address,
  });

  static Future<void> removePerson(int child, int id) =>
      _api.delete(ApiConfig.plusPerson(child, id));

  static Future<void> linkChild(String admissionNo, DateTime dob) => _api.post(
    ApiConfig.plusLinkChild,
    {'admission_no': admissionNo, 'dob': dayKey(dob)},
  );

  static Future<SyllabusData> syllabus(int child) async {
    final d = _data(await _api.get(ApiConfig.plusSyllabus(child)));
    return SyllabusData(int.tryParse('${d['class_level']}'), [
      for (final e in d['subjects'] as List)
        SyllabusSubject.fromJson(e as Map<String, dynamic>),
    ]);
  }

  static Future<List<FeedbackItem>> feedback(int child) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusFeedback(child)))['feedback']
            as List)
      FeedbackItem.fromJson(e as Map<String, dynamic>),
  ];

  static Future<List<ActivityItem>> activities(int child) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusActivities(child)))['activities']
            as List)
      ActivityItem.fromJson(e as Map<String, dynamic>),
  ];

  static Future<List<GalleryPhoto>> gallery(int child) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusGallery(child)))['photos']
            as List)
      GalleryPhoto.fromJson(e as Map<String, dynamic>),
  ];

  static Future<List<SchoolRequest>> requests([String? status]) async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusRequests(status)))['requests']
            as List)
      SchoolRequest.fromJson(e as Map<String, dynamic>),
  ];

  static Future<RequestThread> request(int id) async {
    final d = _data(await _api.get(ApiConfig.plusRequest(id)));
    return RequestThread(
      SchoolRequest.fromJson({
        ...(d['request'] as Map<String, dynamic>),
        'last_message': null,
        'last_sender': null,
      }),
      [
        for (final m in d['messages'] as List)
          RequestMessage.fromJson(m as Map<String, dynamic>),
      ],
    );
  }

  static Future<void> createRequest({
    required int child,
    required String category,
    required String subject,
    required String message,
  }) => _api.post(ApiConfig.plusRequests(null), {
    'student_id': child,
    'category': category,
    'subject': subject,
    'message': message,
  });

  static Future<void> sendMessage(int id, String message) =>
      _api.post(ApiConfig.plusRequestMessages(id), {'message': message});

  static Future<void> closeRequest(int id) =>
      _api.post(ApiConfig.plusRequestClose(id), {});

  static Future<List<LeaveApplication>> leaves() async => [
    for (final e
        in _data(await _api.get(ApiConfig.plusLeaves))['leaves'] as List)
      LeaveApplication.fromJson(e as Map<String, dynamic>),
  ];

  static Future<void> applyLeave({
    required int child,
    required DateTime from,
    required DateTime to,
    required String reason,
  }) => _api.post(ApiConfig.plusLeaves, {
    'student_id': child,
    'from_date': dayKey(from),
    'to_date': dayKey(to),
    'reason': reason,
  });
}

// ─────────────────────────────────────────────────────────────────────────
// The signed-in guardian's children and which one is selected.
// ─────────────────────────────────────────────────────────────────────────

class PlusSession extends ChangeNotifier {
  List<ChildInfo> children = const [];
  int? selectedId;
  bool loading = true;
  String? error;

  ChildInfo? get selected =>
      children.where((c) => c.id == selectedId).firstOrNull;

  Future<void> load() async {
    loading = true;
    error = null;
    notifyListeners();
    try {
      final res = await ApiService().get(ApiConfig.parentChildren);
      children = [
        for (final c in (res['data'] as List))
          ChildInfo.fromJson(c as Map<String, dynamic>),
      ];
      if (children.every((c) => c.id != selectedId)) {
        selectedId = children.isEmpty ? null : children.first.id;
      }
    } catch (e) {
      error = '$e'.replaceFirst('Exception: ', '');
    }
    loading = false;
    notifyListeners();
  }

  void select(int id) {
    if (id == selectedId) return;
    selectedId = id;
    notifyListeners();
  }
}
