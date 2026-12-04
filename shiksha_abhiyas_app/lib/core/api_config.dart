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
    return isAndroid
        ? 'http://vskcg.in/shiksha-abhyas-api/$apiVersion'
        // ? 'http://10.62.1.112:4000/$apiVersion'
        : 'http://10.62.1.201/shiksha-abhyas-api/$apiVersion';
  }

  /// Shows the "Auto-fill demo account" card on the login screen, in every
  /// build. Turn it off for production: --dart-define=SHOW_DEMO=false
  static const showDemoLogin = bool.fromEnvironment(
    'SHOW_DEMO',
    defaultValue: true,
  );

  ///Apis
  static const login = "/auth/login";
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

  /// Server root (no /api), where uploaded files such as study materials live.
  static String get serverOrigin => Uri.parse(baseUrl).origin;
}
