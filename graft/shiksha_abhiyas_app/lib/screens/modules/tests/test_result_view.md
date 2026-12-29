# shiksha_abhiyas_app/lib/screens/modules/tests/test_result_view.dart

- TestResultView · class · L20-L40 — class TestResultView extends StatefulWidget
- createState · method · L39-L39 — State<TestResultView> createState() => _TestResultViewState();
- _TestResultViewState · class · L42-L422 — class _TestResultViewState extends State<TestResultView>
- _matches · method · L53-L58 — bool _matches(ReviewItem r, _Show s) => switch (s)
- _inSubject · method · L60-L60 — bool _inSubject(ReviewItem r) => _subject == null || r.subject == _subject;
- _count · method · L62-L63 — int _count(_Show s) =>
- _pdf · method · L76-L94 — Future<void> _pdf() async
- _report · method · L96-L104 — Future<void> _report(ReviewItem item) async
- _verdict · method · L107-L121 — (String, String) _verdict(int pct)
- build · method · L124-L421 — Widget build(BuildContext context)
- _SubjectResult · class · L425-L463 — class _SubjectResult extends StatelessWidget
- build · method · L430-L462 — Widget build(BuildContext context)
- _Stat · class · L465-L499 — class _Stat extends StatelessWidget
- build · method · L473-L498 — Widget build(BuildContext context)
- _ReviewCard · class · L503-L644 — class _ReviewCard extends StatelessWidget
- build · method · L519-L643 — Widget build(BuildContext context)
- _ReviewOption · class · L646-L736 — class _ReviewOption extends StatelessWidget
- build · method · L660-L735 — Widget build(BuildContext context)
