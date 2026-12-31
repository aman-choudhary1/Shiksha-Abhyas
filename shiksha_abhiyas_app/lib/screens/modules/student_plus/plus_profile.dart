import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/screens/modules/dashboard/dashboard_screens.dart'
    show HeroDecor;
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';
import 'package:shiksha_abhiyas_app/widgets/illustrations.dart';
import 'package:shiksha_abhiyas_app/widgets/teal_kit.dart';

import 'achievements_screen.dart';
import 'attender_screen.dart';
import 'plus_api.dart';
import 'plus_widgets.dart';

void _push(BuildContext context, Widget page) =>
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));

/// Profile tab: the student's profile (details, attender, school contact),
/// with the signed-in parent shown only as a small note.
class PlusProfileView extends StatelessWidget {
  const PlusProfileView({
    super.key,
    required this.user,
    required this.session,
    required this.onSignOut,
  });
  final AppUser user;
  final PlusSession session;
  final VoidCallback onSignOut;

  Future<void> _signOut(BuildContext context) async {
    final ok = await showConfirm(
      context,
      icon: LucideIcons.logOut,
      color: AppColors.rose,
      title: 'Sign out?',
      message:
          'You will need to sign in again to see your child\'s school updates.',
      confirmLabel: 'Sign out',
    );
    if (ok) onSignOut();
  }

  @override
  Widget build(BuildContext context) {
    final child = session.selected;
    return ListView(
      padding: const EdgeInsets.fromLTRB(18, 14, 18, kNavClearance),
      children: [
        if (child != null) ...[
          FadeIn(child: _ProfileHero(child)),
          const SizedBox(height: 22),
          const _MoreTitle('Student'),
          FadeIn(
            index: 1,
            child: _Group([
              _Item(
                LucideIcons.user,
                'Personal info',
                '${child.name.split(' ').first}\'s details and addresses',
                () => _push(context, ChildInfoScreen(childId: child.id)),
              ),
              _Item(
                LucideIcons.shieldCheck,
                'Attender',
                'Who can pick up from school',
                () => _push(
                  context,
                  AttenderScreen(childId: child.id, childName: child.name),
                ),
              ),
              _Item(
                LucideIcons.trophy,
                'Achievements',
                'Awards and recognitions',
                () => _push(
                  context,
                  AchievementsScreen(childId: child.id, childName: child.name),
                ),
              ),
              _Item(
                LucideIcons.school,
                'School contact',
                'Phone, email and class teacher',
                () => _push(context, SchoolContactScreen(childId: child.id)),
              ),
            ]),
          ),
          const SizedBox(height: 22),
        ],
        const _MoreTitle('Account'),
        FadeIn(
          index: 2,
          child: _Group([
            _Item(
              LucideIcons.userRound,
              user.name,
              'Signed in as parent',
              null,
              color: AppColors.primary,
              badge: 'Parent',
            ),
            _Item(
              LucideIcons.userPlus,
              'Add child',
              'Link another child with their school ID',
              () async {
                if (await addChildFlow(context)) await session.load();
              },
            ),
            _Item(
              LucideIcons.logOut,
              'Sign out',
              'See you again soon',
              () => _signOut(context),
              color: AppColors.rose,
            ),
          ]),
        ),
      ],
    );
  }
}

/// Deep-teal student card: avatar, name, school, class and roll number.
class _ProfileHero extends StatelessWidget {
  const _ProfileHero(this.child);
  final ChildInfo child;

