# shiksha_abhiyas_app/lib/screens/modules/auth/login_bloc/login_bloc.dart

- LoginEvent · class · L9-L9 — abstract class LoginEvent {}
- FetchLoginEvent · class · L11-L25 — class FetchLoginEvent extends LoginEvent
- ResetLoginEvent · class · L27-L27 — class ResetLoginEvent extends LoginEvent {}
- LoginState · class · L30-L30 — abstract class LoginState {}
- LoginInitial · class · L32-L32 — class LoginInitial extends LoginState {}
- LoginLoadingState · class · L34-L34 — class LoginLoadingState extends LoginState {}
- LoginSuccessState · class · L36-L36 — class LoginSuccessState extends LoginState {}
- LoginErrorState · class · L38-L42 — class LoginErrorState extends LoginState
- LoginBloc · class · L44-L89 — class LoginBloc extends Bloc<LoginEvent, LoginState>
- loginApi · method · L50-L88 — Future<void> loginApi(FetchLoginEvent event, Emitter<LoginState> emit) async
