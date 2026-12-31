import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/parent/parent_bloc/parent_bloc.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';

import 'package:shiksha_abhiyas_app/screens/modules/parent/child_report_screen.dart';

import 'diary_screen.dart';
import 'plus_api.dart';
import 'plus_home.dart';
import 'plus_profile.dart';
import 'plus_widgets.dart';

/// App frame for the Parent login: Home, Progress, Diary and Profile.
class PlusShell extends StatefulWidget {
  const PlusShell({super.key, required this.user});
  final AppUser user;

  @override
  State<PlusShell> createState() => _PlusShellState();
}

class _PlusShellState extends State<PlusShell> {
  final _session = PlusSession();
  int _index = 0;
  int? _syncedChild;

  @override
  void initState() {
    super.initState();
    _session.addListener(_syncParentBloc);
    _session.load();
    // The study material and circulars screens (shared with
    // the Parent login) read their data from ParentBloc.
    context.read<ParentBloc>().add(FetchParentDataEvent());
  }

  /// Keeps the shared parent data on the child chosen here.
  void _syncParentBloc() {
    final id = _session.selectedId;
    if (id != null && id != _syncedChild && !_session.loading) {
      _syncedChild = id;
      context.read<ParentBloc>().add(SelectChildEvent(id));
    }
  }

  @override
  void dispose() {
    _session.removeListener(_syncParentBloc);
    _session.dispose();
    super.dispose();
  }

  void _signOut() {
    LocalDatabase().clear();
    Routes.pushAndRemoveUntil(Routes.auth);
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: ListenableBuilder(
        listenable: _session,
        builder: (context, _) {
          if (_session.loading && _session.children.isEmpty) {
            return const Scaffold(
              body: LoadingView(message: 'Opening your portal…'),
            );
          }
          if (_session.error != null && _session.children.isEmpty) {
            return Scaffold(
              body: SafeArea(
                child: ErrorState(
                  message: _session.error!,
                  onAction: _session.load,
                ),
              ),
            );
          }
          if (_session.children.isEmpty) {
            return _NoChild(
              user: widget.user,
              session: _session,
              onSignOut: _signOut,
            );
          }
          return _frame(context);
        },
      ),
    );
  }

  Widget _frame(BuildContext context) {
    final child = _session.selected!;
    return Scaffold(
      backgroundColor: plusBg,
      extendBody: true,
      body: DecoratedBox(
        decoration: const BoxDecoration(gradient: plusPageGradient),
        child: Stack(
          children: [
            const Positioned.fill(child: SoftBackdrop()),
            IndexedStack(
              index: _index,
              children: [
                PlusHome(
                  user: widget.user,
                  session: _session,
                  goToTab: (i) => setState(() => _index = i),
                ),
                _Tabbed(
                  title: 'Progress',
                  subtitle: '${child.name.split(' ').first}\'s test results',
                  session: _session,
                  child: const ChildReportScreen(),
                ),
                _Tabbed(
                  title: 'Student Diary',
                  art: ArtKind.book,
                  subtitle:
                      '${child.name.split(' ').first}\'s homework, notices and updates',
                  session: _session,
                  child: DiaryView(
                    key: ValueKey('diary-${child.id}'),
                    childId: child.id,
                  ),
                ),
                _Tabbed(
                  title: 'Profile',
                  subtitle: 'Student profile',
                  session: _session,
                  child: PlusProfileView(
                    user: widget.user,
                    session: _session,
                    onSignOut: _signOut,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
      bottomNavigationBar: FloatNavBar(
        items: const [
          NavItem(LucideIcons.house, 'Home'),
          NavItem(LucideIcons.chartNoAxesColumn, 'Progress'),
          NavItem(LucideIcons.bookOpen, 'Diary'),
          NavItem(LucideIcons.user, 'Profile'),
        ],
        index: _index,
        gradient: plusBandGradient,
        background: plusBg,
        onTap: (i) {
          HapticFeedback.selectionClick();
          setState(() => _index = i);
        },
      ),
    );
  }
}

class _Tabbed extends StatelessWidget {
  const _Tabbed({
    required this.title,
    required this.subtitle,
    required this.session,
    required this.child,
    this.art,
  });
  final ArtKind? art;
  final String title;
  final String subtitle;
  final PlusSession? session;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(
            18,
            MediaQuery.paddingOf(context).top + 14,
            18,
            0,
          ),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight: art == null ? 0 : 84,
              minWidth: double.infinity,
            ),
            child: Stack(
              children: [
                if (art != null)
                  Positioned(
                    right: 0,
                    top: 0,
                    child: Illustration(art!, size: 92),
                  ),
                Padding(
                  padding: EdgeInsets.only(right: art == null ? 0 : 100),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 28,
                          fontWeight: FontWeight.w800,
                          color: AppColors.ink,
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        subtitle,
                        style: TextStyle(
                          fontSize: 13,
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        if (session != null) ...[
          const SizedBox(height: 12),
          ChildSwitcher(session: session!),
          if (session!.children.length > 1) const SizedBox(height: 4),
        ],
        if (session == null) const SizedBox(height: 10),
        Expanded(child: child),
      ],
    );
  }
}

/// Shown when no child is linked yet.
class _NoChild extends StatelessWidget {
  const _NoChild({
    required this.user,
    required this.session,
    required this.onSignOut,
  });
  final AppUser user;
  final PlusSession session;
  final VoidCallback onSignOut;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: EmptyState(
                icon: LucideIcons.userPlus,
                title: 'Welcome, ${user.name.split(' ').first}!',
                message: 'No child is linked to your account yet. Add your child with their student ID and date of birth.',
                actionLabel: 'Add child',
                onAction: () async {
                  if (await addChildFlow(context, confirmFirst: false)) {
                    await session.load();
                  }
                },
              ),
            ),
            TextButton(onPressed: onSignOut, child: const Text('Sign out')),
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }
}
