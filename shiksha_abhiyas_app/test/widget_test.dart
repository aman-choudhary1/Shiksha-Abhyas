import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:shiksha_abhiyas_app/screens/modules/student_plus/plus_api.dart';
import 'package:shiksha_abhiyas_app/screens/modules/student_plus/result_pdf.dart';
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
    // Let pending fake-server replies arrive, then settle again.
    await tester.pump(const Duration(milliseconds: 600));
    await tester.pumpAndSettle();
  }

  /// Signed out: the role screen, then the sign-in for [role].
  Future<void> openLogin(WidgetTester tester, String role) async {
    await openApp(tester);
    await tester.tap(find.text(role));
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

  testWidgets('splash leads to the role screen, then login', (tester) async {
    await openApp(tester);
    expect(find.text('Choose Your Role'), findsOneWidget);
    await tester.tap(find.text('Teacher'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome Back!'), findsOneWidget);
    expect(find.text('Signing in as Teacher'), findsOneWidget);
    await tester.tap(find.text('Change'));
    await tester.pumpAndSettle();
    expect(find.text('Choose Your Role'), findsOneWidget);
  });

  testWidgets('login asks for both fields before calling the API', (
    tester,
  ) async {
    await openLogin(tester, 'Teacher');
    await tester.tap(find.text('Sign in as Teacher').last);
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

  test('result card PDF builds with the subjects in it', () async {
    final bytes = await buildResultPdf(
      school: 'Shiksha Abhyas Model School',
      student: 'Rahul Kumar',
      classLabel: 'Class 10',
      admissionNo: 'SA1001',
      exam: ExamMarks(
        classLevel: 10,
        name: 'Half Yearly',
        date: DateTime(2026, 11, 14),
        obtained: 130,
        max: 160,
        percentage: 81.25,
        subjects: const [
          SubjectMark('Mathematics', 70, 80, 'A2'),
          SubjectMark('Science', 60, 80, 'B1'),
        ],
      ),
    );
    expect(String.fromCharCodes(bytes.take(4)), '%PDF');
    expect(bytes.length, greaterThan(1500));
    expect(
      resultFileName(
        'Rahul Kumar',
        ExamMarks(
          classLevel: 10,
          name: 'Half Yearly',
          date: null,
          obtained: 1,
          max: 1,
          percentage: 100,
          subjects: const [],
        ),
      ),
      'Result-Rahul-Half-Yearly-Class-10.pdf',
    );
  });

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
    expect(find.textContaining('Priya'), findsOneWidget);
    expect(find.text('Recommended tests'), findsOneWidget);
    expect(find.text('Cell Biology Quiz'), findsWidgets);
    expect(server.count('GET /api/teacher/tests'), 1);
    expect(server.count('GET /api/teacher/results'), 1);
    expect(server.count('GET /api/student/tests'), 0);
  });

  testWidgets('teacher practice: pick a topic, answer, see the explanation', (
    tester,
  ) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.teacher);
    await tab(tester, 'Practice');
    expect(server.count('GET /api/teacher/practice/overview'), 1);
    expect(find.textContaining('Wrong Questions ·'), findsOneWidget);
    expect(find.text('Child Pedagogy'), findsOneWidget);

    await tester.tap(find.text('Learning Theories · 7'));
    await tester.pumpAndSettle();
    expect(server.count('GET /api/teacher/practice/questions'), 1);
    expect(find.text('What is the powerhouse of the cell?'), findsOneWidget);

    await tester.tap(find.text('Nucleus'));
    await tester.pumpAndSettle();
    expect(server.count('POST /api/teacher/practice/check'), 1);
    expect(find.text('Not quite. The correct answer is B.'), findsOneWidget);
    expect(find.text('Mitochondria make the energy.'), findsOneWidget);

    await tester.tap(find.text('See summary'));
    await tester.pumpAndSettle();
    expect(find.text('Practice finished'), findsOneWidget);
    expect(find.text('0 of 1 correct.'), findsOneWidget);
  });

  testWidgets('parent: real child, report, materials, notices', (tester) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.parent);
    expect(find.text('Rahul Kumar'), findsOneWidget);
    expect(server.count('GET /api/parent/children'), greaterThanOrEqualTo(1));
    expect(
      server.count('GET /api/parent/children/3/report'),
      greaterThanOrEqualTo(1),
    );

    await tab(tester, 'Progress');
    expect(find.text('By Subject'), findsOneWidget);
    await tester.scrollUntilVisible(
      find.text('Class 10 Science Practice'),
      300,
    );
    expect(find.text('Recent Test Attempts'), findsOneWidget);

    await tab(tester, 'Home');
    await tester.scrollUntilVisible(
      find.text('Study Material'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text('Study Material'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Study Material'), warnIfMissed: true);
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Mathematics Handbook'), findsOneWidget);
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
      await tester.tap(find.text('Cell Biology Quiz'));
      await tester.pumpAndSettle();
      expect(find.text('Before you start'), findsOneWidget);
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
      // The result page, like the web one.
      expect(find.text('Good attempt'), findsOneWidget);
      expect(find.text('1/2'), findsOneWidget);
      expect(
        find.textContaining(
          'Social Studies not attempted, so it is not counted',
        ),
        findsOneWidget,
      );
      expect(find.text('PDF'), findsOneWidget);
      expect(find.text('More tests'), findsOneWidget);
      expect(find.text('All results'), findsOneWidget);
      expect(find.text('Subject-wise result'), findsOneWidget);
      expect(find.text('Practise wrong questions'), findsNothing); // none wrong
      // Answers and the explanation are on the page.
      expect(find.text('EXPLANATION', skipOffstage: false), findsWidgets);
      expect(find.text('Report mistake', skipOffstage: false), findsWidgets);
    });
  }

  testWidgets('login: a missing server route never shows technical text', (
    tester,
  ) async {
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = _FakeServer(); // has no /auth/login: answers 404
    addTearDown(() => dio.httpClientAdapter = original);

    await openLogin(tester, 'Teacher');
    await tester.enterText(
      find.byType(TextField).at(0),
      'teacher@shiksha.local',
    );
    await tester.enterText(find.byType(TextField).at(1), 'Secret@123');
    await tester.tap(find.text('Sign in as Teacher'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Route not found'), findsNothing);
    expect(find.textContaining('/api/'), findsNothing);
    expect(
      find.textContaining('We could not reach the service right now'),
      findsOneWidget,
    );
  });

  testWidgets('login: a teacher without a VSK account can sign up', (
    tester,
  ) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openLogin(tester, 'Teacher');
    await tester.ensureVisible(find.text('Sign up'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sign up'));
    await tester.pumpAndSettle();
    expect(find.text('नया खाता बनाएँ'), findsOneWidget);

    // A number that is not valid is turned back before asking the server.
    await tester.enterText(find.byType(TextField), '12345');
    await tester.tap(find.text('आगे बढ़ें'));
    await tester.pumpAndSettle();
    expect(find.textContaining('सही 10 अंकों का मोबाइल नंबर'), findsOneWidget);
    expect(server.count('POST /api/auth/register/check'), 0);

    // A number that already has an account is sent to sign in.
    await tester.enterText(find.byType(TextField), '9000000000');
    await tester.tap(find.text('आगे बढ़ें'));
    await tester.pumpAndSettle();
    expect(find.text('इस नंबर से आपका खाता पहले से है'), findsOneWidget);
    await tester.tap(find.text('दूसरा नंबर डालें'));
    await tester.pumpAndSettle();

    // A new number: name and password, then it waits for the admin.
    await tester.enterText(find.byType(TextField), '9876543210');
    await tester.tap(find.text('आगे बढ़ें'));
    await tester.pumpAndSettle();
    expect(find.textContaining('नया नंबर, आगे बढ़ें'), findsOneWidget);
    await tester.enterText(find.byType(TextField).at(0), 'सुनीता वर्मा');
    await tester.enterText(find.byType(TextField).at(1), '123');
    await tester.tap(find.text('पंजीकरण करें'));
    await tester.pumpAndSettle();
    expect(
      find.textContaining('पासवर्ड कम से कम 6 अक्षर का रखें'),
      findsOneWidget,
    );
    expect(server.count('POST /api/auth/register'), 0);
    await tester.enterText(find.byType(TextField).at(1), 'secret123');
    await tester.tap(find.text('पंजीकरण करें'));
    await tester.pumpAndSettle();
    expect(server.count('POST /api/auth/register'), 1);
    expect(server.lastRequestBody, {
      'full_name': 'सुनीता वर्मा',
      'phone': '9876543210',
      'password': 'secret123',
    });
    expect(find.text('पंजीकरण हो गया!'), findsOneWidget);

    // Back on sign-in with the number filled in.
    await tester.tap(find.text('Login पेज पर जाएँ'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome Back!'), findsOneWidget);
    expect(find.text('9876543210'), findsOneWidget);
  });

  testWidgets('my results: review, PDF, retake and reported questions', (
    tester,
  ) async {
    final server = _FakeServer()
      ..results = [
        {
          'id': 9,
          'test_id': 7,
          'title': 'Cell Biology Quiz',
          'subject_name': 'Science',
          'score': 1,
          'total_marks': 4,
          'counted_marks': 2,
          'raw_percentage': 25,
          'skipped_subject': 'Social Studies',
          'percentage': 50,
          'time_taken_sec': 75,
          'submitted_at': '2026-11-18T10:00:00.000Z',
          'question_count': 4,
          'correct_count': 1,
          'wrong_count': 1,
          'attempt_no': 2,
        },
      ]
      ..reports = [
        {
          'id': 1,
          'question_id': 1,
          'issue_type': 'wrong_answer',
          'suggested_key': 'A',
          'status': 'fixed',
          'admin_note': 'Thanks, corrected.',
          'question_text_en': 'What is the powerhouse of the cell?',
        },
      ];
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.teacher);
    await tab(tester, 'Results');

    // The list is long: scroll down to the result card.
    await tester.scrollUntilVisible(
      find.text('Retake'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    // The attempt number is shown, with the reason for the counted marks.
    expect(find.textContaining('Attempt 2'), findsOneWidget);
    expect(find.textContaining('1 Correct'), findsOneWidget);
    expect(find.textContaining('2 Skipped'), findsOneWidget);
    expect(find.textContaining('Social Studies not attempted'), findsOneWidget);

    // What the admin decided about a reported question.
    await tester.scrollUntilVisible(
      find.text('Questions you reported'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Corrected by admin'), findsOneWidget);
    expect(find.textContaining('Thanks, corrected.'), findsOneWidget);
    expect(find.textContaining('You suggested A'), findsOneWidget);

    // Review opens the full answers again from the server.
    await tester.ensureVisible(find.text('Cell Biology Quiz'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Cell Biology Quiz'));
    await tester.pumpAndSettle();
    expect(server.count('GET /api/teacher/attempts/9/review'), 1);
    expect(find.text('Test review'), findsOneWidget);
    expect(find.text('Subject-wise result'), findsOneWidget);
    expect(find.text('Practise wrong questions'), findsOneWidget); // 1 wrong
  });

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
    await tester.tap(find.text('Cell Biology Quiz'));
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
    expect(find.text('Go to a Topic'), findsOneWidget);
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
    await tester.tap(find.text('Cell Biology Quiz'));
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

  // ── Student Plus ───────────────────────────────────────────────────────
  testWidgets('login: every portal can sign in', (tester) async {
    await openApp(tester);
    expect(find.textContaining('Student Plus'), findsNothing);
    for (final role in ['Student', 'Parent']) {
      await tester.tap(find.text(role));
      await tester.pumpAndSettle();
      expect(find.text('Coming soon'), findsNothing);
      expect(find.text('Sign in as $role'), findsOneWidget);
      expect(find.byType(TextField), findsWidgets);
      await tester.tap(find.text('Change'));
      await tester.pumpAndSettle();
    }
  });

  testWidgets('student plus: home, attendance, diary, chat and profile', (
    tester,
  ) async {
    final server = _FakeServer();
    final dio = ApiService().dio;
    final original = dio.httpClientAdapter;
    dio.httpClientAdapter = server;
    addTearDown(() => dio.httpClientAdapter = original);

    await openApp(tester, as: UserRole.studentPlus);

    // Home: greeting, attendance hero, diary and the feature tiles.
    // The student is on top (name, class, school), not the parent.
    expect(find.text('Rahul Kumar'), findsOneWidget);
    expect(find.text('Meena'), findsNothing);
    expect(find.text('Dashboard'), findsOneWidget);
    expect(find.text('Class 10 [A]'), findsOneWidget);
    expect(find.text('Attendance Summary'), findsOneWidget);
    expect(find.text('Total Days'), findsOneWidget);
    expect(find.text('Present'), findsOneWidget);
    expect(find.textContaining('streak'), findsNothing); // hidden for now
    // The diary has its own tab and tile; it is not repeated on Home.
    expect(find.text('Exercise 4.2, questions 1 to 8'), findsNothing);
    expect(server.count('GET /api/parent/children'), greaterThanOrEqualTo(1));
    expect(server.count('GET /api/student-plus/children/3/overview'), 1);

    // Attendance screen.
    await tester.tap(find.text('View Details'));
    await tester.pumpAndSettle();
    expect(find.text('Overall attendance'), findsOneWidget);
    expect(find.text('9/10 days'), findsOneWidget);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    // Small helpers: open a home tile (scrolling it clear of the nav bar), go back.
    Future<void> openTile(String name) async {
      await tester.scrollUntilVisible(
        find.text(name),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.ensureVisible(find.text(name));
      await tester.pumpAndSettle();
      // Lift it above the floating nav bar if it is hidden behind it.
      if (tester.getCenter(find.text(name)).dy > 690) {
        await tester.drag(find.byType(Scrollable).first, const Offset(0, -150));
        await tester.pumpAndSettle();
      }
      await tester.tap(find.text(name));
      await tester.pumpAndSettle();
    }

    Future<void> back() async {
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
    }

    // The sections follow the school app: same names and order.
    // Walk down the page: each section heading appears, in this order.    final list = find.byType(Scrollable).first;    for (final section in [      'Academic Overview',      'Student Services',      'Parent Services',      'Other Services',    ]) {      await tester.scrollUntilVisible(find.text(section), 200, scrollable: list);      expect(find.text(section), findsOneWidget);    }    await tester.drag(list, const Offset(0, 3000)); // back to the top    await tester.pumpAndSettle();

    // School calendar from the attendance card.
    await tester.tap(find.text('Calendar'));
    await tester.pumpAndSettle();
    expect(find.text('School calendar'), findsOneWidget);
    expect(find.text('Parent-Teacher Meeting'), findsWidgets);
    await back();

    // Academic Performance: pick a class, open a result, download button.
    await openTile('Academic Performance');
    expect(find.text('Class 10'), findsOneWidget);
    expect(find.text('Half Yearly'), findsOneWidget);
    expect(find.text('Annual Exam'), findsNothing);
    await tester.tap(find.text('Class 10'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Class 9').last);
    await tester.pumpAndSettle();
    expect(find.text('Annual Exam'), findsOneWidget);
    expect(find.text('Half Yearly'), findsNothing);
    await tester.tap(find.text('Class 9'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Class 10').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Half Yearly'));
    await tester.pumpAndSettle();
    expect(find.text('Mathematics'), findsOneWidget);
    expect(find.text('Download result'), findsOneWidget);
    await back();
    await back();

    await openTile('Syllabus');
    // Summary, subject cards, term filter and the unit timeline.
    expect(find.text('Class 10'), findsOneWidget);
    expect(find.text('Subjects'), findsOneWidget);
    expect(find.text('Science'), findsOneWidget);
    expect(find.text('Real Numbers'), findsOneWidget);
    expect(
      find.textContaining('division lemma'),
      findsOneWidget,
    ); // first unit is open
    expect(
      find.text('Zeroes of a polynomial'),
      findsNothing,
    ); // the others are closed
    await tester.tap(find.text('Polynomials'));
    await tester.pumpAndSettle();
    expect(find.text('Zeroes of a polynomial'), findsOneWidget);
    await tester.tap(find.text('Term 1').first);
    await tester.pumpAndSettle();
    expect(find.text('Polynomials'), findsNothing); // filtered by term
    await tester.tap(find.text('Science'));
    await tester.pumpAndSettle();
    expect(find.text('Chemical Reactions'), findsOneWidget);
    await back();

    await openTile('Learning Feedback');
    expect(find.text('Going well'), findsOneWidget);
    expect(find.text('Next step'), findsOneWidget);
    await back();

    await openTile('Co-Curricular Activities');
    expect(find.text('Inter-school Football'), findsOneWidget);
    await back();

    await openTile('Gallery');
    expect(find.text('Annual Sports Day'), findsOneWidget);
    await back();

    // Apply Leave needs dates: the form says so instead of calling the API.
    await openTile('Apply Leave');
    await tester.tap(find.text('Apply for leave').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Send application'));
    await tester.pumpAndSettle();
    expect(find.text('Choose the leave dates.'), findsOneWidget);
    expect(server.count('POST /api/student-plus/leaves'), 0);
    await tester.tapAt(const Offset(10, 10)); // close the sheet
    await tester.pumpAndSettle();
    await back();
    // Diary tab.
    await tab(tester, 'Diary');
    expect(find.text('Exercise 4.2, questions 1 to 8'), findsOneWidget);
    expect(find.text('Student Diary'), findsOneWidget);
    expect(find.text('Indiscipline Activity'), findsOneWidget);
    expect(find.text('Low Attendance'), findsOneWidget);
    expect(find.text('Remarks'), findsNothing);
    await tester.tap(find.text('Homework').first);
    await tester.pumpAndSettle();
    expect(server.count('GET /api/student-plus/children/3/diary'), 2);

    // School chat (opened from a Home tile): open the request, reply.
    await tab(tester, 'Home');
    await tester.scrollUntilVisible(
      find.text('School Chat'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text('School Chat'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('School Chat'));
    await tester.pumpAndSettle();
    expect(find.text('Fee receipt for last quarter'), findsOneWidget);
    await tester.tap(find.text('Fee receipt for last quarter'));
    await tester.pumpAndSettle();
    expect(find.text('Sure, it is on its way.'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'Thank you');
    await tester.tap(find.byIcon(LucideIcons.send));
    await tester.pumpAndSettle();
    expect(server.count('POST /api/student-plus/requests/1/messages'), 1);
    expect((server.lastMessageBody as Map)['message'], 'Thank you');
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    // Raise a new request.
    await tester.tap(find.text('Raise a request'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    expect(find.text('Please add a short subject.'), findsOneWidget);
    expect(server.count('POST /api/student-plus/requests'), 0);
    await tester.enterText(find.byType(TextField).at(0), 'Bus timing');
    await tester.enterText(
      find.byType(TextField).at(1),
      'What time is pickup?',
    );
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    expect(server.count('POST /api/student-plus/requests'), 1);
    final sent = server.lastRequestBody as Map;
    expect(sent['student_id'], 3);
    expect(sent['subject'], 'Bus timing');
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    // Profile tab.
    await tab(tester, 'Profile');
    // It is the student's profile: the child's name on top, the parent only as a note.
    expect(find.text('Student profile'), findsOneWidget);
    expect(find.text('Rahul Kumar'), findsOneWidget);
    expect(find.text('Meena Kumar'), findsOneWidget);
    expect(find.text('Signed in as parent'), findsOneWidget);
    await tester.tap(find.text('Attender'));
    await tester.pumpAndSettle();
    expect(find.text('Mahesh Kumar'), findsOneWidget);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();
    // Add child: a heads-up dialog first, then the Add Child page.    await tester.scrollUntilVisible(      find.text('Add child'),      200,      scrollable: find.byType(Scrollable).first,    );    await tester.ensureVisible(find.text('Add child'));    await tester.pumpAndSettle();    await tester.drag(find.byType(Scrollable).first, const Offset(0, -150));    await tester.pumpAndSettle();    await tester.tap(find.text('Add child'));    await tester.pumpAndSettle();    expect(find.text('Before you add another child'), findsOneWidget);    await tester.tap(find.text('Cancel'));    await tester.pumpAndSettle();    expect(find.text('Add Child'), findsNothing);    await tester.tap(find.text('Add child'));    await tester.pumpAndSettle();    await tester.tap(find.text('Add another child'));    await tester.pumpAndSettle();    expect(find.text('Add Child'), findsOneWidget);    expect(find.textContaining('Both must match the school'), findsOneWidget);    expect(find.textContaining('student ID is on your'), findsOneWidget);    await tester.tap(find.text('Add child'));    await tester.pumpAndSettle();    expect(find.text('Enter the student ID.'), findsOneWidget);
  });

  // ── Responsive: small phone, big text, tablet ───────────────────────────
  // A RenderFlex overflow throws in tests, so walking the screens at these
  // sizes proves nothing is cut off.
  for (final cfg in [
    ('small phone 320x640', const Size(320, 640), 1.0),
    ('large text on a phone', const Size(360, 780), 1.6),
    ('tablet 900x1280', const Size(900, 1280), 1.0),
  ]) {
    testWidgets('responsive: ${cfg.$1}', (tester) async {
      final server = _FakeServer();
      final dio = ApiService().dio;
      final original = dio.httpClientAdapter;
      dio.httpClientAdapter = server;
      addTearDown(() => dio.httpClientAdapter = original);

      tester.view.physicalSize = cfg.$2 * 2;
      tester.view.devicePixelRatio = 2;
      tester.platformDispatcher.textScaleFactorTestValue = cfg.$3;
      tester.platformDispatcher.accessibilityFeaturesTestValue =
          const FakeAccessibilityFeatures(disableAnimations: true);
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      addTearDown(tester.view.reset);

      Future<void> start(UserRole? role) async {
        final db = LocalDatabase();
        await db.clear();
        if (role != null) await db.saveLogin('test', MockData.users[role]!);
        await tester.pumpWidget(
          const SizedBox(),
        ); // drop the previous app state
        await tester.pumpWidget(const ShikshaApp());
        await tester.pump(const Duration(seconds: 3));
        await tester.pumpAndSettle();
        await tester.pump(const Duration(milliseconds: 600));
        await tester.pumpAndSettle();
      }

      Future<void> scrollThrough() async {
        final list = find.byType(Scrollable).first;
        for (var i = 0; i < 6; i++) {
          await tester.drag(list, const Offset(0, -500));
          await tester.pumpAndSettle();
        }
        await tester.drag(list, const Offset(0, 4000));
        await tester.pumpAndSettle();
      }

      // Login, including the Student portal.
      await start(null);
      expect(find.text('Choose Your Role'), findsOneWidget);
      await tester.tap(find.text('Student'));
      await tester.pumpAndSettle();
      expect(find.text('Sign in as Student'), findsOneWidget);

      // Student Plus: every tab and a few screens.
      await start(UserRole.studentPlus);
      await scrollThrough();
      await tester.tap(find.text('View Details'));
      await tester.pumpAndSettle();
      await scrollThrough();
      await tester.tap(find.byTooltip('Back'));
      await tester.pumpAndSettle();
      for (final name in ['Diary', 'Profile']) {
        await tab(tester, name);
        await scrollThrough();
      }

      // Student, teacher and parent portals.
      for (final role in [
        UserRole.student,
        UserRole.teacher,
        UserRole.parent,
      ]) {
        await start(role);
        await scrollThrough();
      }
      // The exam screen, intro to question, at this size.      await start(UserRole.student);      await tab(tester, 'Tests');      await tester.tap(find.text('Start test'));      await tester.pumpAndSettle();      await tester.tap(find.text('Start test'));      await tester.pump(const Duration(milliseconds: 700));      await tester.pump(const Duration(milliseconds: 700));      expect(find.byTooltip('Report mistake'), findsOneWidget);      await tester.tap(find.byTooltip('Report mistake'));      for (var i = 0; i < 4; i++) {        await tester.pump(const Duration(milliseconds: 300));      }      expect(find.text('Report a mistake'), findsOneWidget);
    });
  }
}

/// Pretends to be the backend for the exam flow.
class _FakeServer implements HttpClientAdapter {
  final calls = <String>[];
  Object? lastAnswerBody;
  Object? lastReportBody;
  Object? lastRequestBody;
  Object? lastMessageBody;

  /// 'YYYY-MM-DD' for today plus [offset] days.
  static String _day(int offset) {
    final d = DateTime.now().add(Duration(days: offset));
    return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
  }

  bool failQuestionsOnce = false;

  /// What My Results lists, and the reports the user has made.
  List<Map<String, dynamic>> results = [];
  List<Map<String, dynamic>> reports = [];

  /// One review row, as the server sends it.
  static Map<String, dynamic> _review(
    int id,
    String? picked,
    String subject,
    String text,
  ) => {
    'question_id': id,
    'selected_key': picked,
    'is_correct': picked == null ? null : picked == 'B',
    'correct_key': 'B',
    'subject_name': subject,
    'topic': 'Basics',
    'question_text_en': text,
    'question_text_hi': null,
    'explanation_en': 'Mitochondria make the energy.',
    'explanation_hi': null,
    'options': [
      {'key': 'A', 'text_en': 'Nucleus', 'text_hi': null},
      {'key': 'B', 'text_en': 'Mitochondria', 'text_hi': null},
    ],
  };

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
      case 'POST /api/auth/register/check':
        lastRequestBody = options.data;
        body = {
          'status': (options.data as Map)['phone'] == '9000000000'
              ? 'exists'
              : 'new',
        };
      case 'POST /api/auth/register':
        lastRequestBody = options.data;
        body = {'approval_status': 'pending'};
      case 'GET /api/student/results':
        body = {'results': results, 'pagination': {}};
      case 'GET /api/student/attempts/9/review':
        body = {
          'attempt': {
            'id': 9,
            'test_id': 7,
            'title': 'Cell Biology Quiz',
            'score': 1,
            'total_marks': 2,
            'percentage': 50,
            'raw_percentage': 50,
            'counted_marks': 2,
            'skipped_subject': null,
            'time_taken_sec': 75,
            'submitted_at': '2026-11-18T10:00:00.000Z',
          },
          'review': [
            _review(1, 'B', 'Science', 'What is the powerhouse of the cell?'),
            _review(2, 'A', 'Social Science', 'Second question?'),
          ],
        };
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
      case 'GET /api/student/practice/overview':
        body = {
          'wrongTotal': 1,
          'subjects': [
            {
              'subject_id': 4,
              'subject': 'Child Pedagogy',
              'total': 12,
              'attempted': 3,
              'wrong': 1,
              'topics': [
                {'topic': 'Learning Theories', 'total': 7},
              ],
            },
          ],
        };
      case 'GET /api/student/practice/questions':
        body = {
          'mode': 'topic',
          'questions': [
            _question(
              1,
              'What is the powerhouse of the cell?',
              'Nucleus',
              'Mitochondria',
            ),
          ],
        };
      case 'POST /api/student/practice/check':
        lastAnswerBody = options.data;
        body = {
          'is_correct': false,
          'correct_key': 'B',
          'explanation_en': 'Mitochondria make the energy.',
          'explanation_hi': null,
        };
      case 'GET /api/student/reports':
        body = {'reports': reports};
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
          'rawPercentage': 25,
          'countedMarks': 2,
          'skippedSubject': 'Social Studies',
          'review': [
            _review(1, 'B', 'Science', 'What is the powerhouse of the cell?'),
            _review(2, null, 'Social Studies', 'Second question?'),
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
      // Student Plus portal.
      case 'GET /api/student-plus/children/3/overview':
        body = {
          'child': {'id': '3', 'full_name': 'Rahul Kumar'},
          'attendance': {
            'overall': {
              'working_days': 10,
              'present_days': 9,
              'percentage': 90,
              'counts': {'present': 9, 'absent': 1},
            },
            'today': 'present',
            'streak': 5,
          },
          'diary': [
            {
              'id': '1',
              'category': 'homework',
              'subject': 'Mathematics',
              'title': 'Exercise 4.2, questions 1 to 8',
              'body': 'Solve in the notebook.',
              'entry_date': _day(0),
              'personal': false,
            },
          ],
          'upcoming': [
            {
              'date': _day(3),
              'title': 'Parent-Teacher Meeting',
              'kind': 'meeting',
            },
          ],
          'open_requests': 1,
          'pending_leaves': 0,
          'latest_exam': {'name': 'Half Yearly', 'percentage': 84.75},
        };
      case 'GET /api/student-plus/children/3/attendance':
        final now = DateTime.now();
        final summary = {
          'working_days': 10,
          'present_days': 9,
          'percentage': 90,
          'counts': {'present': 9, 'absent': 1},
        };
        body = {
          'month': '${now.year}-${now.month.toString().padLeft(2, '0')}',
          'first_month': '${now.year}-${now.month.toString().padLeft(2, '0')}',
          'overall': summary,
          'summary': summary,
          'days': [
            {'date': _day(0), 'status': 'present', 'remark': null},
          ],
          'holidays': [],
        };
      case 'GET /api/student-plus/children/3/syllabus':
        body = {
          'class_level': 10,
          'subjects': [
            {
              'subject': 'Mathematics',
              'units': [
                {
                  'unit_no': 1,
                  'title': 'Real Numbers',
                  'topics': ['Euclid division lemma', 'Irrational numbers'],
                  'term': 'Term 1',
                },
                {
                  'unit_no': 2,
                  'title': 'Polynomials',
                  'topics': ['Zeroes of a polynomial'],
                  'term': 'Term 2',
                },
              ],
            },
            {
              'subject': 'Science',
              'units': [
                {
                  'unit_no': 1,
                  'title': 'Chemical Reactions',
                  'topics': ['Types of reactions'],
                  'term': 'Term 1',
                },
              ],
            },
          ],
        };
      case 'GET /api/student-plus/children/3/feedback':
        body = {
          'feedback': [
            {
              'id': '1',
              'subject': 'Science',
              'teacher_name': 'Anil Verma',
              'rating': 4,
              'strengths': 'Asks thoughtful questions.',
              'next_steps': 'Practise labelled diagrams.',
              'term': 'Term 1',
              'feedback_date': _day(-14),
            },
          ],
        };
      case 'GET /api/student-plus/children/3/co-curricular':
        body = {
          'activities': [
            {
              'id': '1',
              'name': 'Inter-school Football',
              'category': 'sports',
              'role_or_level': 'Team member',
              'description': 'District tournament.',
              'activity_date': _day(-35),
            },
          ],
        };
      case 'GET /api/student-plus/children/3/gallery':
        body = {
          'photos': [
            {
              'id': '1',
              'title': 'Annual Sports Day',
              'caption': 'Races and relays.',
              'image_url': 'https://picsum.photos/seed/sports/600/420',
              'event_date': _day(-12),
            },
          ],
        };
      case 'GET /api/student-plus/calendar':
        body = {
          'month': 'x',
          'events': [
            {
              'date': _day(0),
              'title': 'Parent-Teacher Meeting',
              'kind': 'meeting',
            },
          ],
        };
      case 'GET /api/student-plus/children/3/diary':
        body = {
          'entries': [
            {
              'id': '1',
              'category': 'homework',
              'subject': 'Mathematics',
              'title': 'Exercise 4.2, questions 1 to 8',
              'body': 'Solve in the notebook.',
              'entry_date': _day(0),
              'personal': false,
            },
          ],
        };
      case 'GET /api/student-plus/children/3/marks':
        body = {
          'exams': [
            {
              'class_level': 10,
              'exam_name': 'Half Yearly',
              'exam_date': _day(-20),
              'total_obtained': 339,
              'total_max': 400,
              'percentage': 84.75,
              'subjects': [
                {
                  'subject': 'Mathematics',
                  'marks_obtained': 70,
                  'max_marks': 80,
                  'grade': 'A2',
                },
                {
                  'subject': 'Science',
                  'marks_obtained': 60,
                  'max_marks': 80,
                  'grade': 'B1',
                },
              ],
            },
            {
              'class_level': 9,
              'exam_name': 'Annual Exam',
              'exam_date': _day(-200),
              'total_obtained': 430,
              'total_max': 500,
              'percentage': 86,
              'subjects': [
                {
                  'subject': 'English',
                  'marks_obtained': 88,
                  'max_marks': 100,
                  'grade': 'A2',
                },
              ],
            },
          ],
        };
      case 'GET /api/student-plus/children/3/profile':
        body = {
          'student': {
            'id': '3',
            'full_name': 'Rahul Kumar',
            'class_level': 10,
            'section': 'A',
            'admission_no': 'SA1001',
            'dob': '2012-05-03',
            'gender': 'Male',
            'blood_group': 'B+',
            'permanent_address': 'House 12, Raipur',
            'class_teacher_name': 'Priya Sharma',
            'class_teacher_phone': '9000000002',
          },
          'school': {
            'id': 1,
            'name': 'Shiksha Abhyas Model School',
            'phone': '0771-2000000',
          },
        };
      case 'GET /api/student-plus/children/3/achievements':
        body = {
          'achievements': [
            {
              'id': '1',
              'title': 'Science Quiz: Runner-up',
              'description': 'Second place.',
              'category': 'academic',
              'awarded_on': _day(-30),
            },
          ],
        };
      case 'GET /api/student-plus/children/3/authorized-persons':
        body = {
          'persons': [
            {
              'id': '1',
              'name': 'Mahesh Kumar',
              'relation': 'Father',
              'phone': '9000000011',
              'address': null,
            },
          ],
        };
      case 'GET /api/student-plus/requests':
        body = {
          'requests': [
            {
              'id': '1',
              'category': 'fee',
              'subject': 'Fee receipt for last quarter',
              'status': 'active',
              'student_user_id': '3',
              'student_name': 'Rahul Kumar',
              'created_at': DateTime.now().toUtc().toIso8601String(),
              'updated_at': DateTime.now().toUtc().toIso8601String(),
              'last_message': 'Could you share the receipt?',
              'last_sender': 'parent',
            },
          ],
        };
      case 'GET /api/student-plus/requests/1':
        body = {
          'request': {
            'id': '1',
            'category': 'fee',
            'subject': 'Fee receipt for last quarter',
            'status': 'active',
            'student_user_id': '3',
            'student_name': 'Rahul Kumar',
            'created_at': DateTime.now().toUtc().toIso8601String(),
            'updated_at': DateTime.now().toUtc().toIso8601String(),
          },
          'messages': [
            {
              'id': '1',
              'sender': 'parent',
              'message': 'Could you share the receipt?',
              'created_at': DateTime.now().toUtc().toIso8601String(),
            },
            {
              'id': '2',
              'sender': 'school',
              'message': 'Sure, it is on its way.',
              'created_at': DateTime.now().toUtc().toIso8601String(),
            },
          ],
        };
      case 'POST /api/student-plus/requests':
        lastRequestBody = options.data;
        body = {'id': '2'};
      case 'POST /api/student-plus/requests/1/messages':
        lastMessageBody = options.data;
        body = {};
      case 'GET /api/student-plus/leaves':
        body = {'leaves': []};
      default:
        status = 404;
        body = {};
    }
    final json = status == 200
        ? jsonEncode({'success': true, 'message': 'ok', 'data': body})
        : jsonEncode({
            'success': false,
            if (status == 404)
              'message':
                  'Route not found: ${options.method} ${options.uri.path}',
          });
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
