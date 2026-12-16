# shiksha_abhiyas_app/lib/screens/modules/parent/parent_bloc/parent_bloc.dart

- ParentEvent · class · L8-L8 — abstract class ParentEvent {}
- FetchParentDataEvent · class · L12-L15 — class FetchParentDataEvent extends ParentEvent
- SelectChildEvent · class · L18-L21 — class SelectChildEvent extends ParentEvent
- MarkNoticeReadEvent · class · L23-L26 — class MarkNoticeReadEvent extends ParentEvent
- ParentState · class · L29-L29 — abstract class ParentState {}
- ParentInitial · class · L31-L31 — class ParentInitial extends ParentState {}
- ParentLoadingState · class · L33-L33 — class ParentLoadingState extends ParentState {}
- ParentErrorState · class · L35-L38 — class ParentErrorState extends ParentState
- ParentLoadedState · class · L40-L66 — class ParentLoadedState extends ParentState
- withNotices · method · L59-L65 — ParentLoadedState withNotices(List<AppNotice> notices) => ParentLoadedState(
- ParentBloc · class · L68-L161 — class ParentBloc extends Bloc<ParentEvent, ParentState>
- _fetch · method · L75-L97 — Future<void> _fetch(
- _select · method · L99-L109 — Future<void> _select(
- _markRead · method · L112-L128 — Future<void> _markRead(
- _load · method · L130-L160 — Future<ParentLoadedState> _load(int? wantedChildId) async
