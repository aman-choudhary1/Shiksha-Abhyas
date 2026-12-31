import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/mock_data.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

/// Account page: who is signed in, their details, and sign out.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key, required this.user, required this.onSignOut});
  final AppUser user;
  final VoidCallback onSignOut;

  static IconData _icon(String label) {
    switch (label) {
      case 'Email':
        return LucideIcons.mail;
      case 'Phone':
        return LucideIcons.phone;
      case 'Class':
        return LucideIcons.graduationCap;
      case 'Roll number':
        return LucideIcons.hash;
      case 'School':
        return LucideIcons.school;
      case 'Board':
        return LucideIcons.badgeCheck;
      case 'Linked child':
        return LucideIcons.users;
      default:
        return LucideIcons.info;
    }
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final ok = await showConfirm(
      context,
      icon: LucideIcons.logOut,
      color: AppColors.rose,
      title: 'Sign out?',
      message: 'You will need to sign in again to continue practising.',
      confirmLabel: 'Sign out',
    );
    if (ok && context.mounted) {
      Navigator.of(context).pop();
      onSignOut();
    }
  }

  @override
  Widget build(BuildContext context) {
    final details = MockData.profile(user.role).entries.toList();
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.dark,
      child: Scaffold(
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(18, 10, 18, 32),
            children: [
              Align(
                alignment: Alignment.centerLeft,
                child: SoftIconButton(
                  LucideIcons.chevronLeft,
                  tooltip: 'Back',
                  onTap: () => Navigator.of(context).pop(),
                ),
              ),
              const SizedBox(height: 10),
              Center(child: SquareAvatar(user.name, size: 86)),
              const SizedBox(height: 14),
              Text(
                user.name,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: AppText.heading,
                  fontSize: 24,
                  fontWeight: FontWeight.w700,
                  color: AppColors.text,
                ),
              ),
              const SizedBox(height: 8),
              Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 5,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.tealTint,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Text(
                    '${user.role.label} · ${user.role.hindi}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.primaryDeep,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 22),
              const SectionHeader('Your details'),
              WhiteCard(
                padding: const EdgeInsets.symmetric(
                  vertical: 4,
                  horizontal: 16,
                ),
                child: Column(
                  children: [
                    for (var i = 0; i < details.length; i++)
                      Container(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        decoration: BoxDecoration(
                          border: i == details.length - 1
                              ? null
                              : const Border(
                                  bottom: BorderSide(color: AppColors.border),
                                ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              _icon(details[i].key),
                              size: 18,
                              color: AppColors.textMuted,
                            ),
                            const SizedBox(width: 14),
                            Text(
                              details[i].key,
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                                color: AppColors.textMuted,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                details[i].value,
                                textAlign: TextAlign.end,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.text,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              WhiteCard(
                child: Row(
                  children: [
                    const Icon(
                      LucideIcons.info,
                      size: 18,
                      color: AppColors.textMuted,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Shiksha Abhyas',
                            style: AppText.h3.copyWith(fontSize: 14.5),
                          ),
                          const Text(
                            'Version 1.0.0 · VSK Education Initiative',
                            style: AppText.small,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),
              GestureDetector(
                onTap: () => _confirmSignOut(context),
                child: Container(
                  height: 52,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(99),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: const Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(LucideIcons.logOut, size: 18, color: AppColors.rose),
                      SizedBox(width: 8),
                      Text(
                        'Sign out',
                        style: TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 14.5,
                          color: AppColors.rose,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
