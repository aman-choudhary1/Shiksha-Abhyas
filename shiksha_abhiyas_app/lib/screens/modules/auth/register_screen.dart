import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/core/api_config.dart';
import 'package:shiksha_abhiyas_app/services/api_service.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/motion.dart';
import 'package:shiksha_abhiyas_app/widgets/soft_kit.dart';

/// What the mobile-number check found when it is not a new number: icon,
/// colour, title, text and the button (the same words as the web sign-up).
class _Found {
  const _Found(this.icon, this.color, this.title, this.text, this.action);
  final IconData icon;
  final Color color;
  final String title;
  final String text;
  final String action;
}

const _found = {
  'exists': _Found(
    LucideIcons.badgeCheck,
    AppColors.success,
    'इस नंबर से आपका खाता पहले से है',
    'नया खाता बनाने की ज़रूरत नहीं। इसी मोबाइल नंबर और अपने पासवर्ड से login करें।',
    'Login करें',
  ),
  'pending': _Found(
    LucideIcons.clock3,
    AppColors.warning,
    'आपका पंजीकरण स्वीकृति की प्रतीक्षा में है',
    'आपने इस नंबर से पहले ही पंजीकरण कर लिया है। Admin की स्वीकृति के बाद आप login कर सकेंगे।',
    'Login पेज पर जाएँ',
  ),
  'rejected': _Found(
    LucideIcons.shieldAlert,
    AppColors.danger,
    'इस नंबर का पंजीकरण स्वीकृत नहीं हुआ',
    'कृपया अपने विकासखंड या जिला कार्यालय के admin से संपर्क करें।',
    'Login पेज पर जाएँ',
  ),
  'inactive': _Found(
    LucideIcons.shieldAlert,
    AppColors.danger,
    'इस नंबर का खाता अभी बंद है',
    'खाता फिर से चालू कराने के लिए admin से संपर्क करें।',
    'Login पेज पर जाएँ',
  ),
};

enum _Step { phone, found, details, done }

