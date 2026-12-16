# shiksha_abhiyas_app/lib/screens/modules/tests/test_result_view.dart

- TestResultView · class · L15-L31 — class TestResultView extends StatefulWidget
- createState · method · L30-L30 — State<TestResultView> createState() => _TestResultViewState();
- _TestResultViewState · class · L33-L225 — class _TestResultViewState extends State<TestResultView>
- _matches · method · L42-L47 — bool _matches(ReviewItem r, _Show s) => switch (s)
- _count · method · L49-L49 — int _count(_Show s) => _items.where((r) => _matches(r, s)).length;
- build · method · L52-L224 — Widget build(BuildContext context)
- _Stat · class · L227-L261 — class _Stat extends StatelessWidget
- build · method · L235-L260 — Widget build(BuildContext context)
- _ReviewCard · class · L264-L340 — class _ReviewCard extends StatelessWidget
- build · method · L278-L339 — Widget build(BuildContext context)
- _ReviewOption · class · L342-L432 — class _ReviewOption extends StatelessWidget
- build · method · L356-L431 — Widget build(BuildContext context)
