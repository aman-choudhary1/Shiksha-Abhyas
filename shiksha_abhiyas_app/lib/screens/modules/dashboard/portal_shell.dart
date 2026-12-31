import 'package:flutter/material.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../../widgets/motion.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';
import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/screens/modules/parent/parent_bloc/parent_bloc.dart';
import 'package:shiksha_abhiyas_app/screens/modules/student/student_bloc/student_bloc.dart';
import 'package:shiksha_abhiyas_app/services/local_database.dart';

import '../materials/materials_screen.dart';
import '../notifications/notifications_screen.dart';
import '../parent/child_report_screen.dart';
import '../practice/practice_screen.dart';
import '../profile/profile_screen.dart';
import '../results/results_screen.dart';
import '../tests/test_list_screen.dart';
import 'dashboard_screens.dart';

class _Tab {
  const _Tab(this.label, this.icon, this.title, this.subtitle, this.builder);

  final String label;
  final IconData icon;

  /// Large title shown above the tab (Home draws its own greeting).
  final String title;
  final String subtitle;
  final Widget Function(
    AppUser user,
    ValueChanged<int> goToTab,
    VoidCallback openProfile,
  )
  builder;
}

/// Role-aware app frame: per-tab header + floating bottom navigation.
/// Web sidebar items map 1:1 to tabs (admin tools stay on the web).
/// Lets a screen opened above the portal ask it to show a tab by its label
/// (for example "Practice" or "Results").
final portalTabRequest = ValueNotifier<String?>(null);

void showPortalTab(BuildContext context, String label) {
  Navigator.of(context).popUntil((r) => r.isFirst);
  portalTabRequest.value = label;
}

class PortalShell extends StatefulWidget {
  const PortalShell({super.key, required this.user});
  final AppUser user;

  @override
  State<PortalShell> createState() => _PortalShellState();
}

class _PortalShellState extends State<PortalShell> {
  int _index = 0;

  void _onTabRequest() {
    final label = portalTabRequest.value;
    if (label == null) return;
    portalTabRequest.value = null;
    final i = _tabs.indexWhere((t) => t.label == label);
    if (i >= 0 && mounted) setState(() => _index = i);
  }

  @override
  void dispose() {
    portalTabRequest.removeListener(_onTabRequest);
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    portalTabRequest.addListener(_onTabRequest);
    // Load the real data as soon as the portal opens.
    final role = widget.user.role;
    if (role.takesTests) {
      context.read<StudentBloc>().add(FetchStudentDataEvent(role: role));
    } else {
      context.read<ParentBloc>().add(FetchParentDataEvent());
    }
  }

  List<_Tab> get _tabs {
    final isTeacher = widget.user.role == UserRole.teacher;
    switch (widget.user.role) {
      case UserRole.student:
      case UserRole.teacher:
        return [
          _Tab(
            'Home',
            LucideIcons.house,
            '',
            '',
            (u, go, profile) =>
                TestTakerDashboard(user: u, goToTab: go, onProfile: profile),
          ),
          _Tab(
            'Tests',
            LucideIcons.clipboardList,
            'Choose a Test',
            'Practice',
            (u, go, profile) => TestListScreen(role: u.role),
          ),
          if (isTeacher)
            _Tab(
              'Practice',
              LucideIcons.bookOpenCheck,
              'Practice Your Way',
              'Practice',
              (u, go, profile) => PracticeScreen(role: u.role),
            ),
          _Tab(
            'Results',
            LucideIcons.trophy,
            'My Results',
            'History',
            (u, go, profile) => ResultsScreen(role: u.role, goToTab: go),
          ),
        ];
      case UserRole.parent:
      case UserRole
          .studentPlus: // Parent logins use PlusShell; kept as a fallback
        return [
          _Tab(
            'Home',
            LucideIcons.house,
            '',
            '',
            (u, go, profile) =>
                ParentDashboard(user: u, goToTab: go, onProfile: profile),
          ),
          _Tab(
            'Report',
            LucideIcons.chartNoAxesColumn,
            "Child's report",
            'Parent',
            (u, go, profile) => const ChildReportScreen(),
          ),
          _Tab(
            'Materials',
            LucideIcons.bookOpen,
            'Study materials',
            'Library',
            (u, go, profile) => const MaterialsScreen(),
          ),
          _Tab(
            'Notices',
            LucideIcons.bell,
            'Notices',
            'Updates',
            (u, go, profile) => const NotificationsScreen(),
          ),
        ];
    }
  }

  void _signOut() {
    LocalDatabase().clear();
    Routes.pushAndRemoveUntil(Routes.auth);
  }

  void _openProfile() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProfileScreen(user: widget.user, onSignOut: _signOut),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;
    final tabs = _tabs;
    final onHome = _index == 0;

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        extendBody: true,
        body: Stack(
          children: [
            const Positioned.fill(child: SoftBackdrop()),
            Column(
              children: [
                if (!onHome)
                  _TabHeader(
                    icon: tabs[_index].icon,
                    title: tabs[_index].title,
                    subtitle: tabs[_index].subtitle,
                    user: user,
                    onProfile: _openProfile,
                  ),
                Expanded(
                  child: TabSwitch(
                    index: _index,
                    child: IndexedStack(
                      index: _index,
                      children: [
                        for (final (i, t) in tabs.indexed)
                          // A hidden tab waits, so it animates when first opened.
                          TickerMode(
                            enabled: i == _index,
                            child: t.builder(
                              user,
                              (i) => setState(() => _index = i),
                              _openProfile,
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
        bottomNavigationBar: FloatNavBar(
          items: [for (final t in tabs) NavItem(t.icon, t.label)],
          index: _index,
          // One brand colour for every role (the splash purple).
          gradient: AppColors.primaryGradient,
          onTap: (i) {
            HapticFeedback.selectionClick();
            setState(() => _index = i);
          },
        ),
      ),
    );
  }
}

class _TabHeader extends StatelessWidget {
  const _TabHeader({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.user,
    required this.onProfile,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final AppUser user;
  final VoidCallback onProfile;

  @override
  Widget build(BuildContext context) {
    return ScreenHeader(
      eyebrow: subtitle,
      icon: icon,
      title: title,
      blurb: switch (title) {
        'Choose a Test' => 'Find and take a test to practise and improve.',
        'Practice Your Way' =>
          'Build concepts, fix mistakes and get better every day.',
        _ => null,
      },
      trailing: [SquareAvatar(user.name, onTap: onProfile)],
    );
  }
}
