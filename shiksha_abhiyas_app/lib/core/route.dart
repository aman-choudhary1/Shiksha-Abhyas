import 'package:flutter/material.dart';

import '../models/models.dart';

import '../screens/modules/auth/login_screen.dart';
import '../screens/modules/auth/role_screen.dart';
import '../screens/modules/dashboard/portal_shell.dart';
import '../screens/modules/student_plus/plus_shell.dart';
import '../screens/modules/splash_screen/splash_screen.dart';
import '../services/local_database.dart';

/// All navigation in one place (same style as the TTMS app).
class Routes {
  ///1) All route names...
  static const String initialRoute = '/';

  /// Signed-out entry: choose a role, then sign in.
  static const String auth = 'roles';
  static const String home = 'home';

  /// Lets non-widget code (e.g. ApiService on an expired session) navigate.
  static final GlobalKey<NavigatorState> navigatorKey =
      GlobalKey<NavigatorState>();

  ///2) Generate routes from names...
  static Route<dynamic> generateRoute(RouteSettings settings) {
    switch (settings.name) {
      case initialRoute:
        return materialPageRoute(route: const SplashScreen());

      case auth:
        return fadeRoute(route: const RoleScreen());

      case home:
        final user = LocalDatabase().user;
        return materialPageRoute(
          route: user == null
              ? const RoleScreen()
              : user.role == UserRole.studentPlus ||
                    user.role == UserRole.parent
              ? PlusShell(user: user)
              : PortalShell(user: user),
        );

      default:
        return materialPageRoute(route: unknownRout(settings));
    }
  }

  ///3) Unknown route...
  static Scaffold unknownRout(RouteSettings settings) => Scaffold(
    body: Center(child: Text('No Route defined for unknown  ${settings.name}')),
  );

  /// Sign-in for one role, opened from the role screen.
  static Route<dynamic> loginRoute(UserRole role) =>
      fadeRoute(route: LoginScreen(role: role));

  ///4) Page routes...
  static MaterialPageRoute<dynamic> materialPageRoute({
    required Widget route,
  }) => MaterialPageRoute(builder: (context) => route);

  static PageRouteBuilder<dynamic> fadeRoute({required Widget route}) =>
      PageRouteBuilder(
        pageBuilder: (context, animation, secondary) => route,
        transitionDuration: const Duration(milliseconds: 500),
        transitionsBuilder: (context, animation, secondary, child) =>
            FadeTransition(opacity: animation, child: child),
      );

  ///5) Helpers (no BuildContext needed)...
  static void pushAndRemoveUntil(String routeName, {Object? arguments}) {
    navigatorKey.currentState?.pushAndRemoveUntil(
      generateRoute(RouteSettings(name: routeName, arguments: arguments)),
      (Route<dynamic> route) => false,
    );
  }

  static void push(String routeName, {Object? arguments}) {
    navigatorKey.currentState?.push(
      generateRoute(RouteSettings(name: routeName, arguments: arguments)),
    );
  }
}
