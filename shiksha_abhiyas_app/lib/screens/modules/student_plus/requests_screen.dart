import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'package:shiksha_abhiyas_app/models/models.dart';
import 'package:shiksha_abhiyas_app/theme/app_theme.dart';
import 'package:shiksha_abhiyas_app/widgets/common_widgets.dart';

import 'plus_api.dart';
import 'plus_widgets.dart';

const _filters = [
  (null, 'All'),
  ('active', 'Active'),
  ('resolved', 'Resolved'),
  ('closed', 'Closed'),
];

/// School communication tab: the requests this guardian raised.
class RequestsView extends StatefulWidget {
  const RequestsView({super.key, required this.session});
  final PlusSession session;

  @override
  State<RequestsView> createState() => _RequestsViewState();
}

class _RequestsViewState extends State<RequestsView> {
  String? _status;
  int _nonce = 0;

  Future<void> _raise() async {
    final sent = await showPlusSheet<bool>(
      context,
      (_) => NewRequestForm(
        children: widget.session.children,
        initialChildId: widget.session.selectedId,
      ),
    );
    if (sent == true && mounted) setState(() => _nonce++);
  }

  Future<void> _open(SchoolRequest r) async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => RequestDetailScreen(requestId: r.id),
      ),
    );
    if (mounted) setState(() => _nonce++); // status may have changed
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Column(
          children: [
            SizedBox(
              height: 48,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: _filters.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => Center(
                  child: FilterPill(
                    _filters[i].$2,
                    selected: _status == _filters[i].$1,
                    onTap: () => setState(() => _status = _filters[i].$1),
                  ),
                ),
              ),
            ),
            Expanded(
              child: AsyncPage<List<SchoolRequest>>(
                key: ValueKey('req-$_status-$_nonce'),
                message: 'Loading your requests…',
                load: () => PlusApi.requests(_status),
                builder: (context, list, reload) {
                  if (list.isEmpty) {
                    return ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      children: [
                        const SizedBox(height: 40),
                        EmptyState(
                          icon: LucideIcons.messagesSquare,
                          title: 'No requests here',
                          message: 'Questions, fee receipts, transport changes... raise a request and the school will answer you here.',
                          actionLabel: 'Raise a request',
                          onAction: _raise,
                        ),
                      ],
                    );
                  }
                  return ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: kPagePadding,
                    children: [
                      for (var i = 0; i < list.length; i++) ...[
                        FadeIn(
                          index: i.clamp(0, 5),
                          child: _RequestCard(
                            list[i],
                            onTap: () => _open(list[i]),
                          ),
                        ),
                        const SizedBox(height: 10),
                      ],
                    ],
                  );
                },
              ),
            ),
          ],
        ),
        Positioned(
          right: 16,
          bottom: kNavClearance - 14,
          child: GestureDetector(
            onTap: _raise,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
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
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(LucideIcons.plus, color: Colors.white, size: 20),
                  SizedBox(width: 8),
                  Text(
                    'Raise a request',
                    style: TextStyle(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      fontFamily: AppText.heading,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _RequestCard extends StatelessWidget {
  const _RequestCard(this.r, {required this.onTap});
  final SchoolRequest r;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cat = requestCategories.where((c) => c.$1 == r.category).firstOrNull;
    final reply = r.lastSender == 'school';
    return TintCard(
      color: plusAccent(r.category),
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconBubble(
            cat?.$3 ?? LucideIcons.messageCircle,
            plusAccent(r.category),
            size: 42,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        r.subject,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppText.h3.copyWith(fontSize: 15),
                      ),
                    ),
                    const SizedBox(width: 8),
                    StatusChip(r.status),
                  ],
                ),
                const SizedBox(height: 4),
                if (r.lastMessage != null)
                  Text(
                    '${reply ? 'School: ' : 'You: '}${r.lastMessage}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: AppText.bodyText.copyWith(
                      fontSize: 13,
                      color: reply ? AppColors.ink : AppColors.textMuted,
                    ),
                  ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Text(
                      requestCategoryLabel(r.category),
                      style: AppText.small,
                    ),
                    Text(
                      '  ·  ${r.studentName.split(' ').first}',
                      style: AppText.small,
                    ),
                    const Spacer(),
                    Text(timeAgo(r.updatedAt), style: AppText.small),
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

// ── New request ──────────────────────────────────────────────────────────

class NewRequestForm extends StatefulWidget {
  const NewRequestForm({
    super.key,
    required this.children,
    required this.initialChildId,
  });
  final List<ChildInfo> children;
  final int? initialChildId;

  @override
  State<NewRequestForm> createState() => _NewRequestFormState();
}

class _NewRequestFormState extends State<NewRequestForm> {
  late int? _child = widget.initialChildId;
  String _category = 'general';
  final _subject = TextEditingController();
  final _message = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _subject.dispose();
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_sending) return;
    if (_child == null) {
      setState(() => _error = 'Choose a child first.');
      return;
    }
    if (_subject.text.trim().isEmpty) {
      return setState(() => _error = 'Please add a short subject.');
    }
    if (_message.text.trim().isEmpty) {
      return setState(() => _error = 'Please write your message.');
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await PlusApi.createRequest(
        child: _child!,
        category: _category,
        subject: _subject.text.trim(),
        message: _message.text.trim(),
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
      plusSnack(context, 'Your request was sent to the school.');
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
              LucideIcons.messageSquarePlus,
              color: AppColors.primary,
              size: 42,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Raise a request', style: AppText.h2),
                  Text('The school will reply here', style: AppText.small),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 18),
        ChildPicker(
          children: widget.children,
          selectedId: _child,
          onChanged: (id) => setState(() => _child = id),
        ),
        Text('Topic', style: AppText.label),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            for (final c in requestCategories)
              FilterPill(
                c.$2,
                selected: _category == c.$1,
                onTap: () => setState(() => _category = c.$1),
              ),
          ],
        ),
        const SizedBox(height: 16),
        Text('Subject', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _subject,
          maxLength: 200,
          textInputAction: TextInputAction.next,
          decoration: plusField('e.g. Fee receipt for last quarter')
              .copyWith(counterText: ''),
        ),
        const SizedBox(height: 12),
        Text('Message', style: AppText.label),
        const SizedBox(height: 8),
        TextField(
          controller: _message,
          maxLines: 4,
          maxLength: 2000,
          decoration: plusField('Write your message to the school…'),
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
          label: _sending ? 'Sending…' : 'Send request',
          icon: LucideIcons.send,
          loading: _sending,
          onPressed: _send,
        ),
      ],
    );
  }
}

