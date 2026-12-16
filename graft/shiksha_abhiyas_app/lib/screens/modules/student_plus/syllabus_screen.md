# shiksha_abhiyas_app/lib/screens/modules/student_plus/syllabus_screen.dart

- _session · function · L11-L14 — String _session(DateTime now)
- SyllabusScreen · class · L17-L28 — class SyllabusScreen extends StatefulWidget
- createState · method · L27-L27 — State<SyllabusScreen> createState() => _SyllabusScreenState();
- _SyllabusScreenState · class · L30-L241 — class _SyllabusScreenState extends State<SyllabusScreen>
- _key · method · L36-L36 — String _key(SyllabusSubject s, SyllabusUnit u) => '${s.subject}|${u.number}';
- _isOpen · method · L38-L43 — bool _isOpen(SyllabusSubject s, SyllabusUnit u, int index)
- _toggle · method · L45-L53 — void _toggle(SyllabusSubject s, SyllabusUnit u, int index)
- _setAll · method · L55-L64 — void _setAll(SyllabusSubject s, List<SyllabusUnit> units, bool open)
- build · method · L67-L240 — Widget build(BuildContext context)
- _Stat · class · L243-L277 — class _Stat extends StatelessWidget
- build · method · L250-L276 — Widget build(BuildContext context)
- _SubjectChip · class · L279-L339 — class _SubjectChip extends StatelessWidget
- build · method · L290-L338 — Widget build(BuildContext context)
- _UnitRow · class · L342-L507 — class _UnitRow extends StatelessWidget
- build · method · L360-L506 — Widget build(BuildContext context)