/// Teachers without a VSK login register here: mobile number first (an
/// existing account is sent to sign in), then name and password. The account
/// waits for an admin to approve it. Pops with the number when the teacher
/// should go back to sign in.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  /// Opens sign-up; returns the phone number to fill in on sign-in, if any.
  static Future<String?> open(BuildContext context) => Navigator.of(context)
      .push<String>(MaterialPageRoute(builder: (_) => const RegisterScreen()));

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _phone = TextEditingController();
  final _name = TextEditingController();
  final _password = TextEditingController();

  _Step _step = _Step.phone;
  String _foundKey = 'exists';
  bool _busy = false;
  bool _approved = false;
  bool _showPassword = false;
  String? _error;

  @override
  void dispose() {
    _phone.dispose();
    _name.dispose();
    _password.dispose();
    super.dispose();
  }

  String get _number => _phone.text;
  String get _pretty => _number.length == 10
      ? '${_number.substring(0, 5)} ${_number.substring(5)}'
      : _number;

  String _message(Object e) => '$e'.replaceFirst('Exception: ', '');

  Future<void> _check() async {
    FocusScope.of(context).unfocus();
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(_number)) {
      setState(
        () => _error =
            'सही 10 अंकों का मोबाइल नंबर लिखें (6, 7, 8 या 9 से शुरू)।',
      );
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await ApiService().post(ApiConfig.registerCheck, {
        'phone': _number,
      });
      final status = '${res['data']?['status']}';
      if (!mounted) return;
      setState(() {
        if (status == 'new') {
          _step = _Step.details;
        } else {
          _foundKey = _found.containsKey(status) ? status : 'exists';
          _step = _Step.found;
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = _message(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _register() async {
    FocusScope.of(context).unfocus();
    final name = _name.text.replaceAll(RegExp(r'\s+'), ' ').trim();
    if (name.length < 2) {
      setState(() => _error = 'अपना पूरा नाम लिखें।');
      return;
    }
    if (_password.text.length < 6) {
      setState(() => _error = 'पासवर्ड कम से कम 6 अक्षर का रखें।');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final res = await ApiService().post(ApiConfig.register, {
        'full_name': name,
        'phone': _number,
        'password': _password.text,
      });
      if (!mounted) return;
      setState(() {
        _approved = '${res['data']?['approval_status']}' == 'approved';
        _step = _Step.done;
      });
    } catch (e) {
      if (mounted) setState(() => _error = _message(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _exit([String? phone]) => Navigator.of(context).pop(phone);

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [Color(0xFFE3F2EE), Color(0xFFE6F3FD), Color(0xFFFFF3EA)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: SafeArea(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: () => _exit(),
                    icon: const Icon(LucideIcons.arrowLeft, size: 16),
                    label: const Text('Sign in पर वापस जाएँ'),
                    style: TextButton.styleFrom(
                      foregroundColor: AppColors.primaryDeep,
                    ),
                  ),
                ),
                const SizedBox(height: 6),
                FadeIn(
                  child: Row(
                    children: [
                      PopIn(
                        child: GemIcon(
                          LucideIcons.userPlus,
                          AppColors.primary,
                          size: 54,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'नया खाता बनाएँ',
                              style: AppText.h1.copyWith(fontSize: 26),
                            ),
                            const SizedBox(height: 2),
                            const Text(
                              'VSK में खाता नहीं है? कोई बात नहीं। बस नाम, मोबाइल नंबर '
                              'और पासवर्ड से पंजीकरण करें और TET की तैयारी शुरू करें।',
                              style: AppText.small,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
                _Steps(step: _step),
                const SizedBox(height: 14),
                AnimatedSwitcher(
                  duration: motion(context, 260),
                  switchInCurve: Curves.easeOutCubic,
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: SlideTransition(
                      position: Tween(
                        begin: const Offset(0.06, 0),
                        end: Offset.zero,
                      ).animate(anim),
                      child: child,
                    ),
                  ),
                  child: KeyedSubtree(
                    key: ValueKey(_step),
                    child: switch (_step) {
                      _Step.phone => _phoneStep(),
                      _Step.found => _foundStep(),
                      _Step.details => _detailsStep(),
                      _Step.done => _doneStep(),
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _card(List<Widget> children) => Container(
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(26),
      border: Border.all(color: AppColors.border),
      boxShadow: AppShadows.card,
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children,
    ),
  );

  Widget _errorBox() => _error == null
      ? const SizedBox.shrink()
      : Padding(
          padding: const EdgeInsets.only(top: 12),
          child: FadeIn(
            child: Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFFFF1F2),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFFECDD3)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    LucideIcons.circleAlert,
                    size: 16,
                    color: Color(0xFFBE123C),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _error!,
                      style: const TextStyle(
                        fontSize: 13,
                        color: Color(0xFFBE123C),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        );

  Widget _phoneStep() => _card([
    const Text('मोबाइल नंबर', style: AppText.label),
    const SizedBox(height: 8),
    TextField(
      controller: _phone,
      keyboardType: TextInputType.number,
      autofocus: true,
      inputFormatters: [
        FilteringTextInputFormatter.digitsOnly,
        LengthLimitingTextInputFormatter(10),
      ],
      onChanged: (_) => setState(() => _error = null),
      onSubmitted: (_) => _check(),
      decoration: const InputDecoration(
        hintText: '10 अंकों का नंबर',
        prefixIcon: Icon(LucideIcons.phone, size: 20),
        prefixText: '+91  ',
      ),
    ),
    const SizedBox(height: 6),
    const Text(
      'हम जाँचेंगे कि इस नंबर से खाता पहले से तो नहीं है।',
      style: AppText.small,
    ),
    _errorBox(),
    const SizedBox(height: 16),
    GradientButton(
      label: 'आगे बढ़ें',
      icon: LucideIcons.arrowRight,
      loading: _busy,
      onPressed: _check,
    ),
    const SizedBox(height: 14),
    Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.tint(AppColors.success, 0.08),
        borderRadius: BorderRadius.circular(14),
      ),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(LucideIcons.keyRound, size: 16, color: AppColors.success),
          SizedBox(width: 8),
          Expanded(
            child: Text(
              'VSK teacher code पहले से है? तो पंजीकरण की ज़रूरत नहीं, उसी code '
              'और VSK पासवर्ड से सीधे login करें।',
              style: TextStyle(fontSize: 12.5, color: AppColors.textMuted),
            ),
          ),
        ],
      ),
    ),
  ]);

  Widget _resultCard({
    required IconData icon,
    required Color color,
    required String title,
    required String text,
    required String action,
    required VoidCallback onAction,
    Widget? extra,
  }) => _card([
    Center(child: PopIn(child: GemIcon(icon, color, size: 64))),
    const SizedBox(height: 14),
    Text(
      title,
      textAlign: TextAlign.center,
      style: AppText.h2.copyWith(fontSize: 19),
    ),
    const SizedBox(height: 6),
    Center(child: SoftChip('+91 $_pretty', color: color)),
    const SizedBox(height: 10),
    Text(
      text,
      textAlign: TextAlign.center,
      style: AppText.bodyText.copyWith(fontSize: 13.5),
    ),
    const SizedBox(height: 16),
    GradientButton(label: action, onPressed: onAction),
    ?extra,
  ]);

  Widget _foundStep() {
    final f = _found[_foundKey]!;
    return _resultCard(
      icon: f.icon,
      color: f.color,
      title: f.title,
      text: f.text,
      action: f.action,
      onAction: () => _exit(_number),
      extra: TextButton(
        onPressed: () => setState(() => _step = _Step.phone),
        child: const Text('दूसरा नंबर डालें'),
      ),
    );
  }

  Widget _detailsStep() => _card([
    Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 4, 8),
      decoration: BoxDecoration(
        color: AppColors.tint(AppColors.success, 0.1),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Row(
        children: [
          const Icon(
            LucideIcons.circleCheck,
            size: 18,
            color: AppColors.success,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              '+91 $_pretty  ·  नया नंबर, आगे बढ़ें',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
          TextButton(
            onPressed: () => setState(() {
              _step = _Step.phone;
              _error = null;
            }),
            child: const Text('बदलें'),
          ),
        ],
      ),
    ),
    const SizedBox(height: 16),
    const Text('पूरा नाम', style: AppText.label),
    const SizedBox(height: 8),
    TextField(
      controller: _name,
      textCapitalization: TextCapitalization.words,
      textInputAction: TextInputAction.next,
      maxLength: 150,
      onChanged: (_) => setState(() => _error = null),
      decoration: const InputDecoration(
        hintText: 'जैसे: सुनीता वर्मा',
        prefixIcon: Icon(LucideIcons.user, size: 20),
        counterText: '',
      ),
    ),
    const SizedBox(height: 14),
    const Text('पासवर्ड बनाएँ', style: AppText.label),
    const SizedBox(height: 8),
    TextField(
      controller: _password,
      obscureText: !_showPassword,
      onChanged: (_) => setState(() => _error = null),
      onSubmitted: (_) => _register(),
      decoration: InputDecoration(
        hintText: 'कम से कम 6 अक्षर',
        prefixIcon: const Icon(LucideIcons.lock, size: 20),
        suffixIcon: IconButton(
          tooltip: _showPassword ? 'Hide password' : 'Show password',
          onPressed: () => setState(() => _showPassword = !_showPassword),
          icon: Icon(
            _showPassword ? LucideIcons.eyeOff : LucideIcons.eye,
            size: 20,
          ),
        ),
      ),
    ),
    const SizedBox(height: 6),
    const Text(
      'इसी नंबर और पासवर्ड से आप login करेंगे। इसे याद रखें।',
      style: AppText.small,
    ),
    _errorBox(),
    const SizedBox(height: 16),
    GradientButton(label: 'पंजीकरण करें', loading: _busy, onPressed: _register),
  ]);

  Widget _doneStep() => _resultCard(
    icon: LucideIcons.partyPopper,
    color: AppColors.success,
    title: _approved ? 'आपका खाता तैयार है!' : 'पंजीकरण हो गया!',
    text: _approved
        ? 'अब इसी मोबाइल नंबर और अपने पासवर्ड से login करें और अभ्यास शुरू करें।'
        : 'Admin आपका खाता स्वीकृत करेंगे। स्वीकृति के बाद इसी मोबाइल नंबर '
              'और अपने पासवर्ड से login करें।',
    action: _approved ? 'अभी Login करें' : 'Login पेज पर जाएँ',
    onAction: () => _exit(_number),
  );
}

/// The three steps, filled in as the teacher goes along.
class _Steps extends StatelessWidget {
  const _Steps({required this.step});
  final _Step step;

  @override
  Widget build(BuildContext context) {
    final at = switch (step) {
      _Step.phone || _Step.found => 0,
      _Step.details => 1,
      _Step.done => 3,
    };
    const labels = ['मोबाइल नंबर', 'नाम और पासवर्ड', 'स्वीकृति'];
    return Row(
      children: [
        for (var i = 0; i < labels.length; i++) ...[
          if (i > 0)
            Expanded(
              child: AnimatedContainer(
                duration: motion(context, 300),
                height: 3,
                margin: const EdgeInsets.only(bottom: 18),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(3),
                  color: i <= at ? AppColors.primary : AppColors.border,
                ),
              ),
            ),
          Column(
            children: [
              AnimatedContainer(
                duration: motion(context, 300),
                width: 30,
                height: 30,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: i <= at ? AppColors.primaryGradient : null,
                  color: i <= at ? null : Colors.white,
                  border: Border.all(
                    color: i <= at ? Colors.transparent : AppColors.border,
                    width: 1.5,
                  ),
                ),
                child: i < at
                    ? const Icon(
                        LucideIcons.check,
                        size: 15,
                        color: Colors.white,
                      )
                    : Text(
                        '${i + 1}',
                        style: TextStyle(
                          fontFamily: AppText.heading,
                          fontWeight: FontWeight.w700,
                          color: i == at ? Colors.white : AppColors.textDim,
                        ),
                      ),
              ),
              const SizedBox(height: 4),
              Text(
                labels[i],
                style: AppText.small.copyWith(
                  fontSize: 10.5,
                  fontWeight: i == at ? FontWeight.w700 : FontWeight.w500,
                  color: i <= at ? AppColors.ink : AppColors.textDim,
                ),
              ),
            ],
          ),
        ],
      ],
    );
  }
}
