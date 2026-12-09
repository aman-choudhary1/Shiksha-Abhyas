import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/api_config.dart';
import '../../../../models/models.dart';
import '../../../../services/api_service.dart';

// Events
abstract class ParentEvent {}

/// Loads children, the selected child's report, materials and notices.
/// [silent] is for pull-to-refresh: the screen keeps its data meanwhile.
class FetchParentDataEvent extends ParentEvent {
  final bool silent;
  FetchParentDataEvent({this.silent = false});
}

/// Switches the report to another linked child.
class SelectChildEvent extends ParentEvent {
  final int childId;
  SelectChildEvent(this.childId);
}

class MarkNoticeReadEvent extends ParentEvent {
  final int noticeId;
  MarkNoticeReadEvent(this.noticeId);
}

// States
abstract class ParentState {}

class ParentInitial extends ParentState {}

class ParentLoadingState extends ParentState {}

class ParentErrorState extends ParentState {
  final String errorMessage;
  ParentErrorState(this.errorMessage);
}

class ParentLoadedState extends ParentState {
  ParentLoadedState({
    required this.children,
    required this.selected,
    required this.report,
    required this.materials,
    required this.notices,
  });

  final List<ChildInfo> children;

  /// The child whose [report] is shown (null when none is linked yet).
  final ChildInfo? selected;
  final ChildReport? report;
  final List<StudyMaterial> materials;
  final List<AppNotice> notices; // important first, as the server sends them

  int get unread => notices.where((n) => !n.isRead).length;

  ParentLoadedState withNotices(List<AppNotice> notices) => ParentLoadedState(
    children: children,
    selected: selected,
    report: report,
    materials: materials,
    notices: notices,
  );
}

class ParentBloc extends Bloc<ParentEvent, ParentState> {
  ParentBloc() : super(ParentInitial()) {
    on<FetchParentDataEvent>(_fetch);
    on<SelectChildEvent>(_select);
    on<MarkNoticeReadEvent>(_markRead);
  }

  Future<void> _fetch(
    FetchParentDataEvent event,
    Emitter<ParentState> emit,
  ) async {
    final previous = state;
    if (!(event.silent && previous is ParentLoadedState)) {
      emit(ParentLoadingState());
    }
    try {
      emit(
        await _load(
          previous is ParentLoadedState ? previous.selected?.id : null,
        ),
      );
    } catch (e) {
      // A failed pull-to-refresh keeps the old data on screen.
      if (event.silent && previous is ParentLoadedState) {
        emit(previous);
      } else {
        emit(ParentErrorState('$e'.replaceFirst('Exception: ', '')));
      }
    }
  }

  Future<void> _select(
    SelectChildEvent event,
    Emitter<ParentState> emit,
  ) async {
    emit(ParentLoadingState());
    try {
      emit(await _load(event.childId));
    } catch (e) {
      emit(ParentErrorState('$e'.replaceFirst('Exception: ', '')));
    }
  }

  /// Marks it read right away; the server call is best effort.
  Future<void> _markRead(
    MarkNoticeReadEvent event,
    Emitter<ParentState> emit,
  ) async {
    final s = state;
    if (s is! ParentLoadedState) return;
    final notice = s.notices.where((n) => n.id == event.noticeId).firstOrNull;
    if (notice == null || notice.isRead) return;
    emit(
      s.withNotices([
        for (final n in s.notices) n.id == event.noticeId ? n.markedRead() : n,
      ]),
    );
    try {
      await ApiService().post(ApiConfig.parentNoticeRead(event.noticeId), {});
    } catch (_) {}
  }

  Future<ParentLoadedState> _load(int? wantedChildId) async {
    final api = ApiService();
    final kids = [
      for (final r in (await api.get(ApiConfig.parentChildren))['data'] as List)
        ChildInfo.fromJson(r as Map<String, dynamic>),
    ];
    final selected = kids.isEmpty
        ? null
        : kids.firstWhere((k) => k.id == wantedChildId, orElse: () => kids[0]);

    final res = await Future.wait([
      api.get(ApiConfig.parentMaterials),
      api.get(ApiConfig.parentNotifications),
      if (selected != null) api.get(ApiConfig.parentReport(selected.id)),
    ]);
    return ParentLoadedState(
      children: kids,
      selected: selected,
      report: selected == null
          ? null
          : ChildReport.fromJson(res[2]['data'] as Map<String, dynamic>),
      materials: [
        for (final m in res[0]['data']['materials'] as List)
          StudyMaterial.fromJson(m as Map<String, dynamic>),
      ],
      notices: [
        for (final n in res[1]['data'] as List)
          AppNotice.fromJson(n as Map<String, dynamic>),
      ],
    );
  }
}