// ── Conversation ─────────────────────────────────────────────────────────

class RequestDetailScreen extends StatefulWidget {
  const RequestDetailScreen({super.key, required this.requestId});
  final int requestId;

  @override
  State<RequestDetailScreen> createState() => _RequestDetailScreenState();
}

class _RequestDetailScreenState extends State<RequestDetailScreen> {
  final _text = TextEditingController();
  int _nonce = 0;
  bool _sending = false;
  bool _closed = false;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final message = _text.text.trim();
    if (message.isEmpty || _sending) return;
    setState(() => _sending = true);
    try {
      await PlusApi.sendMessage(widget.requestId, message);
      _text.clear();
      if (mounted) setState(() => _nonce++);
    } catch (e) {
      if (mounted) plusSnack(context, '$e'.replaceFirst('Exception: ', ''));
    }
    if (mounted) setState(() => _sending = false);
  }

  Future<void> _close() async {
    final ok = await showConfirm(
      context,
      icon: LucideIcons.circleCheck,
      color: AppColors.primary,
      title: 'Close this request?',
      message: 'You can raise a new request any time you need help again.',
      confirmLabel: 'Close request',
    );
    if (!ok || !mounted) return;
    try {
      await PlusApi.closeRequest(widget.requestId);
      if (mounted) setState(() => _nonce++);
    } catch (e) {
      if (mounted) plusSnack(context, '$e'.replaceFirst('Exception: ', ''));
    }
  }

  @override
  Widget build(BuildContext context) {
    return PlusPage(
      title: 'Request',
      subtitle: 'School communication',
      actions: [
        if (!_closed)
          IconButton(
            tooltip: 'Close request',
            onPressed: _close,
            icon: const Icon(LucideIcons.circleCheck),
          ),
      ],
      child: AsyncPage<RequestThread>(
        key: ValueKey(_nonce),
        message: 'Opening the conversation…',
        load: () async {
          final t = await PlusApi.request(widget.requestId);
          if (mounted && t.request.closed != _closed) {
            WidgetsBinding.instance.addPostFrameCallback((_) {
              if (mounted) setState(() => _closed = t.request.closed);
            });
          }
          return t;
        },
        builder: (context, t, reload) {
          return Column(
            children: [
              Expanded(
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                  children: [
                    TintCard(
                      color: plusAccent(t.request.category),
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(t.request.subject, style: AppText.h3),
                                const SizedBox(height: 2),
                                Text(
                                  '${requestCategoryLabel(t.request.category)} · ${t.request.studentName}',
                                  style: AppText.small,
                                ),
                              ],
                            ),
                          ),
                          StatusChip(t.request.status),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    for (final m in t.messages) _Bubble(m),
                  ],
                ),
              ),
              if (t.request.closed)
                Padding(
                  padding: EdgeInsets.fromLTRB(
                    16,
                    8,
                    16,
                    16 + MediaQuery.paddingOf(context).bottom,
                  ),
                  child: Text('This request is closed.', style: AppText.small),
                )
              else
                _Composer(controller: _text, sending: _sending, onSend: _send),
            ],
          );
        },
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble(this.m);
  final RequestMessage m;

  @override
  Widget build(BuildContext context) {
    final school = m.fromSchool;
    return Align(
      alignment: school ? Alignment.centerLeft : Alignment.centerRight,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
        constraints: BoxConstraints(
          maxWidth: MediaQuery.sizeOf(context).width * 0.78,
        ),
        decoration: BoxDecoration(
          gradient: school ? null : AppColors.primaryGradient,
          color: school ? Colors.white : null,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(18),
            topRight: const Radius.circular(18),
            bottomLeft: Radius.circular(school ? 4 : 18),
            bottomRight: Radius.circular(school ? 18 : 4),
          ),
          border: school ? Border.all(color: AppColors.border) : null,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (school)
              Text(
                'School',
                style: AppText.small.copyWith(
                  color: AppColors.primaryDeep,
                  fontWeight: FontWeight.w700,
                ),
              ),
            Text(
              m.text,
              style: TextStyle(
                fontSize: 14.5,
                height: 1.4,
                color: school ? AppColors.ink : Colors.white,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              timeAgo(m.at),
              style: TextStyle(
                fontSize: 10.5,
                color: school
                    ? AppColors.textDim
                    : Colors.white.withValues(alpha: 0.85),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.sending,
    required this.onSend,
  });
  final TextEditingController controller;
  final bool sending;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(
        16,
        8,
        10,
        8 +
            MediaQuery.viewPaddingOf(context).bottom +
            MediaQuery.viewInsetsOf(context).bottom,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: AppColors.border)),
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: controller,
              minLines: 1,
              maxLines: 4,
              maxLength: 2000,
              textInputAction: TextInputAction.newline,
              decoration: plusField('Write a message…')
                  .copyWith(counterText: ''),
            ),
          ),
          const SizedBox(width: 8),
          GestureDetector(
            onTap: onSend,
            child: Container(
              width: 48,
              height: 48,
              decoration: const BoxDecoration(
                gradient: AppColors.primaryGradient,
                shape: BoxShape.circle,
              ),
              child: sending
                  ? const Padding(
                      padding: EdgeInsets.all(14),
                      child: CircularProgressIndicator(
                        strokeWidth: 2.4,
                        color: Colors.white,
                      ),
                    )
                  : const Icon(LucideIcons.send, color: Colors.white, size: 20),
            ),
          ),
        ],
      ),
    );
  }
}
