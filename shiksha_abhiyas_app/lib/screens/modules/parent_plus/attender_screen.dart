import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'leave_screen.dart' show GradientButtonFab;
import 'plus_api.dart';
import 'plus_widgets.dart';

/// People allowed to pick the child up from school.
class AttenderScreen extends StatefulWidget {
  const AttenderScreen({
    super.key,
    required this.childId,
    required this.childName,
  });
  final int childId;
  final String childName;

  @override
  State<AttenderScreen> createState() => _AttenderScreenState();
}

class _AttenderScreenState extends State<AttenderScreen> {
  int _nonce = 0;

  Future<void> _add() async {
    final added = await showPlusSheet<bool>(
      context,
      (_) => _PersonForm(childId: widget.childId),
    );
    if (added == true && mounted) setState(() => _nonce++);
  }

  Future<void> _remove(AuthorizedPerson p) async {
    final ok = await showConfirm(
      context,
      icon: LucideIcons.userMinus,
      color: AppColors.danger,
      title: 'Remove ${p.name}?',
      message:
          'They will no longer be listed as allowed to pick up ${widget.childName.split(' ').first}.',
      confirmLabel: 'Remove',
    );
    if (!ok || !mounted) return;
    try {
      await PlusApi.removePerson(widget.childId, p.id);
      if (mounted) setState(() => _nonce++);
    } catch (e) {
      if (mounted) plusSnack(context, '$e'.replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Attender',
      subtitle: widget.childName,
      floating: GradientButtonFab(
        label: 'Add person',
        icon: LucideIcons.userPlus,
        onTap: _add,
      ),
      child: AsyncPage<List<AuthorizedPerson>>(
        key: ValueKey(_nonce),
        message: 'Loading…',
        load: () => PlusApi.persons(widget.childId),
        builder: (context, list, reload) {
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 110),
            children: [
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.tint(AppColors.primary, 0.09),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.3),
                  ),
                ),
                child: Row(
                  children: [
                    const Icon(
                      LucideIcons.shieldCheck,
                      size: 20,
                      color: AppColors.primaryDeep,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        'The people listed below can pick up ${widget.childName.split(' ').first} from school.',
                        style: AppText.small.copyWith(
                          color: AppColors.ink,
                          fontSize: 12.5,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
              if (list.isEmpty)
                const EmptyState(
                  icon: LucideIcons.users,
                  title: 'No one added yet',
                  message:
                      'Add the people who may collect your child from school.',
                )
              else
                for (var i = 0; i < list.length; i++) ...[
                  FadeIn(
                    index: i.clamp(0, 5),
                    child: _PersonCard(
                      list[i],
                      onRemove: () => _remove(list[i]),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
            ],
          );
        },
      ),
    );
  }
}

class _PersonCard extends StatelessWidget {
  const _PersonCard(this.p, {required this.onRemove});
  final AuthorizedPerson p;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    return TintCard(
      color: plusAccent('Attender'),
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ChildAvatar(p.name, size: 48),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        p.name,
                        overflow: TextOverflow.ellipsis,
                        style: AppText.h3.copyWith(fontSize: 15),
                      ),
                    ),
                    const SizedBox(width: 8),
                    AppBadge(p.relation, color: AppColors.primaryDeep),
                  ],
                ),
                if (p.phone != null) ...[
                  const SizedBox(height: 4),
                  Text(p.phone!, style: AppText.bodyText),
                ],
                if (p.address != null) ...[
                  const SizedBox(height: 2),
                  Text(p.address!, style: AppText.small),
                ],
              ],
            ),
          ),
          IconButton(
            tooltip: 'Remove',
            onPressed: onRemove,
            icon: const Icon(
              LucideIcons.trash2,
              size: 19,
              color: AppColors.textDim,
            ),
          ),
        ],
      ),
    );
  }
}

class _PersonForm extends StatefulWidget {
  const _PersonForm({required this.childId});
  final int childId;

  @override
  State<_PersonForm> createState() => _PersonFormState();
}

class _PersonFormState extends State<_PersonForm> {
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _address = TextEditingController();
  String _relation = 'Father';
  bool _sending = false;
  String? _error;

  static const _relations = [
    'Father',
    'Mother',
    'Grandparent',
    'Uncle',
    'Aunt',
    'Driver',
    'Other',
  ];

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _address.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_sending) return;
    if (_name.text.trim().isEmpty) {
      setState(() => _error = 'Please enter the name.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await PlusApi.addPerson(
        widget.childId,
        name: _name.text.trim(),
        relation: _relation,
        phone: _phone.text.trim().isEmpty ? null : _phone.text.trim(),
        address: _address.text.trim().isEmpty ? null : _address.text.trim(),
      );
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
        Row(
          children: [
            const IconChip(
              LucideIcons.userPlus,
              color: AppColors.primary,
              size: 42,
            ),
            const SizedBox(width: 12),
            Text('Add a person', style: AppText.h2),
          ],
        ),
        const SizedBox(height: 18),
        Text('Relation', style: AppText.label),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final r in _relations)
              FilterPill(
                r,
                selected: _relation == r,
                onTap: () => setState(() => _relation = r),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Text('Full name', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _name,
          textCapitalization: TextCapitalization.words,
          textInputAction: TextInputAction.next,
          decoration: plusField('Name as on their ID', icon: LucideIcons.user),
        ),
        const SizedBox(height: 12),
        Text('Phone (optional)', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _phone,
          keyboardType: TextInputType.phone,
          textInputAction: TextInputAction.next,
          decoration: plusField('98XXXXXXXX', icon: LucideIcons.phone),
        ),
        const SizedBox(height: 12),
        Text('Address (optional)', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _address,
          maxLines: 2,
          decoration: plusField('House, area, city'),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(
              _error!,
              style: AppText.small.copyWith(color: AppColors.danger),
            ),
          ),
        const SizedBox(height: 16),
        GradientButton(
          label: _sending ? 'Saving…' : 'Save person',
          icon: LucideIcons.check,
          loading: _sending,
          onPressed: _save,
        ),
      ],
    );
  }
}
