import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'core/route.dart';
import 'screens/modules/auth/login_bloc/login_bloc.dart';
import 'screens/modules/parent/parent_bloc/parent_bloc.dart';
import 'screens/modules/student/student_bloc/student_bloc.dart';
import 'services/local_database.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.dark,
    ),
  );
  await LocalDatabase.initialize(); // remembers a previous sign-in
  runApp(const ShikshaApp());
}

class ShikshaApp extends StatelessWidget {
  const ShikshaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<LoginBloc>(create: (context) => LoginBloc()),
        BlocProvider<StudentBloc>(create: (context) => StudentBloc()),
        BlocProvider<ParentBloc>(create: (context) => ParentBloc()),
      ],
      child: MaterialApp(
        title: 'Shiksha Abhyas',
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light,
        navigatorKey: Routes.navigatorKey,
        initialRoute: Routes.initialRoute,
        onGenerateRoute: Routes.generateRoute,
      ),
    );
  }
}
