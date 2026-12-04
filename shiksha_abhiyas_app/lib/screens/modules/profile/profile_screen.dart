import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/services/mock_data.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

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
        body: ListView(
          padding: EdgeInsets.zero,
          children: [
            _Header(user: user),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 22, 16, 32),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SectionHeader('Your details'),
                  AppCard(
                    padding: const EdgeInsets.symmetric(
                      vertical: 6,
                      horizontal: 16,
                    ),
                    child: Column(
                      children: [
                        for (var i = 0; i < details.length; i++) ...[
                          if (i > 0) const Divider(height: 1),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 14),
                            child: Row(
                              children: [
                                IconChip(
                                  _icon(details[i].key),
                                  color: AppColors.primary,
                                  size: 38,
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        details[i].key,
                                        style: AppText.small,
                                      ),
                                      const SizedBox(height: 1),
                                      Text(
                                        details[i].value,
                                        style: AppText.h3.copyWith(
                                          fontSize: 15,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                  const SizedBox(height: 22),
                  const SectionHeader('About'),
                  AppCard(
                    child: Row(
                      children: [
                        const IconChip(
                          LucideIcons.graduationCap,
                          color: AppColors.primary,
                          size: 38,
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Shiksha Abhyas',
                                style: AppText.h3.copyWith(fontSize: 15),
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
                  const SizedBox(height: 26),
                  OutlinedButton.icon(
                    onPressed: () => _confirmSignOut(context),
                    icon: const Icon(
                      LucideIcons.logOut,
                      size: 18,
                      color: AppColors.rose,
                    ),
                    label: const Text(
                      'Sign out',
                      style: TextStyle(color: AppColors.rose),
                    ),
                    style: OutlinedButton.styleFrom(
                      side: BorderSide(
                        color: AppColors.rose.withValues(alpha: 0.35),
                      ),
                      backgroundColor: AppColors.rose.withValues(alpha: 0.05),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header({required this.user});
  final AppUser user;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: const BoxDecoration(
        // Light lavender -> blush -> peach, like the splash.
        gradient: LinearGradient(
          colors: [Color(0xFFE3EDFF), Color(0xFFE4F4FF), Color(0xFFFFF2E5)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.vertical(bottom: Radius.circular(40)),
      ),
      child: Stack(
        children: [
          Positioned(
            right: -60,
            top: -70,
            child: Container(
              width: 240,
              height: 240,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    AppColors.primary.withValues(alpha: 0.22),
                    Colors.transparent,
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              MediaQuery.of(context).padding.top + 10,
              16,
              28,
            ),
            child: Column(
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: IconButton.filled(
                    onPressed: () => Navigator.of(context).pop(),
                    style: IconButton.styleFrom(
                      backgroundColor: Colors.white.withValues(alpha: 0.85),
                    ),
                    icon: const Icon(
                      LucideIcons.arrowLeft,
                      size: 20,
                      color: AppColors.ink,
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Container(
                  padding: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: AppColors.primaryGradient,
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.primary.withValues(alpha: 0.35),
                        blurRadius: 24,
                        offset: const Offset(0, 10),
                      ),
                    ],
                  ),
                  child: Container(
                    padding: const EdgeInsets.all(4),
                    decoration: const BoxDecoration(
                      color: Colors.white,
                      shape: BoxShape.circle,
                    ),
                    child: UserAvatar(user, size: 84),
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  user.name,
                  style: const TextStyle(
                    fontFamily: AppText.heading,
                    fontSize: 25,
                    fontWeight: FontWeight.w700,
                    color: AppColors.ink,
                  ),
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.85),
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        user.role.icon,
                        size: 14,
                        color: AppColors.primaryDeep,
                      ),
                      const SizedBox(width: 6),
                      Text(
                        '${user.role.label} · ${user.role.hindi}',
                        style: const TextStyle(
                          fontFamily: AppText.heading,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                          color: AppColors.primaryDeep,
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
    );
  }
}
