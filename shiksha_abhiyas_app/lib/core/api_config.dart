import 'package:flutter/foundation.dart';

/// Server address and every API path in one place.
///
///  * Android emulator        -> http://10.0.2.2:4000
///  * Physical Android phone  -> your PC's Wi-Fi IP, e.g.
///      flutter run --dart-define=API_BASE_URL=http://192.168.x.x:4000
///  * iOS simulator / desktop -> http://localhost:4000
class ApiConfig {
  static const apiVersion = "/api";
  static const _override = String.fromEnvironment('API_BASE_URL');
  static String get baseUrl {
    if (_override.isNotEmpty) return _override;
    final isAndroid =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
    // return 'http://vskcg.in/shiksha-abhyas-api/$apiVersion';
    // return 'https://vsk.cg.gov.in/abhyas-api/$apiVersion';
    return 'http://10.62.1.112:4000/$apiVersion';
    // return 'http://192.168.1.7:4000/$apiVersion';
    // return 'http://10.62.1.201/shiksha-abhyas-api/$apiVersion';
  }

  /// Shows the "Auto-fill demo account" card on the login screen, in every
  /// build. Turn it off for production: --dart-define=SHOW_DEMO=false
  static const showDemoLogin = bool.fromEnvironment(
    'SHOW_DEMO',
    defaultValue: true,
  );

  ///Apis
  static const login = "/auth/login";
  // Teacher sign-up: check the number, then register (waits for approval).
  static const registerCheck = "/auth/register/check";
  static const register = "/auth/register";
  // Students and teachers take tests through identical endpoints that only
  // differ by prefix, so [role] is the portal name: "student" or "teacher".
  static String tests(String role) => "/$role/tests";
  static String results(String role) => "/$role/results";
  static String attemptStart(String role) => "/$role/attempts/start";
  static String attemptQuestions(String role, int id) =>
      "/$role/attempts/$id/questions";
  static String attemptAnswer(String role, int id) =>
      "/$role/attempts/$id/answer";
  static String attemptClear(String role, int id, int questionId) =>
      "/$role/attempts/$id/answer/$questionId";

  /// Report a mistake in a question (POST), or list my reports (GET).
  static String reports(String role) => "/$role/reports";

  /// Practice without a timer: subjects/topics, a set of questions, one answer check.
  static String practiceOverview(String role) => "/$role/practice/overview";
  static String practiceQuestions(String role) => "/$role/practice/questions";
  static String practiceCheck(String role) => "/$role/practice/check";

  /// A submitted attempt again: its questions, answers and explanations.
  static String attemptReview(String role, int id) =>
      "/$role/attempts/$id/review";

  /// The result card as a PDF file made by the server.
  static String attemptReportPdf(String role, int id) =>
      "/$role/attempts/$id/report.pdf";
  static String attemptSubmit(String role, int id) =>
      "/$role/attempts/$id/submit";

  // Parent portal.
  static const parentChildren = "/parent/children";
  static String parentReport(int childId) => "/parent/children/$childId/report";
  static const parentMaterials = "/parent/materials";
  static String parentMaterialDownload(int id) =>
      "/parent/materials/$id/download";
  static const parentNotifications = "/parent/notifications";
  static String parentNoticeRead(int id) => "/parent/notifications/$id/read";

  // Student Plus portal (role student_plus). Children, report, materials and
  // notices reuse the parent endpoints above.
  static const _plus = "/student-plus";
  static String plusOverview(int c) => "$_plus/children/$c/overview";
  static String plusAttendance(int c, String month) =>
      "$_plus/children/$c/attendance?month=$month";
  static String plusCalendar(String month) => "$_plus/calendar?month=$month";
  static String plusDiary(int c, String? category) =>
      "$_plus/children/$c/diary${category == null ? '' : '?category=$category'}";
  static String plusMarks(int c) => "$_plus/children/$c/marks";
  static String plusProfile(int c) => "$_plus/children/$c/profile";
  static String plusAchievements(int c) => "$_plus/children/$c/achievements";
  static String plusPersons(int c) => "$_plus/children/$c/authorized-persons";
  static const plusLinkChild = "$_plus/children/link";
  static String plusSyllabus(int c) => "$_plus/children/$c/syllabus";
  static String plusFeedback(int c) => "$_plus/children/$c/feedback";
  static String plusActivities(int c) => "$_plus/children/$c/co-curricular";
  static String plusGallery(int c) => "$_plus/children/$c/gallery";
  static String plusRequests(String? status) =>
      "$_plus/requests${status == null ? '' : '?status=$status'}";
  static String plusRequest(int id) => "$_plus/requests/$id";
  static String plusRequestMessages(int id) => "$_plus/requests/$id/messages";
  static String plusRequestClose(int id) => "$_plus/requests/$id/close";
  static const plusLeaves = "$_plus/leaves";

  /// Server root (no /api), where uploaded files such as study materials live.
  static String get serverOrigin => Uri.parse(baseUrl).origin;
}
