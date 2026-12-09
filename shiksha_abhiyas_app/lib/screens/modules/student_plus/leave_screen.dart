import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

/// Leave applications: what was applied for and what the school decided.
class LeaveScreen extends StatefulWidget {
  const LeaveScreen({super.key, required this.session});
  final PlusSession session;

  @override
  State<LeaveScreen> createState() => _LeaveScreenState();
}

class _LeaveScreenState extends State<LeaveScreen> {
  int _nonce = 0;

  Future<void> _apply() async {
    final sent = await showPlusSheet<bool>(
      context,
      (_) => _LeaveForm(
        children: widget.session.children,
        initialChildId: widget.session.selectedId,
      ),
    );
    if (sent == true && mounted) setState(() => _nonce++);
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Apply Leave',
      subtitle: 'Tell the school about an absence',
      floating: GradientButtonFab(
        label: 'Apply for leave',
        icon: LucideIcons.plus,
        onTap: _apply,
      ),
      child: AsyncPage<List<LeaveApplication>>(
        key: ValueKey(_nonce),
        message: 'Loading leaves…',
        load: PlusApi.leaves,
        builder: (context, list, reload) {
          if (list.isEmpty) {
            return ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: [
                const SizedBox(height: 40),
                EmptyState(
                  icon: LucideIcons.calendarCheck,
                  title: 'No leave applications',
                  message: 'Planning a day off? Apply here and the school will confirm.',
                  actionLabel: 'Apply for leave',
                  onAction: _apply,
                ),
              ],
            );
          }
          return ListView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 110),
            children: [
              for (var i = 0; i < list.length; i++) ...[
                FadeIn(index: i.clamp(0, 5), child: _LeaveCard(list[i])),
                const SizedBox(height: 10),
              ],
            ],
          );
        },
      ),
    );
  }
}

/// Floating pill button in the app's gradient.
class GradientButtonFab extends StatelessWidget {
  const GradientButtonFab({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
  });
  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 15),
        decoration: BoxDecoration(
          gradient: AppColors.primaryGradient,
          borderRadius: BorderRadius.circular(30),
          boxShadow: [
            BoxShadow(
              color: AppColors.primary.withValues(alpha: 0.4),
              blurRadius: 16,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, color: Colors.white, size: 20),
            const SizedBox(width: 8),
            Text(
              label,
              style: const TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w700,
                fontFamily: AppText.heading,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LeaveCard extends StatelessWidget {
  const _LeaveCard(this.l);
  final LeaveApplication l;

  @override
  Widget build(BuildContext context) {
    final same = l.from == l.to;
    return TintCard(
      color: l.status == 'approved'
          ? AppColors.success
          : l.status == 'rejected'
          ? AppColors.danger
          : AppColors.warning,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const IconBubble(
                LucideIcons.calendarRange,
                AppColors.primary,
                size: 40,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      same
                          ? prettyDate(l.from)
                          : '${prettyDate(l.from)} → ${prettyDate(l.to)}',
                      style: AppText.h3.copyWith(fontSize: 15),
                    ),
                    Text(
                      '${l.days} ${l.days == 1 ? 'day' : 'days'} · ${l.studentName.split(' ').first}',
                      style: AppText.small,
                    ),
                  ],
                ),
              ),
              StatusChip(l.status),
            ],
          ),
          const SizedBox(height: 10),
          Text(l.reason, style: AppText.bodyText),
          if (l.note != null) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppColors.tint(AppColors.primary, 0.08),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                'School: ${l.note}',
                style: AppText.small.copyWith(color: AppColors.ink),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _LeaveForm extends StatefulWidget {
  const _LeaveForm({required this.children, required this.initialChildId});
  final List<ChildInfo> children;
  final int? initialChildId;

  @override
  State<_LeaveForm> createState() => _LeaveFormState();
}

class _LeaveFormState extends State<_LeaveForm> {
  late int? _child = widget.initialChildId;
  DateTimeRange? _range;
  final _reason = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  Future<void> _pickDates() async {
    final today = DateTime.now();
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(
        today.year,
        today.month,
        today.day,
      ).subtract(const Duration(days: 7)),
      lastDate: today.add(const Duration(days: 180)),
      initialDateRange: _range,
      helpText: 'Choose the leave dates',
    );
    if (picked != null) setState(() => _range = picked);
  }

  Future<void> _send() async {
    if (_sending) return;
    if (_child == null) {
      setState(() => _error = 'Choose a child first.');
      return;
    }
    if (_range == null) {
      setState(() => _error = 'Choose the leave dates.');
      return;
    }
    if (_reason.text.trim().isEmpty) {
      setState(() => _error = 'Please give a reason.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await PlusApi.applyLeave(
        child: _child!,
        from: _range!.start,
        to: _range!.end,
        reason: _reason.text.trim(),
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
      plusSnack(context, 'Leave application sent.');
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
    final r = _range;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const IconChip(
              LucideIcons.calendarPlus,
              color: AppColors.primary,
              size: 42,
            ),
            const SizedBox(width: 12),
            Text('Apply for leave', style: AppText.h2),
          ],
        ),
        const SizedBox(height: 18),
        ChildPicker(
          children: widget.children,
          selectedId: _child,
          onChanged: (id) => setState(() => _child = id),
        ),
        Text('Leave dates', style: AppText.label),
        const SizedBox(height: 8),
        GestureDetector(
          onTap: _pickDates,
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: BoxDecoration(
              color: AppColors.bg,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                const Icon(
                  LucideIcons.calendarRange,
                  size: 19,
                  color: AppColors.textDim,
                ),
                const SizedBox(width: 12),
                Text(
                  r == null
                      ? 'Choose from and to dates'
                      : r.start == r.end
                      ? prettyDate(r.start)
                      : '${prettyDate(r.start)} → ${prettyDate(r.end)}',
                  style: TextStyle(
                    color: r == null ? AppColors.hint : AppColors.ink,
                    fontWeight: r == null ? FontWeight.w400 : FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),
        Text('Reason', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _reason,
          maxLines: 3,
          maxLength: 1000,
          decoration: plusField('e.g. Family function out of town'),
        ),
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 2, bottom: 6),
            child: Text(
              _error!,
              style: AppText.small.copyWith(color: AppColors.danger),
            ),
          ),
        const SizedBox(height: 12),
        GradientButton(
          label: _sending ? 'Sending…' : 'Send application',
          icon: LucideIcons.send,
          loading: _sending,
          onPressed: _send,
        ),
      ],
    );
  }
}