  @override
  Widget build(BuildContext context) {
    Widget chip(String text, {IconData? icon}) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: const Color(0x26FFFFFF),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: const Color(0xFF7FE8D6)),
            const SizedBox(width: 5),
          ],
          Text(
            text,
            style: const TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
        ],
      ),
    );
    final roll = child.rollNumber;
    final parts = child.name.trim().split(RegExp(r'\s+'));
    final initials =
        (parts.length > 1
                ? '${parts.first[0]}${parts.last[0]}'
                : parts.first.substring(0, parts.first.length.clamp(0, 2)))
            .toUpperCase();

    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        border: Border.all(
          color: const Color(0xFF7FE8D6).withValues(alpha: 0.45),
          width: 1.5,
        ),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0F766E), Color(0xFF0B4A47)],
        ),
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDeep.withValues(alpha: 0.28),
            blurRadius: 22,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Stack(
        children: [
          const Positioned.fill(child: CustomPaint(painter: HeroDecor())),
          LayoutBuilder(
            builder: (context, box) {
              final art =
                  box.maxWidth >= 330 &&
                  MediaQuery.textScalerOf(context).scale(10) < 12;
              return Stack(
                children: [
                  if (art)
                    const Positioned(
                      right: 8,
                      top: 10,
                      child: Illustration(
                        ArtKind.trophy,
                        size: 96,
                        onDark: true,
                        blob: Color(0x1FFFFFFF),
                      ),
                    ),
                  Padding(
                    padding: EdgeInsets.fromLTRB(18, 18, art ? 108 : 18, 18),
                    child: Row(
                      children: [
                        Container(
                          width: 62,
                          height: 62,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            initials,
                            style: const TextStyle(
                              fontFamily: AppText.heading,
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              color: AppColors.primaryDeep,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                child.name,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontFamily: AppText.heading,
                                  fontSize: 19,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                  height: 1.2,
                                ),
                              ),
                              if (child.school.isNotEmpty) ...[
                                const SizedBox(height: 3),
                                Text(
                                  child.school,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: Color(0xCCFFFFFF),
                                  ),
                                ),
                              ],
                              const SizedBox(height: 9),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: [
                                  if (child.classLabel.isNotEmpty)
                                    chip(
                                      child.classLabel,
                                      icon: LucideIcons.graduationCap,
                                    ),
                                  if (roll != null && roll.isNotEmpty)
                                    chip('Roll $roll'),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
        ],
      ),
    );
  }
}

class _MoreTitle extends StatelessWidget {
  const _MoreTitle(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Text(
      text,
      style: const TextStyle(
        fontFamily: AppText.heading,
        fontSize: 18,
        fontWeight: FontWeight.w800,
        color: AppColors.ink,
      ),
    ),
  );
}

/// Rows in one white card with thin dividers.
class _Group extends StatelessWidget {
  const _Group(this.rows);
  final List<Widget> rows;

  @override
  Widget build(BuildContext context) {
    return WhiteCard(
      radius: 22,
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          for (var i = 0; i < rows.length; i++) ...[
            if (i > 0)
              const Divider(
                height: 1,
                thickness: 1,
                indent: 68,
                endIndent: 14,
                color: AppColors.border,
              ),
            rows[i],
          ],
        ],
      ),
    );
  }
}

class _Item extends StatelessWidget {
  const _Item(
    this.icon,
    this.title,
    this.subtitle,
    this.onTap, {
    this.color = AppColors.primary,
    this.badge,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;
  final Color color;
  final String? badge;

  @override
  Widget build(BuildContext context) {
    final c = color == AppColors.primary ? plusAccent(title) : color;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: c.withValues(alpha: 0.14),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Icon(icon, size: 20, color: c),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppText.h3.copyWith(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  Text(subtitle, style: AppText.small),
                ],
              ),
            ),
            if (badge != null)
              AppBadge(badge!, color: AppColors.primary)
            else if (onTap != null)
              const Icon(
                LucideIcons.chevronRight,
                size: 18,
                color: AppColors.primaryDeep,
              ),
          ],
        ),
      ),
    );
  }
}

// ── Child's personal info ────────────────────────────────────────────────

