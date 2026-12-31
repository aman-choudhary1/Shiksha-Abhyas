import 'package:flutter_bloc/flutter_bloc.dart';

import '../../../../core/api_config.dart';
import '../../../../models/models.dart';
import '../../../../services/api_service.dart';
import '../../../../services/local_database.dart';

// Events
abstract class LoginEvent {}

class FetchLoginEvent extends LoginEvent {
  String identifier;
  String password;
  UserRole portal;

  /// Keep the session on this phone after the app closes.
  bool remember;

  FetchLoginEvent({
    required this.identifier,
    required this.password,
    required this.portal,
    this.remember = true,
  });
}

class ResetLoginEvent extends LoginEvent {}

// States
abstract class LoginState {}

class LoginInitial extends LoginState {}

class LoginLoadingState extends LoginState {}

class LoginSuccessState extends LoginState {}

class LoginErrorState extends LoginState {
  final String errorMessage;

  LoginErrorState(this.errorMessage);
}

class LoginBloc extends Bloc<LoginEvent, LoginState> {
  LoginBloc() : super(LoginInitial()) {
    on<FetchLoginEvent>(loginApi);
    on<ResetLoginEvent>((event, emit) => emit(LoginInitial()));
  }

  Future<void> loginApi(FetchLoginEvent event, Emitter<LoginState> emit) async {
    if (state is LoginLoadingState) return; // ignore double taps
    emit(LoginLoadingState());
    try {
      var body = {"identifier": event.identifier, "password": event.password};
      final response = await ApiService().post(ApiConfig.login, body);
      if (response['success'] == true) {
        final data = response['data'];
        var role = UserRole.values
            .where((r) => r.apiName == data['user']['role'])
            .firstOrNull;
        // Student Plus accounts sign in through the Parent portal.
        if (role == UserRole.studentPlus) role = UserRole.parent;
        if (role == null) {
          emit(LoginErrorState('This account can only sign in on the web.'));
        } else if (role.comingSoon ||
            (role == UserRole.studentPlus && !showStudentPlus)) {
          emit(
            LoginErrorState(
              'This is a ${role.label} account. '
              '${role.label} sign-in opens soon.',
            ),
          );
        } else if (role != event.portal) {
          emit(
            LoginErrorState(
              'This is a ${role.label} account. '
              'Please choose the ${role.label} portal.',
            ),
          );
        } else {
          await LocalDatabase().saveLogin(
            data['accessToken'],
            AppUser(
              name: data['user']['name'],
              email: data['user']['email'] ?? event.identifier,
              role: role,
            ),
            remember: event.remember,
          );
          emit(LoginSuccessState());
        }
      } else {
        emit(LoginErrorState('${response['message'] ?? 'Login failed'}'));
      }
    } catch (e) {
      emit(LoginErrorState('$e'.replaceFirst('Exception: ', '')));
    }
  }
}
