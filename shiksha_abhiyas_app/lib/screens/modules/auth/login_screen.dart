import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/route.dart';
import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/mock_data.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/motion.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';

import 'login_bloc/login_bloc.dart';
import 'register_screen.dart';

/// Roles shown in the selector, in display order.
const _roles = [UserRole.teacher, UserRole.student, UserRole.parent];

const _fieldBorder = Color(0xFFD8E4F6);

/// Demo auto-fill shows in debug builds, or in a release build made with
/// `--dart-define=SHOW_DEMO=true`.
const _showDemo = kDebugMode || bool.fromEnvironment('SHOW_DEMO');

/// One-screen sign-in: a light brand header, then a white sheet with the
/// portal selector and the form. Loading and server errors come from
/// [LoginBloc]; on success we open home.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();
  UserRole _role = UserRole.teacher;
  bool _showPassword = false;
  bool _remember = true;
  String? _fieldError; // "enter both fields" (checked before any request)

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  void _selectRole(UserRole role) {
    final auth = context.read<LoginBloc>();
    if (role == _role || auth.state is LoginLoadingState) return;
    HapticFeedback.selectionClick();
    auth.add(ResetLoginEvent());
    setState(() {
      _role = role;
      _fieldError = null;
      _showPassword = false;
      _identifier.clear();
      _password.clear();
    });
  }

  /// Dev convenience: the demo accounts seeded by the backend.
  void _fillDemo() {
    setState(() {
      _identifier.text = '${_role.name.toLowerCase()}@shiksha.local';
      _password.text = MockData.demoPassword(_role);
      _fieldError = null;
    });
    context.read<LoginBloc>().add(ResetLoginEvent());
  }

  /// Teachers without a VSK login sign up here; coming back, the number they
  /// registered with is filled in.
  Future<void> _signUp() async {
    final phone = await RegisterScreen.open(context);
    if (phone == null || !mounted) return;
    setState(() {
      _role = UserRole.teacher;
      _identifier.text = phone;
      _password.clear();
      _fieldError = null;
    });
    context.read<LoginBloc>().add(ResetLoginEvent());
  }

  /// There is no password-reset API: schools handle that.
  void _contactSchool(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  void _submit() {
    FocusScope.of(context).unfocus();
    final identifier = _identifier.text.trim();
    if (identifier.isEmpty || _password.text.isEmpty) {
      setState(
        () => _fieldError = 'Please enter both your email/phone and password.',
      );
      return;
    }
    setState(() => _fieldError = null);
    context.read<LoginBloc>().add(
      FetchLoginEvent(
        identifier: identifier,
        password: _password.text,
        portal: _role,
        remember: _remember,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: const Color(0xFFE7F0FE),
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xFFE3EDFF), Color(0xFFE6F3FD), Color(0xFFFFF3EA)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Stack(
            children: [
              const Positioned.fill(
                child: CustomPaint(painter: _RingsPainter()),
              ),
              SafeArea(
                bottom: false,
                // Header on top, sheet fills the rest. Scrolls only when the
                // keyboard (or a tiny screen) leaves too little room.
                child: CustomScrollView(
                  keyboardDismissBehavior:
                      ScrollViewKeyboardDismissBehavior.onDrag,
                  slivers: [
                    SliverFillRemaining(
                      hasScrollBody: false,
                      child: Column(
                        children: [
                          const _Header(),
                          Expanded(
                            child: BlocConsumer<LoginBloc, LoginState>(
                              listenWhen: (_, s) => s is LoginSuccessState,
                              listener: (context, _) =>
                                  Routes.pushAndRemoveUntil(Routes.home),
                              builder: (context, auth) => _Sheet(
                                role: _role,
                                identifier: _identifier,
                                password: _password,
                                showPassword: _showPassword,
                                remember: _remember,
                                loading: auth is LoginLoadingState,
                                error:
                                    _fieldError ??
                                    (auth is LoginErrorState
                                        ? auth.errorMessage
                                        : null),
                                onRole: _selectRole,
                                onTogglePassword: () => setState(
                                  () => _showPassword = !_showPassword,
                                ),
                                onRemember: (v) =>
                                    setState(() => _remember = v),
                                onForgot: () => _contactSchool(
                                  'Passwords are reset by your school. '
                                  'Please contact them for help.',
                                ),
                                onSignUp: _signUp,
                                onDemo: _showDemo ? _fillDemo : null,
                                onSubmit: _submit,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// ── Header: brand + headline + feature chips ──────────────────────────────

class _Header extends StatelessWidget {
  const _Header();

  @override
  Widget build(BuildContext context) {
    const headline = TextStyle(
      fontFamily: AppText.heading,
      fontSize: 32,
      fontWeight: FontWeight.w800,
      height: 1.12,
      letterSpacing: -0.6,
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 10, 20, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  gradient: AppColors.primaryGradient,
                  borderRadius: BorderRadius.circular(15),
                  boxShadow: [
                    BoxShadow(
                      color: AppColors.primary.withValues(alpha: 0.35),
                      blurRadius: 14,
                      offset: const Offset(0, 5),
                    ),
                  ],
                ),
                child: const Icon(
                  LucideIcons.graduationCap,
                  color: Colors.white,
                  size: 24,
                ),
              ),
              const SizedBox(width: 12),
              const Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Shiksha Abhyas',
                    style: TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 18,
                      fontWeight: FontWeight.w700,
                      color: AppColors.ink,
                      height: 1.1,
                    ),
                  ),
                  Text(
                    'शिक्षा अभ्यास',
                    style: TextStyle(fontSize: 12, color: AppColors.textDim),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 18),
          Text(
            'Practice today.',
            style: headline.copyWith(color: AppColors.ink),
          ),
          ShaderMask(
            shaderCallback: (r) => const LinearGradient(
              colors: [AppColors.primary, AppColors.primaryEnd],
            ).createShader(r),
            child: Text(
              'Excel tomorrow.',
              style: headline.copyWith(color: Colors.white),
            ),
          ),
          // On shorter phones the chips make way for the sign-up card.
          if (MediaQuery.sizeOf(context).height >= 820) ...[
            const SizedBox(height: 16),
            const Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                _FeatureChip(LucideIcons.squareCheck, 'Mock tests'),
                _FeatureChip(LucideIcons.chartLine, 'Instant scores'),
                _FeatureChip(LucideIcons.fileText, 'Reports'),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _FeatureChip extends StatelessWidget {
  const _FeatureChip(this.icon, this.label);
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.85),
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: Colors.white),
        boxShadow: [
          BoxShadow(
            color: AppColors.primary.withValues(alpha: 0.10),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: AppColors.primary),
          const SizedBox(width: 5),
          Text(
            label,
            style: const TextStyle(
              fontFamily: AppText.heading,
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: AppColors.ink,
            ),
          ),
        ],
      ),
    );
  }
}

/// Soft concentric rings and a few dots in the header corner.
class _RingsPainter extends CustomPainter {
  const _RingsPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final ring = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..color = AppColors.primary.withValues(alpha: 0.13);
    final centre = Offset(size.width * 0.88, size.height * 0.07);
    for (final r in const [48.0, 92.0, 140.0]) {
      canvas.drawCircle(centre, r, ring);
    }
    final dot = Paint()..color = AppColors.primary.withValues(alpha: 0.30);
    for (final o in const [
      Offset(0.70, 0.215),
      Offset(0.93, 0.19),
      Offset(0.80, 0.045),
    ]) {
      canvas.drawCircle(Offset(o.dx * size.width, o.dy * size.height), 3, dot);
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter old) => false;
}

// ── Sheet: selector + form ────────────────────────────────────────────────

class _Sheet extends StatelessWidget {
  const _Sheet({
    required this.role,
    required this.identifier,
    required this.password,
    required this.showPassword,
    required this.remember,
    required this.loading,
    required this.error,
    required this.onRole,
    required this.onTogglePassword,
    required this.onRemember,
    required this.onForgot,
    required this.onSignUp,
    required this.onDemo,
    required this.onSubmit,
  });

  final UserRole role;
  final TextEditingController identifier;
  final TextEditingController password;
  final bool showPassword;
  final bool remember;
  final bool loading;
  final String? error;
  final ValueChanged<UserRole> onRole;
  final VoidCallback onTogglePassword;
  final ValueChanged<bool> onRemember;
  final VoidCallback onForgot;
  final VoidCallback onSignUp;

  /// Null hides the demo helper (it only appears in debug builds).
  final VoidCallback? onDemo;
  final VoidCallback onSubmit;

  InputDecoration _decoration({
    required String hint,
    required IconData icon,
    Widget? suffix,
  }) {
    OutlineInputBorder border(Color c, [double w = 1.2]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: BorderSide(color: c, width: w),
    );
    return InputDecoration(
      hintText: hint,
      hintStyle: const TextStyle(color: AppColors.textDim, fontSize: 14),
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(vertical: 16),
      prefixIcon: Icon(icon, size: 20, color: AppColors.textDim),
      suffixIcon: suffix,
      border: border(_fieldBorder),
      enabledBorder: border(_fieldBorder),
      focusedBorder: border(AppColors.primary, 1.8),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(34)),
        boxShadow: [
          BoxShadow(
            color: AppColors.primary.withValues(alpha: 0.14),
            blurRadius: 30,
            offset: const Offset(0, -8),
          ),
        ],
      ),
      padding: EdgeInsets.fromLTRB(
        22,
        10,
        22,
        MediaQuery.paddingOf(context).bottom + 12,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 38,
              height: 4,
              decoration: BoxDecoration(
                color: _fieldBorder,
                borderRadius: BorderRadius.circular(4),
              ),
            ),
          ),
          const SizedBox(height: 16),
          const Text('Welcome Back!', style: AppText.h1),
          const SizedBox(height: 2),
          const Text('Teachers can sign in now.', style: AppText.bodyText),
          const SizedBox(height: 16),
          _RoleSelector(selected: role, onChanged: onRole),
          if (showStudentPlus) ...[
            const SizedBox(height: 10),
            _PlusEntry(
              selected: role == UserRole.studentPlus,
              onTap: () => onRole(UserRole.studentPlus),
            ),
          ],
          const SizedBox(height: 16),
          if (role.comingSoon)
            FadeIn(
              key: ValueKey(role),
              child: _ComingSoon(
                role: role,
                onTeacher: () => onRole(UserRole.teacher),
              ),
            )
          else ...[
            const Text('Email or mobile number', style: AppText.label),
            const SizedBox(height: 6),
            TextField(
              controller: identifier,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.next,
              autofillHints: const [AutofillHints.username],
              decoration: _decoration(
                hint: 'name@school.in or 98XXXXXXXX',
                icon: LucideIcons.user,
              ),
            ),
            const SizedBox(height: 12),
            const Text('Password', style: AppText.label),
            const SizedBox(height: 6),
            TextField(
              controller: password,
              obscureText: !showPassword,
              textInputAction: TextInputAction.done,
              onSubmitted: (_) => onSubmit(),
              autofillHints: const [AutofillHints.password],
              decoration: _decoration(
                hint: 'Enter your password',
                icon: LucideIcons.lock,
                suffix: IconButton(
                  tooltip: showPassword ? 'Hide password' : 'Show password',
                  icon: Icon(
                    showPassword ? LucideIcons.eyeOff : LucideIcons.eye,
                    size: 20,
                    color: AppColors.textDim,
                  ),
                  onPressed: onTogglePassword,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                InkWell(
                  borderRadius: BorderRadius.circular(8),
                  onTap: () => onRemember(!remember),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        SizedBox(
                          width: 22,
                          height: 22,
                          child: Checkbox(
                            value: remember,
                            onChanged: (v) => onRemember(v ?? false),
                            activeColor: AppColors.primary,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(6),
                            ),
                            side: const BorderSide(
                              color: AppColors.textDim,
                              width: 1.4,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        const Text(
                          'Remember me',
                          style: TextStyle(
                            fontSize: 13.5,
                            color: AppColors.text,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Spacer(),
                TextButton(
                  onPressed: onForgot,
                  style: TextButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    minimumSize: const Size(0, 32),
                  ),
                  child: const Text(
                    'Forgot password?',
                    style: TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: AppColors.primaryDeep,
                    ),
                  ),
                ),
              ],
            ),
            if (error != null) ...[
              const SizedBox(height: 6),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: const Color(0xFFFFF1F2),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFFECDD3)),
                ),
                child: Row(
                  children: [
                    const Icon(
                      LucideIcons.circleAlert,
                      size: 18,
                      color: Color(0xFFBE123C),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        error!,
                        style: const TextStyle(
                          fontSize: 13,
                          color: Color(0xFFBE123C),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 12),
            GradientButton(
              label: 'Sign in as ${role.label}',
              icon: LucideIcons.arrowRight,
              loading: loading,
              gradient: AppColors.primaryGradient,
              onPressed: onSubmit,
            ),
            if (onDemo != null)
              Center(
                child: TextButton.icon(
                  onPressed: loading ? null : onDemo,
                  icon: const Icon(LucideIcons.sparkles, size: 15),
                  label: const Text('Auto-fill demo account'),
                ),
              ),
            const SizedBox(height: 12),
            _SignUpCard(onTap: onSignUp),
          ],
          const Spacer(),
          const SizedBox(height: 14),
          Center(
            child: Column(
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      LucideIcons.shieldCheck,
                      size: 12,
                      color: AppColors.textDim,
                    ),
                    const SizedBox(width: 5),
                    Text(
                      'Secure sign-in · © 2026 Shiksha Abhyas · VSK',
                      style: AppText.small.copyWith(fontSize: 10.5),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Sign up ────────────────────────────────────────────────────────────────

/// "No VSK account? Sign up": a soft blue card with a gradient pill.
class _SignUpCard extends StatelessWidget {
  const _SignUpCard({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Bouncy(
      child: GlowCard(
        color: AppColors.primary,
        radius: 20,
        onTap: onTap,
        padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
        child: Row(
          children: [
            const GemIcon(LucideIcons.userPlus, AppColors.primary, size: 42),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'VSK में खाता नहीं है?',
                    style: TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 14.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.ink,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'मोबाइल नंबर से एक मिनट में अपना खाता बनाएँ',
                    style: TextStyle(fontSize: 11.5, color: AppColors.textDim),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                gradient: AppColors.primaryGradient,
                borderRadius: BorderRadius.circular(99),
                boxShadow: [
                  BoxShadow(
                    color: AppColors.primary.withValues(alpha: 0.35),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Sign up',
                    style: TextStyle(
                      fontFamily: AppText.heading,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Colors.white,
                    ),
                  ),
                  SizedBox(width: 4),
                  Icon(LucideIcons.arrowRight, size: 14, color: Colors.white),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ── Coming soon ────────────────────────────────────────────────────────────

/// Shown in place of the form for a portal that is not open yet, with the
/// same words as the web sign-in page.
class _ComingSoon extends StatelessWidget {
  const _ComingSoon({required this.role, required this.onTeacher});
  final UserRole role;
  final VoidCallback onTeacher;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.tint(AppColors.primary, 0.07),
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          PopIn(
            child: Container(
              width: 60,
              height: 60,
              decoration: BoxDecoration(
                gradient: AppColors.primaryGradient,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Icon(role.icon, size: 30, color: Colors.white),
            ),
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
            decoration: BoxDecoration(
              color: AppColors.tint(AppColors.primary, 0.14),
              borderRadius: BorderRadius.circular(99),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  LucideIcons.sparkles,
                  size: 13,
                  color: AppColors.primaryDeep,
                ),
                const SizedBox(width: 5),
                Text(
                  'Coming soon',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: AppColors.primaryDeep,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(
            role.soonHindi,
            textAlign: TextAlign.center,
            style: AppText.h3.copyWith(fontSize: 18, color: AppColors.ink),
          ),
          const SizedBox(height: 4),
          Text(
            '${role.label} sign-in opens soon. Here is what you will get:',
            textAlign: TextAlign.center,
            style: AppText.bodyText.copyWith(fontSize: 13),
          ),
          const SizedBox(height: 12),
          for (final perk in role.soonPerks)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    LucideIcons.check,
                    size: 16,
                    color: AppColors.primaryDeep,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      perk,
                      style: AppText.bodyText.copyWith(fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 4),
          TextButton.icon(
            style: TextButton.styleFrom(foregroundColor: AppColors.primaryDeep),
            onPressed: onTeacher,
            icon: const Icon(LucideIcons.bookOpen, size: 16),
            label: const Text('Sign in as a teacher instead'),
          ),
        ],
      ),
    );
  }
}

// ── Sliding role selector ─────────────────────────────────────────────────

class _RoleSelector extends StatelessWidget {
  const _RoleSelector({required this.selected, required this.onChanged});

  final UserRole selected;
  final ValueChanged<UserRole> onChanged;

  @override
  Widget build(BuildContext context) {
    final chosen = _roles.contains(
      selected,
    ); // false while Student Plus is chosen
    final index = chosen ? _roles.indexOf(selected) : 0;
    final last = _roles.length - 1;
    return Container(
      height: 48,
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: const Color(0xFFEAF2FE),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Stack(
        children: [
          // The white pill that slides to the chosen role.
          AnimatedAlign(
            duration: const Duration(milliseconds: 280),
            curve: Curves.easeOutCubic,
            alignment: Alignment(-1 + 2 * index / last, 0),
            child: AnimatedOpacity(
              duration: const Duration(milliseconds: 200),
              opacity: chosen ? 1 : 0,
              child: FractionallySizedBox(
                widthFactor: 1 / _roles.length,
                heightFactor: 1,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: AppColors.primaryGradient,
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.primary.withValues(alpha: 0.35),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned.fill(
            child: Row(
              children: [
                for (final r in _roles)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: r == selected,
                      label: '${r.label} portal',
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: () => onChanged(r),
                        child: Center(
                          child: AnimatedDefaultTextStyle(
                            duration: const Duration(milliseconds: 250),
                            style: TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                              color: r == selected
                                  ? Colors.white
                                  : AppColors.textMuted,
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                FittedBox(
                                  fit: BoxFit.scaleDown,
                                  child: Text(r.label),
                                ),
                                if (r.comingSoon)
                                  const Text(
                                    'SOON',
                                    textScaler: TextScaler.noScaling,
                                    style: TextStyle(
                                      fontSize: 8.5,
                                      height: 1.1,
                                      letterSpacing: 0.8,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

// ── Student Plus entry ─────────────────────────────────────────────────────

/// A separate sign-in for guardians, shown under the role selector.
class _PlusEntry extends StatelessWidget {
  const _PlusEntry({required this.selected, required this.onTap});
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      label: 'Student Plus portal',
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOutCubic,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            gradient: selected ? AppColors.primaryGradient : null,
            color: selected ? null : AppColors.tint(AppColors.primary, 0.07),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: selected ? Colors.transparent : AppColors.border,
            ),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: AppColors.primary.withValues(alpha: 0.3),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: selected
                      ? Colors.white.withValues(alpha: 0.25)
                      : AppColors.tint(AppColors.primary, 0.14),
                  borderRadius: BorderRadius.circular(11),
                ),
                child: Icon(
                  LucideIcons.sparkles,
                  size: 18,
                  color: selected ? Colors.white : AppColors.primaryDeep,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Student Plus',
                      style: TextStyle(
                        fontFamily: AppText.heading,
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: selected ? Colors.white : AppColors.ink,
                      ),
                    ),
                    Text(
                      'Attendance, diary, calendar & school chat',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: selected
                            ? Colors.white.withValues(alpha: 0.9)
                            : AppColors.textDim,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                selected ? LucideIcons.circleCheck : LucideIcons.chevronRight,
                size: 20,
                color: selected ? Colors.white : AppColors.textDim,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