class ChildInfoScreen extends StatelessWidget {
  const ChildInfoScreen({super.key, required this.childId});
  final int childId;

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Personal info',
      child: AsyncPage<ProfileData>(
        message: 'Loading details…',
        load: () => PlusApi.profile(childId),
        builder: (context, data, reload) {
          final s = data.student;
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              FadeIn(
                child: SoftCard(
                  padding: const EdgeInsets.all(18),
                  child: Row(
                    children: [
                      ChildAvatar(s.name, size: 64),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(s.name, style: AppText.h2),
                            if (s.classLabel.isNotEmpty)
                              Text(s.classLabel, style: AppText.bodyText),
                            if (data.school != null)
                              Text(data.school!.name, style: AppText.small),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              FadeIn(
                index: 1,
                child: _Facts('Student details', [
                  ('Student ID', s.admissionNo),
                  ('Date of birth', s.dob == null ? null : prettyDate(s.dob!)),
                  ('Gender', s.gender),
                  ('Blood group', s.bloodGroup),
                  ('Mother tongue', s.motherTongue),
                  ('Roll number', s.rollNumber),
                  ('Board', data.school?.board ?? s.board),
                ]),
              ),
              const SizedBox(height: 14),
              FadeIn(
                index: 2,
                child: _Facts('Addresses', [
                  ('Permanent', s.permanentAddress),
                  ('Correspondence', s.correspondenceAddress),
                ]),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// A card of "label — value" rows; rows without a value are left out.
class _Facts extends StatelessWidget {
  const _Facts(this.title, this.rows);
  final String title;
  final List<(String, String?)> rows;

  @override
  Widget build(BuildContext context) {
    final shown = rows.where((r) => r.$2 != null).toList();
    return TintCard(
      color: AppColors.primary,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppText.h3),
          const SizedBox(height: 10),
          if (shown.isEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Text(
                'The school has not added these yet.',
                style: AppText.small,
              ),
            ),
          for (final r in shown)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(width: 116, child: Text(r.$1, style: AppText.small)),
                  Expanded(
                    child: Text(
                      r.$2!,
                      style: AppText.bodyText.copyWith(
                        color: AppColors.ink,
                        fontWeight: FontWeight.w600,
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

// ── School contact ───────────────────────────────────────────────────────

class SchoolContactScreen extends StatelessWidget {
  const SchoolContactScreen({super.key, required this.childId});
  final int childId;

  Future<void> _open(BuildContext context, Uri uri) async {
    try {
      if (!await launchUrl(uri, mode: LaunchMode.externalApplication) &&
          context.mounted) {
        plusSnack(context, 'Could not open this on your phone.');
      }
    } catch (_) {
      if (context.mounted) {
        plusSnack(context, 'Could not open this on your phone.');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'School contact',
      child: AsyncPage<ProfileData>(
        message: 'Loading…',
        load: () => PlusApi.profile(childId),
        builder: (context, data, reload) {
          final school = data.school;
          final s = data.student;
          if (school == null) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [
                SizedBox(height: 40),
                EmptyState(
                  icon: LucideIcons.school,
                  title: 'No school details yet',
                  message: 'The school has not shared its contact details.',
                ),
              ],
            );
          }
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            children: [
              FadeIn(
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    gradient: AppColors.primaryGradient,
                    borderRadius: BorderRadius.circular(24),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 52,
                        height: 52,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.22),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: const Icon(
                          LucideIcons.school,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              school.name,
                              style: const TextStyle(
                                fontFamily: AppText.heading,
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                                color: Colors.white,
                              ),
                            ),
                            if (school.region != null)
                              Text(
                                'Region: ${school.region}',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 12.5,
                                ),
                              ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),
              FadeIn(
                index: 1,
                child: Column(
                  children: [
                    if (school.phone != null)
                      _Contact(
                        LucideIcons.phone,
                        'Phone',
                        school.phone!,
                        () => _open(
                          context,
                          Uri(scheme: 'tel', path: school.phone),
                        ),
                      ),
                    if (school.email != null)
                      _Contact(
                        LucideIcons.mail,
                        'Email',
                        school.email!,
                        () => _open(
                          context,
                          Uri(scheme: 'mailto', path: school.email),
                        ),
                      ),
                    if (school.website != null)
                      _Contact(
                        LucideIcons.globe,
                        'Website',
                        school.website!,
                        () => _open(context, Uri.parse(school.website!)),
                      ),
                    if (school.address != null)
                      _Contact(
                        LucideIcons.mapPin,
                        'Address',
                        school.address!,
                        () => _open(
                          context,
                          Uri.https('www.google.com', '/maps/search/', {
                            'api': '1',
                            'query': '${school.name} ${school.address}',
                          }),
                        ),
                      ),
                  ],
                ),
              ),
              if (s.classTeacher != null) ...[
                const SizedBox(height: 14),
                FadeIn(
                  index: 2,
                  child: _Contact(
                    LucideIcons.userRound,
                    'Class teacher',
                    s.classTeacher!,
                    s.classTeacherPhone == null
                        ? null
                        : () => _open(
                            context,
                            Uri(scheme: 'tel', path: s.classTeacherPhone),
                          ),
                    sub: s.classTeacherPhone,
                  ),
                ),
              ],
              const SizedBox(height: 14),
              FadeIn(
                index: 3,
                child: _Facts('School details', [
                  ('UDISE code', school.udise),
                  ('Board', school.board),
                  ('Established', school.established),
                ]),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _Contact extends StatelessWidget {
  const _Contact(this.icon, this.label, this.value, this.onTap, {this.sub});
  final IconData icon;
  final String label;
  final String value;
  final VoidCallback? onTap;
  final String? sub;

  @override
  Widget build(BuildContext context) {
    final color = plusAccent(
      label == 'Class teacher' ? 'Attender' : 'School contact',
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: TintCard(
        color: color,
        onTap: onTap,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        child: Row(
          children: [
            IconBubble(icon, color, size: 42),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: AppText.small),
                  Text(
                    value,
                    style: AppText.bodyText.copyWith(
                      color: AppColors.ink,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (sub != null) Text(sub!, style: AppText.small),
                ],
              ),
            ),
            if (onTap != null)
              const Icon(
                LucideIcons.chevronRight,
                size: 18,
                color: AppColors.textDim,
              ),
          ],
        ),
      ),
    );
  }
}

// ── Add another child ────────────────────────────────────────────────────

class AddChildForm extends StatefulWidget {
  const AddChildForm({super.key});

  @override
  State<AddChildForm> createState() => AddChildFormState();
}

class AddChildFormState extends State<AddChildForm> {
  final _id = TextEditingController();
  DateTime? _dob;
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _id.dispose();
    super.dispose();
  }

  Future<void> _pickDob() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _dob ?? DateTime(now.year - 12),
      firstDate: DateTime(now.year - 25),
      lastDate: now,
      helpText: 'Your child\'s date of birth',
    );
    if (picked != null) setState(() => _dob = picked);
  }

  Future<void> _link() async {
    if (_sending) return;
    if (_id.text.trim().isEmpty) {
      setState(() => _error = 'Enter the student ID.');
      return;
    }
    if (_dob == null) {
      setState(() => _error = 'Choose the date of birth.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await PlusApi.linkChild(_id.text.trim(), _dob!);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        setState(() {
          _sending = false;
          _error = '$e'.replaceFirst('Exception: ', '');
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Student ID', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _id,
          textCapitalization: TextCapitalization.characters,
          textInputAction: TextInputAction.done,
          decoration: plusField('e.g. SA1001', icon: LucideIcons.idCard),
        ),
        const SizedBox(height: 12),
        Text('Date of birth', style: AppText.label),
        const SizedBox(height: 8),
        GestureDetector(
          onTap: _pickDob,
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: Colors.white,
              border: Border.all(color: AppColors.border),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                const Icon(
                  LucideIcons.cake,
                  size: 19,
                  color: AppColors.textDim,
                ),
                const SizedBox(width: 12),
                Text(
                  _dob == null ? 'Choose date' : prettyDate(_dob!),
                  style: TextStyle(
                    color: _dob == null ? AppColors.hint : AppColors.ink,
                    fontWeight: _dob == null
                        ? FontWeight.w400
                        : FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              _error!,
              style: AppText.small.copyWith(color: AppColors.danger),
            ),
          ),
        const SizedBox(height: 16),
        GradientButton(
          label: _sending ? 'Checking…' : 'Add child',
          icon: LucideIcons.check,
          loading: _sending,
          onPressed: _link,
        ),
      ],
    );
  }
}

/// "Before you add another child" dialog, then the Add Child page.
/// With [confirmFirst] false (no child yet) it opens the page directly.
/// Returns true when a child was added.
Future<bool> addChildFlow(
  BuildContext context, {
  bool confirmFirst = true,
}) async {
  if (confirmFirst) {
    final go = await showDialog<bool>(
      context: context,
      builder: (_) => const _BeforeAddDialog(),
    );
    if (go != true || !context.mounted) return false;
  }
  final added = await Navigator.of(
    context,
  ).push<bool>(MaterialPageRoute<bool>(builder: (_) => const AddChildScreen()));
  if (added == true && context.mounted) {
    plusSnack(context, 'Child added to your account.');
  }
  return added == true;
}

class _BeforeAddDialog extends StatelessWidget {
  const _BeforeAddDialog();

  @override
  Widget build(BuildContext context) {
    return Dialog(
      backgroundColor: Colors.white,
      clipBehavior: Clip.antiAlias,
      insetPadding: const EdgeInsets.symmetric(horizontal: 22),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(26)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(20, 18, 20, 16),
            color: AppColors.tint(AppColors.primary, 0.1),
            child: Row(
              children: [
                const Icon(
                  LucideIcons.info,
                  color: AppColors.primary,
                  size: 26,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    'Before you add another child',
                    style: AppText.h3,
                  ),
                ),
              ],
            ),
          ),
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Please make sure that your other child is also mapped and verified at the school with the same mobile number and email.',
                    style: AppText.bodyText.copyWith(
                      color: AppColors.ink,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.bg,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.border),
                    ),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Icon(
                          LucideIcons.graduationCap,
                          size: 20,
                          color: AppColors.textDim,
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            'If not, you may not be able to add that child. In that case, please contact the class teacher.',
                            style: AppText.bodyText.copyWith(fontSize: 13.5),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 6),
            child: GradientButton(
              label: 'Add another child',
              onPressed: () => Navigator.of(context).pop(true),
            ),
          ),
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppText.label.copyWith(
                color: AppColors.textMuted,
                fontSize: 15,
              ),
            ),
          ),
          const SizedBox(height: 6),
        ],
      ),
    );
  }
}

/// Full page: what to enter, the form, and where to find the student ID.
class AddChildScreen extends StatelessWidget {
  const AddChildScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Add Child',
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
        children: [
          FadeIn(
            child: TintCard(
              color: AppColors.primary,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    LucideIcons.info,
                    size: 20,
                    color: AppColors.primaryDeep,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Enter your child\'s student ID and date of birth. Both must match the school\'s record for your registered mobile number and email.',
                      style: AppText.bodyText.copyWith(
                        color: AppColors.ink,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          const FadeIn(index: 1, child: AddChildForm()),
          const SizedBox(height: 18),
          FadeIn(
            index: 2,
            child: TintCard(
              color: const Color(0xFFF59E0B),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(
                    LucideIcons.idCard,
                    size: 20,
                    color: Color(0xFFD97706),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'The student ID is on your child\'s school ID card and on documents issued by the school. Ask the school if you cannot find it.',
                      style: AppText.bodyText.copyWith(
                        color: AppColors.ink,
                        fontSize: 13.5,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
