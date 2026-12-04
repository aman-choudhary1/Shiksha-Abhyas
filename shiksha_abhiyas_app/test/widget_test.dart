import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shiksha_abhiyas_app/screens/modules/tests/take_test_screen.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';
import 'package:shiksha_abhiyas_app/main.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/student/student_bloc/student_bloc.dart';
import 'package:shiksha_abhiyas_app/services/mock_data.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

/// Walks the app at a typical phone size. Layout overflows throw in tests,
/// so this doubles as an overflow check for every screen.
Future<void> loadFont(String family, String path) async {
  final loader = FontLoader(family)
    ..addFont(Future.value(ByteData.sublistView(File(path).readAsBytesSync())));
  await loader.load();
}

void main() {
  setUpAll(() async {
    FlutterSecureStorage.setMockInitialValues(
      {},
    ); // no platform plugin in tests
    await loadFont('Outfit', 'assets/fonts/Outfit.ttf');
    await loadFont('Inter', 'assets/fonts/Inter.ttf');
  });

  /// Opens the app. With [as], a saved session for that demo user already
  /// exists (as after a previous sign-in), so the splash goes straight to the
  /// portal and these walkthroughs need no backend.
  Future<void> openApp(WidgetTester tester, {UserRole? as}) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 3;
    // Looping brand animation would stop pumpAndSettle; real devices keep it.
    tester.platformDispatcher.accessibilityFeaturesTestValue =
        const FakeAccessibilityFeatures(disableAnimations: true);
    addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
    addTearDown(tester.view.reset);
    final db = LocalDatabase();
    await db.clear();
    if (as != null) {
      await db.saveLogin('test', MockData.users[as]!);
    }
    await tester.pumpWidget(const ShikshaApp());
    await tester.pump(const Duration(seconds: 3));
    await tester.pumpAndSettle();
  }

  /// Taps a bottom-bar tab. Only the selected tab shows its text, so the
  /// others are found by their accessibility label.
  Future<void> tab(WidgetTester tester, String label) async {
    await tester.tap(
      find.descendant(
        of: find.byType(FloatNavBar),
        matching: find.byWidgetPredicate(
          (w) => w is Semantics && w.properties.label == label,
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('splash leads to login when signed out', (tester) async {
    await openApp(tester);
    expect(find.text('Welcome Back!'), findsOneWidget);
  });

  testWidgets('login asks for both fields before calling the API', (
    tester,
  ) async {
    await openApp(tester);
    await tester.tap(find.text('Sign in as Student').last);
    await tester.pumpAndSettle();
    expect(
      find.text('Please enter both your email/phone and password.'),
      findsOneWidget,
    );
  });

  // The exam-taking part of this walkthrough is removed on purpose: that
  // screen is being rebuilt against the real attempt API (own tests then).
  testWidgets(
    'student: shows an error with retry when the API is unreachable',
    (tester) async {
      await openApp(tester, as: UserRole.student);
      expect(find.text('Something went wrong'), findsOneWidget);
      expect(find.text('Try again'), findsOneWidget);
    },
  );

  test(
    'student tests: one card per test, latest attempt, in-progress wins',
    () {
      Map<String, dynamic> row(String test, String attempt, String? status) => {
        'id': test,
        'title': 'T$test',
        'description': null,
        'total_marks': 6,
        'duration_mins': 20,
        'class_level': 10,
        'subject_name': 'Science',
        'my_attempt_id': attempt == '' ? null : attempt,
        'my_status': status,
        'score': status == null ? null : 3,
        'percentage': status == null ? null : '50.00',
      };
      final tests = StudentBloc.oneCardPerTest([
        row('1', '1', 'submitted'),
        row('1', '6', 'submitted'),
        row('1', '4', 'submitted'),
        row('2', '7', 'submitted'),
        row('2', '8', 'in_progress'),
        row('2', '9', 'submitted'),
        row('3', '', null),
      ]);
      expect(tests.length, 3);
      expect(tests.firstWhere((t) => t.id == 1).myAttemptId, 6);
      expect(tests.firstWhere((t) => t.id == 2).isInProgress, isTrue);
      expect(tests.firstWhere((t) => t.id == 3).myStatus, isNull);
    },
  );

  testWidgets('teacher dashboard loads tests from the teacher API', (
    tester,
  ) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.teacher);
    expect(find.text('Priya'), findsOneWidget);
    expect(find.text('Recommended Skill Tests'), findsOneWidget);
    expect(find.text('Cell Biology Quiz'), findsOneWidget);
    expect(server.count('GET /api/teacher/tests'), 1);
    expect(server.count('GET /api/teacher/results'), 1);
    expect(server.count('GET /api/student/tests'), 0);
  });

  testWidgets('parent: real child, report, materials, notices', (tester) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.parent);
    expect(find.text('Sunita'), findsOneWidget);
    expect(find.text('Rahul Kumar'), findsOneWidget);
    expect(server.count('GET /api/parent/children'), 1);
    expect(server.count('GET /api/parent/children/3/report'), 1);

    await tab(tester, 'Report');
    expect(find.text('Subject performance'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Class 10 Science Practice'),
      300,
    );
    expect(find.text('Recent test attempts'), findsOneWidget);

    await tab(tester, 'Materials');
    expect(find.text('Mathematics Handbook'), findsOneWidget);

    await tab(tester, 'Notices');
    expect(find.text('Board Exam Practice Series Live!'), findsOneWidget);
    expect(find.text('2 unread'), findsOneWidget);
    await tester.tap(find.text('Board Exam Practice Series Live!'));
    await tester.pumpAndSettle();
    expect(find.text('1 unread'), findsOneWidget);
    expect(server.count('POST /api/parent/notifications/1/read'), 1);
  });

  // ── Taking a test against a fake server ────────────────────────────────

  // Students and teachers take tests through the same screens; only the
  // endpoint prefix (/api/student vs /api/teacher) differs.
  for (final role in const [UserRole.student, UserRole.teacher]) {
    testWidgets('${role.name}: start, answer, submit, result (real API flow)', (
      tester,
    ) async {
      final server = _FakeServer();
      final dio = ApiService().dio;
      final original = dio.httpClientAdapter;
      dio.httpClientAdapter = server;
      addTearDown(() => dio.httpClientAdapter = original);
      TakeTestScreen.resetForTest();

      await openApp(tester, as: role);
      await tab(tester, 'Tests');
      expect(find.text('Cell Biology Quiz'), findsOneWidget);

      // The card opens the test's intro page; Start there begins the attempt.
      await tester.tap(find.text('Start Practice Test'));
      await tester.pumpAndSettle();
      expect(find.text('Before you begin'), findsOneWidget);
      expect(server.count('POST /api//attempts/start'), 0);

      // A double tap on Start must start the test only once.
      final start = find.text('Start test');
      await tester.tap(start);
      await tester.tap(start, warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 700));
      await tester.pump(const Duration(milliseconds: 700));
      expect(server.count('POST /api/${role.name}/attempts/start'), 1);

      // Timer follows the server's start time (started 60s ago of 20 min).
      expect(find.text('0 of 2 answered'), findsOneWidget);
      expect(find.textContaining(RegExp(r'^(19:0\d|18:5\d)$')), findsOneWidget);

      // Hindi is the default language; read in both to tap the English text.
      await tester.tap(find.text('Both'));
      await tester.pump(const Duration(milliseconds: 300));

      // Choosing an answer saves it right away.
      await tester.tap(find.text('Mitochondria'));
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.text('1 of 2 answered'), findsOneWidget);
      expect(server.count('POST /api/${role.name}/attempts/9/answer'), 1);
      expect(server.lastAnswerBody, {'question_id': 1, 'selected_key': 'B'});

      await tester.tap(find.text('Next'));
      await tester.pump(const Duration(milliseconds: 700));
      await tester.tap(find.text('Submit test'));
      await tester.pump(const Duration(milliseconds: 500));

      // Summary dialog like the web: 1 answered, 1 unanswered, 0 marked.
      expect(find.text('Ready to Submit?'), findsOneWidget);
      expect(find.text('Unanswered'), findsOneWidget);
      await tester.tap(find.text('Confirm Submission'));
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pump(const Duration(seconds: 2));

      expect(server.count('POST /api/${role.name}/attempts/9/submit'), 1);
      // A teacher's calls never go to the student endpoints.
      expect(
        server.calls.where(
          (c) => c.contains(
            '/api/${role == UserRole.student ? 'teacher' : 'student'}/',
          ),
        ),
        isEmpty,
      );
      expect(find.text('Excellent effort!'), findsOneWidget);
      expect(find.text('1/2'), findsOneWidget);
    });
  }

  test('missing Hindi is left out, never shown as "null"', () {
    expect(cleanText(null), isNull);
    expect(cleanText('  '), isNull);
    expect(cleanText('null'), isNull);
    expect(cleanText(' NULL '), isNull);
    expect(cleanText('हिंदी'), 'हिंदी');

    // Both: English then Hindi, only when Hindi exists.
    expect(languageLines('Cell', 'कोशिका', QuestionLang.both), [
      'Cell',
      'कोशिका',
    ]);
    expect(languageLines('Cell', null, QuestionLang.both), ['Cell']);
    expect(languageLines('42', '42', QuestionLang.both), ['42']);
    // English only / Hindi only (falls back to English when no Hindi).
    expect(languageLines('Cell', 'कोशिका', QuestionLang.english), ['Cell']);
    expect(languageLines('Cell', 'कोशिका', QuestionLang.hindi), ['कोशिका']);
    expect(languageLines('Cell', null, QuestionLang.hindi), ['Cell']);

    final q = Question.fromJson({
      'id': 1,
      'question_text_en': 'Q?',
      'question_text_hi': 'null',
      'marks': 1,
      'options': [
        {'key': 'A', 'text_en': 'One', 'text_hi': null},
      ],
    });
    expect(q.textHi, isNull);
    expect(q.lines(QuestionLang.both), ['Q?']);
  });

  testWidgets('exam: language toggle, missing translations, clear choice', (
    tester,
  ) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);
    TakeTestScreen.resetForTest();

    await openApp(tester, as: UserRole.student);
    await tab(tester, 'Tests');
    await tester.tap(find.text('Start Practice Test'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Start test'));
    await tester.pump(const Duration(milliseconds: 700));
    await tester.pump(const Duration(milliseconds: 700));

    const english = 'What is the powerhouse of the cell?';
    const hindi = 'कोशिका का पावरहाउस क्या है?';
    // Hindi is selected by default.
    expect(find.text(hindi), findsOneWidget);
    expect(find.text(english), findsNothing);
    await tester.tap(find.text('English'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text(english), findsOneWidget);
    expect(find.text(hindi), findsNothing);
    await tester.tap(find.text('Both'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text(english), findsOneWidget);
    expect(find.text(hindi), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 300));

    // Topic bar shows the current topic; the sheet lists all and jumps.
    expect(find.text('Topic 1 of 2'), findsOneWidget);
    expect(find.text('Biology'), findsOneWidget);
    await tester.tap(find.text('Biology'));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
    expect(find.text('Go to a topic'), findsOneWidget);
    await tester.tap(find.text('Chemistry'));
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.text('Topic 2 of 2'), findsOneWidget);
    await tester.tap(find.text('Chemistry'));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
    await tester.tap(find.text('Biology'));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
    expect(find.text('Topic 1 of 2'), findsOneWidget);
    expect(find.text('Topic 1 of 2'), findsOneWidget);
    // Report a mistake: choose what is wrong, add details, send.
    await tester.tap(find.byTooltip('Report mistake'));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
    expect(find.text('Report a mistake'), findsOneWidget);
    // Nothing chosen yet: a message is shown and nothing is sent.
    await tester.tap(find.text('Send report'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(server.count('POST /api/student/reports'), 0);
    await tester.tap(find.text('Mistake in the question'));
    await tester.pump(const Duration(milliseconds: 300));
    await tester.enterText(find.byType(TextField), 'Typo in the question');
    await tester.tap(find.text('Send report'));
    for (var i = 0; i < 4; i++) {
      await tester.pump(const Duration(milliseconds: 300));
    }
    expect(server.count('POST /api/student/reports'), 1);
    final sent = server.lastReportBody as Map;
    expect(sent['issue_type'], 'question_error');
    expect(sent['question_id'], 1);
    expect(sent['attempt_id'], 9);
    expect(sent['comment'], 'Typo in the question');
    expect(find.byTooltip('Reported'), findsOneWidget);
    // Let the thank-you snackbar disappear.
    await tester.pump(const Duration(seconds: 5));
    await tester.pump(const Duration(seconds: 1));
    // Answer, then clear the choice (DELETE on the attempt's answer).
    await tester.tap(find.text('Mitochondria'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('1 of 2 answered'), findsOneWidget);
    await tester.tap(find.text('Clear choice'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(server.count('DELETE /api/student/attempts/9/answer/1'), 1);
    expect(find.text('Clear choice'), findsNothing);
    expect(find.text('0 of 2 answered'), findsOneWidget);

    // Question 2 has no Hindi: just the English, and never the word "null".
    await tester.tap(find.text('Skip'));
    await tester.pump(const Duration(milliseconds: 700));
    expect(find.text('Second question?'), findsOneWidget);
    expect(find.text('null'), findsNothing);
  });

  testWidgets('student: a failed start can be retried without a new attempt', (
    tester,
  ) async {
    final server = _FakeServer()..failQuestionsOnce = true;
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);
    TakeTestScreen.resetForTest();

    await openApp(tester, as: UserRole.student);
    await tab(tester, 'Tests');
    await tester.tap(find.text('Start Practice Test'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Start test'));
    await tester.pump(const Duration(milliseconds: 700));
    await tester.pump(const Duration(milliseconds: 700));

    // Questions failed to load: error with retry, nothing else started.
    expect(find.text('Something went wrong'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    await tester.pump(const Duration(milliseconds: 700));
    await tester.pump(const Duration(milliseconds: 700));

    // Start was asked again; the server resumes the same attempt (id 9).
    expect(server.count('POST /api/student/attempts/start'), 2);
    expect(find.text('0 of 2 answered'), findsOneWidget);
  });
}

/// Pretends to be the backend for the exam flow.
class _FakeServer implements HttpClientAdapter {
  final calls = <String>[];
  Object? lastAnswerBody;
  Object? lastReportBody;
  bool failQuestionsOnce = false;

  int count(String call) => calls.where((c) => c == call).length;

  @override
  void close({bool force = false}) {}

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    // Resolved path (the base URL already carries /api); tolerate a stray //.
    final full = options.uri.path.replaceAll('//', '/');
    final path = full.substring(
      full.indexOf('/api/'),
    ); // drop any sub-path prefix
    final call = '${options.method} $path';
    calls.add(call);
    var status = 200;
    late Object body;
    // Teachers use the same endpoints under /api/teacher, so they get the
    // same fixtures as students.
    switch (call.replaceFirst('/api/teacher/', '/api/student/')) {
      case 'GET /api/student/tests':
        body = {
          'tests': [
            {
              'id': '7',
              'title': 'Cell Biology Quiz',
              'description': 'Basics',
              'total_marks': 2,
              'duration_mins': 20,
              'class_level': 10,
              'subject_name': 'Science',
              'my_attempt_id': null,
              'my_status': null,
              'score': null,
              'percentage': null,
            },
          ],
        };
      case 'GET /api/student/results':
        body = {'results': [], 'pagination': {}};
      case 'POST /api/student/attempts/start':
        body = {
          'attemptId': '9',
          'resumed': false,
          'test': {'duration_mins': 20},
        };
      case 'GET /api/student/attempts/9/questions':
        if (failQuestionsOnce) {
          failQuestionsOnce = false;
          status = 500;
          body = {};
          break;
        }
        body = {
          'attempt': {
            'id': '9',
            'status': 'in_progress',
            'started_at': DateTime.now()
                .toUtc()
                .subtract(const Duration(seconds: 60))
                .toIso8601String(),
          },
          'questions': [
            _question(
              1,
              'What is the powerhouse of the cell?',
              'Nucleus',
              'Mitochondria',
            ),
            _question(2, 'Second question?', 'Yes', 'No'),
          ],
        };
      case 'POST /api/student/attempts/9/answer':
        lastAnswerBody = options.data;
        body = {'saved': true, 'isCorrect': true};
      case 'GET /api/student/reports':
        body = {'reports': []};
      case 'POST /api/student/reports':
        lastReportBody = options.data;
        body = {'id': 1};
      case 'DELETE /api/student/attempts/9/answer/1':
        body = {'cleared': true};
      case 'POST /api/student/attempts/9/submit':
        body = {
          'attemptId': 9,
          'score': 1,
          'totalMarks': 2,
          'percentage': 50,
          'timeTakenSec': 75,
          'answeredCount': 1,
          'review': [
            {
              'question_id': 1,
              'selected_key': 'B',
              'is_correct': true,
              'correct_key': 'B',
            },
            {
              'question_id': 2,
              'selected_key': null,
              'is_correct': null,
              'correct_key': 'A',
            },
          ],
        };
      // Parent portal. Numbers come as text, like the real database sends.
      case 'GET /api/parent/children':
        body = [
          {
            'id': 3,
            'full_name': 'Rahul Kumar',
            'email': 'student@shiksha.local',
            'phone': null,
            'class_level': 10,
            'section': 'A',
            'school_name': 'Government Higher Secondary School',
            'board': 'MPBSE',
            'roll_number': '2026-A12',
          },
        ];
      case 'GET /api/parent/children/3/report':
        body = {
          'studentId': 3,
          'overall': {
            'total_attempts': '6',
            'completed': '6',
            'avg_percentage': '50.00',
            'best_percentage': '83.33',
            'total_score_earned': '16',
          },
          'subjectBreakdown': [
            {
              'subject': 'Science',
              'attempts': '5',
              'avg_pct': '50.00',
              'best_pct': '83.33',
            },
            {
              'subject': 'Social Science',
              'attempts': '1',
              'avg_pct': '40.00',
              'best_pct': '40.00',
            },
          ],
          'recentTests': [
            {
              'id': 21,
              'title': 'Class 10 Science Practice',
              'score': '3',
              'total_marks': 6,
              'percentage': '50.00',
              'submitted_at': '2026-11-18T10:00:00.000Z',
              'subject': 'Science',
            },
          ],
        };
      case 'GET /api/parent/materials':
        body = {
          'materials': [
            {
              'id': 1,
              'title': 'Mathematics Handbook',
              'description': 'Step-by-step solutions',
              'file_url': '/uploads/materials/a.pdf',
              'file_name': 'a.pdf',
              'file_type': 'application/pdf',
              'file_size_bytes': null,
              'download_count': 0,
              'subject_name': 'Mathematics',
              'class_level': 10,
            },
          ],
        };
      case 'GET /api/parent/notifications':
        body = [
          {
            'id': 1,
            'title': 'Board Exam Practice Series Live!',
            'body': 'Weekly mock tests are now accessible.',
            'is_important': true,
            'created_at': '2026-11-11T08:00:00.000Z',
            'read_at': null,
          },
          {
            'id': 2,
            'title': 'Special Doubt Clearing Sessions',
            'body': 'Please review the accuracy report.',
            'is_important': false,
            'created_at': '2026-11-11T07:00:00.000Z',
            'read_at': null,
          },
        ];
      case 'POST /api/parent/notifications/1/read':
        body = {};
      default:
        status = 404;
        body = {};
    }
    final json = status == 200
        ? jsonEncode({'success': true, 'message': 'ok', 'data': body})
        : jsonEncode({'success': false});
    return ResponseBody.fromString(
      json,
      status,
      headers: {
        Headers.contentTypeHeader: ['application/json'],
        'date': [HttpDate.format(DateTime.now().toUtc())],
      },
    );
  }

  static Map<String, dynamic> _question(
    int id,
    String text,
    String a,
    String b,
  ) => {
    'id': '$id',
    'question_text_en': text,
    'subject_name': id == 1 ? 'Biology' : 'Chemistry',
    // Only the first question has a Hindi translation; the second has none
    // (null), and one option holds the word "null".
    'question_text_hi': id == 1 ? 'कोशिका का पावरहाउस क्या है?' : null,
    'marks': 1,
    'options': [
      {'key': 'A', 'text_en': a, 'text_hi': id == 1 ? 'केंद्रक' : 'null'},
      {'key': 'B', 'text_en': b, 'text_hi': id == 1 ? 'माइटोकॉन्ड्रिया' : null},
    ],
    'selected_key': null,
  };
}
