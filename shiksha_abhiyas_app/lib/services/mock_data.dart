import '../models/models.dart';

/// Demo data used to showcase the UI.
///
/// Every getter here maps to an existing backend endpoint (see the model docs),
/// so wiring the real API later means replacing these with HTTP calls that
/// return the same models. Nothing in the screens depends on how data is loaded.
class MockData {
  MockData._();

  // Demo accounts seeded by the backend (scripts/seed_demo_users.js).
  static const users = {
    UserRole.teacher: AppUser(
      name: 'Priya Sharma',
      role: UserRole.teacher,
      email: 'teacher@shiksha.local',
    ),
    UserRole.student: AppUser(
      name: 'Rahul Kumar',
      role: UserRole.student,
      email: 'student@shiksha.local',
    ),
    UserRole.parent: AppUser(
      name: 'Sunita Devi',
      role: UserRole.parent,
      email: 'parent@shiksha.local',
    ),
    UserRole.studentPlus: AppUser(
      name: 'Meena Kumar',
      role: UserRole.studentPlus,
      email: 'studentplus@shiksha.local',
    ),
  };

  /// Seeded demo password: the role name without spaces, then "@123".
  static String demoPassword(UserRole r) =>
      '${r.label.replaceAll(' ', '')}@123';

  /// Profile fields (GET /api/student/profile and the users table).
  static Map<String, String> profile(UserRole r) {
    final u = users[r]!;
    switch (r) {
      case UserRole.student:
        return {
          'Email': u.email,
          'Phone': '9000000003',
          'Class': '9 · Section A',
          'Roll number': '14',
          'School': 'Government Model School',
          'Board': 'CGBSE',
        };
      case UserRole.parent:
        return {'Email': u.email, 'Phone': '9000000004'};
      case UserRole.studentPlus:
        return {'Email': u.email, 'Phone': '9000000006'};
      case UserRole.teacher:
        return {'Email': u.email, 'Phone': '9000000002'};
    }
  }

  static const tests = <PracticeTest>[
    PracticeTest(
      id: 1,
      title: 'Algebra Basics - Mock Test 1',
      description: 'Linear equations, factorisation and simple identities.',
      subject: 'Mathematics',
      classLevel: 9,
      durationMins: 20,
      totalMarks: 10,
      myStatus: 'in_progress',
    ),
    PracticeTest(
      id: 2,
      title: 'Force & Laws of Motion',
      description: "Newton's laws, momentum and everyday applications.",
      subject: 'Science',
      classLevel: 9,
      durationMins: 30,
      totalMarks: 25,
    ),
    PracticeTest(
      id: 3,
      title: 'Hindi Vyakaran - Sandhi & Samas',
      description: 'Comprehensive timed mock test with instant evaluation.',
      subject: 'Hindi',
      classLevel: 9,
      durationMins: 25,
      totalMarks: 20,
      myStatus: 'submitted',
      score: 17,
      percentage: 85,
    ),
    PracticeTest(
      id: 4,
      title: 'CG TET 2016 - Paper 1 Practice',
      description: 'Child development, pedagogy and language sections.',
      subject: 'General Studies',
      durationMins: 45,
      totalMarks: 50,
    ),
    PracticeTest(
      id: 5,
      title: 'Indian Constitution Quiz',
      description: 'Fundamental rights, duties and the Preamble.',
      subject: 'Social Science',
      classLevel: 10,
      durationMins: 15,
      totalMarks: 15,
      myStatus: 'submitted',
      score: 8,
      percentage: 53.3,
    ),
  ];

  /// Demo answer key so the mock exam can show a score. In the real app the
  /// server grades the attempt on submit and returns the result.
  static const correctKeys = {1: 'B', 2: 'B', 3: 'C', 4: 'C', 5: 'C'};

  static final results = <TestResult>[
    TestResult(
      id: 11,
      testId: 3,
      title: 'Hindi Vyakaran - Sandhi & Samas',
      subject: 'Hindi',
      score: 17,
      totalMarks: 20,
      percentage: 85,
      timeTakenSec: 1130,
      submittedAt: DateTime(2026, 11, 12),
    ),
    TestResult(
      id: 12,
      testId: 5,
      title: 'Indian Constitution Quiz',
      subject: 'Social Science',
      score: 8,
      totalMarks: 15,
      percentage: 53.3,
      timeTakenSec: 745,
      submittedAt: DateTime(2026, 11, 9),
    ),
    TestResult(
      id: 13,
      testId: 2,
      title: 'Force & Laws of Motion',
      subject: 'Science',
      score: 12,
      totalMarks: 25,
      percentage: 48,
      timeTakenSec: 1620,
      submittedAt: DateTime(2026, 11, 4),
    ),
    TestResult(
      id: 14,
      testId: 1,
      title: 'Algebra Basics - Mock Test 1',
      subject: 'Mathematics',
      score: 9,
      totalMarks: 10,
      percentage: 90,
      timeTakenSec: 960,
      submittedAt: DateTime(2026, 10, 28),
    ),
  ];

  static const questions = <Question>[
    Question(
      id: 1,
      textEn: 'Which of the following is the solution of 2x + 6 = 14?',
      textHi: 'समीकरण 2x + 6 = 14 का हल क्या है?',
      options: [
        QuestionOption('A', 'x = 3', 'x = 3'),
        QuestionOption('B', 'x = 4', 'x = 4'),
        QuestionOption('C', 'x = 5', 'x = 5'),
        QuestionOption('D', 'x = 10', 'x = 10'),
      ],
    ),
    Question(
      id: 2,
      textEn: 'The value of (a + b)² is equal to:',
      textHi: '(a + b)² का मान किसके बराबर है?',
      options: [
        QuestionOption('A', 'a² + b²'),
        QuestionOption('B', 'a² + 2ab + b²', 'a² + 2ab + b²'),
        QuestionOption('C', 'a² - 2ab + b²'),
        QuestionOption('D', '2a + 2b'),
      ],
    ),
    Question(
      id: 3,
      textEn: 'Which number is a factor of both 12 and 18?',
      textHi: 'कौन-सी संख्या 12 और 18 दोनों का गुणनखंड है?',
      options: [
        QuestionOption('A', '4'),
        QuestionOption('B', '5'),
        QuestionOption('C', '6'),
        QuestionOption('D', '9'),
      ],
    ),
    Question(
      id: 4,
      textEn: 'If x - 7 = 12, then x equals:',
      textHi: 'यदि x - 7 = 12 है, तो x का मान होगा:',
      options: [
        QuestionOption('A', '5'),
        QuestionOption('B', '17'),
        QuestionOption('C', '19'),
        QuestionOption('D', '84'),
      ],
    ),
    Question(
      id: 5,
      textEn: 'The degree of the polynomial 3x³ + 2x² - 5 is:',
      textHi: 'बहुपद 3x³ + 2x² - 5 की घात क्या है?',
      options: [
        QuestionOption('A', '1'),
        QuestionOption('B', '2'),
        QuestionOption('C', '3'),
        QuestionOption('D', '5'),
      ],
    ),
  ];
}
