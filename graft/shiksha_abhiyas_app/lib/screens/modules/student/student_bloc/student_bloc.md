# shiksha_abhiyas_app/lib/screens/modules/student/student_bloc/student_bloc.dart

- StudentEvent · class · L8-L8 — abstract class StudentEvent {}
- FetchStudentDataEvent · class · L13-L17 — class FetchStudentDataEvent extends StudentEvent
- StudentState · class · L20-L20 — abstract class StudentState {}
- StudentInitial · class · L22-L22 — class StudentInitial extends StudentState {}
- StudentLoadingState · class · L24-L24 — class StudentLoadingState extends StudentState {}
- StudentLoadedState · class · L26-L30 — class StudentLoadedState extends StudentState
- StudentErrorState · class · L32-L35 — class StudentErrorState extends StudentState
- StudentBloc · class · L37-L93 — class StudentBloc extends Bloc<StudentEvent, StudentState>
- fetchData · method · L42-L73 — Future<void> fetchData(
- oneCardPerTest · method · L78-L86 — static List<PracticeTest> oneCardPerTest(List rows)
- _better · method · L88-L92 — static bool _better(PracticeTest a, PracticeTest b)
